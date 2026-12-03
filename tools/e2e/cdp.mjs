// DevTools checks against the running Yandex Music: the mod's settings host exists,
// the gear opens the panel. Screenshots go to <out>. Usage: node cdp.mjs <port> <out>
import fs from 'node:fs';
const [port, out, prefix = 'app'] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets = [];
for (let i = 0; i < 30 && !targets.some(t => t.type === 'page' && t.url.startsWith('music-application://')); i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch {}
  await sleep(1000);
}
const page = targets.find(t => t.type === 'page' && t.url.startsWith('music-application://'));
console.log('targets', targets.map(t => t.type + ' ' + t.url.slice(0, 60)).join(' | '));
if (!page) { console.log('FAIL no music-application page'); process.exit(2); }
const ws = new WebSocket(page.webSocketDebuggerUrl); let id = 0; const pending = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const shot = async f => { const r = await send('Page.captureScreenshot', { format: 'png' }); if (r.result) fs.writeFileSync(`${out}/${f}`, Buffer.from(r.result.data, 'base64')); };
let fails = 0; const check = (ok, n, d = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? ' - ' + d : '')); };
let host = null;
for (let i = 0; i < 30 && !host?.present; i++) {
  host = await ev(`(()=>{const h=document.getElementById('ymuc-desktop-settings-root');if(!h)return {present:false,url:location.href};const r=h.getBoundingClientRect();return {present:true,x:r.x,y:r.y,w:r.width,h:r.height,vw:innerWidth,vh:innerHeight,theme:document.documentElement.getAttribute('data-fc-theme')}})()`);
  if (!host?.present) await sleep(1000);
}
check(host?.present, 'хост настроек мода на странице', JSON.stringify(host));
await shot(prefix + '-start.png');
if (host?.present) {
  // The gear is the host's first visible box (closed shadow root): click its centre.
  const x = host.x + host.w - 23, y = host.y + 23;
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  await sleep(1500);
  const after = await ev(`(()=>{const r=document.getElementById('ymuc-desktop-settings-root').getBoundingClientRect();return {w:r.width,h:r.height}})()`);
  check(after && after.h > 200, 'шестерёнка открывает окно настроек', JSON.stringify(after));
  await shot(prefix + '-panel.png');
}
ws.close();
process.exit(fails ? 1 : 0);
