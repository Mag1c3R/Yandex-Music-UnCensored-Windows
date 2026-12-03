#!/usr/bin/env python3
"""Independent .NET 8 Linux test harness for the exact shipped C# patcher.
Not Windows execution: uses a test-only JSON codec shim with no changes to
production patcher logic. Optional STOCK_DIR may point to a complete extracted
official Yandex Music distribution; source is read-only. Only temporary copies
are modified, never the source. No downloads or runtime launch performed.

Usage: python qa-managed-test.py --dotnet /path/to/dotnet [--stock /path]
"""
from pathlib import Path
import argparse, hashlib, importlib.util, json, os, shutil, struct, subprocess, sys, tempfile

ROOT=Path(__file__).resolve().parents[1]
TESTS=ROOT/'tests'
spec=importlib.util.spec_from_file_location('stock_probe',TESTS/'qa-stock-probe.py')
probe=importlib.util.module_from_spec(spec);spec.loader.exec_module(probe)

def sha_file(path):
    with Path(path).open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()

def run(cmd, ok=True):
    result=subprocess.run([str(x) for x in cmd], text=True, capture_output=True)
    if ok is True and result.returncode!=0: raise AssertionError(f'Command failed: {cmd}\n{result.stdout}\n{result.stderr}')
    if ok is False and result.returncode==0: raise AssertionError(f'Command should fail: {cmd}\n{result.stdout}')
    return (result.stdout+'\n'+result.stderr).strip()

def tree_hashes(root): return {str(p.relative_to(root)):sha_file(p) for p in root.rglob('*') if p.is_file()}

def independent_archive_preservation(source, copied):
    # Compare data region byte-for-byte, not only individual files. Package.json
    # is intentionally redirected to an appended node, leaving original bytes
    # and all other original entries at the same relative offset.
    def get(f):
        a,h,p,n=struct.unpack('<4I',f.read(16)); assert a==4 and p==h-4
        return h,json.loads(f.read(n))
    with source.open('rb') as a,copied.open('rb') as b:
        h1,o1=get(a);h2,o2=get(b)
        assert o1['files'].keys()<=o2['files'].keys()
        for k in o1['files']:
            if k!='package.json': assert o1['files'][k]==o2['files'][k], f'original ASAR entry changed: {k}'
        a.seek(8+h1);b.seek(8+h2)
        while data:=a.read(1024*1024): assert data==b.read(len(data)), 'original ASAR byte region changed'
        assert b.read(1), 'no appended data'
    assert probe.asar_metadata(copied)['main']=='ymuc-bootstrap.cjs'

def inspect_mutation(source_exe, copied_exe, old_header, new_header):
    a=probe.pe_metadata(source_exe);b=probe.pe_metadata(copied_exe)
    assert a['fuse_wires']==b['fuse_wires'], 'fuses changed'
    assert a['certificate_table_sha256']==b['certificate_table_sha256'], 'certificate bytes changed'
    old=a['integrity_resources'];new=b['integrity_resources'];assert len(old)==len(new)==1
    assert old[0]['json'][0]['value'].lower()==old_header
    assert new[0]['json'][0]['value'].lower()==new_header
    assert old[0]['file_offset']==new[0]['file_offset']
    assert old[0]['path']==new[0]['path'] and old[0]['size']==new[0]['size']
    resource_start=old[0]['file_offset']
    with source_exe.open('rb') as src, copied_exe.open('rb') as dst:
        src.seek(resource_start);raw=src.read(old[0]['size']);offset=resource_start+raw.index(old_header.encode('ascii'))
        src.seek(0);dst.seek(0)
        remaining=offset
        while remaining:
            count=min(remaining,1024*1024);assert src.read(count)==dst.read(count), 'unrelated pre-resource bytes changed';remaining-=count
        assert src.read(64).lower()==old_header.encode('ascii');assert dst.read(64).lower()==new_header.encode('ascii')
        while data:=src.read(1024*1024):assert data==dst.read(len(data)), 'unrelated post-resource bytes changed'
        assert not dst.read(1)

