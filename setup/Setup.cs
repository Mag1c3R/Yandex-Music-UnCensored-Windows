// .NET Framework 4.8 / C# 5 WinForms. No PowerShell or external runtime downloads.
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.IO;
using System.Globalization;
using System.Text.RegularExpressions;
using System.Security.Cryptography;
using System.Text;
using System.Windows.Forms;
using Ymuc;

namespace YmucSetup {
    static class Program {
        [STAThread]
        static void Main() {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            try {
                string[] args = Environment.GetCommandLineArgs();
                bool launch = false; List<string> extra = new List<string>();
                for (int i = 1; i < args.Length; i++) {
                    if (args[i] == "--launch") launch = true;
                    else if (args[i] == "--") { for (int k = i + 1; k < args.Length; k++) extra.Add(args[k]); break; }
                }
                // The EXE owns all mod inputs: never load adjacent or caller-supplied payloads.
                using (EmbeddedPayload materials = EmbeddedPayload.Open()) {
                    if (launch) Launcher.Run(materials.Root, extra.ToArray());
                    else Application.Run(new SetupForm(materials.Root));
                }
            } catch (Exception ex) {
                MessageBox.Show("Установщик не запущен.\r\n\r\n" + ex.Message, "Yandex Music UnCensored", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }

    internal static class InstallPaths {
        internal static readonly string[] ExeNames = { "Яндекс Музыка.exe", "YandexMusic.exe", "Yandex Music.exe", "yandex-music.exe" };
        const string ToggleBackup = ".ymuc-toggle.original", ToggleJournal = ".ymuc-toggle.json";
        static bool KnownArchive(string path) { return File.Exists(path) || (File.Exists(path + ToggleBackup) && File.Exists(path + ToggleJournal)); }
        internal static string FindAsar() {
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string pf32 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            return FindAsarAt(local, pf, pf32);
        }
        internal static string FindAsarAt(string local, string pf, string pf32) {
            List<string> candidates = new List<string>();
            if (!String.IsNullOrEmpty(local)) {
                candidates.Add(Path.Combine(local, "Programs", "YandexMusic", "resources", "app.asar"));
                candidates.Add(Path.Combine(local, "Programs", "Yandex Music", "resources", "app.asar"));
                candidates.Add(Path.Combine(local, "Yandex", "YandexMusic", "resources", "app.asar"));
            }
            if (!String.IsNullOrEmpty(pf)) candidates.Add(Path.Combine(pf, "YandexMusic", "resources", "app.asar"));
            if (!String.IsNullOrEmpty(pf32)) candidates.Add(Path.Combine(pf32, "YandexMusic", "resources", "app.asar"));
            foreach (string candidate in candidates) if (KnownArchive(candidate)) return candidate;
            return "";
        }
        internal static string FindExe(string asar) {
            try {
                if (String.IsNullOrWhiteSpace(asar)) return null;
                string folder = Path.GetDirectoryName(Path.GetDirectoryName(Path.GetFullPath(asar)));
                foreach (string name in ExeNames) {
                    string candidate = Path.Combine(folder, name);
                    if (File.Exists(candidate)) return candidate;
                }
                // A missing executable may be a recoverable interruption, never guess without both known sidecars.
                if (File.Exists(asar + ToggleJournal)) {
                    string recovery = null;
                    foreach (string name in ExeNames) {
                        string candidate = Path.Combine(folder, name);
                        if (File.Exists(candidate + ToggleBackup)) {
                            if (recovery != null) return null;
                            recovery = candidate;
                        }
                    }
                    return recovery;
                }
            } catch { }
            return null;
        }
        internal static string ValidateAsar(string path) {
            if (String.IsNullOrWhiteSpace(path)) return null;
            string full = Path.GetFullPath(path.Trim());
            if (!String.Equals(Path.GetFileName(full), "app.asar", StringComparison.OrdinalIgnoreCase) || !String.Equals(Path.GetFileName(Path.GetDirectoryName(full)), "resources", StringComparison.OrdinalIgnoreCase)) return null;
            return KnownArchive(full) ? full : null;
        }
        internal static bool MusicRunning() {
            foreach (string name in ExeNames) {
                Process[] processes = Process.GetProcessesByName(Path.GetFileNameWithoutExtension(name));
                bool found = processes.Length > 0;
                foreach (Process proc in processes) proc.Dispose();
                if (found) return true;
            }
            return false;
        }
        internal static bool Plain(string path, bool directory) {
            try {
                FileAttributes attrs = File.GetAttributes(path);
                return (attrs & FileAttributes.ReparsePoint) == 0 && ((attrs & FileAttributes.Directory) != 0) == directory;
            } catch { return false; }
        }
    }

    internal sealed class AddonEntry {
        internal string Source, Destination, Hash;
        internal bool Present;
    }
    internal sealed class AddonState {
        internal string Code;
        internal readonly List<AddonEntry> Entries = new List<AddonEntry>();
        internal AddonState(string code) { Code = code; }
    }
    internal static class AddonInstaller {
        internal static readonly string[] Names = { "ymuc-desktop.js", "ymuc-desktop.css" };
        static string Hash(string path) {
            using (SHA256 h = SHA256.Create()) using (FileStream f = File.OpenRead(path)) return BitConverter.ToString(h.ComputeHash(f)).Replace("-", "");
        }
        static bool Exists(string path) { return File.Exists(path) || Directory.Exists(path); }
        internal static AddonState Inspect(string root) {
            return InspectAt(root, Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData));
        }
        internal static AddonState InspectAt(string root, string appData) {
            try {
                if (String.IsNullOrEmpty(appData)) return new AddonState("absent");
                string host = Path.Combine(appData, "YandexMusic");
                string loader = Path.Combine(host, "modloader");
                string marker = Path.Combine(loader, "main.js");
                string mods = Path.Combine(host, "mods");
                if (!File.Exists(marker) || !Directory.Exists(mods)) return new AddonState("absent");
                if (!InstallPaths.Plain(host, true) || !InstallPaths.Plain(loader, true) || !InstallPaths.Plain(marker, false) || !InstallPaths.Plain(mods, true)) return new AddonState("unsafe");
                string sourceDir = Path.Combine(root, "addon");
                if (!InstallPaths.Plain(sourceDir, true)) return new AddonState("incomplete");
                AddonState state = new AddonState("none");
                int count = 0;
                foreach (string name in Names) {
                    AddonEntry entry = new AddonEntry();
                    entry.Source = Path.Combine(sourceDir, name); entry.Destination = Path.Combine(mods, name);
                    if (!InstallPaths.Plain(entry.Source, false)) return new AddonState("incomplete");
                    entry.Hash = Hash(entry.Source); entry.Present = Exists(entry.Destination);
                    if (entry.Present) {
                        if (!InstallPaths.Plain(entry.Destination, false) || Hash(entry.Destination) != entry.Hash) return new AddonState("conflict");
                        count++;
                    }
                    state.Entries.Add(entry);
                }
                state.Code = count == 0 ? "none" : count == Names.Length ? "installed" : "partial";
                return state;
            } catch { return new AddonState("unsafe"); }
        }
        internal static void Install(string root) {
            InstallAt(root, Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData));
        }
        internal static void InstallAt(string root, string appData) {
            AddonState state = InspectAt(root, appData);
            if (state.Code != "none" && state.Code != "partial") throw new InvalidOperationException("Установка дополнения заблокирована: " + state.Code);
            List<AddonEntry> created = new List<AddonEntry>();
            try {
                foreach (AddonEntry entry in state.Entries) if (!entry.Present) {
                    File.Copy(entry.Source, entry.Destination, false);
                    created.Add(entry);
                    if (Hash(entry.Destination) != entry.Hash) throw new InvalidDataException("Хеш нового дополнения не совпал.");
                }
            } catch {
                foreach (AddonEntry entry in created) try { if (InstallPaths.Plain(entry.Destination, false) && Hash(entry.Destination) == entry.Hash) File.Delete(entry.Destination); } catch { }
                throw;
            }
            if (InspectAt(root, appData).Code != "installed") throw new InvalidDataException("Итоговая проверка дополнения не пройдена.");
        }
        internal static void Remove(string root) {
            RemoveAt(root, Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData));
        }
        internal static void RemoveAt(string root, string appData) {
            AddonState state = InspectAt(root, appData);
            if (state.Code != "installed" && state.Code != "partial") throw new InvalidOperationException("Удаление дополнения заблокировано: " + state.Code);
            List<KeyValuePair<AddonEntry, string>> staged = new List<KeyValuePair<AddonEntry, string>>();
            try {
                foreach (AddonEntry entry in state.Entries) if (entry.Present) {
                    if (!InstallPaths.Plain(entry.Destination, false) || Hash(entry.Destination) != entry.Hash) throw new InvalidDataException("Файл дополнения изменился.");
                    string temporary = Path.Combine(Path.GetDirectoryName(entry.Destination), "_ymuc-removal-" + Guid.NewGuid().ToString("N") + ".tmp");
                    File.Move(entry.Destination, temporary);
                    staged.Add(new KeyValuePair<AddonEntry, string>(entry, temporary));
                }
            } catch {
                foreach (KeyValuePair<AddonEntry, string> pair in staged) try { if (!Exists(pair.Key.Destination) && InstallPaths.Plain(pair.Value, false) && Hash(pair.Value) == pair.Key.Hash) File.Move(pair.Value, pair.Key.Destination); } catch { }
                throw;
            }
            foreach (KeyValuePair<AddonEntry, string> pair in staged) if (InstallPaths.Plain(pair.Value, false) && Hash(pair.Value) == pair.Key.Hash) File.Delete(pair.Value);
            if (InspectAt(root, appData).Code != "none") throw new InvalidDataException("Итоговая проверка удаления не пройдена.");
        }
    }

