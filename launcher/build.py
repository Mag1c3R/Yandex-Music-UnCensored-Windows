"""Compile an actual Windows x64 WinForms setup with Microsoft Roslyn and net48 reference assemblies.

Set YMUC_DOTNET to the SDK's dotnet executable, YMUC_NET48_REFS to the v4.8
reference assembly directory (Microsoft.NETFramework.ReferenceAssemblies.net48).
The build requires the SDK; running the resulting EXE does NOT.
"""
import argparse
import os
import pathlib
import shutil
import subprocess
import tempfile
import hashlib
import zipfile

ROOT=pathlib.Path(__file__).resolve().parents[1]

def read_version():
    v=(ROOT/'VERSION').read_text(encoding='utf-8').strip()
    parts=v.split('.')
    if not 1<=len(parts)<=4 or not all(p.isdigit() and len(p)<=5 for p in parts):raise RuntimeError('Bad VERSION: '+v)
    return v

def build_info_source(version):
    """Version constant and assembly attributes generated from VERSION."""
    numeric='.'.join((version.split('.')+['0','0','0'])[:4])
    return ('using System.Reflection;\n'
            '[assembly: AssemblyVersion("'+numeric+'")]\n'
            '[assembly: AssemblyFileVersion("'+numeric+'")]\n'
            '[assembly: AssemblyInformationalVersion("'+version+'")]\n'
            'namespace YmucSetup { internal static class BuildInfo { internal const string Version = "'+version+'"; } }\n')

def find_compiler(dotnet):
    report=subprocess.check_output([dotnet,'--list-sdks'],text=True)
    versions=[]
    for line in report.splitlines():
        if ' [' not in line or not line.endswith(']'):continue
        version, parent=line[:-1].split(' [',1)
        compiler=pathlib.Path(parent)/version/'Roslyn/bincore/csc.dll'
        if compiler.is_file():versions.append((version,compiler))
    if not versions:raise RuntimeError('No .NET SDK Roslyn compiler found')
    return versions[-1][1]

def build_embedded_payload(destination):
    """Reproducibly package ONLY our renderer/service payload and two addon files."""
    sources=[p for p in (ROOT/'payload').rglob('*') if p.is_file()]
    sources.extend(ROOT/'addon'/name for name in ('ymuc-desktop.js','ymuc-desktop.css'))
    entries={}
    for p in sources:
        if p.is_symlink() or any(parent.is_symlink() for parent in p.parents if parent!=ROOT):
            raise RuntimeError('Linked payload source: '+str(p))
        name=p.relative_to(ROOT).as_posix()
        if any(part.startswith('.') or part in ('__pycache__','node_modules') for part in pathlib.PurePosixPath(name).parts):
            raise RuntimeError('Unexpected payload source: '+name)
        content=p.read_bytes()
        if not content or len(content)>8*1024*1024:raise RuntimeError('Invalid payload size: '+name)
        entries[name]=content
    # The mod reports its version and checks GitHub releases against it (service/updater.cjs).
    entries['payload/ymuc-version.json']=('{"version":"'+read_version()+'"}\n').encode('utf-8')
    if len(entries)>1024 or sum(map(len,entries.values()))>32*1024*1024:raise RuntimeError('Payload limit exceeded')
    if len({name.lower() for name in entries})!=len(entries):raise RuntimeError('Duplicate Windows paths')
    entries['manifest.sha256']=''.join(f'{hashlib.sha256(data).hexdigest()}  {len(data)}  {name}\n' for name,data in sorted(entries.items())).encode('utf-8')
    with zipfile.ZipFile(destination,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,data in sorted(entries.items()):
            info=zipfile.ZipInfo(name,(2026,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
            z.writestr(info,data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    with zipfile.ZipFile(destination) as z:
        if z.testzip() is not None:raise RuntimeError('Embedded payload failed its integrity check')


def build(target,dotnet=None,refs=None):
    dotnet=dotnet or os.environ.get('YMUC_DOTNET') or shutil.which('dotnet')
    refs=pathlib.Path(refs or os.environ.get('YMUC_NET48_REFS','')).resolve()
    if not dotnet:raise RuntimeError('Set YMUC_DOTNET to the dotnet SDK executable')
    reference_names=('mscorlib','System','System.Core','System.Drawing','System.Windows.Forms','System.Web.Extensions','System.IO.Compression','System.IO.Compression.FileSystem')
    references=[refs/(name+'.dll') for name in reference_names]
    for dll in references:
        if not dll.is_file():raise RuntimeError('Missing .NET Framework 4.8 reference: '+str(dll))
    target=pathlib.Path(target).resolve()
    target.parent.mkdir(parents=True,exist_ok=True)
    # The internal filename is fixed for reproducible assembly identity.
    with tempfile.TemporaryDirectory() as work:
        out=pathlib.Path(work)/'YandexMusic-UnCensored-Setup.exe'
        embedded=pathlib.Path(work)/'payload.zip'
        info=pathlib.Path(work)/'BuildInfo.g.cs'
        info.write_text(build_info_source(read_version()),encoding='utf-8')
        build_embedded_payload(embedded)
        cmd=[dotnet,str(find_compiler(dotnet)),'-nologo','-noconfig','-nostdlib+',
             '-langversion:5','-target:winexe','-platform:x64','-optimize+',
             '-debug-','-deterministic+','-warn:4','-warnaserror+',
             '-pathmap:'+str(ROOT)+'=/_/desktop','-out:'+str(out),
             '-win32manifest:'+str(ROOT/'setup/Setup.manifest'),
             '-win32icon:'+str(ROOT/'setup/Setup.ico'),
             '-resource:'+str(embedded)+',Ymuc.EmbeddedPayload.zip,private']
        cmd.extend('-reference:'+str(dll) for dll in references)
        cmd.extend(str(p) for p in sorted((ROOT/'setup').glob('*.cs')))
        cmd.append(str(ROOT/'patcher/AsarPatcher.cs'))
        cmd.append(str(info))
        subprocess.run(cmd,check=True,cwd=ROOT)
        shutil.copyfile(out,target)
    print(target)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('target',type=pathlib.Path)
    parser.add_argument('--dotnet')
    parser.add_argument('--refs')
    a=parser.parse_args();build(a.target,a.dotnet,a.refs)
