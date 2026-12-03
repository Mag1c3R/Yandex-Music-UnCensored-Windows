#!/usr/bin/env python3
"""Independent, read-only verification of the shipped single-file installer.

Uses System.Reflection.Metadata to inspect CLI resources without loading/executing
Setup.exe, then checks the exact ZIP inventory, manifest and every source byte.
Requires .NET SDK 8 (used only by QA, not by the installed application).
"""
import argparse
import hashlib
import io
import pathlib
import re
import shutil
import stat
import struct
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape
import subprocess
import tempfile
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
RESOURCE = 'Ymuc.EmbeddedPayload.zip'

# This program parses the PE/metadata only. No Assembly.Load or execution of the installer.
PROBE = r'''
using System;
using System.IO;
using System.Linq;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using YmucSetup;

using var stream = File.OpenRead(args[0]);
using var pe = new PEReader(stream);
if (!pe.HasMetadata || pe.PEHeaders.CorHeader == null || pe.PEHeaders.PEHeader == null ||
    pe.PEHeaders.CoffHeader.Machine != Machine.Amd64 || pe.PEHeaders.PEHeader.Subsystem != Subsystem.WindowsGui)
    throw new Exception("Expected AMD64 managed Windows GUI assembly");
var md = pe.GetMetadataReader();
var refs = md.AssemblyReferences.Select(h => md.GetString(md.GetAssemblyReference(h).Name)).ToArray();
if (!refs.Contains("System.Windows.Forms")) throw new Exception("WinForms reference missing");
var resource = md.ManifestResources.Select(h => md.GetManifestResource(h))
    .Single(r => md.GetString(r.Name) == args[2]);
if (!resource.Implementation.IsNil) throw new Exception("Resource is linked, not embedded");
var directory = pe.PEHeaders.CorHeader.ResourcesDirectory;
if (resource.Offset < 0 || resource.Offset > directory.Size - 4) throw new Exception("Invalid resource offset");
var reader = pe.GetSectionData(directory.RelativeVirtualAddress).GetReader((int)resource.Offset, directory.Size-(int)resource.Offset);
int size = reader.ReadInt32();
if (size <= 0 || size > reader.RemainingBytes) throw new Exception("Invalid resource size");
File.WriteAllBytes(args[1], reader.ReadBytes(size));
Console.WriteLine($"PASS managed resource {args[2]}: {size} bytes, embedded in AMD64 WinForms GUI PE");
// Independently exercise the identical production extractor source on the actual
// resource, against a disposable directory. No Windows GUI or EXE execution.
string extractedRoot;
using (var zip = File.OpenRead(args[1]))
using (var payload = EmbeddedPayload.OpenFromStream(zip, args[3])) {
    extractedRoot = payload.Root;
    if (!File.Exists(Path.Combine(extractedRoot, "payload", "loader.cjs")) ||
        !File.Exists(Path.Combine(extractedRoot, "addon", "ymuc-desktop.js")))
        throw new Exception("Production extraction did not materialize required inputs");
}
if (Directory.Exists(extractedRoot)) throw new Exception("Production extraction did not clean up");
Console.WriteLine("PASS production extractor accepts real embedded ZIP and cleans its temporary root");
'''


def embedded_zip(dotnet, exe):
    with tempfile.TemporaryDirectory(prefix='ymuc-qa-resource-') as name:
        temp = pathlib.Path(name)
        (temp / 'Program.cs').write_text(PROBE, encoding='utf-8')
        extractor = escape(str(ROOT / 'setup/EmbeddedPayload.cs'))
        (temp / 'Probe.csproj').write_text(f'''<Project Sdk="Microsoft.NET.Sdk">
<PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework></PropertyGroup>
<ItemGroup><Compile Include="{extractor}" Link="EmbeddedPayload.cs"/></ItemGroup>
</Project>''', encoding='utf-8')
        (temp / 'NuGet.Config').write_text('<configuration><packageSources><clear/></packageSources></configuration>', encoding='utf-8')
        subprocess.run([dotnet, 'build', str(temp / 'Probe.csproj'), '--configfile', str(temp / 'NuGet.Config'), '-c', 'Release', '-o', str(temp / 'compiled')], check=True, stdout=subprocess.DEVNULL)
        out = temp / 'resource.zip'
        subprocess.run([dotnet, str(temp / 'compiled/Probe.dll'), str(exe), str(out), RESOURCE, str(temp)], check=True)
        return out.read_bytes()


