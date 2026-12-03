'use strict';
// Actual Electron/Chromium transport + isolated IPC + native webpack adapter +
// HTMLAudio decoding. Entirely synthetic HTTPS/protocol fixture, locally
// generated sine tone (no copyrighted music, no real Yandex account/network).
// Run with Electron 38.2.2 and FFmpeg built with libmp3lame.
const electron=require('electron');
const {app,protocol,WebContentsView,BrowserWindow,session}=electron;
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {install,WORLD}=require('../../payload/loader.cjs');
const C=require('../../payload/service/core.js');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ymuc-qa-native-audio-'));
app.setPath('userData',profile);app.setPath('sessionData',profile);
const root='https://raw.githubusercontent.com/';
const own=root+'Iakovyt/Yandex-Music-UnCensored-Data/refs/heads/main/';
const legacy=root+'Hazzz895/FckCensorData/refs/heads/main/';
const v2=root+'fcensor-data/FkCensorData/refs/heads/main/';
const ID='42424242';
const tone=spawnSync(process.env.YMUC_QA_FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','sine=frequency=523.25:duration=2','-ar','44100','-ac','1','-c:a','libmp3lame','-b:a','64k','-f','mp3','pipe:1'],{maxBuffer:2*1024*1024});
if(tone.status!==0||!C.audioType(tone.stdout))throw Error('FFmpeg synthetic sine failed: '+(tone.stderr||''));
const mp3=new Uint8Array(tone.stdout);
const index={project:'Yandex-Music-UnCensored-Data',schemaVersion:1,version:'0.2.0',
 counts:{unique:1,overlap:1,local_synthetic:0,yandex_candidates:1,unverified:1},
 sources:[{key:'legacy',repository:'https://github.com/Hazzz895/FckCensorData',count:1},{key:'v2',repository:'https://github.com/fcensor-data/FkCensorData',count:1}],
 tracks:[{id:ID,kind:'yandex_candidate',status:'pending_review',sources:['legacy','v2']}]};
// Rights metadata is part of the entirely local test fixture for our own sine.
const catalog={schemaVersion:1,version:'0.2.0',count:1,tracks:[{id:ID,title:'YMUC QA synthetic sine',artists:'QA test',durationMs:2000,status:'verified',url:own+'tracks/'+ID+'.mp3',provenance:{basis:'public_domain',evidenceUrl:'https://example.com/fixture',verifiedAt:'2020-01-01'}}]};
const server=new Map([
 [own+'index.json',{type:'application/json',body:JSON.stringify(index)}],
 [own+'catalog.json',{type:'application/json',body:JSON.stringify(catalog)}],
 [legacy+'list.json',{type:'application/json',body:JSON.stringify({tracks:{[ID]:legacy+'tracks/'+ID}})}],
 [v2+'list_v2.json',{type:'application/json',body:JSON.stringify({sources:[{tracks:{[ID]:{title:'Synthetic tone',artists:'QA'}},tracksStorages:[{urlTemplate:root.slice(8)+'fcensor-data/FkCensorData_01/refs/heads/main/tracks/%%',trackIds:[ID]}]}]})}],
 [legacy+'README.md',{type:'text/plain',body:`| | [Synthetic tone](https://music.yandex.ru/track/${ID}) | [QA](https://music.yandex.ru/artist/1) |`}],
 [v2+'README.md',{type:'text/plain',body:`| | [Synthetic tone](https://music.yandex.ru/track/${ID}) | [QA](https://music.yandex.ru/artist/1) |`}],
 [own+'tracks/'+ID+'.mp3',{type:'audio/mpeg',body:mp3}],
]);
const requests=[];
// The v0.4.2 release ships metadata only; exercise its offline fallback and
// successful replacement by live (synthetic) sources before audio decoding.
const hasSeed=fs.existsSync(path.join(__dirname,'../../payload/service/catalog-seed.json'));let offline=hasSeed;
protocol.registerSchemesAsPrivileged([{scheme:'music-application',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
// Crucial: use the actual production transport, not fetchImpl mocks.
install();
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(task,timeout=14000){const t=Date.now();let value;while(Date.now()-t<timeout){value=await task();if(value)return value;await wait(150)}throw Error('timed out waiting for fixture state')}
const timer=setTimeout(()=>{console.error('QA end-to-end timeout');app.exit(2)},45000);
function finish(code){clearTimeout(timer);app.exit(code)}
app.whenReady().then(async()=>{
  const catalogue=session.fromPartition('ymuc-catalogue-v3',{cache:false});
  // Interception is explicit only in this test's dedicated synthetic session.
  // No real HTTPS request may leave the test process through that session.
  catalogue.protocol.handle('https',request=>{
    const item=server.get(request.url);requests.push({url:request.url,cookie:request.headers.get('cookie'),authorization:request.headers.get('authorization')});
    if(!item)return new Response('Unexpected synthetic fixture request',{status:404});
    if(offline)return new Response('Synthetic network failure',{status:503});
    return new Response(item.body,{headers:{'content-type':item.type}});
  });
  await session.defaultSession.cookies.set({url:root,name:'qa-host-cookie',value:'must-not-cross'});
  await catalogue.cookies.set({url:root,name:'qa-catalogue-cookie',value:'must-not-cross'});
  const html=`<!doctype html><meta charset=utf-8><title>Synthetic native playback</title><body><main><div data-test-id="PLAYERBAR_DESKTOP"><a href="/album/1?trackId=${ID}">YMUC QA synthetic sine</a></div></main><script>
  // Equivalent shape of stock exported resource + webpack runtime. No vendor code.
  class FixtureResource {
    async getFileInfo({trackId}){return {fileInfo:{trackId,realId:trackId,codec:'mp3',transport:'raw',quality:'hq',urls:['https://native.invalid/'+trackId]},fixture:true}}
    async getFileInfoBatch({trackIds}){return {fileInfos:String(trackIds).split(',').map(trackId=>({trackId,realId:trackId,codec:'mp3',transport:'raw',quality:'hq',urls:['https://native.invalid/'+trackId]})),fixture:true}}
  }
  window.FixtureResource=FixtureResource;
  const requireFixture=()=>({FixtureResource});requireFixture.m={1:function(){return 'resources/v2/file-info getFileInfoBatch'}};
  const chunks=[];chunks.push=function(item){item[2]?.(requireFixture);return Array.prototype.push.call(this,item)};window.webpackChunk_N_E=chunks;
  try{navigator.mediaSession.metadata=new MediaMetadata({title:'YMUC QA synthetic sine',artist:'QA test'})}catch{}
  </script>`;
  protocol.handle('music-application',()=>new Response(html,{headers:{'content-type':'text/html; charset=utf-8'}}));
  const prefs={sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true};
  const headless=process.env.YMUC_TEST_VIEW==='1',win=headless?new WebContentsView({webPreferences:prefs}):new BrowserWindow({show:false,webPreferences:prefs});
  if(headless){win.setBounds({x:0,y:0,width:900,height:760});app.emit('browser-window-created',{},win)}
  const wc=win.webContents;await wc.loadURL('music-application://desktop/');
  const page=code=>wc.executeJavaScript(code),isolated=code=>wc.executeJavaScriptInIsolatedWorld(WORLD,[{code}]);
  await until(()=>page(`!!window.__fkBrowserInstalled`));
  if(hasSeed){
    const bundled=await isolated(`window.__YMUC_DESKTOP_API__.sendMessage({type:'status'})`);
    assert.equal(bundled.ok,true);assert.equal(bundled.seedUsed,true,JSON.stringify(bundled.sourceStatus));
    assert.equal(bundled.externalAllowed,false);assert.equal(bundled.verifiedCount,0);
    await isolated(`window.__YMUC_DESKTOP_API__.set({allowExternalSources:true})`);
    const candidates=await isolated(`window.__YMUC_DESKTOP_API__.sendMessage({type:'status'})`);
    assert.equal(candidates.seedUsed,true);assert.ok(candidates.seedCandidateCount>1000,JSON.stringify({seed:candidates.seedCandidateCount,count:candidates.count}));
    assert.equal(requests.filter(x=>x.url.includes('/tracks/')).length,0,'offline metadata must not download audio');
    console.log('PASS offline bundled metadata only: consent-gated candidates, no audio downloads');
    offline=false;
    const fresh=await isolated(`window.__YMUC_DESKTOP_API__.sendMessage({type:'refresh'})`);
    assert.equal(fresh.seedUsed,false,JSON.stringify(fresh.sourceStatus));assert.equal(fresh.seedCandidateCount,0);
    assert.ok(fresh.count<=40,'fresh source must replace rather than union bundled seed');
    await isolated(`window.__YMUC_DESKTOP_API__.set({allowExternalSources:false})`);
    console.log('PASS successful fresh catalogue replaces bundled seed; no stale metadata union');
  }
  const status=await isolated(`window.__YMUC_DESKTOP_API__.sendMessage({type:'status'})`);
  // A direct reproduction of user report when the retired net.request adapter
  // returns [network] for all successful mocked HTTPS responses.
  assert.equal(status.ok,true);assert.equal(status.enabled,true);assert.equal(status.verifiedCount,1,JSON.stringify(status.sourceStatus));
  assert.equal(status.externalAllowed,false);assert.ok(Object.values(status.sourceStatus).every(x=>x.state==='fresh'),JSON.stringify(status.sourceStatus));
  console.log('PASS production Electron transport loads all six synthetic catalogue sources with verified own record');
  assert.equal(await page(`typeof window.__YMUC_DESKTOP_API__`),'undefined');
  const player=await until(async()=>{const r=await page(`window.__fkBrowserStatus?.()`);return r?.enabled&&r.count===1&&r.hooked>=1?r:null});
  console.log('PASS isolated catalogue bridge and native webpack hook',JSON.stringify(player));
  const replaced=await page(`new FixtureResource().getFileInfo({trackId:${JSON.stringify(ID)}})`);
  assert.equal(replaced.fixture,true);assert.equal(replaced.fileInfo.trackId,ID);assert.equal(replaced.fileInfo.transport,'raw');assert.equal(replaced.fileInfo.codec,'mp3');
  const url=replaced.fileInfo.urls[0];assert.match(url,/^blob:/);assert.equal(replaced.fileInfo.url,url);
  const missing=await page(`new FixtureResource().getFileInfo({trackId:'99'})`);assert.equal(missing.fileInfo.urls[0],'https://native.invalid/99');
  const batch=await page(`new FixtureResource().getFileInfoBatch({trackIds:${JSON.stringify(ID+',99')}})`);assert.equal(batch.fileInfos[0].urls[0],url);assert.equal(batch.fileInfos[1].urls[0],'https://native.invalid/99');
  console.log('PASS native single/batch exact-ID replacement via real IPC/audio byte transport; unmatched record unchanged');
  // Stock 5.130.1 appends a #t position fragment to a blob URL. Validate real
  // Chromium media metadata and decoding, without relying on an audio device.
  const media=await page(`new Promise((resolve,reject)=>{const a=document.createElement('audio');a.preload='auto';a.muted=true;document.body.append(a);const timer=setTimeout(()=>reject(Error('decode timeout')),8000);a.addEventListener('canplay',()=>{clearTimeout(timer);resolve({duration:a.duration,readyState:a.readyState,src:a.currentSrc})},{once:true});a.addEventListener('error',()=>{clearTimeout(timer);reject(Error('decode failed '+(a.error?.code||'')))},{once:true});a.src=${JSON.stringify(url+'#t=0')};a.load()})`);
  assert.ok(media.duration>1&&media.duration<3);assert.ok(media.readyState>=2);assert.ok(media.src.endsWith('#t=0'));
  console.log('PASS real Chromium decodes locally generated synthetic MP3 from native blob with #t fragment; duration='+media.duration.toFixed(2)+'s');
  assert.equal(requests.filter(x=>x.url===own+'tracks/'+ID+'.mp3').length,1);assert.ok(requests.every(x=>server.has(x.url)&&!x.cookie&&!x.authorization),JSON.stringify(requests));
  console.log('PASS only allowlisted synthetic requests, no cookies/authorization, no external recordings');
  if(headless)wc.close();else win.destroy();finish(0);
}).catch(error=>{console.error(error.stack||error);finish(1)});