    internal static class StartupDiagnostics {
        const int MaxBytes = 257 * 1024;
        const int MaxEvents = 400;
        // Exact codes emitted by our loader; do not copy arbitrary words from a profile file.
        static readonly HashSet<string> Allowed = new HashSet<string>(StringComparer.Ordinal) {
            "copy-profile-ready", "copy-os-integration-isolated", "copy-updater-locked", "copy-environment-refused",
            "copy-path-override-blocked", "copy-registry-write-blocked", "copy-update-check-blocked", "copy-update-download-blocked", "copy-update-install-blocked",
            "loader-start-copy", "loader-start", "direct-native-profile", "direct-vendor-updater-unmodified", "mod-storage-unsafe", "initialization-storage-unsafe", "session-preload-modern-ok", "session-preload-legacy-ok", "session-preload-api-missing", "session-preload-failed",
            "initialization-start", "initialization-ready", "initialization-service-failed", "renderer-bundles-ready", "renderer-bundles-failed",
            "mount-skip-service-not-ready", "mount-skip-window-destroyed", "mount-skip-not-browser-window", "mount-skip-session-not-registered",
            "mount-skip-url-not-music", "mount-skip-native-frame-not-ready", "mount-skip-preferences-unavailable", "mount-skip-unsafe-preferences",
            "mount-skip-window-inspection-failed", "mount-skip-isolated-api-missing", "mount-attempt-existing-window", "mount-attempt-dom-ready",
            "mount-attempt-did-finish-load", "mount-attempt-did-navigate-in-page", "mount-isolated-failed", "mount-isolated-ok", "mount-preload-missing",
            "mount-main-script-executed", "mount-main-unavailable", "mount-main-failed", "mount-css-ok", "mount-css-failed", "mount-ready", "mount-unexpected-failure",
            "window-attached", "window-renderer-gone", "window-destroyed", "window-attach-failed", "preload-execution-failed"
        };
        static readonly Regex VersionCode = new Regex(@"^runtime-(app|electron)-[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}$", RegexOptions.CultureInvariant);
        internal static string Filter(string line) {
            if (String.IsNullOrEmpty(line) || line.Length > 105 || line.Length < 26 || line[24] != ' ') return null;
            DateTime timestamp;
            if (!DateTime.TryParseExact(line.Substring(0, 24), "yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out timestamp)) return null;
            string code = line.Substring(25);
            if (!Allowed.Contains(code) && !VersionCode.IsMatch(code)) return null;
            return timestamp.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture) + " loader " + code;
        }
        static void ReadFile(string path, List<string> output) {
            if (!InstallPaths.Plain(path, false)) return;
            try {
                using (FileStream stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) {
                    long size = stream.Length;
                    if (size <= 0 || size > MaxBytes) return;
                    byte[] data = new byte[(int)size];
                    int used = 0, count;
                    while (used < data.Length && (count = stream.Read(data, used, data.Length - used)) > 0) used += count;
                    string text = new UTF8Encoding(false, true).GetString(data, 0, used);
                    // A concurrent writer may leave the final line incomplete. Ignore it unless complete and valid.
                    foreach (string line in text.Split('\n')) {
                        string filtered = Filter(line);
                        if (filtered != null) { output.Add(filtered); if (output.Count > MaxEvents) output.RemoveAt(0); }
                    }
                }
            } catch { /* Missing, locked, malformed or oversized log: omit. */ }
        }
        internal static List<string> Read(string profile) {
            var output = new List<string>();
            // Only our fixed-name diagnostic log; never read credentials, cookies, settings or arbitrary profile files.
            string logs = Path.Combine(profile, "ymuc");
            if (!InstallPaths.Plain(Path.GetDirectoryName(profile), true) || !InstallPaths.Plain(profile, true) || !InstallPaths.Plain(logs, true)) return output;
            ReadFile(Path.Combine(logs, "loader.log.1"), output);
            ReadFile(Path.Combine(logs, "loader.log"), output);
            return output;
        }
    }

