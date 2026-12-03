// Run separately from the GUI (compile /main:YmucSetupTests). Uses disposable fixtures only.
using System;
using System.IO;
using YmucSetup;

public static class YmucSetupTests {
    static void Check(bool value, string label) { if (!value) throw new Exception("FAIL: " + label); Console.WriteLine("PASS: " + label); }
    public static void Main() {
        string temp = Path.Combine(Path.GetTempPath(), "ymuc-setup-test-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(temp);
        try {
            Check(InstallPaths.FindAsarAt(temp, temp, temp) == "", "No original app detected");
            string app = Path.Combine(temp, "Programs", "YandexMusic"), resources = Path.Combine(app, "resources");
            Directory.CreateDirectory(resources);
            string asar = Path.Combine(resources, "app.asar"); File.WriteAllText(asar, "fixture");
            Check(InstallPaths.FindAsarAt(temp, temp, temp) == asar, "Official per-user path detected");
            File.WriteAllText(Path.Combine(app, "Update.exe"), "fixture");
            Check(InstallPaths.FindExe(asar) == null, "Updater is not app executable");
            string exe = Path.Combine(app, "Яндекс Музыка.exe"); File.WriteAllText(exe, "fixture");
            Check(InstallPaths.FindExe(asar) == exe, "Cyrillic app executable detected");
            Check(InstallPaths.ValidateAsar(asar) == asar, "Valid explicit path accepted");
            Check(InstallPaths.ValidateAsar(exe) == null, "Non-ASAR path rejected");
            File.Move(asar, asar + ".ymuc-toggle.original"); File.Move(exe, exe + ".ymuc-toggle.original");
            Check(InstallPaths.ValidateAsar(asar) == null && InstallPaths.FindExe(asar) == null, "Missing app files without toggle journal rejected");
            File.WriteAllText(asar + ".ymuc-toggle.json", "fixture journal");
            Check(InstallPaths.FindAsarAt(temp, temp, temp) == asar && InstallPaths.ValidateAsar(asar) == asar, "Missing ASAR with known toggle sidecars can be inspected for recovery");
            Check(InstallPaths.FindExe(asar) == exe, "Missing EXE with unique known backup can be inspected for recovery");
            string ambiguous = Path.Combine(app, "YandexMusic.exe.ymuc-toggle.original"); File.WriteAllText(ambiguous, "fixture");
            Check(InstallPaths.FindExe(asar) == null, "Ambiguous EXE recovery refused");
            File.Delete(ambiguous);
            string root = Path.Combine(temp, "distribution"), addon = Path.Combine(root, "addon"), roam = Path.Combine(temp, "roaming");
            Directory.CreateDirectory(addon);
            foreach (string name in AddonInstaller.Names) File.WriteAllText(Path.Combine(addon, name), name);
            Check(AddonInstaller.InspectAt(root, roam).Code == "absent", "Missing host rejected");
            string host = Path.Combine(roam, "YandexMusic"), mods = Path.Combine(host, "mods"), loader = Path.Combine(host, "modloader");
            Directory.CreateDirectory(mods);
            Check(AddonInstaller.InspectAt(root, roam).Code == "absent", "Mods directory alone is not host");
            Directory.CreateDirectory(loader); File.WriteAllText(Path.Combine(loader, "main.js"), "host fixture");
            Check(AddonInstaller.InspectAt(root, roam).Code == "none", "Existing host detected");
            string foreign = Path.Combine(mods, "other.js"), js = Path.Combine(mods, "ymuc-desktop.js");
            File.WriteAllText(foreign, "foreign fixture"); File.WriteAllText(js, "collision");
            Check(AddonInstaller.InspectAt(root, roam).Code == "conflict", "Different file collision rejected");
            bool refused = false; try { AddonInstaller.InstallAt(root, roam); } catch { refused = true; }
            Check(refused && File.ReadAllText(js) == "collision", "Foreign file preserved on attempted install");
            File.Delete(js);
            AddonInstaller.InstallAt(root, roam);
            Check(AddonInstaller.InspectAt(root, roam).Code == "installed", "Addon installation verified");
            AddonInstaller.RemoveAt(root, roam);
            Check(AddonInstaller.InspectAt(root, roam).Code == "none", "Own addon removed");
            Check(File.ReadAllText(foreign) == "foreign fixture", "Unrelated mod preserved");
            Check(File.ReadAllText(Path.Combine(loader, "main.js")) == "host fixture", "Host loader preserved");
            const string time = "2026-12-03T16:30:01.123Z ";
            Check(StartupDiagnostics.Filter(time + "loader-start-copy") != null, "Known startup code accepted");
            Check(StartupDiagnostics.Filter(time + "runtime-app-5.130.1") != null, "Numeric runtime version accepted");
            Check(StartupDiagnostics.Filter(time + "runtime-app-private_token") == null && StartupDiagnostics.Filter(time + "mount-skip-personal_secret") == null, "Unknown private strings rejected");
            Check(StartupDiagnostics.Filter(time + "loader-start-copy extra") == null && StartupDiagnostics.Filter("arbitrary loader-start-copy") == null, "Malformed startup lines rejected");
            string profile = Path.Combine(temp, "YandexMusic"), logs = Path.Combine(profile, "ymuc"); Directory.CreateDirectory(logs);
            File.WriteAllText(Path.Combine(logs, "loader.log"), time + "loader-start-copy\n" + time + "private_token\n");
            Check(StartupDiagnostics.Read(profile).Count == 1, "Only allowlisted logs read");
            File.WriteAllText(Path.Combine(logs, "loader.log"), new string('x', 258 * 1024));
            Check(StartupDiagnostics.Read(profile).Count == 0, "Oversized log omitted");
        } finally { Directory.Delete(temp, true); }
    }
}
