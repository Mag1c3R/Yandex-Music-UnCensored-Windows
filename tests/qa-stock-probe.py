#!/usr/bin/env python3
"""Read-only metadata check of an official published Windows Electron distribution.
Usage: python qa-stock-probe.py /path/to/installed-directory
Reports package/version, executable names, Electron fuse and PE Integrity resource,
checks packaged ASAR header hash. Does not launch or write executable/archive.
"""
from pathlib import Path
import hashlib, json, mmap, re, struct, sys
SENTINEL=b'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX'

def sha(data): return hashlib.sha256(data).hexdigest()
def u16(data,p): return struct.unpack_from('<H',data,p)[0]
def u32(data,p): return struct.unpack_from('<I',data,p)[0]

def asar_metadata(file):
    with file.open('rb') as f:
        a,head,pad,n=struct.unpack('<4I',f.read(16))
        if a!=4 or head>128*1024*1024 or head!=8+((n+3)&~3) or pad!=head-4:
            raise ValueError('unsupported ASAR pickle')
        raw=f.read(n); obj=json.loads(raw); node=obj['files']['package.json']
        if node.get('unpacked') or 'offset' not in node: raise ValueError('package entry not packed')
        f.seek(8+head+int(node['offset'])); b=f.read(node['size']); pkg=json.loads(b.decode('utf-8-sig'))
        return {'size':file.stat().st_size,'header_sha256':sha(raw),'package_sha256':sha(b),'name':pkg['name'],'version':pkg.get('version'),'main':pkg.get('main'),'type':pkg.get('type'),'electron':pkg.get('dependencies',{}).get('electron',pkg.get('devDependencies',{}).get('electron')),'file_integrity':node.get('integrity',{}).get('algorithm')}

def compatibility_identifiers(file):
    # Count only known adapter tokens; never copy proprietary JS source.
    tokens=('webpackChunk_N_E','getFileInfo','getFileInfoBatch','get-file-info','resources/v2/file-info',
            'PLAYERBAR_DESKTOP_COVER_CONTAINER','FullscreenPlayerDesktopPoster_cover__',
            'FULLSCREEN_PLAYER_MODAL','VibePage_albumCover','VibePage_vibeAnimation','music-application://desktop')
    counts={token:0 for token in tokens}
    with file.open('rb') as f, mmap.mmap(f.fileno(),0,access=mmap.ACCESS_READ) as data:
        _,header,_,length=struct.unpack_from('<4I',data);obj=json.loads(data[16:16+length]);start=8+header
        routes=[]
        def walk(node,parts=()):
            for k,v in node.get('files',{}).items():
                full=(*parts,k)
                if 'files' in v:walk(v,full)
                elif 'offset' in v and not v.get('unpacked') and full[0]=='app':
                    if len(full)==2 and k.endswith('.html'):routes.append(k)
                    if not k.endswith(('.js','.html','.css')):continue
                    at=start+int(v['offset']);end=at+v['size']
                    for token in tokens:
                        if data.find(token.encode('ascii'),at,end)>=0:counts[token]+=1
        walk(obj)
    return {'identifier_counts':counts,'top_level_html_routes':sorted(routes)}

def pe_metadata(file):
    with file.open('rb') as f, mmap.mmap(f.fileno(),0,access=mmap.ACCESS_READ) as data:
        pe=u32(data,0x3c); assert data[:2]==b'MZ' and data[pe:pe+4]==b'PE\x00\x00'
        sec_count=u16(data,pe+6); opt_size=u16(data,pe+20); opt=pe+24; magic=u16(data,opt)
        dirs=opt+(112 if magic==0x20b else 96 if magic==0x10b else 1000000000)
        sections=[]
        for i in range(sec_count):
            q=opt+opt_size+40*i
            virtual,va,raw_size,raw=struct.unpack_from('<4I',data,q+8)
            sections.append((va,raw_size,raw))
        def to_offset(rva,size):
            for va,raw_size,raw in sections:
                delta=rva-va
                if 0<=delta<raw_size and delta+size<=raw_size and raw+delta+size<=len(data):return raw+delta
            raise ValueError('resource not within a file-backed section')
        rva,size=struct.unpack_from('<2I',data,dirs+2*8)
        def relative(off,count):
            if off<0 or count<0 or off+count>size:raise ValueError('invalid resource relative offset')
            return base+off
        def walk(off=0,path=()):
            root=relative(off,16); named,ids=struct.unpack_from('<2H',data,root+12)
            if len(path)>3 or named+ids>8192:raise ValueError('invalid resource directory')
            for j in range(named+ids):
                entry=relative(off+16+j*8,8);name,dest=struct.unpack_from('<2I',data,entry)
                if name&0x80000000:
                    p=name&0x7fffffff;length=u16(data,relative(p,2));p=relative(p+2,length*2);key=data[p:p+length*2].decode('utf-16le')
                else:key=name
                keypath=(*path,key)
                if dest&0x80000000:yield from walk(dest&0x7fffffff,keypath)
                else:
                    leaf=relative(dest,16);loc,length=struct.unpack_from('<2I',data,leaf);absolute=to_offset(loc,length)
                    yield keypath,absolute,length
        resources=[]
        if rva:
            base=to_offset(rva,size)
            for path,loc,length in walk():
                if str(path[0]).lower()=='integrity' and length<=1024*1024:
                    raw=data[loc:loc+length];
                    for enc in ['utf-8-sig','utf-16le']:
                        try:payload=json.loads(raw.decode(enc).rstrip('\x00'));break
                        except (ValueError,UnicodeDecodeError):payload=None
                    resources.append({'path':path,'size':length,'json':payload,'sha256':sha(raw),'file_offset':loc})
        at=data.find(SENTINEL);wires=[]
        while at>=0:
            p=at+len(SENTINEL);version,length=struct.unpack_from('BB',data,p);wire=data[p+2:p+2+length]
            wires.append({'version':version,'length':length,'states':wire.decode('ascii','backslashreplace'),'embedded_asar_integrity':chr(wire[4]) if version==1 and length>=5 else None})
            at=data.find(SENTINEL,p+2+length)
        cert_offset,cert_size=struct.unpack_from('<2I',data,dirs+4*8)
        return {'name':file.name,'size':file.stat().st_size,'machine':hex(u16(data,pe+4)),'integrity_resources':resources,'fuse_wires':wires,'has_authenticode_certificate_table':bool(cert_offset and cert_size),'certificate_table_size':cert_size,'certificate_table_sha256':sha(data[cert_offset:cert_offset+cert_size]) if cert_offset and cert_size else None}

def main(root):
    archive=asar_metadata(root/'resources/app.asar')
    exes=[pe_metadata(p) for p in root.glob('*.exe')]
    for exe in exes:
        for record in exe['integrity_resources']:
            payload=record['json']; records=payload if isinstance(payload,list) else []
            for digest in records:
                if isinstance(digest,dict) and str(digest.get('file','')).lower().replace('\\','/')=='resources/app.asar':
                    record['header_hash_matches_asar']=digest.get('value','').lower()==archive['header_sha256']
    print(json.dumps({'asar':archive,'executables':exes,'compatibility':compatibility_identifiers(root/'resources/app.asar')},ensure_ascii=False,indent=2))

if __name__=='__main__':
    main(Path(sys.argv[1]))