    internal sealed class Snapshot {
        internal string Asar, Exe, Status, Reason;
    }
    internal static class InstallerTheme {
        internal static readonly Color Canvas = Color.FromArgb(18, 18, 18);
        internal static readonly Color Surface = Color.FromArgb(29, 29, 29);
        internal static readonly Color Raised = Color.FromArgb(40, 40, 40);
        internal static readonly Color Input = Color.FromArgb(22, 22, 22);
        internal static readonly Color Line = Color.FromArgb(52, 52, 52);
        internal static readonly Color Text = Color.FromArgb(255, 255, 255);
        internal static readonly Color Muted = Color.FromArgb(166, 166, 166);
        internal static readonly Color Accent = Color.FromArgb(255, 255, 0);
        internal static readonly Color AccentHover = Color.FromArgb(255, 255, 102);
        internal static readonly Color AccentInk = Color.FromArgb(0, 0, 0);
        internal static readonly Color Warning = Color.FromArgb(255, 199, 110);
        internal static readonly Color Good = Color.FromArgb(168, 237, 129);
        internal static readonly Color Danger = Color.FromArgb(255, 153, 153);
        internal static GraphicsPath Rounded(RectangleF r, float radius) {
            GraphicsPath path = new GraphicsPath();
            radius = Math.Min(radius, Math.Min(r.Width, r.Height) / 2f);
            if (radius <= 0f) { path.AddRectangle(r); return path; }
            float d = radius * 2f;
            path.AddArc(r.Left, r.Top, d, d, 180, 90);
            path.AddArc(r.Right - d, r.Top, d, d, 270, 90);
            path.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            path.AddArc(r.Left, r.Bottom - d, d, d, 90, 90);
            path.CloseFigure(); return path;
        }
        [DllImport("dwmapi.dll", PreserveSig = true)]
        static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int enabled, int size);
        internal static void TryDarkTitleBar(Form form) {
            try {
                int enabled = 1;
                if (DwmSetWindowAttribute(form.Handle, 20, ref enabled, sizeof(int)) != 0)
                    DwmSetWindowAttribute(form.Handle, 19, ref enabled, sizeof(int));
            } catch { /* Older Windows retains the accessible native title bar. */ }
        }
    }

    internal sealed class ThemeCard : Panel {
        internal Color Fill { get; set; }
        internal Color Outline { get; set; }
        internal int Radius { get; set; }
        internal ThemeCard(Color fill, Color outline, int radius) {
            Fill = fill; Outline = outline; Radius = radius;
            BackColor = fill; TabStop = false;
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
        }
        protected override void OnPaintBackground(PaintEventArgs e) {
            e.Graphics.Clear(Parent != null ? Parent.BackColor : InstallerTheme.Canvas);
            if (Width <= 2 || Height <= 2) return;
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            float scale = e.Graphics.DpiX / 96f;
            using (GraphicsPath path = InstallerTheme.Rounded(new RectangleF(0.75f, 0.75f, Width - 1.5f, Height - 1.5f), Radius * scale)) {
                using (Brush brush = new SolidBrush(Fill)) e.Graphics.FillPath(brush, path);
                if (Outline.A > 0) using (Pen pen = new Pen(Outline, Math.Max(1f, scale))) e.Graphics.DrawPath(pen, path);
            }
        }
    }

    internal enum ButtonKind { Secondary, Accent, Navigation, Quiet }
    internal sealed class ThemeButton : Button {
        bool over, down, selected;
        internal ButtonKind Kind { get; set; }
        internal bool Selected { get { return selected; } set { selected = value; AccessibleDescription = value ? "Выбранный режим" : String.Empty; Invalidate(); } }
        internal ThemeButton(ButtonKind kind) {
            Kind = kind; FlatStyle = FlatStyle.Flat; FlatAppearance.BorderSize = 0;
            UseVisualStyleBackColor = false; BackColor = InstallerTheme.Surface; ForeColor = InstallerTheme.Text;
            Font = new Font("Segoe UI", 10f, kind == ButtonKind.Accent ? FontStyle.Bold : FontStyle.Regular);
            TabStop = true; AccessibleRole = AccessibleRole.PushButton;
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
        }
        protected override void OnMouseEnter(EventArgs e) { over = true; Invalidate(); base.OnMouseEnter(e); }
        protected override void OnMouseLeave(EventArgs e) { over = false; down = false; Invalidate(); base.OnMouseLeave(e); }
        protected override void OnMouseDown(MouseEventArgs e) { if (e.Button == MouseButtons.Left) down = true; Invalidate(); base.OnMouseDown(e); }
        protected override void OnMouseUp(MouseEventArgs e) { down = false; Invalidate(); base.OnMouseUp(e); }
        protected override void OnGotFocus(EventArgs e) { base.OnGotFocus(e); Invalidate(); }
        protected override void OnLostFocus(EventArgs e) { base.OnLostFocus(e); down = false; Invalidate(); }
        protected override void OnEnabledChanged(EventArgs e) { base.OnEnabledChanged(e); over = false; down = false; Invalidate(); }
        protected override void OnPaint(PaintEventArgs e) {
            Graphics g = e.Graphics; g.Clear(Parent != null ? Parent.BackColor : InstallerTheme.Canvas);
            if (Width <= 2 || Height <= 2) return;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            float scale = g.DpiX / 96f;
            Color fill = InstallerTheme.Raised, text = InstallerTheme.Text, stroke = InstallerTheme.Line;
            if (!Enabled) { fill = Color.FromArgb(34, 34, 34); text = Color.FromArgb(120, 120, 120); stroke = Color.FromArgb(46, 46, 46); }
            else if (Kind == ButtonKind.Accent) {
                fill = down ? Color.FromArgb(172, 220, 48) : over ? InstallerTheme.AccentHover : InstallerTheme.Accent;
                text = InstallerTheme.AccentInk; stroke = fill;
            } else if (Kind == ButtonKind.Navigation && Selected) {
                fill = Color.FromArgb(41, 52, 29); text = InstallerTheme.Accent; stroke = Color.FromArgb(88, 113, 48);
            } else if (Kind == ButtonKind.Quiet) {
                fill = over || down ? InstallerTheme.Raised : Parent.BackColor; stroke = over ? InstallerTheme.Line : fill; text = InstallerTheme.Muted;
            } else if (over || down) { fill = Color.FromArgb(52, 52, 52); stroke = Color.FromArgb(86, 86, 86); }
            RectangleF r = new RectangleF(1f, 1f, Width - 2f, Height - 2f);
            using (GraphicsPath shape = InstallerTheme.Rounded(r, 10f * scale)) {
                using (Brush b = new SolidBrush(fill)) g.FillPath(b, shape);
                using (Pen p = new Pen(stroke, Math.Max(1f, scale))) g.DrawPath(p, shape);
            }
            if (Focused && Enabled) using (Pen focus = new Pen(Kind == ButtonKind.Accent ? InstallerTheme.AccentInk : InstallerTheme.AccentHover, Math.Max(1.5f, scale * 1.5f))) {
                focus.DashStyle = DashStyle.Dot;
                using (GraphicsPath shape = InstallerTheme.Rounded(new RectangleF(4f * scale, 4f * scale, Width - 8f * scale, Height - 8f * scale), 8f * scale)) g.DrawPath(focus, shape);
            }
            TextRenderer.DrawText(g, Text, Font, ClientRectangle, text, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
        }
    }

