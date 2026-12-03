'use strict';
// Real Electron transport test; synthetic HTTPS fixture only. No Internet,
// Yandex program/account, remote content or production security overrides.
const electron=require('electron'),{app,session,net}=electron;
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ymuc-transport-'));
app.setPath('userData',profile);app.setPath('sessionData',profile);
const url='https://raw.githubusercontent.com/Iakovyt/Yandex-Music-UnCensored-Data/refs/heads/main/catalog.json';
const dest='https://raw.githubusercontent.com/Iakovyt/Yandex-Music-UnCensored-Data/refs/heads/main/index.json';
const text='{"schemaVersion":1,"version":"0.2.0","count":0,"tracks":[]}';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let timer=setTimeout(()=>{console.error('timeout');app.exit(2)},15000);
app.whenReady().then(async()=>{
 const ses=session.fromPartition('ymuc-catalogue-v3',{cache:false});
 assert.equal(ses.isPersistent(),false);assert.equal(typeof ses.fetch,'function');
 let mode='ok',hits=0,redirectHits=0;
 await ses.cookies.set({url,name:'ymuc-fixture-private',value:'only-fixture'});
 // Synthetic pre-set cookie must not enter this request.
 ses.protocol.handle('https',async req=>{
  hits++;assert.equal(req.headers.has('cookie'),false);assert.equal(req.headers.has('authorization'),false);
  if(req.url===dest){redirectHits++;return new Response('unexpected')}
  assert.equal(req.url,url);
  if(mode==='redirect')return Response.redirect(dest,302);
  if(mode==='slow')await delay(400);
  // Delayed headers expose the old ClientRequest writable "close" event.
  if(mode==='legacy')await delay(40);
  return new Response(text,{headers:{'content-type':'application/json'}});
 });
 // Demonstrate the event ordering that caused 0.4.1 to reject every source.
 // It is observed, not enforced across arbitrary future Electron versions.
 mode='legacy';const events=[];
 const old=await new Promise((resolve,reject)=>{
  const req=net.request({url,method:'GET',session:ses,credentials:'omit',useSessionCookies:false,redirect:'error'});
  req.on('close',()=>events.push('close'));req.on('error',reject);req.on('response',r=>{events.push('response');let data='';r.on('data',b=>data+=b.toString());r.on('end',()=>resolve(data));r.on('error',reject)});req.end();
 });
 assert.equal(old,text);console.log('OBSERVED ClientRequest events:',events.join(', '));
 if(process.versions.electron==='38.2.2')assert.ok(events.indexOf('close')>=0&&events.indexOf('close')<events.indexOf('response'));
 mode='ok';const {electronTransport}=require('../../payload/service/index.cjs');const transport=electronTransport(electron);
 const r=await transport.fetchImpl(url,{signal:new AbortController().signal,cache:'no-cache'});
 assert.equal(r.ok,true);assert.equal(r.status,200);assert.equal(r.url,url);assert.equal(await new Response(r.body).text(),text);
 console.log('PASS isolated session.fetch, validated requested URL, synthetic metadata stream, no cookie/authorization');
 mode='redirect';await assert.rejects(transport.fetchImpl(url,{}),e=>e.code==='redirect');assert.equal(redirectHits,0);
 console.log('PASS redirect rejected before target request');
 mode='slow';const ctrl=new AbortController(),pending=transport.fetchImpl(url,{signal:ctrl.signal});setTimeout(()=>ctrl.abort(),20);
 await assert.rejects(pending,e=>e.code==='timeout');
 console.log('PASS abort sanitizes transport failure; no retry transport');
 assert.ok(hits>=4);await delay(450);clearTimeout(timer);console.log('All transport checks passed; Electron '+process.versions.electron);app.exit(0);
}).catch(e=>{console.error(e);clearTimeout(timer);app.exit(1)});
