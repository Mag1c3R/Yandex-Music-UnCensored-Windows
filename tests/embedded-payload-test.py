#!/usr/bin/env python3
"""Compile the actual embedded-payload extractor and exercise independent ZIP fixtures.

Uses the local .NET SDK, no network/third-party packages. Windows net48 compilation is
performed separately by the release build. The harness requires only System.IO.Compression.
"""
import argparse
import hashlib
import os
import pathlib
import subprocess
import tempfile
import zipfile
import warnings

ROOT = pathlib.Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'desktop/setup/EmbeddedPayload.cs'
HARNESS = ROOT / 'desktop/tests/embedded-payload/Harness.cs'
FILES = {
    'payload/loader.cjs': b'loader',
    'payload/preload.cjs': b'preload',
    'payload/copy-runtime.cjs': b'copy-runtime',
    'payload/service/index.cjs': b'service',
    'payload/renderer/bundle.cjs': b'bundle',
    'payload/renderer/source/icons/icon48.png': b'png fixture',
    'addon/ymuc-desktop.js': b'addon JS',
    'addon/ymuc-desktop.css': b'addon CSS',
}

def manifest(files):
    return ''.join(f'{hashlib.sha256(data).hexdigest()}  {len(data)}  {name}\n' for name,data in sorted(files.items())).encode()

def fixture(path, entries=None, manifest_data=None, attrs=None, extras=(), no_manifest=False):
    entries = dict(FILES if entries is None else entries)
    attrs = attrs or {}
    with zipfile.ZipFile(path, 'w', compression=zipfile.ZIP_DEFLATED) as z:
        for name,data in entries.items():
            info=zipfile.ZipInfo(name); info.compress_type=zipfile.ZIP_DEFLATED
            if name in attrs:
                info.create_system=3;info.external_attr=attrs[name]
            z.writestr(info,data)
        for name,data in extras:
            with warnings.catch_warnings():
                warnings.simplefilter('ignore'); z.writestr(name,data)
        if not no_manifest:
            z.writestr('manifest.sha256',manifest(entries) if manifest_data is None else manifest_data)


def main():
    ap=argparse.ArgumentParser();ap.add_argument('--dotnet',default=str(ROOT/'.build-tools/dotnet/dotnet'));ap.add_argument('--production-zip',type=pathlib.Path);args=ap.parse_args()
    dotnet=pathlib.Path(args.dotnet).resolve()
    with tempfile.TemporaryDirectory(prefix='ymuc-embedded-test-') as tmp:
        d=pathlib.Path(tmp);z=d/'valid.zip';fixture(z)
        project=d/'Harness.csproj'
        project.write_text(f'''<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework><LangVersion>5</LangVersion><EnableDefaultCompileItems>false</EnableDefaultCompileItems><ImplicitUsings>disable</ImplicitUsings><Nullable>disable</Nullable><GenerateAssemblyInfo>false</GenerateAssemblyInfo></PropertyGroup><ItemGroup><Compile Include="{SOURCE}"/><Compile Include="{HARNESS}"/><EmbeddedResource Include="{z}" LogicalName="Ymuc.EmbeddedPayload.zip"/></ItemGroup></Project>''')
        cfg=d/'NuGet.Config';cfg.write_text('<configuration><packageSources><clear/></packageSources></configuration>')
        env=dict(os.environ,DOTNET_CLI_HOME=str(d/'home'),DOTNET_NOLOGO='1',DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1',DOTNET_CLI_TELEMETRY_OPTOUT='1')
        build=subprocess.run([str(dotnet),'build',str(project),'-c','Release','--configfile',str(cfg)],env=env,capture_output=True,text=True)
        if build.returncode: print(build.stdout,build.stderr);raise SystemExit(build.returncode)
        exe=d/'bin/Release/net8.0/Harness.dll';base=d/'extract';base.mkdir()
        def invoke(mode,archive=z,basepath=base):
            subprocess.run([str(dotnet),str(exe),mode,str(archive),str(basepath)],env=env,check=True)
        invoke('embedded');invoke('valid');invoke('foreign')
        if args.production_zip: invoke('production',args.production_zip.resolve())
        count=3+int(args.production_zip is not None)
        def bad(name,**kwargs):
            nonlocal count
            p=d/(name+'.zip');fixture(p,**kwargs);invoke('bad',p);count+=1
        bad('no-manifest',no_manifest=True)
        bad('bad-hash',manifest_data=manifest(FILES).replace(hashlib.sha256(b'loader').hexdigest().encode(), b'0'*64))
        bad('unexpected',extras=[('payload/extra.cjs',b'x')])
        bad('missing',entries={k:v for k,v in FILES.items() if k!='payload/preload.cjs'})
        bad('invalid-manifest-size',manifest_data=manifest(FILES).replace(b'  6  payload/loader.cjs',b'  7  payload/loader.cjs'))
        bad('crlf-manifest',manifest_data=manifest(FILES).replace(b'\n',b'\r\n'))
        bad('duplicate-manifest',manifest_data=manifest(FILES)+manifest(FILES))
        bad('duplicate-zip-entry',extras=[('payload/loader.cjs',b'loader')])
        bad('directory-entry',extras=[('payload/',b'')])
        bad('unix-symlink',attrs={'payload/loader.cjs':0o120777<<16})
        bad('windows-reparse',attrs={'payload/loader.cjs':0x400})
        bad('oversized',entries={**FILES,'payload/large.js':b'0'*(8*1024*1024+1)})
        for index,path in enumerate(['payload/../escape.cjs','../out.cjs','/payload/escape.cjs','payload/C:/evil.js','payload\\escape.js','payload/a.js:stream','payload/CON.js','payload/bad./file.js','payload/evil.exe','third-party/loader.cjs','addon/foreign.js','payload/Loader.cjs','payload/Renderer/extra.cjs','payload/loader.cjs/x.cjs','payload/'+('a'*230)+'.js']):
            bad('name-'+str(index),entries={**FILES,path:b'bad'})
        if hasattr(os,'symlink'):
            link=d/'linked-extract';link.symlink_to(base,target_is_directory=True);invoke('bad',z,link);count+=1
        print(f'{count} embedded-payload integration checks passed.')

if __name__=='__main__':main()
