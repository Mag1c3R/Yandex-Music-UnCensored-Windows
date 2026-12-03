'use strict';
// No privileged host API: local visual preferences only, no account/session access.
function isAddonLocation(location){
  try{const u=new URL(location.href);return u.protocol==='music-application:'&&u.hostname==='desktop'&&!u.username&&!u.password&&!u.port}catch{return false}
}
function createAddonStorage(getStorage,target){
  const key='ymuc:desktop:visual:v1';
  const defaults={themeEnabled:true,stageMode:'cover',stageIntensity:65,stageParticles:false};
  const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  function norm(k,v){
    if(k==='themeEnabled')return typeof v==='boolean'?v:defaults[k];
    if(k==='stageParticles')return v===true;
    if(k==='stageMode')return ['cover','pulse','orbit'].includes(v)?v:defaults[k];
    if(k==='stageIntensity')return typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(100,Math.round(v))):defaults[k];
  }
  function sanitize(raw){let input={};try{if(typeof raw==='string'&&raw.length<=4096){const v=JSON.parse(raw);if(v&&typeof v==='object'&&!Array.isArray(v))input=v}}catch{}
    return Object.fromEntries(Object.keys(defaults).map(k=>[k,has(input,k)?norm(k,input[k]):defaults[k]]));
  }
  let prefs;try{prefs=sanitize(getStorage().getItem(key))}catch{prefs={...defaults}}
  const listeners=new Set();
  function update(next){const patch={};for(const k of Object.keys(defaults))if(next[k]!==prefs[k])patch[k]={oldValue:prefs[k],newValue:next[k]};prefs=next;
    if(Object.keys(patch).length)for(const listener of listeners){try{listener(patch,'local')}catch{}}
  }
  try{target.addEventListener('storage',event=>{if(event.key===key)update(sanitize(event.newValue))})}catch{}
  return Object.freeze({storage:Object.freeze({
    local:Object.freeze({get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:typeof keys==='string'?[keys]:Object.keys(defaults)).filter(k=>has(defaults,k)).map(k=>[k,prefs[k]])),
      set:async values=>{
        const next={...prefs};if(values&&typeof values==='object')for(const k of Object.keys(defaults))if(has(values,k))next[k]=norm(k,values[k]);
        update(next);try{getStorage().setItem(key,JSON.stringify(prefs));return true}catch{return false}
      }}),
    onChanged:Object.freeze({addListener:fn=>{if(typeof fn==='function')listeners.add(fn)},removeListener:fn=>listeners.delete(fn)})
  })});
}
function mountAddonSettings(chrome){
  function mount(){
    if(document.getElementById('ymuc-addon-settings-root')||!document.documentElement)return;
    const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
    const host=el('section');host.id='ymuc-addon-settings-root';host.setAttribute('data-fc-owned','addon-settings');
    const toggle=el('button','⚙ UnCensored','ymuc-addon-toggle');toggle.type='button';toggle.setAttribute('aria-expanded','false');
    const panel=el('div','','ymuc-addon-panel');panel.id='ymuc-addon-panel';panel.hidden=true;toggle.setAttribute('aria-controls',panel.id);
    panel.append(el('strong','UnCensored · оформление'),el('p','Дополнение для уже установленного ymusic_mod: без замены аудио и поиска записей.'));
    function checkbox(text,key){const label=el('label');const input=el('input');input.type='checkbox';label.append(input,document.createTextNode(text));input.addEventListener('change',()=>save({[key]:input.checked}));panel.append(label);return input}
    const theme=checkbox('Оформление из обложки','themeEnabled');
    const modes=el('div','','ymuc-addon-modes');const buttons=new Map();
    for(const [key,name] of [['cover','Обложка'],['pulse','Пульс'],['orbit','Орбита']]){const button=el('button',name);button.type='button';button.addEventListener('click',()=>save({stageMode:key,themeEnabled:true}));buttons.set(key,button);modes.append(button)}
    panel.append(modes);
    const intensityLabel=el('label','Интенсивность','ymuc-addon-intensity');const intensity=el('input');intensity.type='range';intensity.min='0';intensity.max='100';intensity.step='1';const value=el('output');intensityLabel.append(intensity,value);panel.append(intensityLabel);
    intensity.addEventListener('input',()=>{value.textContent=intensity.value+'%'});intensity.addEventListener('change',()=>save({stageIntensity:Number(intensity.value)}));
    const particles=checkbox('Декоративные частицы','stageParticles');
    panel.append(el('p','Спектр звука недоступен. Режимы не захватывают и не записывают звук.'));
    const status=el('p');status.setAttribute('role','status');panel.append(status);
    function show(open){panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open))}
    toggle.addEventListener('click',()=>show(panel.hidden));host.addEventListener('keydown',e=>{if(e.key==='Escape'){show(false);toggle.focus()}});
    document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!host.contains(e.target))show(false)},true);
    async function render(){const values=await chrome.storage.local.get(['themeEnabled','stageMode','stageIntensity','stageParticles']);theme.checked=values.themeEnabled;particles.checked=values.stageParticles;intensity.value=String(values.stageIntensity);value.textContent=intensity.value+'%';for(const [key,b] of buttons)b.setAttribute('aria-pressed',String(key===values.stageMode))}
    async function save(values){const persisted=await chrome.storage.local.set(values);status.textContent=persisted?'Сохранено':'Сохранено только до перезапуска';await render()}
    chrome.storage.onChanged.addListener(()=>{void render()});
    host.append(toggle,panel);document.documentElement.append(host);void render();
  }
  if(document.documentElement)mount();else document.addEventListener('DOMContentLoaded',mount,{once:true});
}
module.exports={isAddonLocation,createAddonStorage,mountAddonSettings};
