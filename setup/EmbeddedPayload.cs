// .NET Framework 4.8 / C# 5. The bundled ZIP is immutable installer data.
// Extraction is bounded, manifest-verified and confined to a fresh per-run temp directory.
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;

namespace YmucSetup {
    internal sealed class EmbeddedPayload : IDisposable {
        const string ResourceName = "Ymuc.EmbeddedPayload.zip";
        const string ManifestName = "manifest.sha256";
        const string OwnerName = ".ymuc-extract-owner";
        const int MaxFiles = 1024;
        const long MaxFileBytes = 8L * 1024 * 1024;
        const long MaxTotalBytes = 32L * 1024 * 1024;
        const long MaxZipBytes = 64L * 1024 * 1024;
        const int MaxManifestBytes = 512 * 1024;
        const int MaxPathChars = 200;
        static readonly UTF8Encoding Utf8 = new UTF8Encoding(false, true);
        static readonly HashSet<string> PayloadExtensions = new HashSet<string>(StringComparer.OrdinalIgnoreCase) {
            ".cjs", ".js", ".mjs", ".css", ".html", ".json", ".png", ".svg", ".webp", ".jpg", ".jpeg", ".txt", ".md"
        };
        static readonly string[] RequiredFiles = {
            "payload/loader.cjs", "payload/preload.cjs", "payload/copy-runtime.cjs",
            "payload/service/index.cjs", "payload/renderer/bundle.cjs",
            "addon/ymuc-desktop.js", "addon/ymuc-desktop.css"
        };
        private sealed class Record {
            internal readonly string Hash;
            internal readonly long Size;
            internal Record(string hash, long size) { Hash = hash; Size = size; }
        }
        internal string Root { get; private set; }
        readonly string token;
        readonly List<string> files = new List<string>();
        readonly List<string> directories = new List<string>();
        readonly HashSet<string> ownDirectories = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        bool disposed;

