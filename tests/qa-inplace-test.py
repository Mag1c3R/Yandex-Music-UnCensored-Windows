#!/usr/bin/env python3
"""Independent exact-source protected in-place ASAR transaction QA.

Uses .NET 8 on Linux, a test-only JSON codec shim, and disposable copies of
legally obtained official stock files. Does not launch Windows or modify the
stock input directory. Verifies consent, byte-local PE patch, rollback,
interrupted enable/disable, tamper refusal and unrelated/profile preservation.
Adds no production test hook and requires no third-party package.
"""
from pathlib import Path
import argparse
import importlib.util
import json
import os
import shutil
import struct
import tempfile

ROOT = Path(__file__).resolve().parents[1]
TESTS = ROOT / 'tests'
spec = importlib.util.spec_from_file_location('managed_qa', TESTS / 'qa-managed-test.py')
qa = importlib.util.module_from_spec(spec); spec.loader.exec_module(qa)


def asar_entry(archive, name):
    with archive.open('rb') as f:
        _, header_size, _, json_size = struct.unpack('<4I', f.read(16))
        root = json.loads(f.read(json_size))
        node = root
        for segment in name.split('/'):
            node = node['files'][segment]
        f.seek(8 + header_size + int(node['offset']))
        return f.read(node['size'])


def original_backup_paths(root, before, after, targets):
    additions = set(after) - set(before)
    backups = {}
    for key in targets:
        matches = [relative for relative in additions if after[relative] == before[key]]
        assert len(matches) == 1, f'exact backup missing/ambiguous for {key}: {matches}'
        backups[key] = root / matches[0]
    for relative in additions - {str(p.relative_to(root)) for p in backups.values()}:
        assert (root / relative).stat().st_size < 65536, f'unexpected full copy or staged data: {relative}'
    return backups


def assert_only_targets_changed(root, before, targets):
    after = qa.tree_hashes(root)
    assert set(before) <= set(after), 'original unrelated file was removed'
    changed = {key for key, digest in before.items() if after[key] != digest}
    assert changed == set(targets), f'unexpected mutation set: {changed}'
    return after


def append_and_refuse(path, fixture, operation, status=None):
    """Append unknown bytes, ensure no attempted restoration or deletion, undo only our bytes."""
    size = path.stat().st_size
    with path.open('ab') as stream:
        stream.write(b'\x00 QA unknown external mutation\x00')
    tampered = qa.tree_hashes(fixture)
    try:
        if status is not None:
            state = status()
            assert state not in ('ready', 'ready-protected', 'enabled'), f'tamper reported as trusted state {state}'
        operation()
        assert qa.tree_hashes(fixture) == tampered, 'refusal modified unknown file / journal / backup'
    finally:
        with path.open('r+b') as stream:
            stream.truncate(size)


