// Test-only adapter for the legacy .NET Framework lexical JSON API on .NET 8.
// This does not ship inside installer and does not model every serializer behavior.
using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Web.Script.Serialization;
namespace System.Web.Script.Serialization {
  public sealed class JavaScriptSerializer {
    public int MaxJsonLength { get; set; } = 2097152;
    public int RecursionLimit { get; set; } = 100;
    public object DeserializeObject(string source) {
      if(source.Length>MaxJsonLength)throw new ArgumentException("JSON exceeds test limit.");
      using(var json=JsonDocument.Parse(source,new JsonDocumentOptions{MaxDepth=RecursionLimit}))return Convert(json.RootElement);
    }
    public string Serialize(object source) {
      string text=JsonSerializer.Serialize(source,new JsonSerializerOptions{MaxDepth=RecursionLimit,Encoder=System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping});
      if(text.Length>MaxJsonLength)throw new ArgumentException("JSON exceeds test limit.");
      return text;
    }
    static object Convert(JsonElement item) {
      switch(item.ValueKind) {
        case JsonValueKind.Object:
          var map=new Dictionary<string,object>(StringComparer.Ordinal);foreach(var p in item.EnumerateObject())map.Add(p.Name,Convert(p.Value));return map;
        case JsonValueKind.Array:
          var list=new List<object>();foreach(var it in item.EnumerateArray())list.Add(Convert(it));return list.ToArray();
        case JsonValueKind.String:return item.GetString();
        case JsonValueKind.True:return true;
        case JsonValueKind.False:return false;
        case JsonValueKind.Null:return null;
        case JsonValueKind.Number:
          if(item.TryGetInt32(out int integer))return integer;
          if(item.TryGetInt64(out long big))return big;
          if(item.TryGetDecimal(out decimal d))return d;
          return item.GetDouble();
        default:throw new ArgumentException("Unknown JSON value.");
      }
    }
  }
}
