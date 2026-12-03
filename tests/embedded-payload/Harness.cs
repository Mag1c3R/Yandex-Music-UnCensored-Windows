using System;
using System.IO;
using YmucSetup;

internal static class Harness {
    static void Check(bool value,string message) { if(!value)throw new Exception(message); }
    static void Verify(string root) {
        Check(Directory.Exists(root),"root missing");
        Check(File.Exists(Path.Combine(root,"payload","loader.cjs")),"loader absent");
        Check(File.Exists(Path.Combine(root,"payload","renderer","bundle.cjs")),"nested payload absent");
        Check(File.Exists(Path.Combine(root,"addon","ymuc-desktop.js")),"addon absent");
        Check(File.ReadAllText(Path.Combine(root,"payload","loader.cjs"))=="loader", "loader content differs");
        Check(!File.Exists(Path.Combine(root,"manifest.sha256")),"manifest unexpectedly extracted");
    }
    internal static int Main(string[] args) {
        try {
            if(args[0]=="embedded") {
                string root;
                using(var payload=EmbeddedPayload.Open()) {root=payload.Root;Verify(root);}
                Check(!Directory.Exists(root),"embedded cleanup failed");return 0;
            }
            string baseDir=args[2],archive=args[1];
            if(args[0]=="production") {
                string root;
                using(var stream=File.OpenRead(archive))
                using(var payload=EmbeddedPayload.OpenFromStream(stream,baseDir)) {
                    root=payload.Root;
                    Check(File.Exists(Path.Combine(root,"payload","loader.cjs")),"production loader absent");
                    Check(File.Exists(Path.Combine(root,"payload","copy-runtime.cjs")),"production guard absent");
                    Check(File.Exists(Path.Combine(root,"addon","ymuc-desktop.js")),"production addon absent");
                }
                Check(!Directory.Exists(root),"production cleanup failed");return 0;
            }
            if(args[0]=="valid") {
                string root;
                using(var stream=File.OpenRead(archive))
                using(var payload=EmbeddedPayload.OpenFromStream(stream,baseDir)) {
                    root=payload.Root;Verify(root);
                    Check(Path.GetDirectoryName(root)==Path.GetFullPath(baseDir),"unsafe temp location");
                    using(var stream2=File.OpenRead(archive))
                    using(var second=EmbeddedPayload.OpenFromStream(stream2,baseDir)) {Check(second.Root!=root,"temp directory reused");Verify(second.Root);}
                }
                Check(!Directory.Exists(root),"cleanup failed");
                Check(Directory.GetFileSystemEntries(baseDir).Length==0,"unexpected temp remnants");return 0;
            }
            if(args[0]=="foreign") {
                string root;
                using(var stream=File.OpenRead(archive))
                using(var payload=EmbeddedPayload.OpenFromStream(stream,baseDir)) {root=payload.Root;File.WriteAllText(Path.Combine(root,"foreign.txt"),"not owned");}
                Check(File.ReadAllText(Path.Combine(root,"foreign.txt"))=="not owned","cleanup removed unowned file");
                Check(!File.Exists(Path.Combine(root,"payload","loader.cjs")),"cleanup failed for owned loader");
                Directory.Delete(root,true);return 0;
            }
            bool failed=false;
            try{using(var stream=File.OpenRead(archive))using(var payload=EmbeddedPayload.OpenFromStream(stream,baseDir)){} }
            catch{failed=true;}
            Check(failed,"malformed archive was accepted");
            Check(Directory.GetFileSystemEntries(baseDir).Length==0,"failed extraction left temp remnants");
            return 0;
        }catch(Exception e){Console.Error.WriteLine(e);return 1;}
    }
}
