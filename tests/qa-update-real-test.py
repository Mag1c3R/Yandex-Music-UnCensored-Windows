#!/usr/bin/env python3
"""Read-only source / disposable official-runtime v0.4.0 -> current upgrade QA.
Compiles production C# with .NET 8 test JSON shim; no Windows or live audio run.
The prior payload must be extracted from the actual released v0.4.0 EXE ZIP.
"""
from pathlib import Path
import argparse, importlib.util, json, os, shutil, tempfile

ROOT=Path(__file__).resolve().parents[1]; TESTS=ROOT/'tests'
spec=importlib.util.spec_from_file_location('managed',TESTS/'qa-managed-test.py'); qa=importlib.util.module_from_spec(spec);spec.loader.exec_module(qa)
spec=importlib.util.spec_from_file_location('inplace',TESTS/'qa-inplace-test.py'); inplace=importlib.util.module_from_spec(spec);spec.loader.exec_module(inplace)
OLD={"0.4.0":"1bb1fbb6fed12171c7972e5e75525ddb7501648b9ef633fc361cf286b0655eff","0.4.1":"28eedf754863eb6d0a0b76f68a80c20943834b3c4b68c8e8019e6655de1a9adf"}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--dotnet',required=True,type=Path);p.add_argument('--stock',required=True,type=Path);p.add_argument('--old-payload',required=True,type=Path);p.add_argument('--new-payload',type=Path,default=ROOT/'payload');p.add_argument('--old-version',choices=OLD,default='0.4.0');args=p.parse_args()
    dotnet=args.dotnet.resolve();stock=args.stock.resolve();old=args.old_payload.resolve();new=args.new_payload.resolve()
    src_asar=stock/'resources/app.asar';src_exe=stock/'Яндекс Музыка.exe';sources=qa.tree_hashes(stock);old_source=qa.tree_hashes(old)
    meta=qa.probe.asar_metadata(src_asar);assert meta['name']=='YandexMusic';assert qa.probe.pe_metadata(src_exe)['fuse_wires'][0]['embedded_asar_integrity']=='1'
    with tempfile.TemporaryDirectory(prefix='ymuc-qa-update-real-') as name:
        tmp=Path(name);out=tmp/'managed';intermediate=tmp/'obj';home=tmp/'dotnet-home'
        os.environ.update(DOTNET_CLI_HOME=str(home),DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1',DOTNET_CLI_TELEMETRY_OPTOUT='1',DOTNET_GENERATE_ASPNET_CERTIFICATE='false')
        qa.run([dotnet,'build',TESTS/'qa-managed/QaPatcher.csproj','-p:BaseIntermediateOutputPath='+str(intermediate)+'/', '-p:UseSharedCompilation=false','-o',out,'--nologo','-v:q'])
        invoke=lambda *a,ok=True:qa.run([dotnet,out/'QaPatcher.dll',*a],ok)
        fixture=tmp/'Programs/YandexMusic';shutil.copytree(stock,fixture);asar=fixture/'resources/app.asar';exe=fixture/src_exe.name
        targets=(str(asar.relative_to(fixture)),str(exe.relative_to(fixture)));before=qa.tree_hashes(fixture)
        profile=tmp/'userhome/AppData/Roaming/YandexMusic';profile.mkdir(parents=True)
        (profile/'Cookies').write_bytes(b'synthetic cookie db');(profile/'Preferences').write_bytes(b'synthetic prefs');(profile/'ymuc').mkdir();(profile/'ymuc/settings.json').write_text('{"prefs":{"enabled":true,"allowExternalSources":false}}')
        profile_before=qa.tree_hashes(profile);os.environ.update(APPDATA=str(profile.parent),LOCALAPPDATA=str(tmp/'userhome/AppData/Local'),USERPROFILE=str(tmp/'userhome'),XDG_CONFIG_HOME=str(tmp/'userhome/.config'))
        print('Official fixture version:',meta['version'])
        assert invoke('ToggleStatus',asar,exe)=='ready-protected'
        assert invoke('Enable',asar,exe,old,'true')=='enabled'
        assert invoke('TogglePayloadFingerprint',asar,exe)==OLD[args.old_version]
        assert invoke('TogglePayloadMatches',asar,exe,old)=='True'
        old_installed=inplace.assert_only_targets_changed(fixture,before,targets)
        inplace.original_backup_paths(fixture,before,old_installed,targets)
        print('PASS actual released v'+args.old_version+' resources recognized by exact packed fingerprint')
        # Freeze target bytes locally, identify them in logs. Source repo remains untouched.
        frozen=tmp/'target-payload';shutil.copytree(new,frozen);target_hashes=qa.tree_hashes(frozen)
        assert qa.tree_hashes(new)==target_hashes,'new source changed during snapshot'
        assert invoke('ToggleUpdateAvailable',asar,exe,frozen)=='True'
        invoke('Update',asar,exe,frozen,'false',ok=False);assert qa.tree_hashes(fixture)==old_installed
        assert qa.tree_hashes(profile)==profile_before
        print('PASS protected update without signature consent refused; old installation exact')
        assert invoke('Update',asar,exe,frozen,'true')=='enabled'
        assert invoke('ToggleStatus',asar,exe)=='enabled'
        assert invoke('TogglePayloadMatches',asar,exe,frozen)=='True'
        assert invoke('TogglePayloadMatches',asar,exe,old)=='False'
        assert invoke('ToggleUpdateAvailable',asar,exe,frozen)=='False'
        new_installed=inplace.assert_only_targets_changed(fixture,before,targets)
        inplace.original_backup_paths(fixture,before,new_installed,targets)
        qa.independent_archive_preservation(src_asar,asar)
        qa.inspect_mutation(src_exe,exe,meta['header_sha256'],qa.probe.asar_metadata(asar)['header_sha256'])
        for path in target_hashes:
            assert inplace.asar_entry(asar,'ymuc/'+Path(path).as_posix())==(frozen/path).read_bytes(),path
        installed=invoke('TogglePayloadFingerprint',asar,exe)
        assert qa.tree_hashes(profile)==profile_before
        print('PASS actual upgrade v'+args.old_version+' -> current: every payload byte verified, fingerprint '+installed+'; exact original backups, PE digest-only change, profile unchanged')
        assert invoke('Disable',asar,exe)=='ready-protected' and invoke('ToggleStatus',asar,exe)=='ready-protected'
        assert qa.tree_hashes(fixture)==before and qa.tree_hashes(profile)==profile_before
        assert qa.tree_hashes(stock)==sources and qa.tree_hashes(old)==old_source
        print('PASS disable after upgrade restores full official 5.130.1 tree byte-for-byte; source and profile unchanged; no Windows launch attempted')

if __name__=='__main__':main()
