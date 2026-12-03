"""Verify the distributed setup is an actual managed Windows GUI assembly, not a script wrapper."""
import pathlib, struct, tempfile, subprocess, sys, os, unittest, io, zipfile, hashlib
ROOT = pathlib.Path(__file__).resolve().parents[1]

def verify_pe(b):
    def u16(o): return struct.unpack_from('<H', b, o)[0]
    def u32(o): return struct.unpack_from('<I', b, o)[0]
    assert b[:2] == b'MZ'
    pe = u32(0x3c)
    assert b[pe:pe+4] == b'PE\0\0'
    assert u16(pe+4) == 0x8664, 'expected AMD64'
    opt = pe+24
    assert u16(opt) == 0x20b, 'expected PE32+'
    assert u16(opt+68) == 2, 'expected Windows GUI subsystem'
    assert u16(opt+70) & 0x100, 'expected NX compatibility'
    assert u32(opt+108) >= 15
    rva = u32(opt+112+14*8)
    size = u32(opt+116+14*8)
    assert rva and size >= 72, 'missing CLR header'
    section = opt + u16(pe+20)
    def offset(rva):
        for i in range(u16(pe+6)):
            h = section+i*40
            vs, va, rs, rp=struct.unpack_from('<IIII',b,h+8)
            if va<=rva<va+min(vs,rs): return rp+rva-va
        raise AssertionError('RVA outside section')
    clr=offset(rva)
    assert u32(clr)>=72
    metadata=offset(u32(clr+8))
    assert b[metadata:metadata+4]==b'BSJB', 'missing ECMA-335 metadata'
    assert u32(clr+20)>>24==6, 'managed method entry point missing'
    assert b'System.Windows.Forms' in b
    assert b'YmucSetup' in b
    assert b'AsarPatcher' in b
    assert b'ToggleStatus' in b, 'one-button direct patch API absent'
    assert b'Enable' in b and b'Disable' in b, 'reversible toggle absent'
    assert b'powershell.exe' not in b.lower()
    assert 'powershell.exe'.encode('utf-16le') not in b.lower()

def verify_embedded_pack(b):
    """The actual CLR resource directory must contain the complete payload, not a trailing ZIP."""
    u16=lambda i:struct.unpack_from('<H',b,i)[0]
    u32=lambda i:struct.unpack_from('<I',b,i)[0]
    pe=u32(0x3c);opt=pe+24;sec=opt+u16(pe+20)
    def off(addr):
        for i in range(u16(pe+6)):
            h=sec+40*i
            virtual,va,raw,rp=struct.unpack_from('<4I',b,h+8)
            if va<=addr<va+min(virtual,raw):return rp+addr-va
        raise AssertionError('RVA outside file')
    clr=off(u32(opt+112+14*8)); rva,length=struct.unpack_from('<II',b,clr+24)
    assert rva and length>4,'No embedded payload in CLR resource directory'
    assert b'Ymuc.EmbeddedPayload.zip' in b,'Named payload resource missing'
    resource=off(rva); size=u32(resource)
    assert 4+size<=length,'Embedded resource truncated'
    pack=b[resource+4:resource+4+size]
    expected={p.relative_to(ROOT).as_posix():p.read_bytes() for p in (ROOT/'payload').rglob('*') if p.is_file()}
    for name in ('ymuc-desktop.js','ymuc-desktop.css'):
        p=ROOT/'addon'/name;expected[p.relative_to(ROOT).as_posix()]=p.read_bytes()
    with zipfile.ZipFile(io.BytesIO(pack)) as z:
        assert z.testzip() is None
        assert sorted(z.namelist())==sorted([*expected,'manifest.sha256']),'missing or extra files in single EXE'
        manifest=''.join(f'{hashlib.sha256(data).hexdigest()}  {len(data)}  {name}\n' for name,data in sorted(expected.items()))
        assert z.read('manifest.sha256').decode()==manifest
        for name,data in expected.items():assert z.read(name)==data,name
    # The Win32 resources contain an icon group (RT_GROUP_ICON=14).
    res=off(u32(opt+112+2*8));nn,ni=struct.unpack_from('<HH',b,res+12)
    ids=[u32(res+16+8*i) for i in range(nn,nn+ni)]
    assert 14 in ids,'Custom Windows icon missing'


class LauncherTest(unittest.TestCase):
    def test_distributed_managed_setup(self):
        b=(ROOT/'YandexMusic-UnCensored-Setup.exe').read_bytes()
        verify_pe(b)
        verify_embedded_pack(b)
    @unittest.skipUnless(os.environ.get('YMUC_DOTNET') and os.environ.get('YMUC_NET48_REFS'), 'set YMUC_DOTNET and YMUC_NET48_REFS to check reproducible compilation')
    def test_rebuild_managed_setup(self):
        with tempfile.TemporaryDirectory() as d:
            dest=pathlib.Path(d)/'setup.exe'
            subprocess.run([sys.executable,str(ROOT/'launcher/build.py'),str(dest)],check=True)
            verify_pe(dest.read_bytes())
            verify_embedded_pack(dest.read_bytes())
            self.assertEqual(dest.read_bytes(),(ROOT/'YandexMusic-UnCensored-Setup.exe').read_bytes())
if __name__=='__main__': unittest.main()
