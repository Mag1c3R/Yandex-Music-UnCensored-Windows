'use strict';
// Actual Chromium keyboard dispatch via DevTools to the real adapter's closed
// shadow search. Synthetic stock-like hotkey listener only, no vendor source,
// no real account, no network audio. Run with Electron 38.2.2 headless.
const {app,protocol,WebContentsView,BrowserWindow}=require('electron');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {install}=require('../../payload/loader.cjs');
const service=require('../../payload/service/index.cjs');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ymuc-qa-keyboard-'));
app.setPath('userData',profile);app.setPath('sessionData',profile);
protocol.registerSchemesAsPrivileged([{scheme:'music-application',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
install({register:(electron,validate,options)=>service.register(electron,validate,{...options,fetchImpl:async()=>new Response('{}',{headers:{'content-type':'application/json'}})})});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(task,timeout=10000){const t=Date.now();let value;while(Date.now()-t<timeout){value=await task();if(value)return value;await wait(100)}throw Error('timed out')}
const timer=setTimeout(()=>{console.error('QA keyboard timeout');app.exit(2)},30000);
function finish(code){clearTimeout(timer);app.exit(code)}
app.whenReady().then(async()=>{
  const html=`<!doctype html><meta charset=utf-8><title>QA keyboard</title><body tabindex=-1><input id="native-input" type="text"><div style="height:700px"></div><script>
  // Reproduce the observable hotkey routing contract, not vendor code: F
  // triggers a page action except when the publicly visible target is editable.
  window.likeCalls=0;window.lastKey=null;window.nativeKeys=[];
  window.addEventListener('keydown',e=>{
    window.nativeKeys.push(e.code);const t=e.target,editable=t instanceof Element&&(t.matches('input:not([type=range]), textarea, select, option')||t.hasAttribute('contenteditable'));
    if(e.code==='KeyF'&&!editable){window.likeCalls++;window.lastKey={target:t.tagName,trusted:e.isTrusted};e.preventDefault()}
  });</script>`;
  protocol.handle('music-application',()=>new Response(html,{headers:{'content-type':'text/html; charset=utf-8'}}));
  const prefs={sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true};
  const headless=process.env.YMUC_TEST_VIEW==='1';const win=headless?new WebContentsView({webPreferences:prefs}):new BrowserWindow({show:false,webPreferences:prefs});
  if(headless){win.setBounds({x:0,y:0,width:900,height:760});app.emit('browser-window-created',{},win)}
  const wc=win.webContents;await wc.loadURL('music-application://desktop/');
  await until(()=>wc.executeJavaScript(`!!document.querySelector('[data-fk-restore-root="true"]:not([hidden])')`));
  wc.debugger.attach('1.3');const cdp=(name,params={})=>wc.debugger.sendCommand(name,params);
  async function nodes(){const {root}=await cdp('DOM.getDocument',{depth:-1,pierce:true});const list=[];function visit(n){list.push(n);for(const child of [...(n.children||[]),...(n.shadowRoots||[])])visit(child)}visit(root);return list;}
  function attr(node,name){const a=node.attributes||[];for(let i=0;i<a.length;i+=2)if(a[i]===name)return a[i+1];return ''}
  async function find(pred){return until(async()=> (await nodes()).find(pred));}
  async function onNode(node,functionDeclaration){const {object}=await cdp('DOM.resolveNode',{backendNodeId:node.backendNodeId});const result=await cdp('Runtime.callFunctionOn',{objectId:object.objectId,functionDeclaration,returnByValue:true});assert.ok(!result.exceptionDetails,JSON.stringify(result.exceptionDetails));return result.result.value;}
  async function key(key,code,vk,text=''){const common={key,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk};await cdp('Input.dispatchKeyEvent',{type:'keyDown',...common,...(text?{text,unmodifiedText:text}:{})});await cdp('Input.dispatchKeyEvent',{type:'keyUp',...common});await wait(80)}
  const keyF=()=>key('f','KeyF',70,'f');
  const native=await find(n=>attr(n,'id')==='native-input');await onNode(native,'function(){this.focus();this.value=""}');await keyF();
  assert.equal(await onNode(native,'function(){return this.value}'),'f');assert.equal(await wc.executeJavaScript('likeCalls'),0);console.log('PASS trusted F types in native input');
  const launcher=await find(n=>n.nodeName==='BUTTON'&&attr(n,'class')==='launcher');await onNode(launcher,'function(){this.click()}');
  const field=await find(n=>n.nodeName==='INPUT'&&attr(n,'class')==='field');await onNode(field,'function(){this.focus();this.value="";this.qaKeys=[];this.qaInput=0;this.qaSubmit=0;this.addEventListener("keydown",e=>this.qaKeys.push(e.code));this.addEventListener("input",()=>this.qaInput++);this.form.addEventListener("submit",()=>this.qaSubmit++)}');
  const initial=await wc.executeJavaScript(`document.activeElement?.hasAttribute('data-fk-restore-root')`);assert.equal(initial,true,'closed shadow input did not receive focus');
  await keyF();
  assert.equal(await onNode(field,'function(){return this.value}'),'f','F was swallowed in YMUC restored-track input');
  assert.equal(await wc.executeJavaScript('likeCalls'),0,'YMUC focused search triggered native LIKE hotkey');
  console.log('PASS trusted F types in closed YMUC search without native hotkey');
  await key('ArrowLeft','ArrowLeft',37);await key('x','KeyX',88,'x');
  assert.equal(await onNode(field,'function(){return this.value}'),'xf','caret default action blocked');
  assert.deepEqual(await onNode(field,'function(){return this.qaKeys}'),['KeyF','ArrowLeft','KeyX']);
  assert.equal(await onNode(field,'function(){return this.qaInput}'),2);
  assert.deepEqual(await wc.executeJavaScript('nativeKeys'),['KeyF'],'owned typing events leaked to native handler');
  console.log('PASS caret and local input/keydown listeners preserved; private typing does not leak');
  await key('Enter','Enter',13,'\r');
  assert.equal(await onNode(field,'function(){return this.qaSubmit}'),1,'Enter did not submit the search form');
  console.log('PASS Enter submits native search form default action');
  const panel=await find(n=>n.nodeName==='SECTION'&&attr(n,'class').split(' ')[0]==='panel'&&attr(n,'aria-label')==='Восстановленные треки');
  // Synthetic composition events exercise the adapter's IME guard; this is
  // not a real OS-specific input method session.
  await onNode(field,`function(){this.focus();this.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true,composed:true}));this.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true,composed:true,isComposing:true}));return true}`);
  assert.equal(await onNode(panel,'function(){return this.hidden}'),false,'IME Escape closed the search panel');
  await onNode(field,`function(){this.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,composed:true}));return true}`);
  await key('Escape','Escape',27);assert.equal(await onNode(panel,'function(){return this.hidden}'),true,'ordinary Escape did not close the panel');
  assert.deepEqual(await wc.executeJavaScript('nativeKeys'),['KeyF'],'owned Escape/Enter leaked to stock keyboard');
  console.log('PASS simulated IME Escape stays open; ordinary trusted Escape closes locally');
  await wc.executeJavaScript('document.body.focus()');await keyF();
  assert.equal(await wc.executeJavaScript('likeCalls'),1);assert.equal(await wc.executeJavaScript('lastKey.trusted'),true);
  console.log('PASS native F shortcut still works outside owned input');
  wc.debugger.detach();if(headless)wc.close();else win.destroy();finish(0);
}).catch(error=>{console.error(error.stack||error);finish(1)});
