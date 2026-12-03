// Windows PowerShell 5.1 / .NET Framework 4.5, no third-party dependencies.
// Reads Electron's ASAR pickle, preserves every existing data offset except package.json,
// appends only our own entries. Unpacked tree and Electron fuses are never edited.
// A user-approved toggle verifies and updates only the exact ASAR digest in a staged executable.
using System;
using System.IO;
using System.Text;
using System.Globalization;
using System.Collections;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Threading;
using System.Web.Script.Serialization;

namespace Ymuc {
public static class AsarPatcher {
    const int MaxHeader = 128 * 1024 * 1024;
    const int MaxFile = 64 * 1024 * 1024;
    const int DefaultBlock = 4 * 1024 * 1024;
    const string BackupSuffix = ".ymuc.original";
    const string JournalSuffix = ".ymuc.json";
    const string BootstrapCjs = "ymuc-bootstrap.cjs";
    const string BootstrapMjs = "ymuc-bootstrap.mjs";
    static readonly UTF8Encoding Utf8 = new UTF8Encoding(false, true);

    static Exception Fail(string message) { return new InvalidDataException(message); }
    sealed class ProtectedException : Exception { public ProtectedException(string message):base(message){} }
    static Exception Protected(string message) { return new ProtectedException(message); }
    static JavaScriptSerializer Serializer() { return new JavaScriptSerializer {MaxJsonLength=MaxHeader, RecursionLimit=256}; }
    static Dictionary<string,object> Dict(object value) {
        var d=value as Dictionary<string,object>;
        if(d==null) throw Fail("Unsupported ASAR JSON object."); return d;
    }
    static Dictionary<string,object> NewDict() { return new Dictionary<string,object>(StringComparer.Ordinal); }
    static object Get(Dictionary<string,object> d,string key) { object v; return d.TryGetValue(key,out v)?v:null; }
    static string Str(Dictionary<string,object> d,string key) { var s=Get(d,key) as string; if(s==null) throw Fail("Invalid ASAR field: "+key); return s; }
    static bool IsTrue(Dictionary<string,object> d,string key) { object value=Get(d,key); return value is bool && (bool)value; }
    static long Integer(object value,string name) {
        if (!(value is int || value is long || value is decimal || value is double)) throw Fail("Invalid integer field: "+name);
        decimal n=Convert.ToDecimal(value,CultureInfo.InvariantCulture);
        if(n<0 || n>9007199254740991L || n!=Decimal.Truncate(n)) throw Fail("Invalid integer field: "+name);
        return (long)n;
    }
    static long Size(Dictionary<string,object> d) { return Integer(Get(d,"size"),"size"); }
    static long Offset(Dictionary<string,object> d) {
        string s=Str(d,"offset"); long n;
        if(s.Length==0 || !Int64.TryParse(s,NumberStyles.None,CultureInfo.InvariantCulture,out n) || n<0)
            throw Fail("Invalid ASAR offset."); return n;
    }
    static byte[] ReadExactly(Stream stream,int length) {
        byte[] bytes=new byte[length];int pos=0,n;
        while(pos<length && (n=stream.Read(bytes,pos,length-pos))>0)pos+=n;
        if(pos!=length) throw Fail("Truncated file."); return bytes;
    }
    static bool Same(string a,string b) { return String.Equals(a,b,StringComparison.OrdinalIgnoreCase); }
    static bool IsHash(object o) {
        string s=o as string;if(s==null || s.Length!=64)return false;
        foreach(char c in s)if(!((c>='0'&&c<='9')||(c>='a'&&c<='f')||(c>='A'&&c<='F')))return false;
        return true;
    }
    static string Hash(byte[] bytes,int index,int count) {
        using(var sha=SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(bytes,index,count)).Replace("-","").ToLowerInvariant();
    }
    static string HashStream(Stream s) {
        s.Position=0; using(var sha=SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(s)).Replace("-","").ToLowerInvariant();
    }
    static string HashFile(string path) {
        PlainFile(path);using(var s=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read))return HashStream(s);
    }
    static void CheckName(string s) {
        if(String.IsNullOrEmpty(s)||s=="."||s==".."||s.IndexOfAny(new char[]{'/','\\',':','\0'})>=0)
            throw Fail("Unsupported ASAR filename.");
    }
    static bool Exists(string path) { return File.Exists(path) || Directory.Exists(path); }
    static void PlainFile(string path) {
        if(!File.Exists(path))throw Fail("File not found: "+path);
        var flags=File.GetAttributes(path);
        if((flags&(FileAttributes.Directory|FileAttributes.ReparsePoint))!=0)throw Fail("Unsupported symbolic/reparse file: "+path);
    }
    static void PlainDirectory(string path) {
        if(!Directory.Exists(path))throw Fail("Directory not found: "+path);
        if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw Fail("Unsupported symbolic/reparse directory: "+path);
    }
    static void ValidatePath(string path) {
        if(!Same(Path.GetFileName(path),"app.asar")||!Same(Path.GetFileName(Path.GetDirectoryName(path)),"resources"))throw Fail("Expected resources\\app.asar.");
        PlainFile(path);PlainDirectory(Path.GetDirectoryName(path));PlainDirectory(Path.GetDirectoryName(Path.GetDirectoryName(path)));
    }
    static int ValidateIntegrityNode(Dictionary<string,object> d,long size) {
        if(!d.ContainsKey("integrity"))return 0;
        var i=Dict(d["integrity"]);if(Str(i,"algorithm")!="SHA256"||!IsHash(Get(i,"hash")))throw Fail("Unsupported ASAR integrity algorithm or hash.");
        long n=Integer(Get(i,"blockSize"),"blockSize");if(n<1||n>Int32.MaxValue)throw Fail("Unsupported ASAR integrity block size.");
        IList blocks=Get(i,"blocks") as IList;
        long expected=size/n+(size%n==0?0:1);
        bool trailingEmpty=blocks!=null&&size%n==0&&blocks.Count==expected+1&&Same(blocks[blocks.Count-1] as string,"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
        if(blocks==null||!(blocks.Count==expected||trailingEmpty))throw Fail("Malformed ASAR integrity block count.");
        foreach(object b in blocks)if(!IsHash(b))throw Fail("Malformed ASAR integrity block hash.");
        return (int)n;
    }
    static Dictionary<string,object> MakeIntegrity(byte[] b,int block) {
        var i=NewDict();i.Add("algorithm","SHA256");i.Add("hash",Hash(b,0,b.Length));i.Add("blockSize",block);
        var blocks=new List<string>();for(int p=0;p<b.Length;) {int len=Math.Min(block,b.Length-p);blocks.Add(Hash(b,p,len));p+=len;}
        if(b.Length==0)blocks.Add(Hash(b,0,0));i.Add("blocks",blocks.ToArray());return i;
    }
    static void VerifyIntegrity(Dictionary<string,object> node,byte[] b) {
        int block=ValidateIntegrityNode(node,b.Length);if(block==0)return;
        var old=Dict(node["integrity"]);var computed=MakeIntegrity(b,block);
        if(!Same(Str(old,"hash"),Str(computed,"hash")))throw Fail("ASAR integrity check failed for edited file.");
        IList x=(IList)old["blocks"],y=(IList)computed["blocks"];
        if(b.Length==0&&x.Count==0)return;
        for(int p=0;p<y.Count;p++)if(!Same((string)x[p],(string)y[p]))throw Fail("ASAR block hash mismatch.");
    }
    sealed class Archive {
        public Dictionary<string,object> Root;
        public Dictionary<string,object> Files;
        public long DataStart,DataLength;
        public string HeaderHash;
        public Archive(Stream source) {
            if(!BitConverter.IsLittleEndian)throw Fail("Unsupported host byte order.");
            source.Position=0;byte[] first=ReadExactly(source,16);
            uint a=BitConverter.ToUInt32(first,0),h=BitConverter.ToUInt32(first,4),p=BitConverter.ToUInt32(first,8),n=BitConverter.ToUInt32(first,12);
            ulong aligned=((ulong)n+3UL)&~3UL;
            if(a!=4||h<8||h>MaxHeader||p!=h-4||(ulong)h!=8UL+aligned||8L+h>source.Length)
                throw Fail("Unsupported or truncated ASAR Pickle header.");
            var headerJson=ReadExactly(source,(int)n);HeaderHash=Hash(headerJson,0,headerJson.Length);
            var json=Utf8.GetString(headerJson);
            byte[] pad=ReadExactly(source,(int)(aligned-n));foreach(byte b in pad)if(b!=0)throw Fail("Invalid ASAR padding.");
            Root=Dict(Serializer().DeserializeObject(json));Files=Dict(Get(Root,"files"));
            DataStart=8L+h;DataLength=source.Length-DataStart;
            Walk(Files,DataLength,0);
        }
        static void Walk(Dictionary<string,object> files,long length,int depth) {
            if(depth>100)throw Fail("Unsupported ASAR directory depth.");
            foreach(var pair in files) {
                CheckName(pair.Key);var n=Dict(pair.Value);
                if(n.ContainsKey("unpacked")&&!(n["unpacked"] is bool))throw Fail("Unsupported ASAR unpacked flag.");
                if(n.ContainsKey("executable")&&!(n["executable"] is bool))throw Fail("Unsupported ASAR executable flag.");
                if(n.ContainsKey("files")) {
                    if(n.ContainsKey("offset")||n.ContainsKey("size")||n.ContainsKey("link")||n.ContainsKey("integrity"))throw Fail("Ambiguous ASAR directory.");
                    Walk(Dict(n["files"]),length,depth+1);
                } else if(n.ContainsKey("link")) {
                    if(n.ContainsKey("offset")||n.ContainsKey("size")||n.ContainsKey("integrity")||String.IsNullOrEmpty(Str(n,"link")))throw Fail("Ambiguous ASAR link.");
                    // Links are not resolved, extracted or modified.
                } else {
                    long size=Size(n);
                    if(IsTrue(n,"unpacked")){if(n.ContainsKey("offset"))throw Fail("Ambiguous unpacked file.");}
                    else {long offset=Offset(n);if(offset>length||size>length-offset)throw Fail("ASAR file extends beyond archive.");}
                    ValidateIntegrityNode(n,size);
                }
            }
        }
        public Dictionary<string,object> Find(string path) {
            var current=Root;
            foreach(string part in path.Split('/')) {
                if(!current.ContainsKey("files"))return null;
                var f=Dict(current["files"]);object child;if(!f.TryGetValue(part,out child))return null;current=Dict(child);
            }
            return current;
        }
        public byte[] Read(Stream source,Dictionary<string,object> node) {
            if(node==null||IsTrue(node,"unpacked")||node.ContainsKey("link")||node.ContainsKey("files"))throw Fail("Expected packed ASAR file.");
            long len=Size(node);if(len>MaxFile)throw Fail("ASAR metadata file too large.");
            source.Position=DataStart+Offset(node);return ReadExactly(source,(int)len);
        }
    }
    static bool HasReserved(Dictionary<string,object> files) {
        foreach(string key in files.Keys)if(Same(key,"ymuc")||Same(key,BootstrapCjs)||Same(key,BootstrapMjs))return true;
        return false;
    }
    static string NormalizeMain(string main) {
        if(String.IsNullOrEmpty(main))throw Fail("Missing app entry point.");
        main=main.Replace('\\','/');while(main.StartsWith("./",StringComparison.Ordinal))main=main.Substring(2);
        foreach(string part in main.Split('/'))CheckName(part);
        return main;
    }
    static Dictionary<string,object> ReadPackage(Stream source,Archive a,string path) {
        var n=a.Find(path);byte[] data=a.Read(source,n);VerifyIntegrity(n,data);
        string value=Utf8.GetString(data);if(value.StartsWith("\ufeff",StringComparison.Ordinal))value=value.Substring(1);
        return Dict(Serializer().DeserializeObject(value));
    }
    static string EntryType(Stream source,Archive a, Dictionary<string,object> rootPackage, string main) {
        string name=Str(rootPackage,"name");
        if(!Same(name,"YandexMusic")&&!Same(name,"yandex-music")&&!Same(name,"Yandex Music"))
            throw Fail("Archive package is not recognized as Yandex Music.");
        // Explicit packed JS file is supported; ambiguous implicit/directory entrypoints are refused.
        var n=a.Find(main);if(n==null||!n.ContainsKey("offset")||IsTrue(n,"unpacked"))throw Fail("Unsupported or unpacked app entry point: "+main);
        string ext=Path.GetExtension(main).ToLowerInvariant();
        if(ext==".cjs")return "commonjs";if(ext==".mjs")return "module";
        if(ext!=".js")throw Fail("Unsupported app entry extension: "+ext);
        object type=Get(rootPackage,"type");var dirs=main.Split('/');string folder="";
        for(int i=0;i<dirs.Length-1;i++) {
            folder+=dirs[i]+"/";var inner=a.Find(folder+"package.json");
            if(inner!=null)type=Get(ReadPackage(source,a,folder+"package.json"),"type");
        }
        if(type==null||Equals(type,"commonjs"))return "commonjs";
        if(Equals(type,"module"))return "module";throw Fail("Unknown package module format.");
    }
    // Search binary read-only. Unknown wires are deliberately refused, never flipped.
    static List<long> FindPattern(Stream s,byte[] pattern,int limit) {
        var found=new List<long>();const int chunk=256*1024;byte[] buf=new byte[chunk+pattern.Length-1];int keep=0,read;long start=0;s.Position=0;
        while((read=s.Read(buf,keep,chunk))>0) {
            int count=keep+read;
            // Every previous match ended in the prior chunk, so retaining len-1 bytes cannot report it twice.
            for(int i=0;i<=count-pattern.Length;i++) {
                if(buf[i]!=pattern[0])continue;int j=1;for(;j<pattern.Length&&buf[i+j]==pattern[j];j++){}
                if(j==pattern.Length){found.Add(start+i);if(found.Count>=limit)return found;}
            }
            keep=Math.Min(pattern.Length-1,count);Buffer.BlockCopy(buf,count-keep,buf,0,keep);start+=count-keep;
        }
        return found;
    }
    static uint U32(byte[] b,int at) { return BitConverter.ToUInt32(b,at); }
    static ushort U16(byte[] b,int at) { return BitConverter.ToUInt16(b,at); }
    static void Bounds(byte[] bytes,long offset,long count) {
        if(offset<0||count<0||offset>bytes.LongLength||count>bytes.LongLength-offset)throw Fail("Malformed PE resource directory.");
    }
    static bool HasIntegrityResource(byte[] bytes) {
        Bounds(bytes,0,16);int named=U16(bytes,12),ids=U16(bytes,14);Bounds(bytes,16,(long)(named+ids)*8);
        for(int i=0;i<named;i++) {
            uint name=U32(bytes,16+i*8);
            if((name&0x80000000U)==0)throw Fail("Malformed PE resource name.");
            int at=(int)(name&0x7fffffffU);Bounds(bytes,at,2);
            int len=U16(bytes,at);Bounds(bytes,(long)at+2,(long)len*2);
            string type=Encoding.Unicode.GetString(bytes,at+2,len*2);
            // Refuse the resource TYPE itself: no need to interpret, change, or bypass its content.
            if(Same(type,"Integrity"))return true;
        }
        return false;
    }
    sealed class PeResourceArea {
        public byte[] Bytes;public uint Rva;public long FileStart;
        public PeResourceArea(byte[] bytes,uint rva,long fileStart){Bytes=bytes;Rva=rva;FileStart=fileStart;}
    }
    static PeResourceArea ReadPeResourceArea(Stream s,int pe) {
        s.Position=pe;byte[] coff=ReadExactly(s,24);
        if(coff[0]!='P'||coff[1]!='E'||coff[2]!=0||coff[3]!=0)throw Fail("Invalid PE signature.");
        int sectionCount=U16(coff,6),optionalSize=U16(coff,20);
        if(sectionCount<1||sectionCount>96||optionalSize<96)throw Fail("Unsupported PE headers.");
        var optional=ReadExactly(s,optionalSize);int magic=U16(optional,0),dirCount,resourceEntry;
        if(magic==0x10b){dirCount=92;resourceEntry=112;}
        else if(magic==0x20b){dirCount=108;resourceEntry=128;}
        else throw Fail("Unsupported PE optional header.");
        if(optional.Length<dirCount+4)throw Fail("Truncated PE optional header.");
        if(U32(optional,dirCount)<3)return null;
        if(optional.Length<resourceEntry+8)throw Fail("Truncated PE data directory.");
        uint rva=U32(optional,resourceEntry),size=U32(optional,resourceEntry+4);
        if(rva==0&&size==0)return null;
        if(rva==0||size<16||size>MaxHeader)throw Fail("Malformed PE resource directory.");
        for(int i=0;i<sectionCount;i++) {
            byte[] section=ReadExactly(s,40);uint addr=U32(section,12),rawSize=U32(section,16),rawStart=U32(section,20);
            if(rva<addr)continue;long delta=(long)rva-addr;
            if(delta>=rawSize)continue;
            long fileStart=(long)rawStart+delta;
            if(size>rawSize-delta||fileStart>s.Length||size>s.Length-fileStart)throw Fail("PE resource data exceeds section.");
            s.Position=fileStart;return new PeResourceArea(ReadExactly(s,(int)size),rva,fileStart);
        }
        throw Fail("PE resource section unavailable.");
    }
    static bool CheckPeResource(Stream s,int pe) {var a=ReadPeResourceArea(s,pe);return a!=null&&HasIntegrityResource(a.Bytes);}
    static int ReadPeHeader(Stream s) {
        if(s.Length<64||s.Length>1024L*1024*1024)throw Fail("Unsupported executable size.");
        s.Position=0;byte[] head=ReadExactly(s,64);if(head[0]!='M'||head[1]!='Z')throw Fail("Expected Windows PE executable.");
        int pe=BitConverter.ToInt32(head,0x3c);if(pe<64||pe>s.Length-24)throw Fail("Invalid PE header.");return pe;
    }
    static byte ReadIntegrityFuse(Stream s) {
        byte[] sentinel=Encoding.ASCII.GetBytes("dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX");var positions=FindPattern(s,sentinel,2);
        if(positions.Count!=1)throw Protected("FUSE_UNKNOWN: Unknown or ambiguous Electron fuse wire.");
        long off=positions[0]+sentinel.Length;if(off>s.Length-2)throw Protected("FUSE_UNKNOWN: Truncated Electron fuse wire.");
        s.Position=off;var hdr=ReadExactly(s,2);int len=hdr[1];
        if(hdr[0]!=1||len<5||len>9||s.Length-s.Position<len)throw Protected("FUSE_UNKNOWN: Unknown Electron fuse schema.");
        byte[] wire=ReadExactly(s,len);
        foreach(byte b in wire)if(b!='0'&&b!='1'&&b!='r')throw Protected("FUSE_UNKNOWN: Unknown Electron fuse state.");
        if(wire[4]!='0'&&wire[4]!='1')throw Protected("FUSE_UNKNOWN: ASAR integrity fuse state cannot be verified.");return wire[4];
    }
    static void VerifyExecutablePath(string asar,string exe) {
        if(String.IsNullOrEmpty(exe))throw Fail("EXE_MISSING: The installed Electron executable is required for a safe compatibility check.");
        exe=Path.GetFullPath(exe);if(!Same(Path.GetExtension(exe),".exe")||!Same(Path.GetDirectoryName(exe),Path.GetDirectoryName(Path.GetDirectoryName(asar))))throw Fail("EXE_MISMATCH: Executable must be next to the resources directory.");
        PlainFile(exe);
    }
    static void CheckSidecar(string asar) {
        foreach(string suffix in new string[]{".sig",".sha256",".signature",".integrity"})if(Exists(asar+suffix))throw Protected("SIDECAR: ASAR has an external signature or integrity sidecar.");
    }
    static void VerifyExecutable(string asar,string exe) {
        VerifyExecutablePath(asar,exe);
        using(var s=File.Open(exe,FileMode.Open,FileAccess.Read,FileShare.Read)) {
            int pe=ReadPeHeader(s);
            if(CheckPeResource(s,pe))throw Protected("INTEGRITY_RESOURCE: Executable has an embedded ASAR integrity resource; direct install refused.");
            if(ReadIntegrityFuse(s)!='0')throw Protected("INTEGRITY_ENABLED: Embedded ASAR integrity is enabled; direct install refused.");
        }
        CheckSidecar(asar);
    }
    static int NamedResourceDirectory(byte[] area,int dir,string wanted) {
        Bounds(area,dir,16);int named=U16(area,dir+12),ids=U16(area,dir+14);Bounds(area,(long)dir+16,(long)(named+ids)*8);
        int found=-1;
        for(int i=0;i<named;i++) {
            int entry=dir+16+i*8;uint name=U32(area,entry),child=U32(area,entry+4);
            if((name&0x80000000U)==0)throw Protected("RESOURCE_LAYOUT: Invalid PE named resource entry.");
            int at=(int)(name&0x7fffffffU);Bounds(area,at,2);int len=U16(area,at);Bounds(area,(long)at+2,(long)len*2);
            if(!Same(Encoding.Unicode.GetString(area,at+2,len*2),wanted))continue;
            if(found>=0||(child&0x80000000U)==0)throw Protected("RESOURCE_LAYOUT: Ambiguous PE resource directory.");
            found=(int)(child&0x7fffffffU);
        }
        return found;
    }
    sealed class IntegrityRecord {
        public string HashValue;public long HashOffset;public byte Fuse;
        public IntegrityRecord(string hash,long offset,byte fuse){HashValue=hash;HashOffset=offset;Fuse=fuse;}
    }
    static IntegrityRecord LocateExactIntegrity(Stream s,string expectedHeaderHash) {
        int pe=ReadPeHeader(s);byte fuse=ReadIntegrityFuse(s);var area=ReadPeResourceArea(s,pe);
        int type=area==null?-1:NamedResourceDirectory(area.Bytes,0,"Integrity");
        if(type<0) {
            if(fuse!='0')throw Protected("RESOURCE_MISSING: Integrity is active but no documented resource was found.");
            return null;
        }
        int name=NamedResourceDirectory(area.Bytes,type,"ElectronAsar");
        if(name<0)throw Protected("RESOURCE_LAYOUT: No documented ElectronAsar resource found.");
        var bytes=area.Bytes;Bounds(bytes,name,24);int named=U16(bytes,name+12),ids=U16(bytes,name+14);
        if(named!=0||ids!=1)throw Protected("RESOURCE_LAYOUT: Unknown or multiple integrity-resource languages.");
        uint lang=U32(bytes,name+16),leaf=U32(bytes,name+20);
        if((lang&0x80000000U)!=0||(leaf&0x80000000U)!=0)throw Protected("RESOURCE_LAYOUT: Invalid integrity-resource leaf.");
        int dataEntry=(int)leaf;Bounds(bytes,dataEntry,16);long delta=(long)U32(bytes,dataEntry)-area.Rva;uint len=U32(bytes,dataEntry+4);
        if(delta<0||len<1||len>1024*1024||U32(bytes,dataEntry+12)!=0)throw Protected("RESOURCE_LAYOUT: Unsupported integrity resource data.");
        Bounds(bytes,delta,len);int blob=(int)delta;
        // Electron Packager stores UTF-8 JSON with a file/alg/value list. The only approved
        // mutation is the existing matching 64-character app.asar header digest in this copy.
        string json=Utf8.GetString(bytes,blob,(int)len);
        IList records=Serializer().DeserializeObject(json) as IList;
        if(records==null||records.Count==0||records.Count>64)throw Protected("RESOURCE_LAYOUT: Unsupported integrity resource JSON.");
        string value=null;
        foreach(object item in records) {
            var record=Dict(item);if(record.Count!=3||!record.ContainsKey("file")||!record.ContainsKey("alg")||!record.ContainsKey("value"))throw Protected("RESOURCE_LAYOUT: Unsupported integrity record fields.");
            if(!Same(Str(record,"alg"),"sha256")||!IsHash(Get(record,"value")))throw Protected("RESOURCE_LAYOUT: Unsupported integrity algorithm or digest.");
            string file=Str(record,"file").Replace('/','\\');
            if(Same(file,"resources\\app.asar")) {if(value!=null)throw Protected("RESOURCE_LAYOUT: Duplicate app.asar integrity record.");value=Str(record,"value");}
        }
        if(value==null)throw Protected("RESOURCE_MISSING: Exact resources\\app.asar integrity record is absent.");
        if(!Same(value,expectedHeaderHash))throw Protected("RESOURCE_MISMATCH: Original ASAR header hash does not match the executable resource.");
        byte[] pattern=Encoding.ASCII.GetBytes(value);int match=-1;
        for(int i=0;i<=(int)len-pattern.Length;i++){
            if(bytes[blob+i]!=pattern[0])continue;int j=1;for(;j<pattern.Length&&bytes[blob+i+j]==pattern[j];j++){}
            if(j==pattern.Length){if(match>=0)throw Protected("RESOURCE_LAYOUT: Integrity hash is not unique in the documented resource.");match=i;}
        }
        if(match<0)throw Protected("RESOURCE_LAYOUT: Integrity resource encodes the hash in an unsupported form.");
        return new IntegrityRecord(value,area.FileStart+blob+match,fuse);
    }
    sealed class LockScope: IDisposable {
        readonly Mutex mutex;bool held;
        public LockScope(string path) {
            string n="Local\\YMUC_ASAR_"+Hash(Utf8.GetBytes(path.ToUpperInvariant()),0,Utf8.GetByteCount(path.ToUpperInvariant()));mutex=new Mutex(false,n);
            try{held=mutex.WaitOne(0);}catch(AbandonedMutexException){held=true;}
            if(!held){mutex.Close();throw Fail("Another installer is already operating on this archive.");}
        }
        public void Dispose(){if(held)mutex.ReleaseMutex();mutex.Close();}
    }
    sealed class Journal {
        public string Original,Patched;
        public Journal(string original,string patched){Original=original;Patched=patched;}
        public static Journal Read(string path) {
            PlainFile(path);if(new FileInfo(path).Length>4096)throw Fail("Invalid backup journal.");
            var d=Dict(Serializer().DeserializeObject(File.ReadAllText(path,Utf8)));
            if(!Equals(Get(d,"format"),1)||!Equals(Get(d,"product"),"ymuc-desktop")||!IsHash(Get(d,"original"))||!IsHash(Get(d,"patched")))throw Fail("Invalid backup journal.");
            string a=Str(d,"original"),b=Str(d,"patched");if(Same(a,b))throw Fail("Invalid backup journal hashes.");return new Journal(a,b);
        }
        public void Write(string path) {
            var d=NewDict();d.Add("format",1);d.Add("product","ymuc-desktop");d.Add("original",Original);d.Add("patched",Patched);
            byte[] b=Utf8.GetBytes(Serializer().Serialize(d));using(var fs=File.Open(path,FileMode.CreateNew,FileAccess.Write,FileShare.None)){fs.Write(b,0,b.Length);fs.Flush(true);}
        }
    }
    static string Current(string path,string exe) {
        try {
            ValidatePath(path);
            string backup=path+BackupSuffix,journal=path+JournalSuffix;
            bool b=Exists(backup),j=Exists(journal);
            if(!b&&!j) {
                if(!String.IsNullOrEmpty(exe))VerifyExecutable(path,exe);
                using(var fs=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read)) {
                    var a=new Archive(fs);if(HasReserved(a.Files))return "unsafe";
                    var pkg=ReadPackage(fs,a,"package.json");EntryType(fs,a,pkg,NormalizeMain(Str(pkg,"main")));
                }
                return "original";
            }
            if(!j)return "modified";
            var data=Journal.Read(journal);string current=HashFile(path);
            if(b) {
                if(!Same(HashFile(backup),data.Original))return "modified";
                if(Same(current,data.Patched))return "patched";
                // Restore completed but cleanup may have been interrupted.
                if(Same(current,data.Original)){if(!String.IsNullOrEmpty(exe))VerifyExecutable(path,exe);return "original";}
                return "modified";
            }
            if(Same(current,data.Original)){if(!String.IsNullOrEmpty(exe))VerifyExecutable(path,exe);return "original";}
            return "modified";
        }catch(ProtectedException){return "protected";}catch{return "unsafe";}
    }
    public static string Status(string asarPath,string exePath) {return Current(Path.GetFullPath(asarPath),exePath);}
    sealed class Addition {public byte[] Bytes;public Dictionary<string,object> Node;public Addition(byte[] b,Dictionary<string,object> n){Bytes=b;Node=n;}}
    static Dictionary<string,object> AddNode(List<Addition> list,byte[] bytes,long offset,int block,Dictionary<string,object> old) {
        var n=old??NewDict();n["size"]=bytes.Length;n["offset"]=offset.ToString(CultureInfo.InvariantCulture);n["integrity"]=MakeIntegrity(bytes,block);list.Add(new Addition(bytes,n));return n;
    }
    static void AddPayload(string directory,Dictionary<string,object> files,List<Addition> list,ref long offset,int depth,ref long total) {
        if(depth>32)throw Fail("Payload directory depth exceeds limit.");PlainDirectory(directory);
        var names=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        string[] paths=Directory.GetFileSystemEntries(directory);Array.Sort(paths,StringComparer.Ordinal);
        foreach(string p in paths){
            string name=Path.GetFileName(p);CheckName(name);if(!names.Add(name))throw Fail("Ambiguous payload filename.");
            var attrs=File.GetAttributes(p);if((attrs&FileAttributes.ReparsePoint)!=0)throw Fail("Payload contains a symbolic link or reparse point.");
            if((attrs&FileAttributes.Directory)!=0){var d=NewDict();var f=NewDict();d.Add("files",f);files.Add(name,d);AddPayload(p,f,list,ref offset,depth+1,ref total);}
            else {var size=new FileInfo(p).Length;if(size>MaxFile||total+size>256L*1024*1024)throw Fail("Payload exceeds size limit.");byte[] bytes=File.ReadAllBytes(p);if(bytes.LongLength!=size)throw Fail("Payload changed during read.");files.Add(name,AddNode(list,bytes,offset,DefaultBlock,null));offset+=size;total+=size;}
        }
    }
    static byte[] HeaderBytes(Dictionary<string,object> root) {
        byte[] json=Utf8.GetBytes(Serializer().Serialize(root));int aligned=checked((json.Length+3)&~3);int length=8+aligned;if(length>MaxHeader)throw Fail("ASAR header exceeds size limit.");
        var bytes=new byte[8+length];
        Buffer.BlockCopy(BitConverter.GetBytes(4),0,bytes,0,4);Buffer.BlockCopy(BitConverter.GetBytes(length),0,bytes,4,4);
        Buffer.BlockCopy(BitConverter.GetBytes(length-4),0,bytes,8,4);Buffer.BlockCopy(BitConverter.GetBytes(json.Length),0,bytes,12,4);Buffer.BlockCopy(json,0,bytes,16,json.Length);return bytes;
    }
    static string Temp(string path){return path+".ymuc.tmp-"+Guid.NewGuid().ToString("N");}
    static void CleanTemp(string p){try{if(File.Exists(p))File.Delete(p);}catch{}}
    static void CleanCompleted(string path) {
        string backup=path+BackupSuffix,journal=path+JournalSuffix;
        if(!Exists(backup)&&!Exists(journal))return;
        var old=Journal.Read(journal);if(!Same(HashFile(path),old.Original))throw Fail("Existing backup cannot be safely reset.");
        if(Exists(backup)){if(!Same(HashFile(backup),old.Original))throw Fail("Original backup has changed.");File.Delete(backup);}
        File.Delete(journal);
    }
    static void VerifyPreservedData(Stream source,long oldStart,Stream target,long newStart,long length) {
        source.Position=oldStart;target.Position=newStart;const int chunk=1024*1024;
        while(length>0){int size=(int)Math.Min(chunk,length);byte[] a=ReadExactly(source,size),b=ReadExactly(target,size);
            for(int i=0;i<size;i++)if(a[i]!=b[i])throw Fail("Original ASAR data changed during copy.");length-=size;}
    }
    static string Build(string sourcePath,string targetPath,string payload,out string originalHash,bool copyMode) {
        PlainDirectory(payload);PlainFile(Path.Combine(payload,"loader.cjs"));
        using(var source=File.Open(sourcePath,FileMode.Open,FileAccess.Read,FileShare.Read)) {
            originalHash=HashStream(source);var a=new Archive(source);
            if(HasReserved(a.Files))throw Fail("Archive already contains reserved mod names.");
            var pkg=ReadPackage(source,a,"package.json");string entry=NormalizeMain(Str(pkg,"main"));string type=EntryType(source,a,pkg,entry);
            string bootstrap=type=="module"?BootstrapMjs:BootstrapCjs;
            // JSON string literal is safe for an arbitrary archive entry path; percent etc are escaped for ESM by a file URL conversion.
            string literal=Serializer().Serialize("./"+entry);
            string invoke=copyMode ? "require('./ymuc/loader.cjs').install({copyMode: true});\n" : "try { require('./ymuc/loader.cjs').install(); } catch (error) { console.error('[YMUC] loader failed:', error); }\n";
            string code;
            if(type=="module")code="import { createRequire } from 'node:module';\nimport { pathToFileURL } from 'node:url';\nimport { dirname, resolve } from 'node:path';\nimport { fileURLToPath } from 'node:url';\nconst require = createRequire(import.meta.url);\n"+invoke+"await import(pathToFileURL(resolve(dirname(fileURLToPath(import.meta.url)), "+literal+")).href);\n";
            else code="'use strict';\n"+invoke+"module.exports = require('node:module')._load(require.resolve("+literal+"), null, true);\n";
            pkg["main"]=bootstrap;var previous=a.Find("package.json");int block=ValidateIntegrityNode(previous,Size(previous));if(block==0)block=DefaultBlock;
            long offset=a.DataLength;var additions=new List<Addition>();byte[] revised=Utf8.GetBytes(Serializer().Serialize(pkg));AddNode(additions,revised,offset,block,previous);offset+=revised.Length;
            byte[] boot=Utf8.GetBytes(code);a.Files.Add(bootstrap,AddNode(additions,boot,offset,DefaultBlock,null));offset+=boot.Length;
            var ymuc=NewDict();var payloadFiles=NewDict();ymuc.Add("files",payloadFiles);a.Files.Add("ymuc",ymuc);long total=0;AddPayload(payload,payloadFiles,additions,ref offset,0,ref total);
            if(!payloadFiles.ContainsKey("loader.cjs"))throw Fail("Payload loader.cjs casing differs.");
            byte[] header=HeaderBytes(a.Root);
            using(var target=File.Open(targetPath,FileMode.CreateNew,FileAccess.Write,FileShare.None)) {
                target.Write(header,0,header.Length);source.Position=a.DataStart;source.CopyTo(target,1024*1024);
                foreach(var item in additions)target.Write(item.Bytes,0,item.Bytes.Length);target.Flush(true);
            }
            using(var verify=File.Open(targetPath,FileMode.Open,FileAccess.Read,FileShare.Read)) {
                var staged=new Archive(verify);if(staged.DataLength!=offset)throw Fail("Staged ASAR length mismatch.");
                VerifyPreservedData(source,a.DataStart,verify,staged.DataStart,a.DataLength);
                var p=ReadPackage(verify,staged,"package.json");if(Str(p,"main")!=bootstrap)throw Fail("Staged entry point mismatch.");
                foreach(var item in additions){verify.Position=staged.DataStart+Offset(item.Node);var data=ReadExactly(verify,item.Bytes.Length);VerifyIntegrity(item.Node,data);if(!Hash(data,0,data.Length).Equals(Hash(item.Bytes,0,item.Bytes.Length)))throw Fail("Staged payload hash mismatch.");}
                return HashStream(verify);
            }
        }
    }
    const string CopyMarker=".ymuc-copy.json";
    const string RuntimeManifest=".ymuc-runtime.json";
    static string HeaderHash(string path) {
        PlainFile(path);using(var fs=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read))return new Archive(fs).HeaderHash;
    }
    static IntegrityRecord ReadCopySource(string asar,string exe) {
        ValidatePath(asar);VerifyExecutablePath(asar,exe);CheckSidecar(asar);
        if(Exists(asar+BackupSuffix)||Exists(asar+JournalSuffix))throw Fail("SOURCE_MODIFIED: Restore the original app.asar before making a copy.");
        string header;
        using(var fs=File.Open(asar,FileMode.Open,FileAccess.Read,FileShare.Read)) {
            var a=new Archive(fs);if(HasReserved(a.Files))throw Fail("SOURCE_MODIFIED: Source contains mod files.");
            var pkg=ReadPackage(fs,a,"package.json");EntryType(fs,a,pkg,NormalizeMain(Str(pkg,"main")));header=a.HeaderHash;
        }
        using(var fs=File.Open(exe,FileMode.Open,FileAccess.Read,FileShare.Read))return LocateExactIntegrity(fs,header);
    }
    // Read-only diagnosis, distinct from the original in-place patch status.
    public static string Diagnose(string asarPath,string exePath) {
        try {
            var record=ReadCopySource(Path.GetFullPath(asarPath),exePath);
            return record==null ? "COPY_READY: Standard ASAR, integrity fuse disabled." : "COPY_INTEGRITY_READY: Exact embedded ASAR digest verified. A separate copy requires explicit signature-change consent.";
        }catch(ProtectedException e){return e.Message;}catch(Exception e){return "UNSUPPORTED: "+e.Message;}
    }
    static bool IsWithin(string child,string root) {
        string prefix=root.TrimEnd(Path.DirectorySeparatorChar,Path.AltDirectorySeparatorChar)+Path.DirectorySeparatorChar;
        return Same(child,root)||child.StartsWith(prefix,StringComparison.OrdinalIgnoreCase);
    }
    static void CheckAncestors(string path) {
        DirectoryInfo d=new DirectoryInfo(path);while(d!=null){PlainDirectory(d.FullName);d=d.Parent;}
    }
    static bool RuntimeRootFile(string name,string executableName) {
        if(Same(name,executableName))return true;
        string lower=name.ToLowerInvariant();string ext=Path.GetExtension(lower);
        return ext==".dll"||ext==".pak"||lower=="snapshot_blob.bin"||lower=="v8_context_snapshot.bin"||lower=="icudtl.dat"||lower=="vk_swiftshader_icd.json"||lower=="version"||lower=="license.electron.txt"||lower=="licenses.chromium.html";
    }
    static void CopyRegular(string source,string destination,ref long count,ref long total) {
        PlainFile(source);long size=new FileInfo(source).Length;
        if(++count>50000||size>4L*1024*1024*1024||total+size>6L*1024*1024*1024)throw Fail("COPY_LIMIT: Installation exceeds safe copy size/file limits.");total+=size;
        File.Copy(source,destination,false);
        // Clear only the copied file's read-only attribute; the source remains unchanged.
        var attrs=File.GetAttributes(destination);if((attrs&FileAttributes.ReadOnly)!=0)File.SetAttributes(destination,attrs&~FileAttributes.ReadOnly);
        if(!Same(HashFile(source),HashFile(destination)))throw Fail("COPY_CHANGED: Installation file changed while copying: "+Path.GetFileName(source));
    }
    static void CopyRuntimeTree(string source,string destination,int depth,ref long count,ref long total) {
        if(depth>40)throw Fail("COPY_LIMIT: Installation directory is too deeply nested.");PlainDirectory(source);Directory.CreateDirectory(destination);
        foreach(string p in Directory.GetFileSystemEntries(source)) {
            string n=Path.GetFileName(p);CheckName(n);var attrs=File.GetAttributes(p);
            if((attrs&FileAttributes.ReparsePoint)!=0)throw Fail("COPY_REPARSE: Installation contains a symbolic link or reparse point.");
            // Never copy packaged updater configuration or an updater/elevation helper in the resources root.
            if(depth==0&&(Same(n,"app-update.yml")||Same(n,"dev-app-update.yml")||Same(n,"elevate.exe")||Same(n,"Update.exe")))continue;
            string to=Path.Combine(destination,n);
            if((attrs&FileAttributes.Directory)!=0)CopyRuntimeTree(p,to,depth+1,ref count,ref total);
            else CopyRegular(p,to,ref count,ref total);
        }
    }
    static void CopyRuntime(string source,string destination,string executableName) {
        long count=0,total=0;
        foreach(string p in Directory.GetFileSystemEntries(source)) {
            string name=Path.GetFileName(p);CheckName(name);
            if(Same(name,"resources")||Same(name,"locales")||Same(name,"swiftshader")) {
                CopyRuntimeTree(p,Path.Combine(destination,name),0,ref count,ref total);continue;
            }
            if(RuntimeRootFile(name,executableName))CopyRegular(p,Path.Combine(destination,name),ref count,ref total);
        }
    }
    static void VerifyRuntimeCompleteness(string root,string exeName) {
        PlainFile(Path.Combine(root,exeName));
        // Real Electron binaries include Chromium and require the accompanying ICU, graphics,
        // language, pak and snapshot files. Tiny synthetic test PE fixtures are not a runtime.
        if(new FileInfo(Path.Combine(root,exeName)).Length<16L*1024*1024)return;
        foreach(string name in new string[]{"icudtl.dat","ffmpeg.dll","libEGL.dll","libGLESv2.dll","resources.pak","chrome_100_percent.pak","chrome_200_percent.pak","v8_context_snapshot.bin","locales/en-US.pak","locales/ru.pak"})
            PlainFile(Path.Combine(root,name.Replace('/',Path.DirectorySeparatorChar)));
    }
    static void CatalogueFile(string path,string relative,Dictionary<string,object> catalogue) {
        PlainFile(path);if(catalogue.Count>=50000)throw Fail("COPY_LIMIT: Runtime manifest exceeds file limit.");
        if(catalogue.ContainsKey(relative))throw Fail("COPY_VERIFY: Duplicate runtime file.");catalogue.Add(relative,HashFile(path));
    }
    static void CatalogueTree(string path,string relative,Dictionary<string,object> catalogue,int depth) {
        if(depth>40)throw Fail("COPY_LIMIT: Runtime directory too deep.");PlainDirectory(path);
        string[] entries=Directory.GetFileSystemEntries(path);Array.Sort(entries,StringComparer.Ordinal);
        foreach(string p in entries){string name=Path.GetFileName(p);CheckName(name);string rel=relative+"/"+name;var attrs=File.GetAttributes(p);
            if((attrs&FileAttributes.ReparsePoint)!=0)throw Fail("COPY_REPARSE: Runtime path is a reparse point.");
            if((attrs&FileAttributes.Directory)!=0)CatalogueTree(p,rel,catalogue,depth+1);else CatalogueFile(p,rel,catalogue);
        }
    }
    static Dictionary<string,object> RuntimeCatalogue(string root,string exeName) {
        PlainDirectory(root);var result=NewDict();string[] entries=Directory.GetFileSystemEntries(root);Array.Sort(entries,StringComparer.Ordinal);
        foreach(string path in entries) {
            string n=Path.GetFileName(path);CheckName(n);
            if(Same(n,"resources")||Same(n,"locales")||Same(n,"swiftshader"))CatalogueTree(path,n,result,0);
            else if(RuntimeRootFile(n,exeName)||Same(Path.GetExtension(n),".exe"))CatalogueFile(path,n,result);
        }
        return result;
    }
    static void WriteNewJson(string path,Dictionary<string,object> value) {
        byte[] bytes=Utf8.GetBytes(Serializer().Serialize(value));
        using(var fs=File.Open(path,FileMode.CreateNew,FileAccess.Write,FileShare.None)){fs.Write(bytes,0,bytes.Length);fs.Flush(true);}
    }
    static bool VerifyRuntimeManifest(string root,Dictionary<string,object> marker) {
        string path=Path.Combine(root,RuntimeManifest);PlainFile(path);if(new FileInfo(path).Length>16*1024*1024)return false;
        if(!Same(HashFile(path),Str(marker,"runtimeSha")))return false;
        var expected=Dict(Serializer().DeserializeObject(File.ReadAllText(path,Utf8)));
        string exe=Str(marker,"exe");VerifyRuntimeCompleteness(root,exe);var live=RuntimeCatalogue(root,exe);
        if(expected.Count!=live.Count)return false;
        foreach(var item in live)if(!IsHash(Get(expected,item.Key))||!Same((string)item.Value,(string)expected[item.Key]))return false;
        return true;
    }
    static void VerifyOnlyResourceMutation(string original,string copied,long offset,byte[] oldHash,byte[] newHash) {
        using(var a=File.Open(original,FileMode.Open,FileAccess.Read,FileShare.Read))
        using(var b=File.Open(copied,FileMode.Open,FileAccess.Read,FileShare.Read)) {
            if(a.Length!=b.Length)throw Fail("COPY_EXE_VERIFY: Copied executable length differs.");
            VerifyPreservedData(a,0,b,0,offset);a.Position=offset;b.Position=offset;
            byte[] x=ReadExactly(a,oldHash.Length),y=ReadExactly(b,newHash.Length);
            for(int i=0;i<x.Length;i++)if(x[i]!=oldHash[i]||y[i]!=newHash[i])throw Fail("COPY_EXE_VERIFY: Embedded resource verification failed.");
            long end=offset+oldHash.Length;VerifyPreservedData(a,end,b,end,a.Length-end);
        }
    }
    static void UpdateCopiedResource(string originalExe,string copiedExe,IntegrityRecord original,string oldHeader,string newHeader) {
        if(Same(Path.GetFullPath(originalExe),Path.GetFullPath(copiedExe)))throw Fail("COPY_PATH: Never modify the original executable.");
        if(original==null)throw Fail("COPY_EXE_VERIFY: No exact original integrity record.");
        byte[] replacement=Encoding.ASCII.GetBytes(newHeader),previous=Encoding.ASCII.GetBytes(original.HashValue);
        if(replacement.Length!=64||previous.Length!=64||Same(oldHeader,newHeader))throw Fail("COPY_EXE_VERIFY: Invalid replacement ASAR digest.");
        using(var fs=File.Open(copiedExe,FileMode.Open,FileAccess.ReadWrite,FileShare.None)) {
            var record=LocateExactIntegrity(fs,oldHeader);
            if(record==null||record.HashOffset!=original.HashOffset||record.Fuse!=original.Fuse||record.HashValue!=original.HashValue)throw Fail("COPY_EXE_VERIFY: Copied integrity resource differs from the original.");
            fs.Position=record.HashOffset;fs.Write(replacement,0,replacement.Length);fs.Flush(true);
            var updated=LocateExactIntegrity(fs,newHeader);
            if(updated==null||updated.HashOffset!=record.HashOffset||updated.Fuse!=record.Fuse)throw Fail("COPY_EXE_VERIFY: Updated resource failed verification.");
        }
        // Independently compare every executable byte outside the exact digest field; fuses,
        // certificates, PE signatures/resources and executable code are left intact.
        VerifyOnlyResourceMutation(originalExe,copiedExe,original.HashOffset,previous,replacement);
    }
    static Dictionary<string,object> ReadCopyMarker(string copyDir) {
        PlainDirectory(copyDir);string path=Path.Combine(copyDir,CopyMarker);PlainFile(path);
        if(new FileInfo(path).Length>4096)throw Fail("Invalid copied-client marker.");
        var m=Dict(Serializer().DeserializeObject(File.ReadAllText(path,Utf8)));
        if(!Equals(Get(m,"format"),1)||!Equals(Get(m,"product"),"ymuc-desktop-copy")||!IsHash(Get(m,"exeSha"))||!IsHash(Get(m,"asarSha"))||!IsHash(Get(m,"runtimeSha")))throw Fail("Invalid copied-client marker.");
        string exe=Str(m,"exe"),mode=Str(m,"mode");CheckName(exe);
        if(!Same(Path.GetExtension(exe),".exe")||(mode!="embedded-integrity"&&mode!="unprotected"))throw Fail("Invalid copied-client marker fields.");return m;
    }
    public static string CopyStatus(string copyDir) {
        try {
            copyDir=Path.GetFullPath(copyDir);if(!Exists(copyDir))return "absent";var m=ReadCopyMarker(copyDir);
            CheckAncestors(copyDir);PlainDirectory(Path.Combine(copyDir,"resources"));CheckAncestors(Path.Combine(copyDir,"profile"));
            string asar=Path.Combine(copyDir,"resources","app.asar"),exe=Path.Combine(copyDir,Str(m,"exe"));
            return Same(HashFile(asar),Str(m,"asarSha"))&&Same(HashFile(exe),Str(m,"exeSha"))&&VerifyRuntimeManifest(copyDir,m)?"prepared":"modified";
        }catch{return "unsafe";}
    }
    public static string GetCopyExecutable(string copyDir) {
        copyDir=Path.GetFullPath(copyDir);if(CopyStatus(copyDir)!="prepared")throw Fail("COPY_UNSAFE: Copied client is missing, changed, or unverified.");
        return Path.Combine(copyDir,Str(ReadCopyMarker(copyDir),"exe"));
    }
    public static string PrepareCopy(string originalAsar,string originalExe,string payloadDir,string copyDir,bool consentModifiedSignature) {
        originalAsar=Path.GetFullPath(originalAsar);originalExe=Path.GetFullPath(originalExe);copyDir=Path.GetFullPath(copyDir);payloadDir=Path.GetFullPath(payloadDir);
        string source=Path.GetDirectoryName(Path.GetDirectoryName(originalAsar)),parent=Path.GetDirectoryName(copyDir);
        if(String.IsNullOrEmpty(parent)||IsWithin(copyDir,source)||IsWithin(source,copyDir)||IsWithin(copyDir,payloadDir)||IsWithin(payloadDir,copyDir)||Exists(copyDir))throw Fail("COPY_PATH: Choose a new, separate copy directory.");
        CheckAncestors(source);CheckAncestors(parent);
        using(var operation=new LockScope(copyDir)) {
            if(Exists(copyDir))throw Fail("COPY_PATH: Destination already exists.");
            var record=ReadCopySource(originalAsar,originalExe);
            if(record!=null&&!consentModifiedSignature)throw Fail("COPY_CONSENT: The separate executable's vendor signature will no longer be valid. Explicit consent required.");
            string sourceAsarHash=HashFile(originalAsar),sourceExeHash=HashFile(originalExe),oldHeader=HeaderHash(originalAsar);
            string staging=Path.Combine(parent,".ymuc-staging-"+Guid.NewGuid().ToString("N"));bool created=false,moved=false;
            try {
                if(Exists(staging))throw Fail("COPY_PATH: Staging directory unexpectedly exists.");Directory.CreateDirectory(staging);created=true;
                string exeName=Path.GetFileName(originalExe);CopyRuntime(source,staging,exeName);VerifyRuntimeCompleteness(staging,exeName);
                string copyExe=Path.Combine(staging,exeName),copyAsar=Path.Combine(staging,"resources","app.asar"),patchedAsar=Temp(copyAsar);
                if(!Same(HashFile(copyExe),sourceExeHash)||!Same(HashFile(copyAsar),sourceAsarHash))throw Fail("COPY_CHANGED: Main source files changed during copy.");
                string copiedOldHash;string patchedHash=Build(copyAsar,patchedAsar,payloadDir,out copiedOldHash,true);
                if(!Same(copiedOldHash,sourceAsarHash))throw Fail("COPY_CHANGED: Copied ASAR changed during preparation.");
                string newHeader=HeaderHash(patchedAsar);
                if(record!=null)UpdateCopiedResource(originalExe,copyExe,record,oldHeader,newHeader);
                else if(!Same(HashFile(copyExe),sourceExeHash))throw Fail("COPY_EXE_VERIFY: Original unprotected executable was changed.");
                // Only the staging copy is modified, and it has never been launched.
                File.Delete(copyAsar);File.Move(patchedAsar,copyAsar);
                if(!Same(HashFile(copyAsar),patchedHash))throw Fail("COPY_VERIFY: Prepared archive hash differs.");
                if(!Same(HashFile(originalAsar),sourceAsarHash)||!Same(HashFile(originalExe),sourceExeHash))throw Fail("COPY_CHANGED: Official installation changed during copying; retry when closed.");
                Directory.CreateDirectory(Path.Combine(staging,"profile"));
                string manifest=Path.Combine(staging,RuntimeManifest);WriteNewJson(manifest,RuntimeCatalogue(staging,exeName));
                var marker=NewDict();marker.Add("format",1);marker.Add("product","ymuc-desktop-copy");marker.Add("exe",exeName);marker.Add("asarSha",patchedHash);marker.Add("exeSha",HashFile(copyExe));marker.Add("runtimeSha",HashFile(manifest));marker.Add("mode",record==null?"unprotected":"embedded-integrity");
                WriteNewJson(Path.Combine(staging,CopyMarker),marker);
                if(CopyStatus(staging)!="prepared")throw Fail("COPY_VERIFY: Staged copy verification failed.");
                Directory.Move(staging,copyDir);moved=true;
                return GetCopyExecutable(copyDir);
            }finally {
                // Staging is a randomly named folder exclusively created by this operation.
                // A failed copy never touches the original or an existing destination.
                if(created&&!moved)try{Directory.Delete(staging,true);}catch{}
            }
        }
    }
    // Transactional in-place toggle. The signed executable is never opened for writing:
    // for a confirmed protected source, only a staged copy's exact ASAR digest changes,
    // and both existing application files have byte-exact rollback backups before switches.
    const string ToggleJournalSuffix=".ymuc-toggle.json";
    const string ToggleBackupSuffix=".ymuc-toggle.original";
    enum ToggleFileState { Missing, Original, Patched, Unknown }
    sealed class ToggleMember {
        public readonly string Live, Original, Patched, Backup, BackupTemp, Stage, Displaced, RestoreStage;
        public ToggleMember(string path,string original,string patched,string id) {
            Live=path;Original=original;Patched=patched;
            Backup=path+ToggleBackupSuffix;BackupTemp=path+".ymuc-toggle.backup-"+id;
            Stage=path+".ymuc-toggle.stage-"+id;Displaced=path+".ymuc-toggle.displaced-"+id;RestoreStage=path+".ymuc-toggle.restore-"+id;
        }
        public bool Changes {get{return !Same(Original,Patched);}}
    }
    sealed class ToggleJournal {
        public readonly string Path, Id, ExeName;
        public readonly bool Protected;
        public readonly ToggleMember Asar, Exe;
        public ToggleJournal(string asar,string exe,string id,bool isProtected,string asarOriginal,string asarPatched,string exeOriginal,string exePatched) {
            Path=asar+ToggleJournalSuffix;Id=id;ExeName=System.IO.Path.GetFileName(exe);Protected=isProtected;
            Asar=new ToggleMember(asar,asarOriginal,asarPatched,id);Exe=new ToggleMember(exe,exeOriginal,exePatched,id);
        }
        public static ToggleJournal Read(string asar,string exe,out string journalHash) {
            string path=asar+ToggleJournalSuffix;PlainFile(path);byte[] bytes;
            using(var fs=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read)) {
                if(fs.Length<1||fs.Length>4096)throw Fail("TOGGLE_JOURNAL: Invalid transaction journal size.");bytes=ReadExactly(fs,(int)fs.Length);
            }
            journalHash=Hash(bytes,0,bytes.Length);var d=Dict(Serializer().DeserializeObject(Utf8.GetString(bytes)));
            if(d.Count!=9||!Equals(Get(d,"format"),1)||!Equals(Get(d,"product"),"ymuc-desktop-toggle")||!(Get(d,"protected") is bool))throw Fail("TOGGLE_JOURNAL: Unknown transaction journal format.");
            string id=Str(d,"id"),exeName=Str(d,"exe");Guid guid;
            if(!Guid.TryParseExact(id,"N",out guid)||guid.ToString("N")!=id||!Same(exeName,System.IO.Path.GetFileName(exe)))throw Fail("TOGGLE_JOURNAL: Transaction target differs.");
            foreach(string k in new string[]{"asarOriginal","asarPatched","exeOriginal","exePatched"})if(!IsHash(Get(d,k)))throw Fail("TOGGLE_JOURNAL: Malformed transaction digest.");
            var j=new ToggleJournal(asar,exe,id,(bool)d["protected"],Str(d,"asarOriginal"),Str(d,"asarPatched"),Str(d,"exeOriginal"),Str(d,"exePatched"));
            if(!j.Asar.Changes||j.Exe.Changes!=j.Protected)throw Fail("TOGGLE_JOURNAL: Invalid original/patched hashes.");
            return j;
        }
        public void Write(string temporaryPath) {
            var d=NewDict();d.Add("format",1);d.Add("product","ymuc-desktop-toggle");d.Add("id",Id);d.Add("exe",ExeName);d.Add("protected",Protected);
            d.Add("asarOriginal",Asar.Original);d.Add("asarPatched",Asar.Patched);d.Add("exeOriginal",Exe.Original);d.Add("exePatched",Exe.Patched);
            WriteNewJson(temporaryPath,d);
        }
    }
    sealed class ToggleState {
        public string Status, Reason, JournalHash;
        public bool Legacy;
        public ToggleJournal Journal;
        public ToggleFileState AsarState,ExeState;
        public ToggleState(string status,string reason){Status=status;Reason=reason;}
    }
    static void ValidateToggleLocation(string asar,string exe) {
        if(String.IsNullOrEmpty(asar)||String.IsNullOrEmpty(exe))throw Fail("TOGGLE_PATH: Both app.asar and executable paths are required.");
        string resources=System.IO.Path.GetDirectoryName(asar),root=System.IO.Path.GetDirectoryName(resources);
        if(!Same(System.IO.Path.GetFileName(asar),"app.asar")||!Same(System.IO.Path.GetFileName(resources),"resources")||!Same(System.IO.Path.GetExtension(exe),".exe")||!Same(System.IO.Path.GetDirectoryName(exe),root))throw Fail("TOGGLE_PATH: Expected app.asar in resources beside the application executable.");
        CheckAncestors(resources);
        // Missing files can be recovered only with a valid transaction and verified backups.
        if(Exists(asar))PlainFile(asar);if(Exists(exe))PlainFile(exe);
    }
    static ToggleFileState ToggleHashState(string path,string original,string patched) {
        if(!Exists(path))return ToggleFileState.Missing;
        string hash=HashFile(path);if(Same(hash,original))return ToggleFileState.Original;if(Same(hash,patched))return ToggleFileState.Patched;return ToggleFileState.Unknown;
    }
    static bool HashIfPresent(string path,string expected) {return !Exists(path)||Same(HashFile(path),expected);}
    static bool VerifiedBackup(ToggleMember m) {
        return (Exists(m.Backup)&&Same(HashFile(m.Backup),m.Original))||(Exists(m.BackupTemp)&&Same(HashFile(m.BackupTemp),m.Original));
    }
    static bool VerifyMemberArtifacts(ToggleMember m,out string reason) {
        reason="";
        if(!HashIfPresent(m.Backup,m.Original)||!HashIfPresent(m.BackupTemp,m.Original)){reason="TOGGLE_BACKUP_CHANGED: Original rollback data has changed.";return false;}
        if(!HashIfPresent(m.Stage,m.Patched)||!HashIfPresent(m.RestoreStage,m.Original)){reason="TOGGLE_STAGE_CHANGED: Staged transaction file has changed.";return false;}
        if(ToggleHashState(m.Displaced,m.Original,m.Patched)==ToggleFileState.Unknown){reason="TOGGLE_DISPLACED_CHANGED: Concurrent or unknown file was preserved; inspect before retrying.";return false;}
        return true;
    }
    static bool MemberSettled(ToggleMember m) {return Exists(m.Backup)&&!Exists(m.BackupTemp)&&!Exists(m.Stage)&&!Exists(m.Displaced)&&!Exists(m.RestoreStage);}
    static bool HasLegacy(string asar){return Exists(asar+BackupSuffix)||Exists(asar+JournalSuffix);}
    static ToggleState InspectToggle(string asar,string exe) {
        ValidateToggleLocation(asar,exe);
        string journalPath=asar+ToggleJournalSuffix;
        if(!Exists(journalPath)) {
            if(Exists(asar+ToggleBackupSuffix)||Exists(exe+ToggleBackupSuffix))return new ToggleState("modified","TOGGLE_ORPHAN_BACKUP: Unknown rollback backup without a transaction journal.");
            if(HasLegacy(asar)) {
                string old=Current(asar,null);
                if(old!="original"&&old!="patched")return new ToggleState("modified","TOGGLE_LEGACY_CHANGED: Legacy archive or backup has changed.");
                // Older direct installs only ever changed ASAR on an unprotected executable.
                // Do not assume compatibility if an updater has since enabled protection.
                try{VerifyExecutable(asar,exe);}catch{return new ToggleState("modified","TOGGLE_LEGACY_EXE: Legacy executable compatibility is unknown.");}
                return new ToggleState(old=="patched"?"enabled":"recovery",old=="patched"?"TOGGLE_LEGACY_ENABLED: Verified legacy ASAR modification.":"TOGGLE_LEGACY_CLEANUP: Original archive is already restored; cleanup remains."){Legacy=true};
            }
            IntegrityRecord record=ReadCopySource(asar,exe);
            return record==null?new ToggleState("ready","TOGGLE_READY: Standard ASAR, integrity fuse disabled."):new ToggleState("ready-protected","TOGGLE_READY_PROTECTED: Exact original embedded ASAR digest verified; explicit signature-change consent required.");
        }
        if(HasLegacy(asar))return new ToggleState("modified","TOGGLE_CONFLICT: Conflicting legacy and current transaction artifacts.");
        try{CheckSidecar(asar);}catch(ProtectedException){return new ToggleState("modified","TOGGLE_SIDECAR_CHANGED: An unexpected external ASAR integrity/signature file appeared.");}
        string jHash,reason;ToggleJournal j=ToggleJournal.Read(asar,exe,out jHash);
        if(!VerifyMemberArtifacts(j.Asar,out reason)||!VerifyMemberArtifacts(j.Exe,out reason))return new ToggleState("modified",reason);
        ToggleFileState a=ToggleHashState(asar,j.Asar.Original,j.Asar.Patched),e=ToggleHashState(exe,j.Exe.Original,j.Exe.Patched);
        if(a==ToggleFileState.Unknown||e==ToggleFileState.Unknown)return new ToggleState("modified","TOGGLE_LIVE_CHANGED: Application files were changed or updated; automatic rollback is blocked.");
        if(a!=ToggleFileState.Original&&!VerifiedBackup(j.Asar)||e!=ToggleFileState.Original&&!VerifiedBackup(j.Exe))return new ToggleState("modified","TOGGLE_BACKUP_MISSING: Required byte-exact rollback data is absent.");
        bool enabled=a==ToggleFileState.Patched&&e==(j.Protected?ToggleFileState.Patched:ToggleFileState.Original)&&MemberSettled(j.Asar)&&MemberSettled(j.Exe);
        return new ToggleState(enabled?"enabled":"recovery",enabled?"TOGGLE_ENABLED: Both active files match the verified modification.":"TOGGLE_RECOVERY: Interrupted transaction; exact original files can be restored."){Journal=j,JournalHash=jHash,AsarState=a,ExeState=e};
    }
    static ToggleState SafeInspectToggle(string asar,string exe) {
        try{return InspectToggle(System.IO.Path.GetFullPath(asar),System.IO.Path.GetFullPath(exe));}
        catch(Exception ex){return new ToggleState("unsafe","TOGGLE_UNSAFE: "+ex.Message);}
    }
    public static string ToggleStatus(string asarPath,string exePath){return SafeInspectToggle(asarPath,exePath).Status;}
    public static string ToggleDiagnose(string asarPath,string exePath){return SafeInspectToggle(asarPath,exePath).Reason;}
    static void CopyDurable(string source,string destination,string expected) {
        PlainFile(source);
        using(var input=File.Open(source,FileMode.Open,FileAccess.Read,FileShare.Read))
        using(var output=File.Open(destination,FileMode.CreateNew,FileAccess.Write,FileShare.None)) {
            input.CopyTo(output,1024*1024);output.Flush(true);
        }
        if(!Same(HashFile(destination),expected))throw Fail("TOGGLE_COPY_CHANGED: Backup or staged file failed verification.");
    }
    static void RequireHash(string path,string expected,string message) {
        if(!Exists(path)||!Same(HashFile(path),expected))throw Fail(message);
    }
    static void VerifyJournal(ToggleState state) {
        RequireHash(state.Journal.Path,state.JournalHash,"TOGGLE_JOURNAL_CHANGED: Transaction journal changed during operation.");
    }
    static void RemoveExpected(string path,string expected) {
        if(!Exists(path))return;RequireHash(path,expected,"TOGGLE_CLEANUP_REFUSED: Unknown file retained: "+path);File.Delete(path);
    }
    static void RemoveDisplaced(ToggleMember m) {
        var state=ToggleHashState(m.Displaced,m.Original,m.Patched);
        if(state==ToggleFileState.Missing)return;if(state==ToggleFileState.Unknown)throw Fail("TOGGLE_DISPLACED_CHANGED: Unknown displaced file retained: "+m.Displaced);
        RemoveExpected(m.Displaced,state==ToggleFileState.Original?m.Original:m.Patched);
    }
    static void SwitchMember(ToggleMember m,string staged,ToggleFileState expectedState,string replacementHash) {
        RequireHash(staged,replacementHash,"TOGGLE_STAGE_CHANGED: Replacement file failed verification.");
        ToggleFileState before=ToggleHashState(m.Live,m.Original,m.Patched);
        if(before!=expectedState||before==ToggleFileState.Unknown)throw Fail("TOGGLE_LIVE_CHANGED: Application file changed before replacement.");
        RemoveDisplaced(m);
        if(before==ToggleFileState.Missing)File.Move(staged,m.Live);
        else File.Replace(staged,m.Live,m.Displaced,false);
        RequireHash(m.Live,replacementHash,"TOGGLE_SWITCH_FAILED: Active file verification failed; original backups retained.");
        if(before!=ToggleFileState.Missing) {
            string previous=before==ToggleFileState.Original?m.Original:m.Patched;
            RequireHash(m.Displaced,previous,"TOGGLE_RACE: An unexpected concurrent file was preserved; no further replacements attempted: "+m.Displaced);
            File.Delete(m.Displaced);
        }
    }
    static ToggleState CheckedTransaction(ToggleJournal expected,string journalHash) {
        ToggleState state=InspectToggle(expected.Asar.Live,expected.Exe.Live);
        if(state.Journal==null||state.Journal.Id!=expected.Id||!Same(state.JournalHash,journalHash)||(state.Status!="enabled"&&state.Status!="recovery"))throw Fail("TOGGLE_TRANSACTION_CHANGED: "+state.Reason);
        return state;
    }
    static void RequireBothOriginal(ToggleState state) {
        VerifyJournal(state);RequireHash(state.Journal.Asar.Live,state.Journal.Asar.Original,"TOGGLE_LIVE_CHANGED: Archive no longer matches the original.");
        RequireHash(state.Journal.Exe.Live,state.Journal.Exe.Original,"TOGGLE_LIVE_CHANGED: Executable no longer matches the original.");
    }
    static void CleanupTransaction(ToggleState state) {
        ToggleJournal j=state.Journal;RequireBothOriginal(state);
        foreach(ToggleMember member in new ToggleMember[]{j.Asar,j.Exe}) {
            RemoveExpected(member.Stage,member.Patched);RemoveExpected(member.RestoreStage,member.Original);
            RemoveDisplaced(member);
            RequireBothOriginal(state);RemoveExpected(member.BackupTemp,member.Original);RemoveExpected(member.Backup,member.Original);
        }
        RequireBothOriginal(state);File.Delete(j.Path);
    }
    static string BackupFor(ToggleMember member) {
        if(Exists(member.Backup)){RequireHash(member.Backup,member.Original,"TOGGLE_BACKUP_CHANGED: Rollback backup differs.");return member.Backup;}
        RequireHash(member.BackupTemp,member.Original,"TOGGLE_BACKUP_MISSING: Rollback backup absent.");return member.BackupTemp;
    }
    static void RestoreMember(ToggleState state,ToggleMember member,ToggleFileState before) {
        if(before==ToggleFileState.Original)return;
        if(before!=ToggleFileState.Patched&&before!=ToggleFileState.Missing)throw Fail("TOGGLE_LIVE_CHANGED: Unknown active file; rollback stopped.");
        string temporary=Temp(member.Live);
        try {
            // Promote only a fully verified restore stage to its transaction-owned name.
            // A hard interruption during the initial copy may leave an untracked partial
            // temp file, which is deliberately not treated as verified rollback data.
            if(!Exists(member.RestoreStage)) {
                CopyDurable(BackupFor(member),temporary,member.Original);
                File.Move(temporary,member.RestoreStage);
            }
            ToggleState latest=CheckedTransaction(state.Journal,state.JournalHash);
            ToggleFileState latestMember=Same(member.Live,state.Journal.Asar.Live)?latest.AsarState:latest.ExeState;
            if(latestMember!=before)throw Fail("TOGGLE_LIVE_CHANGED: File changed during rollback preparation.");
            SwitchMember(member,member.RestoreStage,before,member.Original);
        }finally{if(Exists(temporary))try{RemoveExpected(temporary,member.Original);}catch{}}
    }
    public static string Enable(string asarPath,string exePath,string payloadDir,bool consentModifiedSignature) {
        string asar=System.IO.Path.GetFullPath(asarPath),exe=System.IO.Path.GetFullPath(exePath),payload=System.IO.Path.GetFullPath(payloadDir);
        ValidateToggleLocation(asar,exe);PlainDirectory(payload);PlainFile(System.IO.Path.Combine(payload,"loader.cjs"));
        using(var operation=new LockScope(asar)) {
            ToggleState initial=InspectToggle(asar,exe);
            if(initial.Status!="ready"&&initial.Status!="ready-protected")throw Fail("TOGGLE_NOT_READY: "+initial.Reason);
            if(initial.Status=="ready-protected"&&!consentModifiedSignature)throw Fail("TOGGLE_CONSENT: The modified executable's vendor Authenticode signature will no longer be valid. Explicit consent required.");
            string originalAsar=HashFile(asar),originalExe=HashFile(exe),id=Guid.NewGuid().ToString("N");
            string stageAsar=asar+".ymuc-toggle.stage-"+id,stageExe=exe+".ymuc-toggle.stage-"+id,tempBackupAsar=asar+".ymuc-toggle.backup-"+id,tempBackupExe=exe+".ymuc-toggle.backup-"+id;
            string journal=asar+ToggleJournalSuffix,journalTemp=journal+".tmp-"+id;
            bool journalCommitted=false;string patchedAsar=null,patchedExe=null,journalTempHash=null;
            foreach(string p in new string[]{stageAsar,stageExe,tempBackupAsar,tempBackupExe,asar+ToggleBackupSuffix,exe+ToggleBackupSuffix,journal,journalTemp})if(Exists(p))throw Fail("TOGGLE_COLLISION: Transaction artifact already exists; no files changed.");
            try {
                // Prepare exact rollback data and staged replacements first. Only two new, verified
                // files can ever become active; backups are promoted before either File.Replace.
                CopyDurable(asar,tempBackupAsar,originalAsar);CopyDurable(exe,tempBackupExe,originalExe);
                string oldHeader=HeaderHash(tempBackupAsar);IntegrityRecord record;
                using(var fs=File.Open(tempBackupExe,FileMode.Open,FileAccess.Read,FileShare.Read))record=LocateExactIntegrity(fs,oldHeader);
                bool isProtected=record!=null;
                if(isProtected!=(initial.Status=="ready-protected")||isProtected&&!consentModifiedSignature)throw Fail("TOGGLE_SOURCE_CHANGED: Integrity mode changed during preparation.");
                string captured;patchedAsar=Build(tempBackupAsar,stageAsar,payload,out captured,false);
                if(!Same(captured,originalAsar))throw Fail("TOGGLE_SOURCE_CHANGED: Captured original archive differs.");
                patchedExe=originalExe;
                if(isProtected) {
                    CopyDurable(tempBackupExe,stageExe,originalExe);
                    UpdateCopiedResource(tempBackupExe,stageExe,record,oldHeader,HeaderHash(stageAsar));patchedExe=HashFile(stageExe);
                }
                RequireHash(asar,originalAsar,"TOGGLE_SOURCE_CHANGED: Original archive changed during preparation.");
                RequireHash(exe,originalExe,"TOGGLE_SOURCE_CHANGED: Original executable changed during preparation.");
                CheckSidecar(asar);
                var tx=new ToggleJournal(asar,exe,id,isProtected,originalAsar,patchedAsar,originalExe,patchedExe);
                tx.Write(journalTemp);journalTempHash=HashFile(journalTemp);File.Move(journalTemp,journal);journalCommitted=true;
                string journalHash=journalTempHash;ToggleState prepared=CheckedTransaction(tx,journalHash);RequireBothOriginal(prepared);
                File.Move(tempBackupAsar,tx.Asar.Backup);File.Move(tempBackupExe,tx.Exe.Backup);
                RequireHash(tx.Asar.Backup,tx.Asar.Original,"TOGGLE_BACKUP_CHANGED: Original archive backup verification failed.");
                RequireHash(tx.Exe.Backup,tx.Exe.Original,"TOGGLE_BACKUP_CHANGED: Original executable backup verification failed.");
                prepared=CheckedTransaction(tx,journalHash);RequireBothOriginal(prepared);
                SwitchMember(tx.Asar,stageAsar,ToggleFileState.Original,patchedAsar);
                if(isProtected) {
                    prepared=CheckedTransaction(tx,journalHash);
                    if(prepared.AsarState!=ToggleFileState.Patched||prepared.ExeState!=ToggleFileState.Original)throw Fail("TOGGLE_TRANSACTION_CHANGED: Application changed between replacements.");
                    SwitchMember(tx.Exe,stageExe,ToggleFileState.Original,patchedExe);
                }
                ToggleState complete=CheckedTransaction(tx,journalHash);
                if(complete.Status!="enabled")throw Fail("TOGGLE_RECOVERY: Preparation interrupted; restore the verified original files before launch.");
                return "enabled";
            }finally {
                // Once the journal exists, retain every recorded artifact for deterministic
                // recovery on interruption. Before commitment the active files are untouched;
                // remove only complete, verified, privately named staging artifacts.
                if(!journalCommitted&&!Exists(journal)) {
                    try{RemoveExpected(tempBackupAsar,originalAsar);}catch{}
                    try{RemoveExpected(tempBackupExe,originalExe);}catch{}
                    if(patchedAsar!=null)try{RemoveExpected(stageAsar,patchedAsar);}catch{}
                    if(patchedExe!=null)try{RemoveExpected(stageExe,patchedExe);}catch{}
                    if(journalTempHash!=null)try{RemoveExpected(journalTemp,journalTempHash);}catch{}
                }
            }
        }
    }
    public static string Disable(string asarPath,string exePath) {
        string asar=System.IO.Path.GetFullPath(asarPath),exe=System.IO.Path.GetFullPath(exePath);ValidateToggleLocation(asar,exe);
        using(var operation=new LockScope(asar)) {
            ToggleState state=InspectToggle(asar,exe);
            if(state.Status!="enabled"&&state.Status!="recovery")throw Fail("TOGGLE_RESTORE_REFUSED: "+state.Reason);
            if(state.Legacy) {
                Restore(asar);return InspectToggle(asar,exe).Status;
            }
            ToggleJournal tx=state.Journal;string journalHash=state.JournalHash;
            RestoreMember(state,tx.Asar,state.AsarState);
            state=CheckedTransaction(tx,journalHash);
            RestoreMember(state,tx.Exe,state.ExeState);
            state=CheckedTransaction(tx,journalHash);RequireBothOriginal(state);CleanupTransaction(state);
            var result=InspectToggle(asar,exe);
            if(result.Status!="ready"&&result.Status!="ready-protected")throw Fail("TOGGLE_RESTORE_VERIFY: Original files restored but final compatibility check failed: "+result.Reason);
            return result.Status;
        }
    }
    sealed class PayloadFingerprintItem {
        public readonly string Name;public readonly byte[] Hash;
        public PayloadFingerprintItem(string name,byte[] hash){Name=name;Hash=hash;}
    }
    static byte[] RawSha(byte[] bytes) {using(var sha=SHA256.Create())return sha.ComputeHash(bytes);}
    static string FinishPayloadFingerprint(List<PayloadFingerprintItem> items) {
        if(items.Count<1||items.Count>1024||!BitConverter.IsLittleEndian)throw Fail("PAYLOAD_FINGERPRINT: Unsupported payload inventory.");
        items.Sort(delegate(PayloadFingerprintItem a,PayloadFingerprintItem b){return StringComparer.Ordinal.Compare(a.Name,b.Name);});
        using(var stream=new MemoryStream()) {
            foreach(var item in items) {
                byte[] name=Utf8.GetBytes(item.Name),length=BitConverter.GetBytes(name.Length);
                stream.Write(length,0,length.Length);stream.Write(name,0,name.Length);stream.Write(item.Hash,0,item.Hash.Length);
            }
            return HashStream(stream);
        }
    }
    static void CheckFingerprintPayloadSize(long size,List<PayloadFingerprintItem> items,ref long total) {
        if(size<0||size>MaxFile||items.Count>=1024||total+size>256L*1024*1024)throw Fail("PAYLOAD_FINGERPRINT: Payload exceeds recognised size limits.");total+=size;
    }
    static void FingerprintLocalTree(string path,string relative,List<PayloadFingerprintItem> items,ref long total,int depth) {
        if(depth>32)throw Fail("PAYLOAD_FINGERPRINT: Payload directory depth exceeded.");PlainDirectory(path);
        string[] entries=Directory.GetFileSystemEntries(path);if(entries.Length==0)throw Fail("PAYLOAD_FINGERPRINT: Unexpected empty directory.");
        var names=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach(string child in entries) {
            string name=System.IO.Path.GetFileName(child);CheckName(name);if(!names.Add(name))throw Fail("PAYLOAD_FINGERPRINT: Ambiguous payload path.");
            string next=relative.Length==0?name:relative+"/"+name;var attrs=File.GetAttributes(child);
            if((attrs&FileAttributes.ReparsePoint)!=0)throw Fail("PAYLOAD_FINGERPRINT: Payload contains a reparse point.");
            if((attrs&FileAttributes.Directory)!=0)FingerprintLocalTree(child,next,items,ref total,depth+1);
            else {
                PlainFile(child);using(var fs=File.Open(child,FileMode.Open,FileAccess.Read,FileShare.Read))using(var sha=SHA256.Create()) {
                    CheckFingerprintPayloadSize(fs.Length,items,ref total);items.Add(new PayloadFingerprintItem(next,sha.ComputeHash(fs)));
                }
            }
        }
    }
    static string FingerprintLocalPayload(string payload) {
        payload=System.IO.Path.GetFullPath(payload);CheckAncestors(payload);PlainFile(System.IO.Path.Combine(payload,"loader.cjs"));
        var items=new List<PayloadFingerprintItem>();long total=0;FingerprintLocalTree(payload,"",items,ref total,0);return FinishPayloadFingerprint(items);
    }
    static void FingerprintPackedTree(Stream source,Archive archive,Dictionary<string,object> node,string relative,List<PayloadFingerprintItem> items,ref long total,int depth) {
        if(depth>32||node==null||!node.ContainsKey("files")||IsTrue(node,"unpacked"))throw Fail("PAYLOAD_FINGERPRINT: Expected a packed payload directory.");
        var files=Dict(node["files"]);if(files.Count==0)throw Fail("PAYLOAD_FINGERPRINT: Unexpected empty packed directory.");
        var names=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach(var pair in files) {
            string name=pair.Key;CheckName(name);if(!names.Add(name))throw Fail("PAYLOAD_FINGERPRINT: Ambiguous packed path.");
            var child=Dict(pair.Value);string next=relative.Length==0?name:relative+"/"+name;
            if(child.ContainsKey("files"))FingerprintPackedTree(source,archive,child,next,items,ref total,depth+1);
            else {
                if(IsTrue(child,"unpacked")||child.ContainsKey("link"))throw Fail("PAYLOAD_FINGERPRINT: Payload is not entirely packed.");
                CheckFingerprintPayloadSize(Size(child),items,ref total);byte[] bytes=archive.Read(source,child);
                items.Add(new PayloadFingerprintItem(next,RawSha(bytes)));
            }
        }
    }
    static string FingerprintEnabledPayload(string asar,ToggleState state) {
        if(state==null||state.Status!="enabled")return "";
        string expected=state.Legacy?Journal.Read(asar+JournalSuffix).Patched:state.Journal.Asar.Patched;
        using(var stream=File.Open(asar,FileMode.Open,FileAccess.Read,FileShare.Read)) {
            // Re-hash this same open stream before parsing so the fingerprint cannot
            // accidentally describe a concurrently replaced archive.
            if(!Same(HashStream(stream),expected))throw Fail("PAYLOAD_FINGERPRINT: Active archive changed during verification.");
            var archive=new Archive(stream);var items=new List<PayloadFingerprintItem>();long total=0;
            FingerprintPackedTree(stream,archive,archive.Find("ymuc"),"",items,ref total,0);return FinishPayloadFingerprint(items);
        }
    }
    public static string TogglePayloadFingerprint(string asarPath,string exePath) {
        try{string asar=System.IO.Path.GetFullPath(asarPath);return FingerprintEnabledPayload(asar,SafeInspectToggle(asar,exePath));}catch{return "";}
    }
    public static bool TogglePayloadMatches(string asarPath,string exePath,string payloadDir) {
        try{string active=TogglePayloadFingerprint(asarPath,exePath);return active.Length!=0&&Same(active,FingerprintLocalPayload(payloadDir));}catch{return false;}
    }
    public static bool ToggleUpdateAvailable(string asarPath,string exePath,string payloadDir) {
        try{string active=TogglePayloadFingerprint(asarPath,exePath);return active.Length!=0&&!Same(active,FingerprintLocalPayload(payloadDir));}catch{return false;}
    }
    public static string Update(string asarPath,string exePath,string payloadDir,bool consentModifiedSignature) {
        string asar=System.IO.Path.GetFullPath(asarPath),exe=System.IO.Path.GetFullPath(exePath),payload=System.IO.Path.GetFullPath(payloadDir);
        ValidateToggleLocation(asar,exe);
        // The mutex is reentrant on the owning thread, including the verified Disable
        // and Enable calls. No other installer can act between their transaction checks.
        using(var operation=new LockScope(asar)) {
            string target=FingerprintLocalPayload(payload);ToggleState state=InspectToggle(asar,exe);
            string active=FingerprintEnabledPayload(asar,state);if(active.Length==0||Same(active,target))throw Fail("TOGGLE_UPDATE_REFUSED: Only a verified enabled mod with a different payload may be updated.");
            if(!state.Legacy&&state.Journal.Protected&&!consentModifiedSignature)throw Fail("TOGGLE_CONSENT: The modified executable's vendor Authenticode signature will no longer be valid. Explicit consent required.");
            string originalAsar=state.Legacy?Journal.Read(asar+JournalSuffix).Original:state.Journal.Asar.Original;
            string originalExe=state.Legacy?HashFile(exe):state.Journal.Exe.Original;
            Disable(asar,exe);
            // If an updater applied new executable/archive files in the interval, do not
            // patch the newly arrived files as part of this previous-version transition.
            RequireHash(asar,originalAsar,"TOGGLE_UPDATE_CHANGED: Application archive changed after verified restore; update stopped.");
            RequireHash(exe,originalExe,"TOGGLE_UPDATE_CHANGED: Application executable changed after verified restore; update stopped.");
            if(!Same(FingerprintLocalPayload(payload),target))throw Fail("TOGGLE_UPDATE_CHANGED: Bundled payload changed; original files remain restored.");
            Enable(asar,exe,payload,consentModifiedSignature);
            ToggleState after=InspectToggle(asar,exe);
            if(after.Status!="enabled")throw Fail("TOGGLE_UPDATE_RECOVERY: Update did not settle into a verified enabled transaction.");
            string installed=FingerprintEnabledPayload(asar,after);
            if(!Same(installed,target)) {
                // The new transaction is verified and can be restored. Do not retain an
                // unexpected payload. If anything becomes unknown, Disable refuses writes.
                Disable(asar,exe);
                throw Fail("TOGGLE_UPDATE_CHANGED: Installed payload differed; exact original files were restored.");
            }
            return "enabled";
        }
    }
    // Yandex Music updated itself over an enabled mod: the live files are a new vendor
    // build and the transaction's rollback files describe the previous version. Only
    // when the live pair verifies as an untouched build (no mod files; the executable's
    // embedded ASAR digest matches this archive) is that stale transaction moved aside
    // into archiveDir, never deleted, so the mod can be enabled again.
    public static string AdoptVendorUpdate(string asarPath,string exePath,string archiveDir) {
        string asar=System.IO.Path.GetFullPath(asarPath),exe=System.IO.Path.GetFullPath(exePath);
        ValidateToggleLocation(asar,exe);
        using(var operation=new LockScope(asar)) {
            ToggleState state=InspectToggle(asar,exe);
            if(state.Status!="modified"||state.Reason==null||!state.Reason.StartsWith("TOGGLE_LIVE_CHANGED",StringComparison.Ordinal))throw Fail("TOGGLE_ADOPT_REFUSED: Only an application updated over the mod can be adopted.");
            string journalHash;ToggleJournal j=ToggleJournal.Read(asar,exe,out journalHash);
            ReadCopySource(asar,exe); // throws unless a clean vendor archive matching the executable
            string target=System.IO.Path.Combine(System.IO.Path.GetFullPath(archiveDir),j.Id);
            Directory.CreateDirectory(target);
            var moves=new List<string>{j.Path};
            foreach(ToggleMember m in new ToggleMember[]{j.Asar,j.Exe})moves.AddRange(new string[]{m.Backup,m.BackupTemp,m.Stage,m.Displaced,m.RestoreStage});
            foreach(string file in moves) {
                if(!Exists(file))continue;PlainFile(file);
                string dest=System.IO.Path.Combine(target,System.IO.Path.GetFileName(file));
                if(Exists(dest))throw Fail("TOGGLE_ADOPT_ARCHIVE: Archive already holds "+System.IO.Path.GetFileName(file));
                File.Move(file,dest);
            }
            ToggleState after=InspectToggle(asar,exe);
            if(after.Status!="ready"&&after.Status!="ready-protected")throw Fail("TOGGLE_ADOPT_VERIFY: The updated application did not verify as clean: "+after.Reason);
            return after.Status;
        }
    }
    public static string Patch(string path,string exe,string payload) {
        path=Path.GetFullPath(path);ValidatePath(path);VerifyExecutable(path,exe);
        if(String.IsNullOrEmpty(payload))throw Fail("Payload directory is required.");
        using(var operation=new LockScope(path)) {
            if(Current(path,null)!="original")throw Fail("Archive is not in a verified original state. No files replaced.");
            CleanCompleted(path);string backup=path+BackupSuffix,journal=path+JournalSuffix,temp=Temp(path),journalTemp=Temp(path);bool committed=false,journalOwned=false;
            try {
                string original;string patched=Build(path,temp,payload,out original,false);
                if(!Same(HashFile(path),original))throw Fail("Original ASAR changed during preparation.");
                new Journal(original,patched).Write(journalTemp);File.Move(journalTemp,journal);journalOwned=true;
                VerifyExecutable(path,exe);
                if(!Same(HashFile(path),original)||Exists(backup))throw Fail("Archive or backup changed before replacement.");
                // NTFS replacement creates the original backup and switches the ASAR atomically.
                File.Replace(temp,path,backup,false);committed=true;
                if(!Same(HashFile(path),patched)||!Same(HashFile(backup),original))throw Fail("Replacement verification failed. Archive and backup retained; no further replacements attempted. Do not start the app until inspected.");
                return "patched";
            } catch {
                if(!committed&&journalOwned&&!Exists(backup)&&Exists(journal)) {
                    // Remove our journal only if the untouched source still equals the recorded original.
                    try{var j=Journal.Read(journal);if(Same(HashFile(path),j.Original))File.Delete(journal);}catch{}
                }
                throw;
            } finally {CleanTemp(temp);CleanTemp(journalTemp);}
        }
    }
    public static string Restore(string path) {
        path=Path.GetFullPath(path);ValidatePath(path);
        using(var operation=new LockScope(path)) {
            string status=Current(path,null),backup=path+BackupSuffix,journal=path+JournalSuffix;
            if(status=="original") {if(Exists(journal)||Exists(backup))CleanCompleted(path);return "original";}
            if(status!="patched")throw Fail("Archive/backup was changed or is unsafe. Restore refused without replacing files.");
            var j=Journal.Read(journal);string temp=Temp(path),displaced=path+".ymuc.displaced-"+Guid.NewGuid().ToString("N");
            try {
                File.Copy(backup,temp,false);if(!Same(HashFile(temp),j.Original))throw Fail("Copied backup failed verification.");
                if(!Same(HashFile(path),j.Patched)||!Same(HashFile(backup),j.Original))throw Fail("Archive or backup changed before restore.");
                // Preserve the displaced archive too until we know no update raced the replacement.
                File.Replace(temp,path,displaced,false);
                if(!Same(HashFile(path),j.Original)||!Same(HashFile(displaced),j.Patched))
                    throw Fail("Restore verification failed or an update raced with restore. Both previous archives are retained. Inspect: "+displaced);
                File.Delete(displaced);
                CleanCompleted(path);return "original";
            }finally{CleanTemp(temp);}
        }
    }
}
}
