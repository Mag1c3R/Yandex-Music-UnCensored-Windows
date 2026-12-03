// «Яндекс Музыка UnCensored» launcher: the same Setup.exe, copied to %LOCALAPPDATA%\YMUC and
// started from its own shortcut with --launch. Yandex Music updates itself and replaces
// the modded files; this launcher notices, verifies the new build is an untouched Yandex
// build, archives the stale rollback files and enables the mod again before starting the
// app. It never kills processes, never runs in the background and never asks for account data.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Ymuc;

namespace YmucSetup {
    internal static class LauncherInstall {
        internal const string ConsentText = "signature-change-consent";
        internal const string ShortcutName = "Яндекс Музыка UnCensored.lnk";
        internal static string Home { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "YMUC"); } }
        internal static string LauncherExe { get { return Path.Combine(Home, "YandexMusic-UnCensored.exe"); } }
        internal static string StaleDir { get { return Path.Combine(Home, "stale"); } }
        static string ConsentFile { get { return Path.Combine(Home, "consent.txt"); } }
        internal static string StartMenuShortcut { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), ShortcutName); } }
        internal static string DesktopShortcut { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), ShortcutName); } }

        internal static bool HasConsent() {
            try { return File.Exists(ConsentFile) && File.ReadAllText(ConsentFile, Encoding.UTF8).Trim() == ConsentText; } catch { return false; }
        }

        // Called after the user enabled or updated the mod in the setup window.
        internal static void Install(bool consent) {
            Directory.CreateDirectory(Home);
            string self = Path.GetFullPath(Assembly.GetExecutingAssembly().Location);
            if (!String.Equals(self, Path.GetFullPath(LauncherExe), StringComparison.OrdinalIgnoreCase)) {
                string temp = LauncherExe + ".new";
                File.Copy(self, temp, true);
                if (File.Exists(LauncherExe)) File.Delete(LauncherExe);
                File.Move(temp, LauncherExe);
            }
            // The protected-client warning was shown and accepted; remember it for re-enabling.
            if (consent) File.WriteAllText(ConsentFile, ConsentText, Encoding.UTF8);
            bool first = !File.Exists(StartMenuShortcut);
            CreateShortcut(StartMenuShortcut);
            // The desktop icon is offered once; if the user deletes it, it stays deleted.
            if (first) CreateShortcut(DesktopShortcut);
        }

        // Called after the user turned the mod off: the launcher must not turn it back on.
        internal static void Uninstall() {
            foreach (string file in new string[] { StartMenuShortcut, DesktopShortcut, ConsentFile }) {
                try { if (File.Exists(file)) File.Delete(file); } catch { }
            }
        }

        static void CreateShortcut(string path) {
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            Type type = Type.GetTypeFromProgID("WScript.Shell");
            if (type == null) throw new InvalidOperationException("WScript.Shell недоступен.");
            object shell = Activator.CreateInstance(type), link = null;
            try {
                link = type.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { path });
                Type lt = link.GetType();
                lt.InvokeMember("TargetPath", BindingFlags.SetProperty, null, link, new object[] { LauncherExe });
                lt.InvokeMember("Arguments", BindingFlags.SetProperty, null, link, new object[] { "--launch" });
                lt.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, link, new object[] { Home });
                lt.InvokeMember("IconLocation", BindingFlags.SetProperty, null, link, new object[] { LauncherExe + ",0" });
                lt.InvokeMember("Description", BindingFlags.SetProperty, null, link, new object[] { "Яндекс Музыка с модом UnCensored; сама включает мод после обновлений" });
                lt.InvokeMember("Save", BindingFlags.InvokeMethod, null, link, null);
            } finally {
                if (link != null) Marshal.FinalReleaseComObject(link);
                Marshal.FinalReleaseComObject(shell);
            }
        }
    }

    internal static class Launcher {
        internal static void Run(string root, string[] extra) {
            string payload = Path.Combine(root, "payload");
            string asar = InstallPaths.FindAsar();
            string exe = String.IsNullOrEmpty(asar) ? null : InstallPaths.FindExe(asar);
            if (exe == null) { OpenSetup(root, "Яндекс Музыка не найдена. Установите её с music.yandex.ru и запустите ярлык снова."); return; }
            string status = AsarPatcher.ToggleStatus(asar, exe);
            // Mod in place (any version): start as usual. Never downgrade a newer mod.
            if (status == "enabled") { Start(exe, extra); return; }
            bool adopt = status == "modified" && AsarPatcher.ToggleDiagnose(asar, exe).StartsWith("TOGGLE_LIVE_CHANGED", StringComparison.Ordinal);
            // "recovery": the same Yandex Music version was reinstalled over the mod (or an
            // operation was interrupted); the verified originals are restored first.
            bool recover = status == "recovery";
            if (!adopt && !recover && status != "ready" && status != "ready-protected") { OpenSetup(root, null); return; }
            // A protected client needs the consent given in the setup window (checked again after adopting).
            if (status == "ready-protected" && !LauncherInstall.HasConsent()) { OpenSetup(root, null); return; }
            while (InstallPaths.MusicRunning()) {
                DialogResult answer = ThemeDialog.Show(null, "Яндекс Музыка обновилась и сейчас открыта без мода.\r\n\r\nЗакройте её полностью (включая значок в трее) и нажмите «Продолжить» — мод включится снова. «Отмена» откроет приложение без мода.", "Яндекс Музыка UnCensored", MessageBoxIcon.Question, true);
                if (answer != DialogResult.Yes) { Start(exe, extra); return; }
            }
            Exception failure = null;
            using (LaunchProgress progress = new LaunchProgress(adopt ? "Яндекс Музыка обновилась — включаем мод снова…" : "Включаем мод…")) {
                progress.Work = delegate {
                    if (adopt) AsarPatcher.AdoptVendorUpdate(asar, exe, LauncherInstall.StaleDir);
                    if (recover) AsarPatcher.Disable(asar, exe);
                    string fresh = AsarPatcher.ToggleStatus(asar, exe);
                    if (fresh == "ready-protected" && !LauncherInstall.HasConsent()) throw new InvalidOperationException("Нужно подтверждение в окне установщика.");
                    if (fresh != "ready" && fresh != "ready-protected") throw new InvalidDataException("Приложение не прошло проверку: " + AsarPatcher.ToggleDiagnose(asar, exe));
                    string result = AsarPatcher.Enable(asar, exe, payload, fresh == "ready-protected");
                    if (result != "enabled" || AsarPatcher.ToggleStatus(asar, exe) != "enabled" || !AsarPatcher.TogglePayloadMatches(asar, exe, payload)) throw new InvalidDataException("Итоговая проверка мода не пройдена.");
                };
                Application.Run(progress);
                failure = progress.Failure;
            }
            if (failure != null) { OpenSetup(root, "Не удалось включить мод автоматически:\r\n" + failure.Message); return; }
            Start(exe, extra);
        }

        static void OpenSetup(string root, string message) {
            if (message != null) ThemeDialog.Show(null, message, "Яндекс Музыка UnCensored", MessageBoxIcon.Warning, false);
            Application.Run(new SetupForm(root));
        }

        static void Start(string exe, string[] extra) {
            ProcessStartInfo info = new ProcessStartInfo(exe);
            info.WorkingDirectory = Path.GetDirectoryName(exe); info.UseShellExecute = true;
            StringBuilder args = new StringBuilder();
            foreach (string a in extra) {
                if (args.Length > 0) args.Append(' ');
                args.Append(a.IndexOfAny(new char[] { ' ', '\t', '"' }) < 0 && a.Length > 0 ? a : "\"" + a.Replace("\"", "\\\"") + "\"");
            }
            info.Arguments = args.ToString();
            using (Process.Start(info)) { }
        }
    }

    // A small borderless card: what is happening, nothing to click.
    internal sealed class LaunchProgress : Form {
        internal ThreadStart Work;
        internal Exception Failure;
        internal LaunchProgress(string text) {
            Text = "Яндекс Музыка UnCensored"; FormBorderStyle = FormBorderStyle.None; StartPosition = FormStartPosition.CenterScreen;
            AutoScaleDimensions = new SizeF(96f, 96f); AutoScaleMode = AutoScaleMode.Dpi;
            BackColor = InstallerTheme.Canvas; ForeColor = InstallerTheme.Text; ClientSize = new Size(420, 132); ShowInTaskbar = true; TopMost = true;
            try { Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            Label title = new Label { Text = "Яндекс Музыка UnCensored", ForeColor = InstallerTheme.Accent, Font = new Font("Segoe UI", 14f, FontStyle.Bold), AutoSize = false, UseMnemonic = false };
            title.SetBounds(24, 20, 372, 30);
            Label body = new Label { Text = text, ForeColor = InstallerTheme.Text, Font = new Font("Segoe UI", 10f), AutoSize = false, UseMnemonic = false };
            body.SetBounds(24, 56, 372, 24);
            ProgressBar bar = new ProgressBar { Style = ProgressBarStyle.Marquee, MarqueeAnimationSpeed = 30 };
            bar.SetBounds(24, 92, 372, 8);
            Controls.Add(title); Controls.Add(body); Controls.Add(bar);
        }
        protected override void OnPaint(PaintEventArgs e) {
            base.OnPaint(e);
            using (Pen pen = new Pen(InstallerTheme.Line)) e.Graphics.DrawRectangle(pen, 0, 0, ClientSize.Width - 1, ClientSize.Height - 1);
        }
        protected override void OnShown(EventArgs e) {
            base.OnShown(e);
            Thread worker = new Thread(delegate() {
                try { if (Work != null) Work(); } catch (Exception ex) { Failure = ex; }
                try { BeginInvoke((MethodInvoker)Close); } catch { }
            });
            worker.IsBackground = true; worker.Start();
        }
    }
}
