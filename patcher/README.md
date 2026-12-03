# Local desktop ASAR installation

`Patcher.ps1` runs on Windows PowerShell 5.1 using the built-in .NET Framework and compiles the sibling `AsarPatcher.cs` source in memory. It does not download tools, access the network, start the target executable, change Electron fuses, or edit the original application's executable or unpacked directory. The native Setup UI uses the same C# code directly.

The caller must supply the actual Yandex Music executable beside the `resources` folder and the packed `resources\app.asar`; stop the application and its updater before patch/restore.

```powershell
.\patcher\Patcher.ps1 -Action Status -AsarPath 'C:\path\resources\app.asar' -ExePath 'C:\path\YandexMusic.exe'
.\patcher\Patcher.ps1 -Action Patch -AsarPath 'C:\path\resources\app.asar' -ExePath 'C:\path\YandexMusic.exe' -PayloadDir '.\payload'
.\patcher\Patcher.ps1 -Action Restore -AsarPath 'C:\path\resources\app.asar'
```

Status values: `original`, `patched`, `modified`, `unsafe`, `protected`. No status other than `original` permits installation; no state other than `patched` permits replacing the active archive during restore. `original` may be returned without the exe path to identify a valid archive, but installation itself always requires and verifies the actual exe. All failures terminate with an error; no security check has a bypass option.

The supported format is the standard Electron ASAR Pickle/JSON header with a packed root `package.json`, recognized Yandex Music package name, and a packed explicit `.js`, `.cjs`, or `.mjs` main entry. For CommonJS the generated entry invokes the original via Node's main-module loader; for ESM it awaits a dynamic import, preserving original file location. Existing archive data and metadata except the changed package entry are kept at their original offsets in the data region; the new package JSON, bootstrap and payload are appended with SHA-256 integrity records. Unpacked native files and links are never extracted or changed. Unsupported formats or protected/unknown executable fuse states are refused. Per-file integrity is not removed or weakened; a separately embedded signature/resource is never modified during direct installation.

A SHA-256 journal (`app.asar.ymuc.json`) and original backup (`app.asar.ymuc.original`) permit exact rollback. Patch prepares a new archive in the same directory, verifies its structure, every added byte sequence, and the original data region, and atomically switches it with Windows `File.Replace`. Restore verifies both hashes before replacing, temporarily retains the displaced archive to guard against a concurrent update, restores byte-for-byte, and then removes its verified backup and journal. If the application has been updated or either file differs from its stored hash, restore refuses rather than overwriting the update. If a replacement cannot be verified, retain both files and do not start the app until inspected. The installer cannot eliminate a race with a concurrent third-party updater, so ensure it is closed.

## Separate client copy (recommended for the current protected build)

The official Windows client version 5.130.1 has Electron's embedded ASAR integrity fuse enabled and a valid `INTEGRITY/ELECTRONASAR` PE resource. Direct installation remains blocked. `Diagnose` is read-only and reports a specific code: `COPY_READY`, `COPY_INTEGRITY_READY`, `FUSE_UNKNOWN`, `RESOURCE_MISMATCH`, `RESOURCE_MISSING`, `RESOURCE_LAYOUT`, `SIDECAR`, or `UNSUPPORTED` with details.

```powershell
.\patcher\Patcher.ps1 -Action Diagnose -AsarPath 'C:\path\resources\app.asar' -ExePath 'C:\path\Яндекс Музыка.exe'
# Explicit consent to an unofficial, independently prepared copy whose vendor signature is invalidated.
.\patcher\Patcher.ps1 -Action PrepareCopy -AsarPath 'C:\path\resources\app.asar' -ExePath 'C:\path\Яндекс Музыка.exe' -PayloadDir '.\payload' -CopyDir 'C:\separate-new-directory' -ConsentModifiedSignature
.\patcher\Patcher.ps1 -Action CopyStatus -CopyDir 'C:\separate-new-directory'
.\patcher\Patcher.ps1 -Action GetCopyExecutable -CopyDir 'C:\separate-new-directory'
```

The destination must be new, outside the original installation and payload paths, with an existing parent directory. The original signed installation and original profile are never modified. The staging copy includes only recognized Electron runtime files, `resources`, `locales` and optional `swiftshader`; original profiles, updater executable and packaged updater configuration are excluded. Copy startup isolates the profile in `<copyDir>\profile` and requires the copy guard in the loader to succeed before the original entrypoint may run. Stop the official client before preparing or launching the copy. A fresh sign-in may be necessary. The source remains available unchanged and can be launched normally.

For an integrity-protected source, the patcher validates the exact official PE resource and original raw ASAR JSON header SHA-256 using the documented Electron package format. In the **separate copy only**, the one existing digest is replaced with the digest of the newly prepared header; the PE fuse, all other executable bytes (including the original certificate bytes), and remaining integrity records are verified unchanged. This invalidates the vendor's Authenticode signature on the copied executable. Windows policy may refuse the unsigned/modified copy; no trust bypass, fuse flip, signature stripping, or policy change is attempted. If the resource layout, existing digest, fuse, or other signature is not recognized, copying is refused.

The final copy is verified against `.ymuc-copy.json` and the complete immutable runtime file SHA-256 catalogue `.ymuc-runtime.json`. A changed EXE, ASAR, DLL, locale, or runtime file prevents the installer from launching it. `profile` is intentionally mutable and separately located; no official profile is copied. A failed preparation deletes only the newly created staging folder. The original path is never a write target. To remove the standalone client, close it and delete only your separate copy folder (this also removes the new isolated profile); do not delete the official installation folder.

Electron integrity format: https://www.electronjs.org/docs/latest/tutorial/asar-integrity and https://github.com/electron/packager/blob/main/src/resedit.ts.

## Developer checks

From the `desktop` folder on Windows, with Node.js available for the independent ASAR fixture builder:

```powershell
powershell.exe -NoProfile -File .\tests\patcher-test.ps1
powershell.exe -NoProfile -File .\tests\patcher-copy-test.ps1
```

The fixture suite covers commonjs/ESM package metadata, preserved native/unpacked data and links, archive offsets, integrity hashes, protection refusal, double-patch refusal, exact restore and foreign update refusal. The actual Windows PowerShell/C# transaction suite needs a Windows machine; Node-based fixture sanity checks are independent of it.
