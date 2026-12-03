#!/usr/bin/env python3
"""Verify exact released v0.4.0 recognition and one-click transaction upgrade.
Run against synthetic app installations only, with the read-only prior release payload
extracted from its installer resource using the QA resource probe.
"""
from pathlib import Path
import argparse, importlib.util, os, shutil, tempfile

ROOT=Path(__file__).resolve().parents[1]
TESTS=ROOT/'tests'
spec=importlib.util.spec_from_file_location('managed',TESTS/'qa-managed-test.py')
managed=importlib.util.module_from_spec(spec);spec.loader.exec_module(managed)
run=managed.run; hashes=managed.tree_hashes
OLD='1bb1fbb6fed12171c7972e5e75525ddb7501648b9ef633fc361cf286b0655eff'
OLD041='28eedf754863eb6d0a0b76f68a80c20943834b3c4b68c8e8019e6655de1a9adf'


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--dotnet',default=str(ROOT.parent/'.build-tools/dotnet/dotnet'));p.add_argument('--old-payload',type=Path,required=True);p.add_argument('--old-payload-041',type=Path);args=p.parse_args()
    dotnet=Path(args.dotnet).resolve();old=args.old_payload.resolve()
    with tempfile.TemporaryDirectory(prefix='ymuc-update-test-') as name:
        tmp=Path(name);out=tmp/'managed'
        os.environ.update(DOTNET_CLI_HOME=str(tmp/'dotnet-home'),DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1',DOTNET_CLI_TELEMETRY_OPTOUT='1')
        run([dotnet,'build',TESTS/'qa-managed/QaPatcher.csproj','-p:BaseIntermediateOutputPath='+str(tmp/'obj')+'/', '-p:UseSharedCompilation=false','-o',out,'--nologo','-v:q'])
        invoke=lambda *a,ok=True:run([dotnet,out/'QaPatcher.dll',*a],ok)
        fresh=tmp/'current-payload';shutil.copytree(old,fresh);(fresh/'loader.cjs').write_bytes((fresh/'loader.cjs').read_bytes()+b'\n// updated fixture\n')
        unrelated=tmp/'unrelated-payload';unrelated.mkdir();(unrelated/'loader.cjs').write_text('module.exports.install=function(){}')
        def fixture(name,protected=False):
            d=tmp/name;(d/'resources').mkdir(parents=True);a=d/'resources/app.asar';e=d/'YandexMusic.exe'
            run(['node',TESTS/'patcher-fixture.cjs','fixture',a,'commonjs',e,str(protected).lower(),str(protected).lower()]);(d/'profile').mkdir();(d/'profile/keep.txt').write_text('profile intact')
            return d,a,e
        d,a,e=fixture('unrelated');baseline=hashes(d)
        assert invoke('TogglePayloadMatches',a,e,unrelated)=='False'
        assert invoke('Enable',a,e,unrelated,'false')=='enabled'
        assert invoke('TogglePayloadMatches',a,e,unrelated)=='True'
        assert invoke('TogglePayloadMatches',a,e,fresh)=='False'
        assert invoke('ToggleUpdateAvailable',a,e,fresh)=='False'
        enabled=hashes(d);invoke('Update',a,e,fresh,'true',ok=False);assert hashes(d)==enabled
        assert invoke('Disable',a,e)=='ready';assert hashes(d)==baseline
        for name,protected,legacy in [('protected',True,False),('unprotected',False,False),('legacy',False,True)]:
            d,a,e=fixture(name,protected);baseline=hashes(d)
            if legacy:assert invoke('Patch',a,e,old)=='patched'
            else:assert invoke('Enable',a,e,old,str(protected).lower())=='enabled'
            assert invoke('TogglePayloadFingerprint',a,e)==OLD
            assert invoke('TogglePayloadMatches',a,e,old)=='True'
            assert invoke('ToggleUpdateAvailable',a,e,old)=='False'
            assert invoke('ToggleUpdateAvailable',a,e,fresh)=='True'
            if protected:
                enabled=hashes(d);invoke('Update',a,e,fresh,'false',ok=False);assert hashes(d)==enabled
            assert invoke('Update',a,e,fresh,str(protected).lower())=='enabled'
            assert invoke('TogglePayloadMatches',a,e,fresh)=='True'
            assert invoke('ToggleUpdateAvailable',a,e,old)=='False'
            assert invoke('Disable',a,e)==('ready-protected' if protected else 'ready');assert hashes(d)==baseline
        if args.old_payload_041:
            old041=args.old_payload_041.resolve()
            for protected in (False,True):
                d,a,e=fixture('prior041-'+str(protected),protected);baseline=hashes(d)
                assert invoke('Enable',a,e,old041,str(protected).lower())=='enabled'
                assert invoke('TogglePayloadFingerprint',a,e)==OLD041
                assert invoke('TogglePayloadMatches',a,e,old041)=='True'
                assert invoke('ToggleUpdateAvailable',a,e,old041)=='False'
                assert invoke('ToggleUpdateAvailable',a,e,old)=='False', 'downgrade refusal'
                enabled=hashes(d);invoke('Update',a,e,old,'true',ok=False);assert hashes(d)==enabled
                assert invoke('ToggleUpdateAvailable',a,e,fresh)=='True'
                if protected:invoke('Update',a,e,fresh,'false',ok=False);assert hashes(d)==enabled
                assert invoke('Update',a,e,fresh,str(protected).lower())=='enabled'
                assert invoke('TogglePayloadMatches',a,e,fresh)=='True'
                assert invoke('ToggleUpdateAvailable',a,e,old041)=='False'
                assert invoke('Disable',a,e)==('ready-protected' if protected else 'ready');assert hashes(d)==baseline
        d,a,e=fixture('damaged',True);assert invoke('Enable',a,e,old,'true')=='enabled'
        with a.open('ab') as f:f.write(b'foreign update')
        damaged=hashes(d)
        assert invoke('ToggleUpdateAvailable',a,e,fresh)=='False';assert invoke('TogglePayloadMatches',a,e,old)=='False'
        invoke('Update',a,e,fresh,'true',ok=False);assert hashes(d)==damaged
        d,a,e=fixture('invalid-target',True);assert invoke('Enable',a,e,old,'true')=='enabled';enabled=hashes(d)
        (fresh/'empty').mkdir();assert invoke('ToggleUpdateAvailable',a,e,fresh)=='False'
        invoke('Update',a,e,fresh,'true',ok=False);assert hashes(d)==enabled
        print(f'{8 if args.old_payload_041 else 6} exact-payload upgrade scenarios passed (protected, unprotected, legacy, unknown, tamper, invalid target, prior-version downgrade refusal).')
if __name__=='__main__':main()