    internal static class ThemeDialog {
        internal static DialogResult Show(Form owner, string message, string title, MessageBoxIcon icon, bool confirm) {
            using (Form dialog = new Form()) {
                dialog.Text = title; dialog.Font = new Font("Segoe UI", 10f); dialog.BackColor = InstallerTheme.Canvas; dialog.ForeColor = InstallerTheme.Text;
                dialog.AutoScaleDimensions = new SizeF(96f, 96f); dialog.AutoScaleMode = AutoScaleMode.Dpi;
                dialog.FormBorderStyle = FormBorderStyle.FixedDialog; dialog.MinimizeBox = false; dialog.MaximizeBox = false; dialog.ShowInTaskbar = false;
                dialog.StartPosition = FormStartPosition.CenterParent;
                string heading = confirm ? "Подтверждение" : icon == MessageBoxIcon.Error ? "Операция остановлена" : icon == MessageBoxIcon.Warning ? "Обратите внимание" : "Готово";
                Color emphasis = icon == MessageBoxIcon.Error ? InstallerTheme.Danger : icon == MessageBoxIcon.Warning || confirm ? InstallerTheme.Warning : InstallerTheme.Accent;
                Label subtitle = new Label { Text = heading, ForeColor = emphasis, Font = new Font("Segoe UI", 17f, FontStyle.Bold), TextAlign = ContentAlignment.MiddleLeft };
                subtitle.SetBounds(24, 18, 492, 36); dialog.Controls.Add(subtitle);
                Size measured = TextRenderer.MeasureText(message, dialog.Font, new Size(486, 1000), TextFormatFlags.WordBreak | TextFormatFlags.NoPrefix);
                int bodyHeight = Math.Max(64, Math.Min(280, measured.Height + 28));
                TextBox body = new TextBox { Multiline = true, ReadOnly = true, WordWrap = true, BorderStyle = BorderStyle.None, BackColor = InstallerTheme.Surface, ForeColor = InstallerTheme.Text, Text = message, ScrollBars = ScrollBars.Vertical, TabStop = true, AccessibleName = "Сообщение" };
                ThemeCard bodyCard = new ThemeCard(InstallerTheme.Surface, InstallerTheme.Line, 14);
                bodyCard.SetBounds(24, 64, 492, bodyHeight + 22); body.SetBounds(14, 11, 464, bodyHeight); bodyCard.Controls.Add(body); dialog.Controls.Add(bodyCard);
                int buttonY = 100 + bodyHeight;
                ThemeButton cancel = new ThemeButton(confirm ? ButtonKind.Secondary : ButtonKind.Accent) { Text = confirm ? "Отмена" : "OK", DialogResult = confirm ? DialogResult.No : DialogResult.OK };
                cancel.AccessibleName = cancel.Text; cancel.SetBounds(382, buttonY, 134, 43); dialog.Controls.Add(cancel);
                ThemeButton yes = null;
                if (confirm) {
                    yes = new ThemeButton(ButtonKind.Accent) { Text = "Продолжить", AccessibleName = "Подтвердить действие", DialogResult = DialogResult.Yes };
                    yes.SetBounds(224, buttonY, 148, 43); dialog.Controls.Add(yes);
                }
                dialog.ClientSize = new Size(540, buttonY + 64); dialog.AcceptButton = cancel; dialog.CancelButton = cancel;
                dialog.Shown += delegate {
                    InstallerTheme.TryDarkTitleBar(dialog);
                    // Preserve visible action buttons on smaller/high-DPI work areas; the message itself scrolls.
                    Rectangle work = Screen.FromControl(dialog).WorkingArea;
                    if (dialog.Width > work.Width - 16 || dialog.Height > work.Height - 16) {
                        dialog.Size = new Size(Math.Min(dialog.Width, work.Width - 16), Math.Min(dialog.Height, work.Height - 16));
                        int margin = Math.Max(12, subtitle.Left), gap = Math.Max(8, margin / 2);
                        int availableWidth = Math.Max(80, dialog.ClientSize.Width - margin * 2);
                        subtitle.Width = availableWidth; bodyCard.Width = availableWidth;
                        cancel.Width = Math.Min(cancel.Width, confirm ? (availableWidth - gap) / 2 : availableWidth);
                        cancel.Left = dialog.ClientSize.Width - margin - cancel.Width;
                        cancel.Top = Math.Max(bodyCard.Top + 48, dialog.ClientSize.Height - gap - cancel.Height);
                        if (yes != null) { yes.Width = Math.Min(yes.Width, availableWidth - cancel.Width - gap); yes.Left = cancel.Left - gap - yes.Width; yes.Top = cancel.Top; }
                        bodyCard.Height = Math.Max(36, cancel.Top - gap - bodyCard.Top);
                        body.Width = Math.Max(30, bodyCard.Width - body.Left * 2); body.Height = Math.Max(20, bodyCard.Height - body.Top * 2);
                        dialog.Location = new Point(work.Left + (work.Width - dialog.Width) / 2, work.Top + (work.Height - dialog.Height) / 2);
                    }
                    cancel.Select();
                };
                return dialog.ShowDialog(owner);
            }
        }
    }

    internal sealed class SetupForm : Form {
        readonly string payload;
        readonly TextBox pathBox;
        readonly Label sourceStatus, stateTitle, stateBadge, stateBody, consentLabel, activityLabel, activityDot;
        readonly Button browse, find, refresh, toggle, diagnostics;
        readonly ToolTip statusDetails;
        readonly List<string> journal = new List<string>();
        Snapshot current;
        bool busy;