        private EmbeddedPayload(string root, string ownerToken) { Root = root; token = ownerToken; }
        static InvalidDataException Bad(string message) { return new InvalidDataException("Invalid bundled installer payload: " + message); }
        static bool Exists(string path) { return File.Exists(path) || Directory.Exists(path); }
        static bool IsPlain(string path, bool directory) {
            try {
                FileAttributes a = File.GetAttributes(path);
                return (a & FileAttributes.ReparsePoint) == 0 && ((a & FileAttributes.Directory) != 0) == directory;
            } catch { return false; }
        }
        static void CheckPlainDirectoryChain(string path) {
            DirectoryInfo dir = new DirectoryInfo(Path.GetFullPath(path));
            while (dir != null) {
                if (!IsPlain(dir.FullName, true)) throw Bad("unsafe temporary-directory ancestor.");
                dir = dir.Parent;
            }
        }
        static bool Within(string path, string root) {
            string prefix = root.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) + Path.DirectorySeparatorChar;
            return path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase);
        }
        static bool IsDevice(string name) {
            string stem = name.Split('.')[0].ToUpperInvariant();
            if (stem == "CON" || stem == "PRN" || stem == "AUX" || stem == "NUL") return true;
            return stem.Length == 4 && (stem.StartsWith("COM", StringComparison.Ordinal) || stem.StartsWith("LPT", StringComparison.Ordinal)) && stem[3] >= '0' && stem[3] <= '9';
        }
        static void ValidateSegment(string segment) {
            if (segment.Length == 0 || segment.Length > 80 || segment[0] == '.' || segment[segment.Length - 1] == '.' || IsDevice(segment)) throw Bad("unsupported path segment.");
            foreach (char c in segment) {
                if (!((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '_' || c == '-' || c == '.')) throw Bad("unsupported path character.");
            }
        }
        static void ValidateFileName(string name) {
            if (String.IsNullOrEmpty(name) || name.Length > MaxPathChars) throw Bad("unsupported path length.");
            string[] parts = name.Split('/');
            if (parts.Length < 2 || parts.Length > 20) throw Bad("invalid archive file path.");
            foreach (string part in parts) ValidateSegment(part);
            if (name == "addon/ymuc-desktop.js" || name == "addon/ymuc-desktop.css") return;
            if (parts[0] != "payload" || !PayloadExtensions.Contains(Path.GetExtension(parts[parts.Length - 1]))) throw Bad("file outside installer payload whitelist: " + name);
        }
        static void VerifyNoPathCollisions(IEnumerable<string> names) {
            var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (string name in names) if (!set.Add(name)) throw Bad("duplicate or case-colliding file: " + name);
            var prefixes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (string name in set) {
                int p = name.IndexOf('/');
                while (p >= 0) {
                    string prefix = name.Substring(0, p), previous;
                    if (set.Contains(prefix)) throw Bad("file/directory path collision.");
                    if (prefixes.TryGetValue(prefix, out previous) && previous != prefix) throw Bad("case-colliding directory path.");
                    prefixes[prefix] = prefix;
                    p = name.IndexOf('/', p + 1);
                }
            }
        }
        static bool IsHash(string value) {
            if (value.Length != 64) return false;
            foreach (char c in value) if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return false;
            return true;
        }
        static byte[] ReadExactBounded(ZipArchiveEntry entry, int limit) {
            if (entry.Length < 0 || entry.Length > limit) throw Bad("entry exceeds size limit.");
            byte[] data = new byte[(int)entry.Length]; int pos = 0;
            using (Stream stream = entry.Open()) {
                while (pos < data.Length) {
                    int n = stream.Read(data, pos, data.Length - pos);
                    if (n <= 0) throw Bad("truncated entry.");
                    pos += n;
                }
                if (stream.ReadByte() != -1) throw Bad("entry exceeds declared size.");
            }
            return data;
        }
        static Dictionary<string, Record> ParseManifest(ZipArchiveEntry entry) {
            string manifest = Utf8.GetString(ReadExactBounded(entry, MaxManifestBytes));
            if (manifest.Length == 0 || !manifest.EndsWith("\n", StringComparison.Ordinal) || manifest.IndexOf('\r') >= 0) throw Bad("malformed manifest.");
            string[] lines = manifest.Substring(0, manifest.Length - 1).Split('\n');
            if (lines.Length == 0 || lines.Length > MaxFiles) throw Bad("manifest exceeds file limit.");
            var records = new Dictionary<string, Record>(StringComparer.Ordinal);
            string previous = null; long total = 0;
            foreach (string line in lines) {
                if (line.Length < 70 || line.Substring(64, 2) != "  ") throw Bad("malformed manifest record.");
                string hash = line.Substring(0, 64);
                int second = line.IndexOf("  ", 66, StringComparison.Ordinal);
                if (!IsHash(hash) || second < 67) throw Bad("malformed manifest hash/size.");
                string length = line.Substring(66, second - 66), name = line.Substring(second + 2);
                long size;
                if (!Int64.TryParse(length, NumberStyles.None, CultureInfo.InvariantCulture, out size) || size < 0 || size > MaxFileBytes || size.ToString(CultureInfo.InvariantCulture) != length) throw Bad("invalid manifest file size.");
                ValidateFileName(name);
                if (previous != null && StringComparer.Ordinal.Compare(previous, name) >= 0) throw Bad("duplicate or unsorted manifest path.");
                previous = name;
                total += size; if (total > MaxTotalBytes) throw Bad("manifest exceeds total size limit.");
                records.Add(name, new Record(hash, size));
            }
            VerifyNoPathCollisions(records.Keys);
            foreach (string required in RequiredFiles) if (!records.ContainsKey(required)) throw Bad("missing required file: " + required);
            return records;
        }
        static void ValidateEntryType(ZipArchiveEntry entry) {
            // UNIX regular file bits, or unspecified (as emitted by many Windows ZIP writers).
            // Refuse directories, symlinks, devices and DOS/NTFS reparse attributes.
            uint attr = unchecked((uint)entry.ExternalAttributes);
            uint kind = (attr >> 16) & 0xF000;
            if ((kind != 0 && kind != 0x8000) || (attr & (uint)(FileAttributes.ReparsePoint | FileAttributes.Directory)) != 0) throw Bad("non-regular ZIP entry.");
            if (entry.CompressedLength < 0 || entry.CompressedLength > MaxZipBytes) throw Bad("invalid compressed entry size.");
        }
        static Dictionary<string, ZipArchiveEntry> ValidateArchive(ZipArchive archive, out Dictionary<string, Record> records) {
            if (archive.Entries.Count < 2 || archive.Entries.Count > MaxFiles + 1) throw Bad("invalid archive entry count.");
            var entries = new Dictionary<string, ZipArchiveEntry>(StringComparer.Ordinal);
            ZipArchiveEntry manifest = null; long compressedTotal = 0;
            foreach (ZipArchiveEntry entry in archive.Entries) {
                ValidateEntryType(entry);
                compressedTotal += entry.CompressedLength;
                if (compressedTotal > MaxZipBytes) throw Bad("archive exceeds compressed-size limit.");
                string name = entry.FullName;
                if (name == ManifestName) { if (manifest != null) throw Bad("duplicate manifest."); manifest = entry; continue; }
                ValidateFileName(name);
                if (entries.ContainsKey(name)) throw Bad("duplicate ZIP file: " + name);
                entries.Add(name, entry);
            }
            if (manifest == null) throw Bad("missing manifest.");
            VerifyNoPathCollisions(entries.Keys);
            records = ParseManifest(manifest);
            if (entries.Count != records.Count) throw Bad("ZIP and manifest entry counts differ.");
            foreach (KeyValuePair<string, ZipArchiveEntry> pair in entries) {
                Record record;
                if (!records.TryGetValue(pair.Key, out record) || pair.Value.Length != record.Size) throw Bad("ZIP/manifest entry mismatch: " + pair.Key);
            }
            return entries;
        }
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, ExactSpelling = true, SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool CreateDirectoryW(string path, IntPtr security);
        static bool TryCreateOwnDirectory(string path) {
            // Windows provides a true create-if-absent primitive. The cross-platform test
            // harness uses high-entropy paths with the same no-existing-path precondition.
            if (Environment.OSVersion.Platform == PlatformID.Win32NT) {
                if (CreateDirectoryW(path, IntPtr.Zero)) return true;
                int code = Marshal.GetLastWin32Error();
                if (code == 183 || code == 80) return false;
                throw new Win32Exception(code);
            }
            if (Exists(path)) return false;
            Directory.CreateDirectory(path); return true;
        }
        static EmbeddedPayload CreateRoot(string temporaryBase) {
            string temp = Path.GetFullPath(temporaryBase).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            if (String.IsNullOrEmpty(temp)) throw Bad("invalid temporary directory.");
            CheckPlainDirectoryChain(temp);
            for (int attempt = 0; attempt < 8; attempt++) {
                string root = Path.Combine(temp, "YMUC-Setup-" + Guid.NewGuid().ToString("N"));
                if (!TryCreateOwnDirectory(root)) continue;
                var payload = new EmbeddedPayload(root, Guid.NewGuid().ToString("N"));
                try {
                    CheckPlainDirectoryChain(root);
                    byte[] owner = Utf8.GetBytes(payload.token);
                    using (var stream = new FileStream(Path.Combine(root, OwnerName), FileMode.CreateNew, FileAccess.Write, FileShare.None)) { stream.Write(owner, 0, owner.Length); stream.Flush(); }
                    return payload;
                } catch {
                    payload.Dispose();
                    // If the ownership marker could not be created, remove only an empty
                    // directory that this call successfully created, never a subtree.
                    try { if (IsPlain(root, true)) Directory.Delete(root, false); } catch { }
                    throw;
                }
            }
            throw Bad("could not create a unique temporary directory.");
        }
        string PrepareOutput(string relative) {
            string[] parts = relative.Split('/'); string current = Root;
            CheckPlainDirectoryChain(Root);
            for (int i = 0; i < parts.Length - 1; i++) {
                current = Path.Combine(current, parts[i]);
                if (ownDirectories.Contains(current)) {
                    if (!IsPlain(current, true)) throw Bad("extracted directory changed.");
                } else {
                    if (!TryCreateOwnDirectory(current)) throw Bad("extraction directory unexpectedly exists.");
                    ownDirectories.Add(current); directories.Add(current);
                    if (!IsPlain(current, true)) throw Bad("unsafe extraction directory.");
                }
            }
            string output = Path.GetFullPath(Path.Combine(current, parts[parts.Length - 1]));
            if (!Within(output, Root)) throw Bad("output escaped the temporary directory.");
            CheckPlainDirectoryChain(current);
            return output;
        }
        static string HashFile(string path) {
            if (!IsPlain(path, false)) throw Bad("unsafe extracted file.");
            using (var hash = SHA256.Create()) using (var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read)) {
                return BitConverter.ToString(hash.ComputeHash(stream)).Replace("-", "").ToLowerInvariant();
            }
        }
        void Extract(string relative, ZipArchiveEntry entry, Record record) {
            string output = PrepareOutput(relative); long written = 0; byte[] buffer = new byte[64 * 1024];
            using (Stream input = entry.Open())
            using (var stream = new FileStream(output, FileMode.CreateNew, FileAccess.Write, FileShare.None)) {
                files.Add(output); // Record ownership before writing, including partial files on failure.
                while (true) {
                    int n = input.Read(buffer, 0, buffer.Length); if (n == 0) break;
                    written += n; if (written > record.Size || written > MaxFileBytes) throw Bad("decompressed entry exceeds declared size.");
                    stream.Write(buffer, 0, n);
                }
                if (written != record.Size) throw Bad("entry size verification failed.");
                stream.Flush();
            }
            if (HashFile(output) != record.Hash) throw Bad("entry SHA-256 verification failed: " + relative);
        }
        internal static EmbeddedPayload Open() {
            using (Stream resource = typeof(EmbeddedPayload).Assembly.GetManifestResourceStream(ResourceName)) {
                if (resource == null) throw Bad("embedded ZIP resource not found.");
                return OpenFromStream(resource, Path.GetTempPath());
            }
        }
        static int U16(byte[] bytes, int at) { return bytes[at] | (bytes[at + 1] << 8); }
        static long U32(byte[] bytes, int at) { return (long)bytes[at] | ((long)bytes[at + 1] << 8) | ((long)bytes[at + 2] << 16) | ((long)bytes[at + 3] << 24); }
        static void ValidateZipEnvelope(Stream stream) {
            // The release builder emits a small single-disk ZIP, without ZIP64 or comments.
            // Check the central-directory count before ZipArchive allocates entry objects.
            if (stream.Length < 22) throw Bad("truncated ZIP envelope.");
            byte[] end = new byte[22]; stream.Position = stream.Length - end.Length; int pos = 0;
            while (pos < end.Length) { int n = stream.Read(end, pos, end.Length - pos); if (n <= 0) throw Bad("truncated ZIP envelope."); pos += n; }
            stream.Position = 0;
            int count = U16(end, 10); long size = U32(end, 12), offset = U32(end, 16);
            if (U32(end, 0) != 0x06054b50L || U16(end, 4) != 0 || U16(end, 6) != 0 || U16(end, 8) != count || count < 2 || count > MaxFiles + 1 || U16(end, 20) != 0 || size < 46L * count || offset + size != stream.Length - end.Length) throw Bad("unsupported ZIP envelope.");
        }
        // Internal test seam: normal installer startup always reads the immutable assembly resource.
        internal static EmbeddedPayload OpenFromStream(Stream stream, string temporaryBase) {
            if (stream == null || !stream.CanRead || !stream.CanSeek || stream.Position != 0 || stream.Length <= 0 || stream.Length > MaxZipBytes) throw Bad("invalid embedded ZIP stream.");
            ValidateZipEnvelope(stream);
            using (var archive = new ZipArchive(stream, ZipArchiveMode.Read, true)) {
                Dictionary<string, Record> records;
                Dictionary<string, ZipArchiveEntry> entries = ValidateArchive(archive, out records);
                EmbeddedPayload payload = CreateRoot(temporaryBase);
                try {
                    // Manifest order is canonical; this also makes cleanup deterministic.
                    var names = new List<string>(records.Keys); names.Sort(StringComparer.Ordinal);
                    foreach (string name in names) payload.Extract(name, entries[name], records[name]);
                    return payload;
                } catch { payload.Dispose(); throw; }
            }
        }
        bool OwnRootIsIntact() {
            try {
                CheckPlainDirectoryChain(Root);
                string marker = Path.Combine(Root, OwnerName);
                return IsPlain(marker, false) && new FileInfo(marker).Length == token.Length && File.ReadAllText(marker, Utf8) == token;
            } catch { return false; }
        }
        bool SafeChild(string path, bool directory) {
            try {
                string full = Path.GetFullPath(path);
                if (!Within(full, Root) || !IsPlain(full, directory)) return false;
                CheckPlainDirectoryChain(Path.GetDirectoryName(full)); return true;
            } catch { return false; }
        }
        public void Dispose() {
            if (disposed) return; disposed = true;
            // Never recursively delete an unknown/replaced path. Only our known regular
            // files and directories are removed; unknown external files remain untouched.
            if (!OwnRootIsIntact()) return;
            for (int i = files.Count - 1; i >= 0; i--) try { if (SafeChild(files[i], false)) File.Delete(files[i]); } catch { }
            for (int i = directories.Count - 1; i >= 0; i--) try { if (SafeChild(directories[i], true)) Directory.Delete(directories[i], false); } catch { }
            try {
                if (!OwnRootIsIntact()) return;
                File.Delete(Path.Combine(Root, OwnerName));
                if (IsPlain(Root, true)) Directory.Delete(Root, false);
            } catch { }
        }
    }
}