def run_tests(dotnet, cli, tmp, stock, smoke=False):
    # The source tree consists of exact extracted vendor bytes, never mutated.
    source_exe = stock / 'Яндекс Музыка.exe'
    source_asar = stock / 'resources/app.asar'
    source_hashes = qa.tree_hashes(stock)
    original_asar_meta = qa.probe.asar_metadata(source_asar)
    original_exe_meta = qa.probe.pe_metadata(source_exe)
    assert original_asar_meta['name'] == 'YandexMusic'
    assert original_exe_meta['fuse_wires'][0]['embedded_asar_integrity'] == '1'
    assert original_exe_meta['has_authenticode_certificate_table']
    assert original_exe_meta['integrity_resources'][0]['json'][0]['value'].lower() == original_asar_meta['header_sha256']

    # Complete temporary runtime installation, including its non-target files.
    fixture = tmp / 'Programs' / 'YandexMusic'
    shutil.copytree(stock, fixture)
    asar = fixture / 'resources/app.asar'
    exe = fixture / source_exe.name
    (fixture / 'unrelated.user-file').write_bytes(b'local unrelated file')
    targets = (str(asar.relative_to(fixture)), str(exe.relative_to(fixture)))
    before = qa.tree_hashes(fixture)
    # Model normal per-user profile outside the installation. These are synthetic,
    # not copied from a real account: verify no profile file is accessed/altered.
    userhome = tmp / 'userhome'
    roam = userhome / 'AppData/Roaming'; local = userhome / 'AppData/Local'
    for base in (roam, local, userhome / '.config'):
        profile = base / 'YandexMusic'
        profile.mkdir(parents=True)
        (profile / 'Cookies').write_bytes(b'fake-cookie-db-do-not-touch')
        (profile / 'Preferences').write_bytes(b'fake-user-preferences-do-not-touch')
        nested = profile / 'Local Storage'; nested.mkdir(); (nested / 'fixture').write_bytes(b'fake-local-storage')
    profile_before = qa.tree_hashes(userhome)
    os.environ.update(APPDATA=str(roam),LOCALAPPDATA=str(local),USERPROFILE=str(userhome),XDG_CONFIG_HOME=str(userhome/'.config'))
    invoke = lambda *a, ok=True: qa.run([dotnet, cli, *a], ok)
    print('Official fixture version:', original_asar_meta['version'])

    # Public API wrappers. Test code deliberately never mutates stock paths.
    # Keep these names in sync with the production transaction surface.
    status = lambda: invoke('ToggleStatus', asar, exe)
    enable = lambda consent=True, ok=True: invoke('Enable', asar, exe, ROOT/'payload', str(consent).lower(), ok=ok)
    disable = lambda ok=True: invoke('Disable', asar, exe, ok=ok)
    recover = disable  # mixed-state Disable is the explicit recovery operation

    assert status() == 'ready-protected'
    enable(False, ok=False)
    assert qa.tree_hashes(fixture) == before
    assert qa.tree_hashes(userhome) == profile_before
    print('PASS explicit consent required; no-consent refusal changes nothing')

    def verify_enabled():
        assert enable() == 'enabled'
        assert status() == 'enabled'
        after = assert_only_targets_changed(fixture, before, targets)
        backups = original_backup_paths(fixture, before, after, targets)
        qa.independent_archive_preservation(source_asar, asar)
        qa.inspect_mutation(source_exe, exe, original_asar_meta['header_sha256'], qa.probe.asar_metadata(asar)['header_sha256'])
        pkg = json.loads(asar_entry(asar, 'package.json'))
        bootstrap = asar_entry(asar, pkg['main'])
        assert b'loader.cjs' in bootstrap and b'copyMode: true' not in bootstrap
        assert qa.tree_hashes(userhome) == profile_before
        return backups, after

    backups, enabled_hashes = verify_enabled()
    print('PASS original-path enable: only ASAR and exact PE digest bytes change; fuses and certificate bytes retained; backups exact; unrelated/profile files untouched')

    # A newly appeared external integrity/signature sidecar cannot be assumed
    # to belong to the old transaction. Do not write to the original pair.
    sidecar = Path(str(asar) + '.sig')
    sidecar.write_bytes(b'unknown externally supplied signature fixture')
    sidecar_state = qa.tree_hashes(fixture)
    try:
        assert status() not in ('enabled', 'ready', 'ready-protected')
        disable(ok=False)
        assert qa.tree_hashes(fixture) == sidecar_state
    finally:
        sidecar.unlink()
    print('PASS unknown newly appeared external integrity sidecar refused, preserved byte-for-byte')
    if smoke:
        assert disable() == 'ready-protected' and status() == 'ready-protected'
        assert qa.tree_hashes(fixture) == before
        assert qa.tree_hashes(userhome) == profile_before
        assert qa.tree_hashes(stock) == source_hashes
        print('PASS final-source smoke: exact original installation and profile restored, vendor source unchanged; no Windows launch attempted')
        return

    append_and_refuse(asar, fixture, lambda: disable(ok=False), status)
    assert qa.tree_hashes(fixture) == enabled_hashes
    append_and_refuse(exe, fixture, lambda: disable(ok=False), status)
    assert qa.tree_hashes(fixture) == enabled_hashes
    append_and_refuse(backups[targets[0]], fixture, lambda: disable(ok=False), status)
    assert qa.tree_hashes(fixture) == enabled_hashes
    append_and_refuse(backups[targets[1]], fixture, lambda: disable(ok=False), status)
    assert qa.tree_hashes(fixture) == enabled_hashes
    # Journal integrity and stage ownership are part of the safety boundary.
    journal = Path(str(asar) + '.ymuc-toggle.json')
    info = json.loads(journal.read_text(encoding='utf-8-sig'))
    assert info['format'] == 1 and info['product'] == 'ymuc-desktop-toggle'
    assert info['exe'] == exe.name and info['protected'] is True
    assert info['asarOriginal'] == before[targets[0]] and info['exeOriginal'] == before[targets[1]]
    assert info['asarPatched'] == enabled_hashes[targets[0]] and info['exePatched'] == enabled_hashes[targets[1]]
    append_and_refuse(journal, fixture, lambda: disable(ok=False), status)
    assert qa.tree_hashes(fixture) == enabled_hashes
    for live in (asar, exe):
        unknown = Path(str(live) + '.ymuc-toggle.displaced-' + info['id'])
        assert not unknown.exists()
        unknown.write_bytes(b'unknown staged external file')
        unknown_state = qa.tree_hashes(fixture)
        try:
            disable(ok=False)
            assert qa.tree_hashes(fixture) == unknown_state
        finally:
            unknown.unlink()
    print('PASS changed ASAR, EXE, either backup, corrupt journal, and unknown displaced artifacts refused without changing any bytes')

    assert disable() == 'ready-protected'
    assert status() == 'ready-protected'
    assert qa.tree_hashes(fixture) == before
    assert qa.tree_hashes(userhome) == profile_before
    print('PASS normal disable: exact full original tree restored, transaction artifacts removed')

    # A two-file transaction cannot be atomically switched as a unit. Model
    # both known mixed states by restoring only one of the recorded originals,
    # keeping journal and backups exactly as on disk after enable. Recovery
    # must restore the verified original pair, not overwrite unknown data.
    for restored in (asar, exe):
        verify_enabled()
        relative = str(restored.relative_to(fixture))
        shutil.copyfile(stock / relative, restored)
        state = status()
        assert state == 'recovery', f'mixed pair not recognized as recovery state: {state}'
        other = exe if restored == asar else asar
        append_and_refuse(other, fixture, lambda: recover(ok=False), status)
        assert recover() == 'ready-protected'
        assert status() == 'ready-protected'
        assert qa.tree_hashes(fixture) == before
        assert qa.tree_hashes(userhome) == profile_before
        print(f'PASS mixed-state interruption ({restored.name} original): unknown state refused; known original pair recovered byte-for-byte')

    assert qa.tree_hashes(stock) == source_hashes, 'vendor source modified'
    print('PASS original extracted vendor data remained byte-identical across all tests; no Windows launch attempted')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dotnet', default=shutil.which('dotnet'))
    parser.add_argument('--stock', type=Path, required=True)
    parser.add_argument('--smoke', action='store_true', help='one actual enable/sidecar/disable cycle')
    args = parser.parse_args()
    if not args.dotnet:
        parser.error('Pass .NET 8 SDK executable via --dotnet')
    dotnet = Path(args.dotnet).resolve(); stock = args.stock.resolve()
    with tempfile.TemporaryDirectory(prefix='ymuc-qa-inplace-') as name:
        tmp = Path(name); out = tmp/'managed'; intermediate = tmp/'obj'; home = tmp/'dotnet-home'
        os.environ.update(DOTNET_CLI_HOME=str(home),DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1',DOTNET_CLI_TELEMETRY_OPTOUT='1',DOTNET_GENERATE_ASPNET_CERTIFICATE='false')
        qa.run([dotnet,'build',TESTS/'qa-managed/QaPatcher.csproj','-p:BaseIntermediateOutputPath='+str(intermediate)+'/', '-p:UseSharedCompilation=false','-o',out,'--nologo','-v:q'])
        run_tests(dotnet, out/'QaPatcher.dll', tmp, stock, args.smoke)

if __name__ == '__main__':
    main()