        internal SetupForm(string root) {
            payload = Path.Combine(root, "payload");
            Text = "Яндекс Музыка UnCensored — установщик " + BuildInfo.Version;
            StartPosition = FormStartPosition.CenterScreen;
            AutoScaleDimensions = new SizeF(96f, 96f);
            AutoScaleMode = AutoScaleMode.Dpi;
            ClientSize = new Size(860, 620);
            MinimumSize = new Size(570, 420);
            FormBorderStyle = FormBorderStyle.Sizable;
            MaximizeBox = true;
            Font = new Font("Segoe UI", 10f);
            BackColor = InstallerTheme.Canvas;
            ForeColor = InstallerTheme.Text;
            AutoScroll = true;
            AutoScrollMinSize = new Size(860, 620);
            DoubleBuffered = true;

            Panel canvas = new Panel(); canvas.SetBounds(0, 0, 860, 620); canvas.BackColor = InstallerTheme.Canvas; canvas.TabStop = false; Controls.Add(canvas);
            try { Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            ThemeCard mark = CardAt(canvas, 26, 22, 56, 56, Color.Black, InstallerTheme.Line, 15);
            if (Icon != null) {
                PictureBox logo = new PictureBox { Image = Icon.ToBitmap(), SizeMode = PictureBoxSizeMode.Zoom, AccessibleName = "Логотип UnCensored" };
                logo.SetBounds(7, 7, 42, 42); mark.Controls.Add(logo);
            } else {
                Label monogram = LabelAt("U", 0, 0, 56, 56, InstallerTheme.Accent, 29, FontStyle.Bold);
                monogram.TextAlign = ContentAlignment.MiddleCenter; mark.Controls.Add(monogram);
            }
            canvas.Controls.Add(LabelAt("Яндекс Музыка UnCensored", 96, 17, 570, 38, InstallerTheme.Text, 23, FontStyle.Bold));
            canvas.Controls.Add(LabelAt("YMUC  /  НЕОФИЦИАЛЬНЫЙ МОД ЯНДЕКС МУЗЫКИ", 99, 58, 555, 22, InstallerTheme.Muted, 9, FontStyle.Regular));
            ThemeCard version = CardAt(canvas, 680, 27, 154, 35, Color.FromArgb(46, 46, 16), Color.FromArgb(84, 84, 24), 17);
            Label versionLabel = LabelAt(BuildInfo.Version, 0, 0, 154, 35, InstallerTheme.Accent, 10, FontStyle.Bold);
            versionLabel.TextAlign = ContentAlignment.MiddleCenter; version.Controls.Add(versionLabel);

            ThemeCard source = CardAt(canvas, 26, 94, 808, 139, InstallerTheme.Surface, InstallerTheme.Line, 16);
            source.Controls.Add(LabelAt("УСТАНОВЛЕННАЯ ЯНДЕКС МУЗЫКА", 20, 13, 420, 23, InstallerTheme.Muted, 9, FontStyle.Bold));
            sourceStatus = LabelAt("Проверка…", 430, 12, 358, 24, InstallerTheme.Muted, 10, FontStyle.Regular);
            sourceStatus.TextAlign = ContentAlignment.MiddleRight; source.Controls.Add(sourceStatus);
            ThemeCard input = CardAt(source, 20, 45, 616, 43, InstallerTheme.Input, InstallerTheme.Line, 10);
            pathBox = new TextBox(); pathBox.SetBounds(13, 13, 590, 23); pathBox.BorderStyle = BorderStyle.None;
            pathBox.BackColor = InstallerTheme.Input; pathBox.ForeColor = InstallerTheme.Text; pathBox.Font = new Font("Segoe UI", 10f);
            pathBox.AccessibleName = "Путь к resources\\app.asar установленного приложения"; pathBox.AccessibleDescription = "Полный путь к файлу app.asar";
            pathBox.GotFocus += delegate { input.Outline = InstallerTheme.Accent; input.Invalidate(); };
            pathBox.LostFocus += delegate { input.Outline = InstallerTheme.Line; input.Invalidate(); };
            input.Controls.Add(pathBox);
            browse = ButtonAt("Обзор…", 648, 45, 140, 43, BrowseClick, ButtonKind.Secondary); source.Controls.Add(browse);
            find = ButtonAt("Найти автоматически", 20, 98, 198, 31, delegate { pathBox.Text = InstallPaths.FindAsar(); RefreshState(); }, ButtonKind.Quiet); source.Controls.Add(find);
            refresh = ButtonAt("Проверить статус", 228, 98, 178, 31, delegate { RefreshState(); }, ButtonKind.Quiet); source.Controls.Add(refresh);
            Label fileHint = LabelAt("Локально • без запроса данных аккаунта", 430, 100, 358, 25, InstallerTheme.Muted, 9, FontStyle.Regular);
            fileHint.TextAlign = ContentAlignment.MiddleRight; source.Controls.Add(fileHint);

            ThemeCard hero = CardAt(canvas, 26, 250, 808, 297, InstallerTheme.Surface, InstallerTheme.Line, 18);
            stateTitle = LabelAt("Проверка приложения", 22, 17, 764, 43, InstallerTheme.Text, 24, FontStyle.Bold); hero.Controls.Add(stateTitle);
            ThemeCard stateCard = CardAt(hero, 22, 67, 764, 85, InstallerTheme.Raised, InstallerTheme.Line, 12);
            stateBadge = LabelAt("ПРОВЕРКА СОСТОЯНИЯ", 15, 8, 730, 24, InstallerTheme.Muted, 10, FontStyle.Bold); stateCard.Controls.Add(stateBadge);
            stateBody = LabelAt("Подождите немного…", 15, 33, 730, 48, InstallerTheme.Text, 10, FontStyle.Regular); stateCard.Controls.Add(stateBody);
            consentLabel = LabelAt("Резервные оригиналы сохраняются. Обычный профиль Яндекс Музыки не меняется.", 24, 164, 758, 66, InstallerTheme.Muted, 10, FontStyle.Regular);
            consentLabel.AutoEllipsis = false; hero.Controls.Add(consentLabel);
            toggle = ButtonAt("Включить мод", 22, 238, 764, 45, ToggleAction, ButtonKind.Accent); hero.Controls.Add(toggle);

            activityDot = LabelAt("●", 28, 564, 19, 40, InstallerTheme.Muted, 12, FontStyle.Regular); activityDot.TextAlign = ContentAlignment.MiddleCenter; activityDot.AccessibleName = "Состояние операции"; canvas.Controls.Add(activityDot);
            activityLabel = LabelAt("Закройте Яндекс Музыку, включая значок в трее.", 52, 564, 528, 40, InstallerTheme.Muted, 10, FontStyle.Regular); activityLabel.TextAlign = ContentAlignment.MiddleLeft; canvas.Controls.Add(activityLabel);
            diagnostics = ButtonAt("Сохранить диагностику", 606, 563, 228, 42, SaveDiagnostics, ButtonKind.Secondary); canvas.Controls.Add(diagnostics);
            statusDetails = new ToolTip { AutoPopDelay = 18000, InitialDelay = 350, ReshowDelay = 100, ShowAlways = true };
            FormClosed += delegate { statusDetails.Dispose(); };
            pathBox.TextChanged += delegate {
                if (busy) return; current = null;
                sourceStatus.Text = "Путь изменён"; sourceStatus.ForeColor = InstallerTheme.Warning;
                stateTitle.Text = "Нужна проверка"; stateBadge.Text = "ПУТЬ ИЗМЕНЁН"; stateBadge.ForeColor = InstallerTheme.Warning;
                stateBody.Text = "Нажмите «Проверить статус»."; consentLabel.Text = "Резервные оригиналы сохраняются. Профиль Яндекс Музыки не меняется."; consentLabel.ForeColor = InstallerTheme.Muted;
                statusDetails.SetToolTip(stateBody, stateBody.Text); EnableControls();
            };
            pathBox.KeyDown += delegate(object sender, KeyEventArgs e) { if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; RefreshState(); } };
            Shown += delegate {
                InstallerTheme.TryDarkTitleBar(this);
                Rectangle work = Screen.FromControl(this).WorkingArea;
                if (Width > work.Width - 20 || Height > work.Height - 20) {
                    Size = new Size(Math.Min(Width, work.Width - 20), Math.Min(Height, work.Height - 20));
                    Location = new Point(work.Left + (work.Width - Width) / 2, work.Top + (work.Height - Height) / 2);
                }
                pathBox.Text = InstallPaths.FindAsar(); RefreshState();
            };
            FormClosing += delegate(object sender, FormClosingEventArgs e) { if (busy) { e.Cancel = true; Message("Дождитесь окончания операции.", MessageBoxIcon.Warning); } };
            Log("setup started; os=" + Environment.OSVersion.Version + "; framework=" + Environment.Version + "; x64=" + Environment.Is64BitOperatingSystem);
            EnableControls();
        }
        static Label LabelAt(string text, int x, int y, int w, int h, Color color, float size, FontStyle style) {
            Label label = new Label { Text = text, ForeColor = color, BackColor = Color.Transparent, Font = new Font("Segoe UI", size, style), AutoEllipsis = true, UseMnemonic = false, Margin = Padding.Empty };
            label.SetBounds(x, y, w, h); return label;
        }
        static ThemeButton ButtonAt(string text, int x, int y, int w, int h, EventHandler click, ButtonKind kind) {
            ThemeButton b = new ThemeButton(kind) { Text = text, AccessibleName = text }; b.SetBounds(x, y, w, h); b.Click += click; return b;
        }
        static ThemeCard CardAt(Control parent, int x, int y, int w, int h, Color fill, Color outline, int radius) {
            ThemeCard card = new ThemeCard(fill, outline, radius); card.SetBounds(x, y, w, h); parent.Controls.Add(card); return card;
        }
        void Log(string text) { journal.Add(DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + text); }
        void Message(string text, MessageBoxIcon icon) { ThemeDialog.Show(this, text, Text, icon, false); }
        bool Confirm(string text) { return ThemeDialog.Show(this, text, "Подтверждение", MessageBoxIcon.Question, true) == DialogResult.Yes; }
        bool EnsureMusicClosed() {
            try { if (!InstallPaths.MusicRunning()) return true; }
            catch (Exception ex) { Log("process-check error: " + ex.GetType().Name); Message("Не удалось проверить запущенные процессы. Операция остановлена.", MessageBoxIcon.Warning); return false; }
            activityLabel.Text = "Сначала закройте Яндекс Музыку, включая значок в трее.";
            activityLabel.ForeColor = InstallerTheme.Warning;
            Message("Полностью закройте Яндекс Музыку (включая значок в трее), затем нажмите кнопку ещё раз. Установщик не завершает процессы.", MessageBoxIcon.Warning); return false;
        }
        static void CheckClosed() { if (InstallPaths.MusicRunning()) throw new InvalidOperationException("Яндекс Музыка запущена. Закройте её и попробуйте снова."); }
        void BrowseClick(object sender, EventArgs e) {
            using (OpenFileDialog dialog = new OpenFileDialog()) {
                dialog.Title = "Выберите resources\\app.asar установленной Яндекс Музыки";
                dialog.Filter = "Архив приложения (app.asar)|app.asar"; dialog.CheckFileExists = true; dialog.Multiselect = false;
                string existing = pathBox.Text.Trim(); if (File.Exists(existing)) dialog.InitialDirectory = Path.GetDirectoryName(existing);
                if (dialog.ShowDialog(this) == DialogResult.OK) { pathBox.Text = dialog.FileName; RefreshState(); }
            }
        }
        const string ProtectedNotice = "Нажимая «Включить мод», вы соглашаетесь на изменение EXE: цифровая подпись станет недействительной. Резервные оригиналы сохраняются; защита Windows не отключается. После установки откроется Яндекс Музыка.";
        const string UpdateNotice = "Нажимая «Обновить мод», вы соглашаетесь на обновление файлов приложения. У защищённого клиента цифровая подпись EXE снова станет недействительной; резервные оригиналы сохраняются, защита Windows не отключается. После обновления откроется Яндекс Музыка.";
        void EnableControls() {
            activityDot.ForeColor = busy ? InstallerTheme.Accent : InstallerTheme.Muted;
            activityDot.AccessibleDescription = busy ? "Операция выполняется" : "Ожидание действия";
            pathBox.Enabled = browse.Enabled = find.Enabled = refresh.Enabled = !busy;
            diagnostics.Enabled = !busy;
            string state = current != null ? current.Status : "";
            string action = state == "update-ready" ? "Обновить мод" : state == "app-updated" ? "Включить мод снова" : state == "enabled" ? "Отключить мод" : state == "recovery" ? "Восстановить оригинал" : "Включить мод";
            toggle.Text = busy ? "Выполняется…" : action;
            toggle.AccessibleName = toggle.Text;
            toggle.AccessibleDescription = state == "ready-protected" || state == "app-updated" ? ProtectedNotice : state == "update-ready" ? UpdateNotice : consentLabel.Text;
            toggle.Enabled = !busy && current != null && !String.IsNullOrEmpty(current.Exe) && (state == "ready" || state == "ready-protected" || state == "enabled" || state == "update-ready" || state == "app-updated" || state == "recovery");
        }
        void RunAsync(string name, Func<object> work, Action<object, Exception> complete) {
            if (busy) return;
            busy = true; EnableControls(); UseWaitCursor = true; activityLabel.Text = name + "… Не закрывайте окно."; activityLabel.ForeColor = InstallerTheme.Accent; Log("begin " + name);
            BackgroundWorker worker = new BackgroundWorker();
            worker.DoWork += delegate(object sender, DoWorkEventArgs e) { e.Result = work(); };
            worker.RunWorkerCompleted += delegate(object sender, RunWorkerCompletedEventArgs e) {
                busy = false; UseWaitCursor = false; activityLabel.Text = "Закройте Яндекс Музыку перед изменением мода."; activityLabel.ForeColor = InstallerTheme.Muted;
                Log(e.Error == null ? "complete " + name : "error " + name + ": " + ErrorCategory(e.Error));
                try { complete(e.Error == null ? e.Result : null, e.Error); } catch (Exception ex) { Log("completion error: " + ErrorCategory(ex)); Message(ex.Message, MessageBoxIcon.Error); }
                EnableControls(); worker.Dispose();
            };
            worker.RunWorkerAsync();
        }
        static string ErrorCategory(Exception error) {
            string m = error.Message.ToLowerInvariant();
            if (m.Contains("integrity") || m.Contains("fuse") || m.Contains("целостност")) return error.GetType().Name + "/integrity";
            if (m.Contains("space") || m.Contains("disk")) return error.GetType().Name + "/disk";
            if (m.Contains("signature") || m.Contains("подпис")) return error.GetType().Name + "/signature";
            if (m.Contains("lock") || m.Contains("running") || m.Contains("запущен")) return error.GetType().Name + "/running-or-locked";
            return error.GetType().Name;
        }
        string InspectState(string asar, string exe) {
            string status = AsarPatcher.ToggleStatus(asar, exe);
            if (status == "modified" && AsarPatcher.ToggleDiagnose(asar, exe).StartsWith("TOGGLE_LIVE_CHANGED", StringComparison.Ordinal)) return "app-updated";
            // Only a verified enabled mod with a different payload qualifies.
            if (status == "enabled" && AsarPatcher.ToggleUpdateAvailable(asar, exe, payload)) return "update-ready";
            return status;
        }
        void RefreshState() {
            if (busy) return;
            string input = pathBox.Text;
            RunAsync("Проверка состояния", delegate {
                Snapshot s = new Snapshot(); s.Status = "missing";
                try { s.Asar = InstallPaths.ValidateAsar(input); } catch { s.Asar = null; }
                if (s.Asar != null) {
                    s.Exe = InstallPaths.FindExe(s.Asar);
                    if (s.Exe == null) s.Status = "noexe";
                    else {
                        s.Status = InspectState(s.Asar, s.Exe);
                        s.Reason = s.Status == "update-ready" ? "TOGGLE_UPDATE_AVAILABLE: Проверены установленный мод и резервные оригиналы; доступно обновление до " + BuildInfo.Version + "." : AsarPatcher.ToggleDiagnose(s.Asar, s.Exe);
                    }
                }
                return s;
            }, delegate(object result, Exception error) {
                if (error != null) { current = null; sourceStatus.Text = "Ошибка проверки"; sourceStatus.ForeColor = InstallerTheme.Danger; stateTitle.Text = "Проверка не пройдена"; stateBadge.Text = "СТАТУС НЕ ПОДТВЕРЖДЁН"; stateBadge.ForeColor = InstallerTheme.Danger; stateBody.Text = error.Message; statusDetails.SetToolTip(stateBody, error.Message); Message(error.Message, MessageBoxIcon.Error); return; }
                current = (Snapshot)result; SetStatusLabels();
                Log("state: archive=" + (current.Asar != null) + "; executable=" + (current.Exe != null) + "; toggle=" + current.Status + "; reason=" + SafeDiagnosisCode(current.Reason));
            });
        }
        static string SafeDiagnosisCode(string reason) {
            if (String.IsNullOrEmpty(reason)) return "none";
            int colon = reason.IndexOf(':');
            if (colon < 1 || colon > 50) return "other";
            string code = reason.Substring(0, colon);
            foreach (char c in code) if (!((c >= 'A' && c <= 'Z') || c == '_')) return "other";
            return code;
        }
        void SetStatusLabels() {
            sourceStatus.Text = current.Status == "recovery" ? "Требуется восстановление" : current.Asar == null ? "Не найдено" : current.Exe == null ? "EXE не найден" : "Приложение найдено";
            sourceStatus.ForeColor = current.Status != "recovery" && current.Asar != null && current.Exe != null ? InstallerTheme.Good : InstallerTheme.Warning;
            stateBadge.ForeColor = InstallerTheme.Warning;
            consentLabel.ForeColor = InstallerTheme.Muted;
            consentLabel.Text = "Резервные оригиналы сохраняются. Установщик не запрашивает данные аккаунта.";
            switch (current.Status) {
                case "ready":
                    stateTitle.Text = "Мод выключен"; stateBadge.Text = "ГОТОВО К ВКЛЮЧЕНИЮ"; stateBadge.ForeColor = InstallerTheme.Accent;
                    stateBody.Text = "Приложение совместимо. Нажмите кнопку — мод включится, затем откроется Яндекс Музыка."; break;
                case "ready-protected":
                    stateTitle.Text = "Мод выключен"; stateBadge.Text = "ГОТОВО К ВКЛЮЧЕНИЮ • ЗАЩИЩЁННЫЙ КЛИЕНТ"; stateBadge.ForeColor = InstallerTheme.Accent;
                    stateBody.Text = "Проверка совместимости прошла. Для включения понадобится изменить данные целостности установленного приложения.";
                    consentLabel.Text = ProtectedNotice; consentLabel.ForeColor = InstallerTheme.Warning; break;
                case "update-ready":
                    stateTitle.Text = "Доступно обновление"; stateBadge.Text = "ДОСТУПНА " + BuildInfo.Version + " • ФАЙЛЫ ПРОВЕРЕНЫ"; stateBadge.ForeColor = InstallerTheme.Accent;
                    stateBody.Text = "Установлена другая версия мода. Обновите его одним нажатием: прежний профиль и настройки сохраняются.";
                    consentLabel.Text = UpdateNotice; consentLabel.ForeColor = InstallerTheme.Warning; break;
                case "enabled":
                    stateTitle.Text = "Мод включён"; stateBadge.Text = "ФАЙЛЫ МОДА ПРОВЕРЕНЫ"; stateBadge.ForeColor = InstallerTheme.Good;
                    stateBody.Text = "Мод установлен в обычной Яндекс Музыке. Отключение восстановит проверенные оригинальные файлы.";
                    consentLabel.Text = "Запускайте через ярлык «Яндекс Музыка UnCensored»: после обновлений Яндекс Музыки он сам включит мод снова."; break;
                case "app-updated":
                    stateTitle.Text = "Яндекс Музыка обновилась"; stateBadge.Text = "МОД СНЯТ ОБНОВЛЕНИЕМ"; stateBadge.ForeColor = InstallerTheme.Accent;
                    stateBody.Text = "Новая версия приложения проверена: это чистая сборка Яндекса. Резервные копии прошлой версии уйдут в архив, мод включится снова.";
                    consentLabel.Text = ProtectedNotice; consentLabel.ForeColor = InstallerTheme.Warning; break;
                case "recovery":
                    stateTitle.Text = "Нужно восстановление"; stateBadge.Text = "ОПЕРАЦИЯ ПРЕРВАНА";
                    stateBody.Text = "Обнаружено незавершённое изменение. Проверенные резервные оригиналы доступны для восстановления.";
                    consentLabel.Text = "Восстановление вернёт оригинальные файлы. Другие изменения не будут перезаписаны."; break;
                case "modified":
                    stateTitle.Text = "Приложение изменилось"; stateBadge.Text = "ЗАПИСЬ ЗАБЛОКИРОВАНА";
                    stateBody.Text = "Клиент обновился или его файлы отличаются от сохранённых. Ничего не перезаписывается."; break;
                case "unsafe":
                    stateTitle.Text = "Проверка не пройдена"; stateBadge.Text = "ЗАПИСЬ ЗАБЛОКИРОВАНА";
                    stateBody.Text = "Не удалось подтвердить безопасность или совместимость файлов. Сохраните диагностику."; break;
                case "noexe":
                    stateTitle.Text = "Исполняемый файл не найден"; stateBadge.Text = "НУЖНА ПРОВЕРКА";
                    stateBody.Text = "Укажите resources\\app.asar именно установленной Яндекс Музыки."; break;
                default:
                    stateTitle.Text = "Яндекс Музыка не найдена"; stateBadge.Text = "НУЖНО ПРИЛОЖЕНИЕ";
                    stateBody.Text = "Нажмите «Найти автоматически» или укажите resources\\app.asar вручную."; break;
            }
            string detail = stateBody.Text + (String.IsNullOrEmpty(current.Reason) ? "" : "\r\n" + current.Reason);
            stateBody.AccessibleDescription = detail; statusDetails.SetToolTip(stateBody, detail);
            statusDetails.SetToolTip(stateBadge, detail); statusDetails.SetToolTip(consentLabel, consentLabel.Text);
        }
        void ToggleAction(object sender, EventArgs e) {
            if (current == null || busy || !toggle.Enabled || !EnsureMusicClosed()) return;
            string state = current.Status, asar = current.Asar, exe = current.Exe;
            bool updating = state == "update-ready", adopting = state == "app-updated";
            bool enabling = state == "ready" || state == "ready-protected" || updating || adopting;
            // The one visible action is explicit consent only when its full protected warning is shown.
            bool consent = (state == "ready-protected" || adopting) && consentLabel.Text == ProtectedNotice && consentLabel.Visible;
            if (updating) consent = consentLabel.Text == UpdateNotice && consentLabel.Visible;
            if ((state == "ready-protected" || updating || adopting) && !consent) return;
            if (!enabling && state != "enabled" && state != "recovery") return;
            if (state == "recovery" && !Confirm("Восстановить проверенные оригинальные файлы после прерванной операции?")) return;
            RunAsync(updating ? "Обновление мода" : enabling ? "Включение мода" : "Восстановление оригинала", delegate {
                CheckClosed();
                string fresh = InspectState(asar, exe);
                if (fresh != state) throw new InvalidOperationException("Состояние приложения изменилось. Нажмите «Проверить статус» и повторите действие.");
                if (enabling) {
                    if (adopting) AsarPatcher.AdoptVendorUpdate(asar, exe, LauncherInstall.StaleDir);
                    string result = updating ? AsarPatcher.Update(asar, exe, payload, consent) : AsarPatcher.Enable(asar, exe, payload, consent);
                    if (result != "enabled" || AsarPatcher.ToggleStatus(asar, exe) != "enabled" || !AsarPatcher.TogglePayloadMatches(asar, exe, payload)) throw new InvalidDataException("Итоговая проверка мода не пройдена.");
                    return result;
                }
                string restored = AsarPatcher.Disable(asar, exe);
                if ((restored != "ready" && restored != "ready-protected") || AsarPatcher.ToggleStatus(asar, exe) != restored) throw new InvalidDataException("Итоговая проверка оригинальных файлов не пройдена.");
                return restored;
            }, delegate(object result, Exception error) {
                if (error != null) { Message("Операция остановлена:\r\n" + error.Message, MessageBoxIcon.Error); RefreshState(); return; }
                if (enabling) {
                    try { LauncherInstall.Install(consent); Log("launcher installed"); }
                    catch (Exception ex) { Log("launcher error: " + ErrorCategory(ex)); }
                    LaunchOriginal(exe);
                }
                else {
                    // The user turned the mod off: the shortcut must not turn it back on.
                    if (state == "enabled") { LauncherInstall.Uninstall(); Log("launcher removed"); }
                    Message("Оригинальные файлы восстановлены. Запустите Яндекс Музыку как обычно.", MessageBoxIcon.Information); RefreshState();
                }
            });
        }
        void LaunchOriginal(string exe) {
            RunAsync("Запуск Яндекс Музыки", delegate {
                CheckClosed();
                string asar = Path.Combine(Path.GetDirectoryName(exe), "resources", "app.asar");
                if (AsarPatcher.ToggleStatus(asar, exe) != "enabled" || !AsarPatcher.TogglePayloadMatches(asar, exe, payload)) throw new InvalidOperationException("Мод больше не подтверждён; автоматический запуск остановлен.");
                ProcessStartInfo info = new ProcessStartInfo(exe); info.WorkingDirectory = Path.GetDirectoryName(exe); info.UseShellExecute = true;
                using (Process started = Process.Start(info)) {
                    if (started == null) throw new InvalidOperationException("Windows не вернула процесс приложения.");
                    if (started.WaitForExit(3500)) return (object)started.ExitCode;
                    return null;
                }
            }, delegate(object result, Exception error) {
                if (error != null) { Log("launch error: " + ErrorCategory(error)); Message("Мод установлен, но Яндекс Музыка не запущена:\r\n" + error.Message, MessageBoxIcon.Error); }
                else if (result != null) { Log("process early exit code=" + result); Message("Мод установлен. Процесс Яндекс Музыки завершился с кодом " + result + ". Если окно не открылось, сохраните диагностику.", MessageBoxIcon.Warning); }
                else { Log("process observed running after 3.5 seconds"); activityLabel.Text = "Яндекс Музыка запущена."; activityLabel.ForeColor = InstallerTheme.Good; }
                RefreshState();
            });
        }
        void SaveDiagnostics(object sender, EventArgs e) {
            using (SaveFileDialog dialog = new SaveFileDialog()) {
                dialog.FileName = "YMUC-diagnostics.txt"; dialog.Filter = "Текстовый отчёт|*.txt"; dialog.OverwritePrompt = true;
                if (dialog.ShowDialog(this) != DialogResult.OK) return;
                try {
                    List<string> lines = new List<string> { "YMUC setup diagnostics (no usernames, paths, tokens or account data)", "version: " + BuildInfo.Version };
                    lines.AddRange(journal);
                    string appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
                    List<string> startup = String.IsNullOrEmpty(appData) ? new List<string>() : StartupDiagnostics.Read(Path.Combine(appData, "YandexMusic"));
                    lines.Add("startup events: " + startup.Count); lines.AddRange(startup);
                    File.WriteAllLines(dialog.FileName, lines.ToArray(), new UTF8Encoding(true));
                    Message("Диагностика сохранена. Отчёт не включает пути, токены или данные аккаунта.", MessageBoxIcon.Information);
                } catch (Exception ex) { Message("Не удалось сохранить отчёт: " + ex.Message, MessageBoxIcon.Error); }
            }
        }
    }
}