def run_tests(dotnet, cli, tmp, stock):
    invoke=lambda *a,ok=True:run([dotnet,cli,*a],ok)
    source=tmp/'source';resources=source/'resources';resources.mkdir(parents=True)
    payload=tmp/'payload';payload.mkdir();(payload/'loader.cjs').write_text('module.exports.install=function(){}')
    exe=source/'MockElectron.exe';asar=resources/'app.asar';destination=tmp/'separate-copy'
    for module_type in ('commonjs','module'):
        run(['node',TESTS/'patcher-fixture.cjs','fixture',asar,module_type,exe,'false','false'])
        hashes=tree_hashes(source)
        assert invoke('Status',asar,exe)=='original'
        assert invoke('Patch',asar,exe,payload)=='patched'
        run(['node',TESTS/'patcher-fixture.cjs','check',str(asar)+'.ymuc.original',asar,payload])
        assert sha_file(exe)==hashes[exe.name]
        assert invoke('Restore',asar)=='original'
        assert tree_hashes(source)==hashes
    print('PASS synthetic direct patch+restore (CommonJS, ESM) byte preservation')
    run(['node',TESTS/'patcher-fixture.cjs','fixture',asar,'commonjs',exe,'false','false'])
    (resources/'app-update.yml').write_text('updater-config\n');(source/'unrelated.exe').write_bytes(b'not runtime');(resources/'elevate.exe').write_bytes(b'elevation helper');(source/'profile.txt').write_text('not runtime');(source/'test.dll').write_bytes(b'fake runtime')
    hashes=tree_hashes(source)
    assert invoke('Diagnose',asar,exe).startswith('COPY_READY:')
    assert invoke('PrepareCopy',asar,exe,payload,destination,'false')==str(destination/exe.name)
    assert invoke('CopyStatus',destination)=='prepared'
    assert tree_hashes(source)==hashes
    assert sha_file(destination/exe.name)==hashes[exe.name]
    assert (destination/'profile').is_dir()
    assert not (destination/'resources/app-update.yml').exists() and not (destination/'resources/elevate.exe').exists()
    assert not (destination/'unrelated.exe').exists() and not (destination/'profile.txt').exists()
    assert (destination/'test.dll').read_bytes()==b'fake runtime'
    (destination/'test.dll').write_bytes(b'corrupted runtime');assert invoke('CopyStatus',destination)=='modified'
    (destination/'test.dll').write_bytes(b'fake runtime');assert invoke('CopyStatus',destination)=='prepared'
    (destination/'foreign.dll').write_bytes(b'extra DLL');assert invoke('CopyStatus',destination)=='modified'
    (destination/'foreign.dll').unlink();assert invoke('CopyStatus',destination)=='prepared'
    run(['node',TESTS/'patcher-fixture.cjs','check',asar,destination/'resources/app.asar',payload])
    assert 'COPY_PATH' in invoke('PrepareCopy',asar,exe,payload,destination,'true',ok=False)
    assert 'COPY_PATH' in invoke('PrepareCopy',asar,exe,payload,source/'nested','true',ok=False)
    with (destination/'resources/app.asar').open('ab') as f:f.write(b'unrelated update')
    assert invoke('CopyStatus',destination)=='modified'
    invoke('GetCopyExecutable',destination,ok=False)
    print('PASS synthetic separated-copy isolation, updater omission and corrupted/extra runtime file refusal')
    if stock is None:return
    actual_exe=stock/'Яндекс Музыка.exe';actual_asar=stock/'resources/app.asar'
    orig_hashes=tree_hashes(stock)
    meta=probe.asar_metadata(actual_asar);exe_meta=probe.pe_metadata(actual_exe)
    assert meta['name']=='YandexMusic';assert meta['main']=='./index.js';assert exe_meta['fuse_wires'][0]['embedded_asar_integrity']=='1'
    assert exe_meta['integrity_resources'][0]['json'][0]['value'].lower()==meta['header_sha256']
    assert exe_meta['has_authenticode_certificate_table']
    assert invoke('Status',actual_asar,actual_exe)=='protected'
    assert invoke('Diagnose',actual_asar,actual_exe).startswith('COPY_INTEGRITY_READY:')
    # Direct patch and no-consent refusal are tested on a temporary stock copy,
    # never by calling a mutating action against the actual extracted source.
    stock_copy=tmp/'stock-copy';shutil.copytree(stock,stock_copy)
    stock_exe=stock_copy/actual_exe.name;stock_asar=stock_copy/'resources/app.asar'
    stock_hashes=tree_hashes(stock_copy)
    assert 'INTEGRITY_RESOURCE' in invoke('Patch',stock_asar,stock_exe,payload,ok=False)
    no_consent=tmp/'must-not-exist'
    assert 'COPY_CONSENT' in invoke('PrepareCopy',stock_asar,stock_exe,payload,no_consent,'false',ok=False)
    assert not no_consent.exists() and tree_hashes(stock_copy)==stock_hashes
    out=tmp/'protected-copy'
    # Use real payload files to cover full assembly, not merely an empty stub.
    assert invoke('PrepareCopy',stock_asar,stock_exe,ROOT/'payload',out,'true')==str(out/actual_exe.name)
    assert invoke('CopyStatus',out)=='prepared'
    assert invoke('GetCopyExecutable',out)==str(out/actual_exe.name)
    assert tree_hashes(stock_copy)==stock_hashes and tree_hashes(stock)==orig_hashes
    patched_archive=out/'resources/app.asar';independent_archive_preservation(stock_asar,patched_archive)
    inspect_mutation(stock_exe,out/actual_exe.name,meta['header_sha256'],probe.asar_metadata(patched_archive)['header_sha256'])
    assert not (out/'resources/app-update.yml').exists() and not (out/'resources/elevate.exe').exists()
    assert (out/'profile').is_dir()
    print(f'PASS actual stock {meta["version"]}: source hashes and embedded certificate bytes unchanged; copied EXE only digest changes, fuse unchanged; copied ASAR original data preserved. Copy Authenticode signature invalidated by modification; no Windows launch attempted.')

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--dotnet',default=shutil.which('dotnet'));parser.add_argument('--stock',type=Path);args=parser.parse_args()
    if not args.dotnet:parser.error('Pass .NET 8 executable via --dotnet.')
    dotnet=Path(args.dotnet).resolve()
    with tempfile.TemporaryDirectory(prefix='ymuc-qa-') as name:
        tmp=Path(name);out=tmp/'managed';intermediate=tmp/'obj';home=tmp/'dotnet-home'
        os.environ.update(DOTNET_CLI_HOME=str(home),DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1',DOTNET_CLI_TELEMETRY_OPTOUT='1',DOTNET_GENERATE_ASPNET_CERTIFICATE='false')
        run([dotnet,'build',TESTS/'qa-managed/QaPatcher.csproj','-p:BaseIntermediateOutputPath='+str(intermediate)+'/', '-p:UseSharedCompilation=false','-o',out,'--nologo','-v:q'])
        run_tests(dotnet,out/'QaPatcher.dll',tmp,args.stock.resolve() if args.stock else None)
if __name__=='__main__':main()
