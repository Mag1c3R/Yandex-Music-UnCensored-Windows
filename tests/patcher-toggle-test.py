#!/usr/bin/env python3
"""Synthetic transaction regression for production AsarPatcher Toggle APIs (.NET 8 test shim).
All mutations occur in fresh temporary synthetic installations; no external downloads.
"""
from pathlib import Path
import argparse, importlib.util, json, os, shutil, tempfile

ROOT=Path(__file__).resolve().parents[1]
TESTS=ROOT/'tests'
spec=importlib.util.spec_from_file_location('managed',TESTS/'qa-managed-test.py')
managed=importlib.util.module_from_spec(spec);spec.loader.exec_module(managed)
run=managed.run; hashes=managed.tree_hashes


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--dotnet',default=str(ROOT.parent/'.build-tools/dotnet/dotnet'));args=p.parse_args()
    dotnet=Path(args.dotnet).resolve()
    with tempfile.TemporaryDirectory(prefix='ymuc-toggle-test-') as name:
        tmp=Path(name);out=tmp/'managed'
        os.environ.update(DOTNET_CLI_HOME=str(tmp/'dotnet-home'),DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1',DOTNET_CLI_TELEMETRY_OPTOUT='1')
        run([dotnet,'build',TESTS/'qa-managed/QaPatcher.csproj','-p:BaseIntermediateOutputPath='+str(tmp/'obj')+'/', '-p:UseSharedCompilation=false','-o',out,'--nologo','-v:q'])
        invoke=lambda *a,ok=True:run([dotnet,out/'QaPatcher.dll',*a],ok)
        payload=tmp/'payload';payload.mkdir();(payload/'loader.cjs').write_text('module.exports.install=function(){}')
        def fixture(name,protected=False,module='commonjs',wrong=False):
            d=tmp/name;(d/'resources').mkdir(parents=True);a=d/'resources/app.asar';e=d/'YandexMusic.exe'
            run(['node',TESTS/'patcher-fixture.cjs','fixture',a,module,e,str(protected).lower(),str(protected).lower(),*(['wrong'] if wrong else [])])
            (d/'profile').mkdir();(d/'profile/keep.txt').write_text('existing profile')
            (d/'unrelated.dll').write_bytes(b'other runtime')
            return d,a,e
        b=lambda path:Path(str(path)+'.ymuc-toggle.original')
        j=lambda path:Path(str(path)+'.ymuc-toggle.json')
        art=lambda path,kind,tx:Path(str(path)+'.ymuc-toggle.'+kind+'-'+tx)
        count=0
        for protected,module in [(False,'commonjs'),(False,'module'),(True,'commonjs')]:
            d,a,e=fixture('base-'+str(count),protected,module);baseline=hashes(d);ready='ready-protected' if protected else 'ready'
            assert invoke('ToggleStatus',a,e)==ready
            if protected:
                invoke('Enable',a,e,payload,'false',ok=False);assert hashes(d)==baseline
            assert invoke('Enable',a,e,payload,str(protected).lower())=='enabled'
            assert invoke('ToggleStatus',a,e)=='enabled'
            assert managed.sha_file(b(a))==baseline['resources/app.asar'];assert managed.sha_file(b(e))==baseline[e.name]
            run(['node',TESTS/'patcher-fixture.cjs','check',b(a),a,payload])
            if protected:run(['node',TESTS/'patcher-fixture.cjs','check-copy-exe',b(a),b(e),a,e])
            else:assert managed.sha_file(e)==baseline[e.name]
            invoke('Enable',a,e,payload,'true',ok=False)
            assert invoke('Disable',a,e)==ready
            assert invoke('ToggleStatus',a,e)==ready and hashes(d)==baseline
            count+=1
        for first in ('asar','exe','missing-exe','before-replace','restore-stage'):
            d,a,e=fixture('interrupted-'+first,True);baseline=hashes(d)
            assert invoke('Enable',a,e,payload,'true')=='enabled'
            tx=json.loads(j(a).read_text())['id']
            if first=='asar':shutil.copyfile(b(a),a)
            elif first=='exe':shutil.copyfile(b(e),e)
            elif first=='missing-exe':e.unlink()
            elif first=='restore-stage':shutil.copyfile(b(a),art(a,'restore',tx))
            else:
                shutil.copyfile(b(a),a);shutil.copyfile(b(e),e)
                b(a).rename(art(a,'backup',tx));b(e).rename(art(e,'backup',tx))
            assert invoke('ToggleStatus',a,e)=='recovery'
            assert invoke('Disable',a,e)=='ready-protected' and hashes(d)==baseline
            count+=1
        for corrupt in ('live-exe','live-asar','backup-asar','displaced','sidecar'):
            d,a,e=fixture('corrupt-'+corrupt,True)
            assert invoke('Enable',a,e,payload,'true')=='enabled'
            tx=json.loads(j(a).read_text())['id']
            target={'live-exe':e,'live-asar':a,'backup-asar':b(a),'displaced':art(a,'displaced',tx),'sidecar':Path(str(a)+'.sig')}[corrupt]
            with target.open('ab') as f:f.write(b'foreign-update-data')
            damaged=hashes(d)
            assert invoke('ToggleStatus',a,e)=='modified'
            invoke('Disable',a,e,ok=False);assert hashes(d)==damaged
            count+=1
        d,a,e=fixture('legacy',False);baseline=hashes(d)
        assert invoke('Patch',a,e,payload)=='patched'
        assert invoke('ToggleStatus',a,e)=='enabled'
        assert invoke('Disable',a,e)=='ready';assert hashes(d)==baseline;count+=1
        d,a,e=fixture('bad-protected',True,wrong=True);baseline=hashes(d)
        assert invoke('ToggleStatus',a,e)=='unsafe'
        invoke('Enable',a,e,payload,'true',ok=False);assert hashes(d)==baseline;count+=1
        print(f'{count} toggle transaction scenarios passed.')
if __name__=='__main__':main()
