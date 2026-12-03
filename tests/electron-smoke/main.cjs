'use strict';
// Synthetic page, real Electron process. No Yandex program or account is run.
// A mock network transport cannot fetch live catalog/audio or credentials.
const {app, BrowserWindow, WebContentsView, protocol} = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const {install, WORLD} = require('../../payload/loader.cjs');
const service = require('../../payload/service/index.cjs');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ymuc-electron-smoke-'));
app.setPath('userData',profile);
app.setPath('sessionData',profile);
protocol.registerSchemesAsPrivileged([{scheme:'music-application', privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
install({register:(electron,validate,options)=>service.register(electron,validate,{...options,fetchImpl:async()=>new Response('{}',{headers:{'content-type':'application/json'}})})});
const log=[];
const wait = ms=>new Promise(r=>setTimeout(r,ms));
function pass(name){log.push(name);console.log('PASS '+name)}
async function until(fn,ms=12000){const t=Date.now(); let last; while(Date.now()-t<ms){try{last=await fn();if(last)return last}catch(e){last=e.message}await wait(150)}throw Error('timed out: '+JSON.stringify(last))}
const finish=(code)=>{try {app.exit(code)}catch {process.exit(code)}};
const timer=setTimeout(()=>{console.error('SMOKE TIMEOUT');finish(2)},45000);
app.whenReady().then(async()=>{
  protocol.handle('music-application',()=>new Response(`<!DOCTYPE html><html><head><title>Synthetic</title></head><body><main><div data-testid="VIBE_PLAYERBAR"><a href="/album/1?trackId=12345">Test</a></div></main></body></html>`,{headers:{'content-type':'text/html; charset=utf-8'}}));
  const webPreferences={sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true};
  // In restricted headless Linux containers a native BrowserWindow cannot be created.
  // A real WebContentsView still exercises Chromium, sandboxed preloads and IPC.
  // Emit the same lifecycle event for the view only in this test fixture.
  const headlessView=process.env.YMUC_TEST_VIEW==='1';
  const win=headlessView?new WebContentsView({webPreferences}):new BrowserWindow({show:false,webPreferences});
  const wc=win.webContents;
  if(headlessView)app.emit('browser-window-created',{},win);
  const load=url=>wc.loadURL(url);
  wc.on('preload-error',(_e,p,error)=>console.error('PRELOAD ERROR:',path.basename(p),error.message));
  wc.on('console-message',(_event,details)=>{if(details&&details.level==='error')console.error('RENDERER:',details.message)});
  const main=code=>wc.executeJavaScript(code);
  const isolated=code=>wc.executeJavaScriptInIsolatedWorld(WORLD,[{code}]);
  await load('music-application://desktop/');
  await until(()=>main(`!!document.getElementById('ymuc-desktop-settings-root')`));pass('settings panel mounts through real sandboxed preload');
  assert.equal(await main(`typeof window.__YMUC_DESKTOP_API__`),'undefined');pass('privileged API absent in page world');
  assert.equal(await isolated(`window.__YMUC_DESKTOP_API__.version`),1);pass('API available in isolated world');
  assert.deepEqual(await isolated(`window.__YMUC_DESKTOP_API__.get(['enabled','themeEnabled','allowExternalSources'])`),{enabled:true,themeEnabled:true,allowExternalSources:false});pass('real isolated IPC; direct install active by default, external sources off');
  assert.equal(app.getPath('userData'),profile);pass('ordinary profile location unchanged');
  // Main world bridge is needed for audio integration; assert current desktop origin serialization.
  assert.equal(await main(`location.origin`),'music-application://desktop');pass('desktop standard secure scheme origin');
  assert.equal(await main(`!!window.__fkBrowserInstalled`),true);pass('native renderer bridge startup');
  const {createPlayerMonitor}=require('../../payload/renderer/desktop-health.cjs');
  const {canBridge,isMusicLocation}=require('../../payload/renderer/desktop-runtime.cjs');
  const monitorSource=`(()=>{${isMusicLocation.toString()};${canBridge.toString()};${createPlayerMonitor.toString()};return createPlayerMonitor(location).read()})()`;
  await until(()=>main(`window.__fkBrowserStatus().enabled === true`));
  pass('real isolated service catalog crosses into the native adapter');
  const nativeStatus=await isolated(monitorSource);
  assert.equal(nativeStatus.state,'ready',JSON.stringify(nativeStatus));
  assert.equal(nativeStatus.enabled,true);
  assert.equal(nativeStatus.count,0); // mock network has no eligible audio by design
  pass('actual two-world player status handshake');

  // Locally generated one-second silent MP3 (no vendor audio). The stock
  // DownloadInfoSource emits a media fragment for seek position and skips
  // telemetry on blob URLs. Exercise Chromium's real blob and MP3 decoder.
  const silentMP3=fs.readFileSync(path.join(__dirname,'silence-mp3.base64'),'utf8').trim();
  const blobResult=await main(`(async()=>{
    const bytes=Uint8Array.from(atob(${JSON.stringify(silentMP3)}), c=>c.charCodeAt(0));
    const blob=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
    const fragmented=blob+'#t=0.25';
    const a=document.createElement('audio');
    try{
      const data=await fetch(fragmented).then(r=>r.arrayBuffer());
      const queryFails=await fetch(blob+'?vsid=fixture#t=0.25').then(()=>false,()=>true);
      const media=await new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>reject(new Error('metadata timeout')),5000);
        a.addEventListener('loadedmetadata',()=>{clearTimeout(timeout);resolve({duration:a.duration,src:a.currentSrc})},{once:true});
        a.addEventListener('error',()=>{clearTimeout(timeout);reject(new Error('media error'))},{once:true});
        a.preload='metadata';a.src=fragmented;a.load();
      });
      return {fetchWorks:data.byteLength===bytes.byteLength,queryFails,decoded:media.duration>=0.95,fragment:media.src===fragmented};
    }finally{a.removeAttribute('src');a.load();URL.revokeObjectURL(blob)}
  })()`);
  assert.deepEqual(blobResult,{fetchWorks:true,queryFails:true,decoded:true,fragment:true});
  pass('real Chromium blob media fragment and MP3 decoding; query remains distinct');
  await load('music-application://desktop/myvibe');
  await until(()=>main(`!!document.getElementById('ymuc-desktop-settings-root')`));pass('desktop /myvibe route mounts');
  await load('music-application://desktop/oauth.html');
  assert.equal(await main(`!!document.getElementById('ymuc-desktop-settings-root')`),false);
  assert.equal(await isolated(`typeof window.__YMUC_DESKTOP_API__`),'undefined');pass('unsupported auth route receives no panel/privileged API');
  if(headlessView)wc.close();else win.destroy();clearTimeout(timer);console.log('All '+log.length+' real Electron smoke assertions passed; Electron '+process.versions.electron);finish(0);
}).catch(e=>{console.error(e.stack||e);clearTimeout(timer);finish(1)});
