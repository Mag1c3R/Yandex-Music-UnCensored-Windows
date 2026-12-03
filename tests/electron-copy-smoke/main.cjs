'use strict';
// Exercise copy guards with real Electron APIs and, optionally, the official
// updater dependency read from a locally obtained stock archive. The stock
// main entry and EXE are never executed. No network request is performed.
const electron=require('electron');
const {app}=electron;
const fs=require('node:fs');
const rawFs=require('original-fs');
const os=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {createRequire}=require('node:module');
const {prepareCopyEnvironment}=require('../../payload/copy-runtime.cjs');
const own=fs.mkdtempSync(path.join(os.tmpdir(),'ymuc-copy-electron-test-'));
const stock=process.env.YMUC_TEST_STOCK_ASAR;
if(!stock){console.error('Set YMUC_TEST_STOCK_ASAR to the read-only stock app.asar');app.exit(2)}
else try {
  const resources=path.join(own,'resources');fs.mkdirSync(resources);
  const asar=path.join(resources,'app.asar');rawFs.copyFileSync(stock,asar);
  const exe=path.join(own,'fixture.exe');fs.writeFileSync(exe,'synthetic executable path');
  const digest=p=>createHash('sha256').update(rawFs.readFileSync(p)).digest('hex');
  const profile=path.join(own,'profile');fs.mkdirSync(profile);
  const marker={format:1,product:'ymuc-desktop-copy',exe:path.basename(exe),asarSha:digest(asar),exeSha:digest(exe),runtimeSha:'a'.repeat(64),mode:'embedded-integrity'};
  fs.writeFileSync(path.join(own,'.ymuc-copy.json'),JSON.stringify(marker));
  // Virtualize two location queries only; path setters, updater module loader,
  // protocol methods and guards are the actual Electron APIs.
  const nativeGetPath=app.getPath.bind(app);
  app.getPath=name=>name==='exe'?exe:nativeGetPath(name);
  app.getAppPath=()=>asar;
  const log=[];
  const result=prepareCopyEnvironment(electron,{moduleDir:path.join(asar,'ymuc'),diagnostic:code=>log.push(code)});
  assert.equal(result.profile,profile);
  assert.equal(app.getPath('userData'),profile);
  assert.equal(app.getPath('sessionData'),profile);
  assert.equal(app.getPath('userCache'),path.join(profile,'cache'));
  assert.equal(app.setAsDefaultProtocolClient('ymuc-test-no-register'),false);
  const updater=createRequire(path.join(asar,'package.json'))('electron-updater').autoUpdater;
  assert.equal(updater.autoDownload,false);
  assert.equal(updater.autoInstallOnAppQuit,false);
  assert.equal(updater.autoRunAppAfterInstall,false);
  assert.equal(updater.quitAndInstall(),false);
  Promise.resolve(updater.checkForUpdates()).then(value=>{assert.equal(value,null);console.log('PASS real Electron copy profile/registry and official embedded updater guard; diagnostics:',log.join(','));app.exit(0)}).catch(e=>{console.error(e.stack);app.exit(1)});
} catch(e){console.error(e.stack);app.exit(1)}
