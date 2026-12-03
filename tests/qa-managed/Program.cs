using System;
using System.Linq;
using System.Reflection;
class QaPatcher {
  static int Main(string[] args) {
    try {
      // Invoke production patcher directly. Reflection keeps harness independent
      // of optional public copy APIs until they land, while tests assert behavior.
      if(args.Length<1)throw new ArgumentException("Action required.");
      var type=typeof(Ymuc.AsarPatcher);
      if(String.Equals(args[0],"methods",StringComparison.OrdinalIgnoreCase)) { foreach(var m in type.GetMethods(BindingFlags.Public|BindingFlags.Static))Console.WriteLine(m.ToString()); return 0; }
      if(args[0]=="resource-probe") {
        using(var file=System.IO.File.OpenRead(args[1])) {
          var flags=BindingFlags.NonPublic|BindingFlags.Static;
          int pe=(int)type.GetMethod("ReadPeHeader",flags).Invoke(null,new object[]{file});
          Console.WriteLine("pe="+pe);
          var area=type.GetMethod("ReadPeResourceArea",flags).Invoke(null,new object[]{file,pe});
          if(area==null){Console.WriteLine("area=null");return 0;}
          var bytes=(byte[])area.GetType().GetField("Bytes").GetValue(area);
          Console.WriteLine("size="+bytes.Length+" first="+BitConverter.ToString(bytes.Take(32).ToArray()));
          var dir=type.GetMethod("NamedResourceDirectory",flags).Invoke(null,new object[]{bytes,0,"Integrity"});
          Console.WriteLine("dir="+dir);return 0;
        }
      }
      var method=type.GetMethods(BindingFlags.Public|BindingFlags.Static).Single(m=>String.Equals(m.Name,args[0],StringComparison.OrdinalIgnoreCase)&&m.GetParameters().Length==args.Length-1);
      var parameters=method.GetParameters();
      var actual = args.Skip(1).Select((a,i)=>a=="--null"?null:parameters[i].ParameterType==typeof(bool)?(object)Boolean.Parse(a):(object)a).ToArray();
      var result=method.Invoke(null,actual);
      Console.WriteLine(result ?? "ok");return 0;
    } catch (Exception e) { Console.Error.WriteLine(e.InnerException?.GetType().Name+": "+(e.InnerException?.Message??e.Message));return 2; }
  }
}