def verify_native_resources(exe):
    """Independently verify app's native icon group and asInvoker manifest."""
    data = exe.read_bytes()
    u16 = lambda at: struct.unpack_from('<H', data, at)[0]
    u32 = lambda at: struct.unpack_from('<I', data, at)[0]
    pe = u32(60)
    assert data[:2] == b'MZ' and data[pe:pe+4] == b'PE\x00\x00'
    opt = pe + 24
    assert u16(opt) == 0x20b
    sec = opt + u16(pe+20)
    sections = []
    for i in range(u16(pe+6)):
        _, va, size, offset = struct.unpack_from('<4I', data, sec+i*40+8)
        sections.append((va, size, offset))
    def file_offset(rva, length):
        matches = [offset+rva-va for va, size, offset in sections if va <= rva < va+size and rva+length <= va+size]
        assert len(matches) == 1 and matches[0]+length <= len(data)
        return matches[0]
    rva, size = struct.unpack_from('<II', data, opt+112+2*8)
    base = file_offset(rva, size)
    def read_at(relative, length):
        assert 0 <= relative <= size - length
        return base+relative
    leaves = {}
    def walk(relative, path):
        assert len(path) <= 3
        directory = read_at(relative, 16)
        count = u16(directory+12)+u16(directory+14)
        assert count <= 1000
        for i in range(count):
            at = read_at(relative+16+i*8, 8)
            name, child = struct.unpack_from('<II', data, at)
            if name & 0x80000000:
                p = name & 0x7fffffff
                n = u16(read_at(p, 2))
                o = read_at(p+2, n*2)
                name = data[o:o+n*2].decode('utf-16le')
            key = path+(name,)
            if child & 0x80000000:
                walk(child & 0x7fffffff, key)
            else:
                loc, length = struct.unpack_from('<II', data, read_at(child, 16))
                offset = file_offset(loc, length)
                assert key not in leaves
                leaves[key] = data[offset:offset+length]
    walk(0, ())
    assert any(path[0] == 16 for path in leaves), 'version resource missing'
    manifests = [body for path, body in leaves.items() if path[0] == 24]
    assert len(manifests) == 1, 'native application manifest missing'
    xml = ET.fromstring(manifests[0].rstrip(b'\x00'))
    requests = [tag for tag in xml.iter() if tag.tag.split('}')[-1] == 'requestedExecutionLevel']
    assert len(requests) == 1 and requests[0].attrib == {'level':'asInvoker','uiAccess':'false'}, 'unexpected privileges'
    groups = [body for path, body in leaves.items() if path[0] == 14]
    assert len(groups) == 1, 'application icon group missing'
    group = groups[0]
    reserved, icon, count = struct.unpack_from('<HHH', group)
    assert reserved == 0 and icon == 1 and count >= 5 and len(group) == count*14+6
    sizes = set()
    for i in range(count):
        w, h, _, _, _, _, expected_size, rid = struct.unpack_from('<BBBBHHIH', group, 6+i*14)
        icons = [body for path, body in leaves.items() if path[0] == 3 and path[1] == rid]
        assert len(icons) == 1 and len(icons[0]) == expected_size
        assert (w or 256) == (h or 256)
        sizes.add(w or 256)
    assert {16,32,48,256} <= sizes, 'missing common Windows icon sizes'
    print(f'PASS native resource tree: asInvoker manifest, version metadata, {len(sizes)} icon sizes {sorted(sizes)}')


def verify_zip(body):
    expected = {p.relative_to(ROOT).as_posix(): p for p in (ROOT / 'payload').rglob('*') if p.is_file()}
    for path in ('addon/ymuc-desktop.js', 'addon/ymuc-desktop.css'):
        expected[path] = ROOT / path
    assert 'payload/loader.cjs' in expected and 'payload/preload.cjs' in expected and 'payload/copy-runtime.cjs' in expected
    assert not any(p.is_symlink() for p in expected.values()), 'source symlink unexpected'
    with zipfile.ZipFile(io.BytesIO(body), 'r') as z:
        entries = z.infolist()
        paths = [e.filename for e in entries]
        if set(paths) != set(expected) | {'manifest.sha256'}:
            raise AssertionError(f'ZIP inventory mismatch; missing={set(expected)-set(paths)}, extra={set(paths)-set(expected)-{"manifest.sha256"}}')
        assert len(paths) == len(set(p.lower() for p in paths)), 'duplicate/case-collision ZIP entries'
        for entry in entries:
            mode = (entry.external_attr >> 16) & 0xFFFF
            assert not entry.is_dir() and not stat.S_ISLNK(mode), f'non-file ZIP member: {entry.filename}'
            assert not (entry.flag_bits & 1), f'encrypted member: {entry.filename}'
        manifest = z.read('manifest.sha256').decode('ascii')
        assert manifest.endswith('\n') and '\r' not in manifest
        lines = manifest.splitlines()
        inventory = {}
        for line in lines:
            m = re.fullmatch(r'([0-9a-f]{64})  (\d+)  ([a-zA-Z0-9_.\-/]+)', line)
            assert m, f'malformed manifest line {line!r}'
            digest, size, path = m.groups()
            assert path not in inventory
            assert path in expected
            inventory[path] = (digest, int(size))
        assert list(inventory) == sorted(expected), 'manifest must be sorted by path and complete'
        total = 0
        for path, src in sorted(expected.items()):
            data = src.read_bytes()
            info = z.getinfo(path)
            assert (hashlib.sha256(data).hexdigest(), len(data)) == inventory[path], f'manifest mismatch: {path}'
            assert info.file_size == len(data), f'ZIP entry size mismatch: {path}'
            assert z.read(path) == data, f'ZIP data mismatch: {path}'
            total += len(data)
        print(f'PASS embedded ZIP inventory: {len(expected)} exact payload/addon files, {total} uncompressed bytes, all manifest SHA-256 verified')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--dotnet', default=shutil.which('dotnet'))
    p.add_argument('--exe', type=pathlib.Path, default=ROOT / 'YandexMusic-UnCensored-Setup.exe')
    args = p.parse_args()
    if not args.dotnet:
        p.error('supply --dotnet pointing at a .NET 8 SDK')
    verify_zip(embedded_zip(str(pathlib.Path(args.dotnet).resolve()), args.exe.resolve()))
    verify_native_resources(args.exe.resolve())

if __name__ == '__main__':
    main()
