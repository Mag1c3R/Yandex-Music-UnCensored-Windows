/* UnCensored 0.4.8 desktop: experimental browser-only catalogue addon for an existing ymusic_mod host. */
(()=>{
"use strict";
function isAddonLocation(location){
  try{const u=new URL(location.href);return u.protocol==='music-application:'&&u.hostname==='desktop'&&!u.username&&!u.password&&!u.port}catch{return false}
}
if(!isAddonLocation(location)||window.top!==window||globalThis.__YMUC_VISUAL_ADDON__||globalThis.__YMUC_CATALOG_ADDON__||globalThis.__fkBrowserInstalled||document.getElementById("ymuc-desktop-settings-root")||document.getElementById("ymuc-addon-settings-root"))return;
if(location.origin!=="music-application://desktop"){
/* UnCensored 0.4.8 desktop: visual-only addon for existing ymusic_mod. */
(()=>{
"use strict";
function isAddonLocation(location){
  try{const u=new URL(location.href);return u.protocol==='music-application:'&&u.hostname==='desktop'&&!u.username&&!u.password&&!u.port}catch{return false}
}
if(!isAddonLocation(location)||window.top!==window||globalThis.__YMUC_VISUAL_ADDON__||globalThis.__fkBrowserInstalled||document.getElementById("ymuc-desktop-settings-root"))return;
Object.defineProperty(globalThis,"__YMUC_VISUAL_ADDON__",{value:true});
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
const chrome=createAddonStorage(()=>localStorage,window);

;
/* Original isolated-world visual theme. No changes to playback, catalog or page APIs. */
(()=>{
  'use strict';
  const ATTR='data-fc-theme', FULLSCREEN_ATTR='data-fc-fullscreen', WAVE_ATTR='data-fc-wave', WAVE_SHELL_ATTR='data-fc-wave-shell', COVER_ATTR='data-fc-has-cover', MODE_ATTR='data-fc-stage-mode', INTENSITY='--fc-stage-intensity', HOST='fc-atmosphere', VARS=['--fc-accent','--fc-accent-rgb','--fc-cover',INTENSITY,'--fc-cover-fallback'];
  const SETTINGS=['themeEnabled','stageMode','stageIntensity'], changedKeys=new Set();
  let stageMode='cover',stageIntensity=65;
  const PLAYER='[class*="PlayerBar"], [class*="playerBar"], [class*="PlayerControls"], [class*="player-controls"], [data-testid="player" i], [data-testid="player-bar" i], [data-testid="player-controls" i], [data-test-id="player-bar" i], [data-test-id="PLAYERBAR_DESKTOP"]';
  // Known native My Wave surfaces: use the actual album cover, not the artist promo or wheel thumbnails.
  const VIBE='[class*="VibePage_root__"]', VIBE_COVER='[class*="VibePage_albumCover"]:not([class*="VibePage_albumCover_hidden"])', VIBE_BAR='[class*="VibePlayerBar_root"],[data-test-id="VIBE_PLAYERBAR"],[data-testid="VIBE_PLAYERBAR"]';
  const VIBE_TEST_COVER='[data-test-id="VIBE_ALBUM_COVER"],[data-testid="VIBE_ALBUM_COVER"]';
  const BAR_COVER='[data-test-id="PLAYERBAR_DESKTOP_COVER_CONTAINER"],[data-testid="PLAYERBAR_DESKTOP_COVER_CONTAINER"],[class*="PlayerBarDesktop_coverContainer__"],[class*="PlayerBarDesktopWithBackgroundProgressBar_coverContainer__"]';
  const ENTITY_IMAGE='[data-test-id="ENTITY_COVER_IMAGE"],[data-testid="ENTITY_COVER_IMAGE"]';
  const WAVE_ROOTS=[VIBE,'[class*="VibePage_root"]','[class*="VibeWidget_root"]','[class*="MainPage_vibeWidgetContainer"]','[class*="MainPage_vibe__"]','[class*="VibeBlock_root__"]'];
  const WAVE_LAYOUT='[class*="DefaultLayout_rootNewVibe"],[class*="DefaultLayout_rootNewWave"],[class*="DefaultLayout_root__"],[class*="CommonLayout_root__"]';
  const WAVE_KNOWN_SHELL='[class*="DefaultLayout_rootNewVibe"],[class*="DefaultLayout_rootNewWave"]';
  const WAVE_WRAP='[class*="MainPage_vibeWidgetContainer"],[class*="MainPage_vibe__"],[class*="CommonLayout_content__"]';
  const WAVE_PLAY_AREA='[class*="VibePage_playerBlock"],[class*="VibePage_player__"],[class*="VibePlayerBar_root"]';
  const WAVE_EXCLUDE='[class*="VibePage_artistCover"],[class*="VibeArtistCover_root"],[class*="VibePage_wheel"],[class*="VibeCardView_root"],[class*="VibeContext_root"],[class*="VibePage_albumCover_hidden"],[class*="VibePage_player_hidden"],[data-test-id="VIBE_ARTIST_COVER"],[data-testid="VIBE_ARTIST_COVER"]';
  const VIBE_TITLE='[data-test-id="VIBE_PLAYERBAR_TRACK_NAME"],[data-testid="VIBE_PLAYERBAR_TRACK_NAME"],[class*="VibePlayerbarMeta_trackNameText"], [class*="VibePlayerbarTrackName_trackNameText__"], [class*="VibePlayerbarTimecodeContent_trackName__"]';
  const VIBE_ARTIST='[class*="VibePlayerbarMeta_author"], [class*="VibePlayerbarMeta_artists__"]';
  const FULLSCREEN='[class*="FullscreenPlayerDesktop_root__"],[data-test-id="FULLSCREEN_PLAYER_MODAL"],[data-testid="FULLSCREEN_PLAYER_MODAL"]', FULLSCREEN_COVER='[class*="FullscreenPlayerDesktopPoster_cover__"]', FULLSCREEN_POSTER='[class*="FullscreenPlayerDesktopPoster_root__"]';
  const FULLSCREEN_TITLE='[class*="FullscreenPlayerDesktopContent_title__"]', FULLSCREEN_ARTIST='[class*="FullscreenPlayerDesktopContent_artists__"]';
  const CDN=new Set(['avatars.yandex.net','avatars.mds.yandex.net','avatars.mdst.yandex.net','avatars.mds.yandex.com','avatars.mdst.yandex.com','avatars.yandex.ru','avatars.mds.yandex.ru','avatars.mdst.yandex.ru','avatars.yandex.com','music-avatars.music.yandex.net']);
  const FALLBACK=['#d9ff65','#8fe8ff','#b8adff','#ffb4bc','#ffd58a','#8cf2c5','#f4acff','#a2c6ff'];
  let enabled=false,suspended=false,generation=0,interval=null,root=null,host=null,key=null,pending=null,currentTrack=null,fullscreenRoot=null,waveRoot=null,waveShell=null;
  const paletteCache=new Map();let localTried=new WeakMap();
  function safeCover(raw,visual=false,loaded=false,depth=0){
    // Metadata/lazy candidates never gain the trust of a verified visible native
    // cover. Local blob/raster data and broadened same-origin routes are allowed
    // only for already-displayed artwork, never arbitrary external hosts.
    if(typeof raw!=='string'||!raw.trim()||/[\u0000-\u001f\u007f\\]/.test(raw))return '';
    let value=raw.trim();
    if(/^data:/i.test(value))return visual&&loaded&&value.length>=64&&value.length<=393216&&/^data:image\/(?:png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/]+={0,2}$/i.test(value)?value:'';
    if(value.length>4096)return '';
    try{
      if(/^blob:/i.test(value)){
        const u=new URL(value);return visual&&loaded&&u.origin===location.origin?u.href:'';
      }
      const host=/^([A-Za-z0-9.-]+)\//.exec(value);if(host&&CDN.has(host[1].toLowerCase()))value='https://'+value;
      const u=new URL(value,location.href||location.origin),cdn=CDN.has(u.hostname),same=u.origin===location.origin;
      if(u.protocol!=='https:'||u.port||u.username||u.password||(!cdn&&!same))return '';
      const path=u.pathname;
      if(same&&path==='/_next/image'){
        // Next's same-origin image proxy must not be used to cause a request to
        // an arbitrary external URL. Validate the embedded target independently.
        const target=u.searchParams.get('url');if(depth||!target||!safeCover(target,visual,loaded,depth+1))return '';
      }else if(!/^\/get-music-(?:content|user|misc)\//i.test(path)&&!(same&&/^\/(?:cover|covers|images\/covers)\//i.test(path))){
        if(!visual)return '';
        const raster=/\.(?:png|jpe?g|webp|gif|avif)(?:$|\/)/i.test(path);
        const avatar=cdn&&(/^\/get-[a-z0-9-]+\//i.test(path)||path==='/i'&&u.searchParams.has('id'));
        if(!(raster||avatar||loaded===true&&(same||cdn)))return '';
      }
      u.hash='';return u.href;
    }catch{return ''}
  }
  function metadata(){try{return navigator.mediaSession?.metadata||null}catch{return null}}
  function text(v){return typeof v==='string'?v.slice(0,200):''}
  function metadataCover(meta){
    let best='',score=-1;
    // Prefer a moderate-size existing image over huge album-art files.
    for(const entry of Array.isArray(meta?.artwork)?meta.artwork.slice(0,12):[]){
      const url=safeCover(entry?.src);if(!url)continue;
      const size=/^(\d{1,5})x(\d{1,5})$/.exec(entry.sizes||'');
      const extent=size?Math.max(Number(size[1]),Number(size[2])):0;
      const next=extent?2000-Math.abs(400-extent):0;
      if(!best||next>score){best=url;score=next}
    }return best
  }
  function visible(el,art=false){
    try{
      if(!el||el.hidden||el.isConnected===false||(!art&&el.getAttribute('aria-hidden')==='true')||el.getClientRects?.().length===0||el.closest?.(art?'[hidden]':'[hidden],[aria-hidden="true"]'))return false;
      if(typeof getComputedStyle==='function'){
        const style=getComputedStyle(el);if(style.visibility==='hidden'||style.display==='none'||style.opacity==='0')return false;
      }
      return true;
    }catch{return false}
  }
  function identity(raw){
    // Yandex supplies the same CDN cover with different dimension suffixes.
    // Compare those asset identities without treating unrelated hosts as equal.
    if(/^(?:blob:|data:)/i.test(raw))return raw;
    try{const u=new URL(raw);return (CDN.has(u.hostname)?'ym-cover':u.origin)+u.pathname.replace(/\/(?:\d{1,5}x\d{1,5}|orig)\/?$/i,'')+u.search}catch{return raw}
  }
  function resolution(raw){if(/\/orig(?:[/?#]|$)/i.test(raw))return 100000;const size=/\/(\d{1,5})x(\d{1,5})(?:[/?#]|$)/i.exec(raw);return size?Math.max(Number(size[1]),Number(size[2])):0}
  function largerTrackCover(url,kind){
    // CDN's terminal WxH variant is a size selector, not part of the track ID.
    // Only upgrade small, unsigned, square get-music-content artworks; leave
    // other resources/hosts/paths untouched. Reuse the already loaded local img.
    try{const u=new URL(url),size=/\/(\d{2,3})x(\d{2,3})$/i.exec(u.pathname);
      if(!CDN.has(u.hostname)||!/^\/get-music-content\//i.test(u.pathname)||u.search||!size||size[1]!==size[2]||Number(size[1])<24||Number(size[1])>(kind==='fullscreen'?400:200))return url;
      u.pathname=u.pathname.slice(0,-size[0].length)+(kind==='fullscreen'?'/800x800':'/600x600');return safeCover(u.href)||url;
    }catch{return url}
  }
  function srcsetPick(value){
    if(typeof value!=='string'||value.length>16384)return '';
    let best='',weight=-1;
    for(const entry of value.split(',').slice(0,16)){
      const parts=entry.trim().split(/\s+/),raw=parts[0];if(!raw||/^(?:blob:|data:)/i.test(raw))continue;
      const url=safeCover(raw,true,false);if(!url)continue;
      const size=/^(\d+(?:\.\d+)?)([wx])$/.exec(parts[1]||'');const n=size?Number(size[1])*(size[2]==='x'?100:1):resolution(url);
      if(n>weight){weight=n;best=url}
    }return best
  }
  function imgUrl(img){
    const loaded=img.complete===true&&img.naturalWidth>=24&&img.naturalHeight>=24;
    const shown=img.currentSrc||img.src;
    const lazyCandidates=[img.getAttribute?.('data-src'),img.getAttribute?.('data-original'),img.getAttribute?.('data-lazy-src')];
    if(/^data:/i.test(shown||'')){for(const raw of lazyCandidates){const url=safeCover(raw,true,false);if(url)return {url,source:'lazy'}}}
    for(const raw of [img.currentSrc,img.src,img.getAttribute?.('src')]){const url=safeCover(raw,true,loaded&&raw===shown);if(url)return {url,source:'img'}}
    for(const raw of lazyCandidates){const url=safeCover(raw,true,false);if(url)return {url,source:'lazy'}}
    for(const raw of [img.srcset,img.getAttribute?.('srcset'),img.getAttribute?.('data-srcset')]){const url=srcsetPick(raw);if(url)return {url,source:'srcset'}}
    try{for(const src of Array.from(img.closest?.('picture')?.querySelectorAll('source[srcset]')||[]).slice(0,8)){
      const media=src.getAttribute?.('media');if(media&&typeof matchMedia==='function'&&!matchMedia(media).matches)continue;
      const url=srcsetPick(src.srcset||src.getAttribute?.('srcset'));if(url)return {url,source:'srcset'}
    }}catch{}return null
  }
  function eligibleBox(node,kind){
    if(!visible(node,true)||node.closest?.(WAVE_EXCLUDE))return null;
    const box=node.getBoundingClientRect?.(),w=box?.width||node.naturalWidth,h=box?.height||node.naturalHeight;
    if(w<24||h<24||w/h<.65||w/h>1.55)return null;
    if(kind.startsWith('vibe-')&&(w>200||h>200))return null;
    if(typeof getComputedStyle==='function'){try{let parent=node.parentElement||node.parentNode;for(let n=0;parent&&n<6;n++,parent=parent.parentElement||parent.parentNode){const s=getComputedStyle(parent);if(s.display==='none'||s.visibility==='hidden'||s.opacity==='0')return null}}catch{}}
    if(box&&Number.isFinite(box.bottom)&&typeof innerHeight==='number'&&(box.bottom<=0||box.top>=innerHeight||(kind==='player'&&box.bottom<innerHeight*.55)))return null;
    if(box&&Number.isFinite(box.right)&&typeof innerWidth==='number'&&(box.right<=0||box.left>=innerWidth))return null;
    return box||{width:w,height:h}
  }
  function addCandidate(found,candidate){
    const id=identity(candidate.url),prior=found.get(id);
    if(!prior||(candidate.score||0)>(prior.score||0)||((candidate.score||0)===(prior.score||0)&&(!prior.img?.complete&&candidate.img?.complete||resolution(candidate.url)>resolution(prior.url))))found.set(id,candidate)
  }
  function collectImage(found,img,kind,score=0){
    if(!eligibleBox(img,kind))return;const item=imgUrl(img);if(!item)return;
    addCandidate(found,{...item,img,node:img,kind,score});
  }
  function imagesIn(roots,kind){
    const found=new Map();let count=0;
    try{for(const area of roots){
      if(count++>=20)break;if(!visible(area,true)||area.closest?.(WAVE_EXCLUDE))continue;
      if(area.tagName==='IMG')collectImage(found,area,kind);
      let inspected=0;for(const img of area.querySelectorAll('img')){if(inspected++>=20)break;collectImage(found,img,kind)}
    }}catch{}return found
  }
  function cssImage(value){
    if(typeof value!=='string'||value.length>400000||value==='none')return '';
    const urls=[];const re=/url\(\s*(?:"([^"\\]+)"|'([^'\\]+)'|([^()"'\\\s]+))\s*\)/gi;let m;
    while((m=re.exec(value))&&urls.length<12){const url=safeCover(m[1]||m[2]||m[3],true,'css');if(url)urls.push(url)}
    if(!urls.length)return '';
    const ids=new Set(urls.map(identity));if(ids.size===1)return urls.sort((a,b)=>resolution(b)-resolution(a))[0];
    // Different layer images are ambiguous. A CSS image-set is a list of
    // alternate renditions; choose its first valid candidate if identities vary.
    if(/^(?:-webkit-)?image-set\(/i.test(value.trim()))return urls[0];
    return ''
  }
  function collectBackground(found,node,kind,score=0){
    if(typeof getComputedStyle!=='function'||!eligibleBox(node,kind))return;
    try{
      const style=getComputedStyle(node),url=cssImage(style.backgroundImage);
      if(url){addCandidate(found,{url,img:null,node,kind,source:'background',score});return}
      for(const pseudo of ['::before','::after']){
        const p=getComputedStyle(node,pseudo);if(!p||!p.content||p.content==='none'||p.content==='normal'||p.display==='none'||p.visibility==='hidden'||p.opacity==='0')continue;
        const u=cssImage(p.backgroundImage)||cssImage(p.content);if(u){addCandidate(found,{url:u,img:null,node,kind,source:'pseudo',score});return}
      }
    }catch{}
  }
  function backgroundImages(roots,kind,nested=true){
    const found=new Map();let inspected=0;
    for(const area of Array.from(roots).slice(0,16)){try{
      if(!visible(area,true)||area.closest?.(WAVE_EXCLUDE))continue;
      collectBackground(found,area,kind);if(!nested)continue;
      // Actual cover slot can be a wrapper, with the background image on a
      // nested visual span/div or a pseudo-element of that nested element.
      for(const node of area.querySelectorAll('*')){if(inspected++>=80)break;collectBackground(found,node,kind)}
    }catch{}}return found
  }
  function allIn(roots,selector,limit=24){
    const out=[];for(const area of roots){try{if(!area||!visible(area))continue;if(area.matches?.(selector)&&!out.includes(area))out.push(area);for(const node of area.querySelectorAll(selector)){if(out.length>=limit)break;if(!out.includes(node))out.push(node)}}catch{}}
    return out.slice(0,limit)
  }
  function waveScopes(wave){
    if(!wave)return [];
    let shell=wave;try{shell=wave.closest?.(WAVE_LAYOUT)||wave.closest?.(WAVE_WRAP)||wave}catch{}
    return shell===wave?[wave]:[wave,shell]
  }
  function geometryAnchor(scopes){
    const title=allIn(scopes,VIBE_TITLE,12);for(const el of title){const b=el.getBoundingClientRect?.();if(visible(el)&&Number.isFinite(b?.left)&&Number.isFinite(b?.right)&&Number.isFinite(b?.top)&&Number.isFinite(b?.bottom)&&b.width>4&&b.height>4)return {x:(b.left+b.right)/2,y:(b.top+b.bottom)/2,kind:'title'}}
    for(const el of allIn(scopes,VIBE_BAR,12)){const b=el.getBoundingClientRect?.();if(visible(el)&&Number.isFinite(b?.left)&&Number.isFinite(b?.right)&&Number.isFinite(b?.top)&&b.width>20)return {x:(b.left+b.right)/2,y:b.top,kind:'bar'}}
    return null
  }
  function geometryScore(node,box,anchor){
    const b=node.getBoundingClientRect?.();if(!b||b.width<30||b.height<30||b.width>200||b.height>200||b.width/b.height<.70||b.width/b.height>1.42)return null;
    const x=(b.left+b.right)/2,y=(b.top+b.bottom)/2;
    const viewportWidth=typeof innerWidth==='number'?innerWidth:box.width,screenLeft=typeof innerWidth==='number'?0:box.left;
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<screenLeft+viewportWidth*.46||x>box.right-box.width*.025||x<box.left||y<box.top+box.height*.28||y>box.bottom-box.height*.04)return null;
    if(!anchor)return 0; // Without a native anchor, do not guess between two different covers.
    const dx=Math.abs(x-anchor.x),dy=anchor.y-y,expected=Math.max(42,b.height*.72);
    if(dx>Math.max(180,box.width*.18)||dy < -Math.min(35,b.height*.35)||dy>box.height*.32)return null;
    return 100-Math.min(60,dx*.32)-Math.min(42,Math.abs(dy-expected)*.22)+(node.closest?.(WAVE_PLAY_AREA)?12:0)
  }
  function scopedGeometryImages(wave){
    const found=new Map(),scopes=waveScopes(wave);if(!scopes.length)return found;
    const shell=scopes.at(-1),box=shell.getBoundingClientRect?.();if(!box||box.width<300||box.height<200)return found;
    const anchor=geometryAnchor(scopes);let inspected=0;
    // The current player may be a sibling of VibePage root. Exact shell is
    // bounded here: no document-wide image or arbitrary URL scan.
    try{for(const node of shell.querySelectorAll('img,div,span,a,picture')){
      if(inspected++>=900)break;if(!visible(node,true)||node.closest?.(WAVE_EXCLUDE))continue;
      const score=geometryScore(node,box,anchor);if(score===null)continue;
      if(node.tagName==='IMG')collectImage(found,node,'vibe-geometry',score);else collectBackground(found,node,'vibe-geometry',score)
    }}catch{}
    // A decisive native title/player proximity wins; close ties remain neutral.
    if(found.size>1&&anchor){const order=[...found.values()].sort((a,b)=>b.score-a.score);if(order[0].score>=55&&order[0].score-order[1].score>=20)return new Map([[identity(order[0].url),order[0]]])}
    return found
  }
  function vibeImages(wave){
    let scopes=waveScopes(wave);if(!scopes.length){try{scopes=Array.from(document.querySelectorAll(VIBE)).slice(0,8)}catch{scopes=[]}}
    let slots=allIn(scopes,VIBE_TEST_COVER,16);
    if(wave&&!slots.length){try{slots=Array.from(document.querySelectorAll(VIBE_TEST_COVER)).filter(el=>visible(el,true)&&!el.closest?.(WAVE_EXCLUDE)).slice(0,16)}catch{}}
    // Native web contract: VIBE_ALBUM_COVER is the actual small album link,
    // while VIBE_ARTIST_COVER is a separate promotional portrait.
    for(const roots of [slots,allIn(scopes,VIBE_COVER,16)]){
      const exact=imagesIn(roots,'vibe-cover');if(exact.size)return exact;
      const styled=backgroundImages(roots,'vibe-cover');if(styled.size)return styled;
    }
    try{
      const localBars=allIn(scopes,VIBE_BAR,16),known=allIn(localBars,ENTITY_IMAGE,16);
      const exact=imagesIn(known,'vibe-player');if(exact.size)return exact;
      const local=imagesIn(localBars,'vibe-player');if(local.size)return local;
      const localBg=backgroundImages(localBars,'vibe-player');if(localBg.size)return localBg;
      const bars=document.querySelectorAll(VIBE_BAR),bar=imagesIn(bars,'vibe-player');if(bar.size)return bar;
      const barBg=backgroundImages(bars,'vibe-player');if(barBg.size)return barBg;
      if(wave){const area=imagesIn(allIn(scopes,WAVE_PLAY_AREA,16),'vibe-player');if(area.size)return area}
    }catch{}
    return scopedGeometryImages(wave)
  }
  function barImages(){try{const exact=Array.from(document.querySelectorAll(BAR_COVER)).slice(0,12),images=imagesIn(exact,'player');if(images.size)return images;const styled=backgroundImages(exact,'player');if(styled.size)return styled;return imagesIn(document.querySelectorAll(PLAYER),'player')}catch{return new Map()}}
  function firstText(roots,selector){
    try{for(const area of roots){if(!visible(area))continue;for(const el of area.querySelectorAll(selector)){if(!visible(el))continue;const value=text(el.textContent).trim();if(value)return value}}}catch{}return ''
  }
  function findFullscreen(){
    // The native desktop modal stays on the playlist/album URL. Never infer
    // fullscreen from URL, body size, or an arbitrary page image.
    let best=null,area=0,count=0;
    try{for(const panel of document.querySelectorAll(FULLSCREEN)){
      if(count++>=8)break;if(!visible(panel))continue;
      const box=panel.getBoundingClientRect?.();if(!box||box.width<300||box.height<200)continue;
      if(typeof innerWidth==='number'&&(box.width<innerWidth*.45||box.right<=0||box.left>=innerWidth))continue;
      if(typeof innerHeight==='number'&&(box.height<innerHeight*.45||box.bottom<=0||box.top>=innerHeight))continue;
      if(box.width*box.height>=area){area=box.width*box.height;best=panel}
    }}catch{}return best
  }
  function updateFullscreen(panel){
    if(panel!==fullscreenRoot){fullscreenRoot?.removeAttribute(FULLSCREEN_ATTR);fullscreenRoot=panel}
    if(panel&&panel.getAttribute(FULLSCREEN_ATTR)!=='on')panel.setAttribute(FULLSCREEN_ATTR,'on');
  }
  function fullscreenImages(panel){
    if(!panel)return new Map();
    let coverRoots=[],posterRoots=[];
    try{coverRoots=Array.from(panel.querySelectorAll(FULLSCREEN_COVER)).slice(0,12);posterRoots=Array.from(panel.querySelectorAll(FULLSCREEN_POSTER)).slice(0,12)}catch{}
    const direct=imagesIn(coverRoots,'fullscreen');if(direct.size)return direct;
    const nested=imagesIn(posterRoots,'fullscreen');if(nested.size)return nested;
    return backgroundImages(coverRoots,'fullscreen');
  }
  function waveRegion(el){
    if(!visible(el))return false;const b=el.getBoundingClientRect?.();if(!b||b.width<300||b.height<200)return false;
    if(typeof innerWidth==='number'&&(b.width<innerWidth*.30||b.right<=0||b.left>=innerWidth))return false;
    if(typeof innerHeight==='number'&&(b.height<innerHeight*.30||b.bottom<=0||b.top>=innerHeight))return false;
    return true
  }
  function findWave(){
    // Exact known My Wave component, never inferred from generic home route or artwork.
    for(const selector of WAVE_ROOTS){try{let best=null,size=0,count=0;
      for(const node of document.querySelectorAll(selector)){if(count++>=12)break;if(!waveRegion(node))continue;const b=node.getBoundingClientRect();if(b.width*b.height>=size){best=node;size=b.width*b.height}}
      if(best)return best;
    }catch{}}
    // Newer versions may rename the internal component, but the explicit wave
    // layout plus a native current-player control remains adequate evidence.
    try{for(const shell of Array.from(document.querySelectorAll(WAVE_KNOWN_SHELL)).slice(0,8)){
      if(!waveRegion(shell))continue;
      if(shell.querySelector?.(VIBE_BAR+', [data-test-id="MY_VIBE_PAUSE_BUTTON"], [data-test-id="MY_VIBE_PLAY_BUTTON"]'))return shell;
    }}catch{}return null
  }
  function updateWave(wave){
    let shell=null;
    if(wave){try{shell=wave.closest?.(WAVE_LAYOUT)||wave.closest?.(WAVE_WRAP)||wave}catch{shell=wave}}
    if(waveRoot!==wave){waveRoot?.removeAttribute(WAVE_ATTR);waveRoot=wave}
    if(waveShell!==shell){waveShell?.removeAttribute(WAVE_SHELL_ATTR);waveShell=shell}
    if(wave&&wave.getAttribute(WAVE_ATTR)!=='on')wave.setAttribute(WAVE_ATTR,'on');
    if(shell&&shell.getAttribute(WAVE_SHELL_ATTR)!=='on')shell.setAttribute(WAVE_SHELL_ATTR,'on');
  }
  function readCover(panel=findFullscreen(),wave=panel?null:findWave()){
    const meta=metadata(),preferred=metadataCover(meta),vibes=panel?fullscreenImages(panel):vibeImages(wave),bars=barImages(),metaIdentity=identity(preferred);
    const exact=vibes.size===1?vibes.values().next().value:null;
    const match=vibes.get(metaIdentity)||bars.get(metaIdentity);
    let title='',artist='';
    try{const roots=panel?[panel]:wave?[...waveScopes(wave),...document.querySelectorAll(VIBE_BAR)]:document.querySelectorAll(VIBE_BAR);title=firstText(roots,panel?FULLSCREEN_TITLE:VIBE_TITLE);artist=firstText(roots,panel?FULLSCREEN_ARTIST:VIBE_ARTIST)}catch{}
    const titleMatches=!(panel||wave)||!title||!text(meta?.title)||title.trim().toLowerCase()===text(meta?.title).trim().toLowerCase();
    // A visible native fullscreen poster is authoritative, even if the media
    // session or background My Wave player still describes the former track.
    let candidate=null;
    if(exact){candidate=exact;if(preferred&&identity(exact.url)===metaIdentity&&resolution(preferred)>resolution(exact.url))candidate={...exact,url:preferred}}
    else if(preferred&&titleMatches)candidate={url:preferred,img:match?.img||null,node:match?.node||null,source:match?.source||'metadata',kind:match?.kind||'metadata'};
    else if(!panel&&!wave&&!vibes.size&&bars.size===1&&titleMatches)candidate=bars.values().next().value;
    const metaMatches=titleMatches&&(!exact||!preferred||identity(exact.url)===metaIdentity);
    title=title||(metaMatches?text(meta?.title):'');artist=artist||(metaMatches&&(!title||title===text(meta?.title))?text(meta?.artist):'');
    const original=candidate?.url||'',kind=candidate?.kind||'none';
    const url=(kind==='fullscreen'||kind.startsWith('vibe-'))?largerTrackCover(original,kind):original;
    const fallbackUrl=url!==original?original:'';return {url,fallbackUrl,img:candidate?.img||null,node:candidate?.node||candidate?.img||null,source:candidate?.source||'none',kind,title,artist,key:url?'image:'+url:'track:'+title+'|'+artist+'|'+text(meta?.album),fullscreen:!!panel,wave:!!wave}
  }
  function fallback(seed){
    if(seed==='track:||')return FALLBACK[0];
    let hash=2166136261;for(let i=0;i<seed.length;i++){hash=Math.imul(hash^seed.charCodeAt(i),16777619)}
    return FALLBACK[(hash>>>0)%FALLBACK.length]
  }
  function brighten(rgb){
    let [r,g,b]=rgb.map(v=>v/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
    if(d<.08)return '';
    let h=(max===r?(g-b)/d+(g<b?6:0):max===g?(b-r)/d+2:(r-g)/d+4)*60;
    const l=.76,s=.68,c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h/60%2-1)),m=l-c/2;
    const values=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
    return '#'+values.map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('')
  }
  function sample(img){
    try{
      if(!img||!img.naturalWidth||!img.naturalHeight)return '';
      const canvas=document.createElement('canvas');canvas.width=canvas.height=24;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return '';
      ctx.drawImage(img,0,0,24,24);
      const data=ctx.getImageData(0,0,24,24).data,bins=new Map();
      for(let i=0;i+3<data.length;i+=4){
        const r=data[i],g=data[i+1],b=data[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b),delta=hi-lo;
        if(data[i+3]<160||hi<45||lo>228||delta<25)continue;
        const id=(r>>5)*64+(g>>5)*8+(b>>5),w=.4+delta/255;
        let bin=bins.get(id);if(!bin){bin=[0,0,0,0];bins.set(id,bin)}
        bin[0]+=w;bin[1]+=r*w;bin[2]+=g*w;bin[3]+=b*w;
      }
      let best=null;for(const bin of bins.values())if(!best||bin[0]>best[0])best=bin;
      return best?brighten(best.slice(1).map(v=>v/best[0])):''
    }catch{return ''} // Cross-origin canvas taint and unsupported images are normal.
  }
  function setAccent(hex){
    if(!root||!enabled)return;
    root.style.setProperty(VARS[0],hex);
    root.style.setProperty(VARS[1],[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(','));
  }
  function applyPreset(){
    if(!enabled||!root)return;
    if(root.getAttribute(MODE_ATTR)!==stageMode)root.setAttribute(MODE_ATTR,stageMode);
    const normalized=String(stageIntensity/100);
    if(root.style.getPropertyValue(INTENSITY)!==normalized)root.style.setProperty(INTENSITY,normalized);
  }
  function clearRoot(target){if(target){target.removeAttribute(ATTR);target.removeAttribute(MODE_ATTR);target.removeAttribute(COVER_ATTR);for(const v of VARS)target.style.removeProperty(v)}}
  function ensureHost(nativeSurface){
    const target=document.documentElement;if(!target)return false;
    if(root!==target){clearRoot(root);root=target;key=null;root.setAttribute(ATTR,'on')}
    if(root.getAttribute(ATTR)!=='on')root.setAttribute(ATTR,'on');
    applyPreset();
    // Native fullscreen/Wave is painted directly; no redundant fixed wallpaper DOM.
    if(nativeSurface){host?.remove();host=null;return true}
    if(document.body&&host?.parentNode!==document.body){
      host?.remove();host=null;
      if(!document.getElementById(HOST)){host=document.createElement('div');host.id=HOST;host.setAttribute('aria-hidden','true');host.setAttribute('data-fc-owned','atmosphere');document.body.append(host)}
    }
    return true
  }
  function cancelSample(){
    if(!pending)return;
    const p=pending;pending=null;clearTimeout(p.timer);p.image.onload=p.image.onerror=null;
    // Stop only our detached sampling image, never an image owned by the web player.
    try{p.image.removeAttribute('src')}catch{}
  }
  function cache(key,accent){paletteCache.delete(key);paletteCache.set(key,accent);while(paletteCache.size>20)paletteCache.delete(paletteCache.keys().next().value)}
  function sampleLocal(current){
    const img=current.img;const shown=img?safeCover(img.currentSrc||img.src,true,img.complete===true&&img.naturalWidth>=24&&img.naturalHeight>=24):'';if(!shown||identity(shown)!==identity(current.url)||!img?.complete||!img.naturalWidth||!img.naturalHeight||localTried.get(img)===current.url)return false;
    localTried.set(img,current.url);const accent=sample(img);if(!accent)return false;
    generation++;cancelSample();cache(current.key,accent);setAccent(accent);return true
  }
  function inspect(){
    if(!enabled||suspended||document.hidden)return;
    const panel=findFullscreen(),wave=panel?null:findWave();updateFullscreen(panel);updateWave(wave);if(!ensureHost(panel||wave))return;
    const current=readCover(panel,wave);currentTrack=current;if(current.url){if(root.getAttribute(COVER_ATTR)!=='on')root.setAttribute(COVER_ATTR,'on')}else root.removeAttribute(COVER_ATTR);const fallbackCss=current.fallbackUrl?'url('+JSON.stringify(current.fallbackUrl)+')':'none';if(root.style.getPropertyValue('--fc-cover-fallback')!==fallbackCss)root.style.setProperty('--fc-cover-fallback',fallbackCss);if(current.key===key){if(current.url)sampleLocal(current);return}
    key=current.key;generation++;cancelSample();const gen=generation;
    root.style.setProperty(VARS[2],current.url?'url('+JSON.stringify(current.url)+')':'none');
    const base=fallback(key);setAccent(paletteCache.get(key)||base);
    if(!current.url||sampleLocal(current)||paletteCache.has(key))return;
    // Try CORS once per cover using a small bounded independent image request.
    // This needs no extension host permissions and sends no extra token/header.
    try{
      const image=new Image();image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';
      const finish=(loaded)=>{
        if(!enabled||suspended||document.hidden||gen!==generation||pending?.image!==image)return;
        const accent=loaded?sample(image):'';cancelSample();
        if(readCover().key!==current.key){key=null;inspect();return}
        cache(current.key,accent||base);if(accent)setAccent(accent)
      };
      pending={image,timer:setTimeout(()=>finish(false),4500)};image.onload=()=>finish(true);image.onerror=()=>finish(false);image.src=current.fallbackUrl||current.url;
    }catch{cancelSample();cache(key,base)}
  }
  function stopPolling(){if(interval!==null){clearInterval(interval);interval=null}if(pending){generation++;cancelSample();key=null}}
  function resume(){
    if(!enabled||suspended||document.hidden)return;
    inspect();if(interval===null)interval=setInterval(inspect,1500)
  }
  function visibility(){if(document.hidden)stopPolling();else resume()}
  function pagehide(){suspended=true;stopPolling()}
  function pageshow(){suspended=false;resume()}
  function setEnabled(on){
    on=on===true;if(on===enabled)return;enabled=on;
    if(on){
      suspended=false;key=null;document.addEventListener('visibilitychange',visibility);
      window.addEventListener('pagehide',pagehide);window.addEventListener('pageshow',pageshow);resume();return
    }
    generation++;stopPolling();key=null;currentTrack=null;updateFullscreen(null);updateWave(null);paletteCache.clear();localTried=new WeakMap();host?.remove();host=null;clearRoot(root);root=null;
    document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pagehide);window.removeEventListener('pageshow',pageshow)
  }
  function updatePreset(values){
    const has=(k)=>Object.prototype.hasOwnProperty.call(values,k);
    if(has('stageMode'))stageMode=['cover','pulse','orbit'].includes(values.stageMode)?values.stageMode:'cover';
    if(has('stageIntensity'))stageIntensity=typeof values.stageIntensity==='number'&&Number.isFinite(values.stageIntensity)?Math.max(0,Math.min(100,values.stageIntensity)):65;
    // Keep mode changes independent of cover selection and rendering lifecycle.
    // In particular, changing presets does not recreate the host or resample artwork.
    if(has('themeEnabled'))setEnabled(values.themeEnabled===undefined||values.themeEnabled===true);
    applyPreset();
  }
  // Shared within this content script's isolated world only; external pages cannot call it.
  globalThis.FKThemeState=Object.freeze({getCurrentTrack:()=>enabled&&currentTrack?{...currentTrack}:null,getFullscreenRoot:()=>enabled?fullscreenRoot:null,getWaveRoot:()=>enabled?waveRoot:null,getWaveShell:()=>enabled?waveShell:null});
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local')return;
    const values={};
    for(const k of SETTINGS)if(Object.prototype.hasOwnProperty.call(changes,k)){changedKeys.add(k);values[k]=changes[k].newValue}
    updatePreset(values);
  });
  chrome.storage.local.get(SETTINGS).then(value=>{
    // A settings change may arrive before storage.get resolves. Merge untouched
    // keys only: a quick mode change must not accidentally discard themeEnabled.
    const values={};
    for(const k of SETTINGS)if(!changedKeys.has(k))values[k]=value?.[k];
    updatePreset(values);
  }).catch(()=>{});
})();

;

;
/* Native My Wave background cleanup. Suppress only verified native decoration;
   never replace artwork, add DOM, alter hit targets or touch the audio player. */
(()=>{
 'use strict';
 const WAVE='[data-fc-wave="on"]',SHELL='[data-fc-wave-shell="on"]',ATTR='data-fc-wave-decoration';
 const EXACT='[class*="VibePage_vibeAnimation"], [class*="VibePage_bigCardPanelBackground__"], [class*="VibePage_bigCardPanelBackground_visible__"], [class*="VibeWidgetAnimation_root"], [class*="VibeCanvas"], [class*="VibeAnimation_root__"], [class*="VibeAnimation_root_visible__"]';
 const FALLBACK='canvas, svg, [class*="Background"], [class*="background"], [class*="Backdrop"], [class*="backdrop"], [class*="Animation"], [class*="Gradient"], [class*="gradient"], [class*="Shader"], [class*="shader"], [aria-hidden="true"], [style*="pointer-events"]';
 const PROTECTED='button, a, input, select, textarea, video, audio, [role="button"], [role="link"], [role="slider"], [role="menuitem"], [role="switch"], [role="checkbox"], [contenteditable="true"], [tabindex]:not([tabindex="-1"]), [data-fc-owned], [class*="VibeArtistCover_root"], [class*="VibePage_artistCover__"], [class*="VibePage_albumCover__"], [class*="VibePlayerBar_root"], [class*="VibePlayerControls_root"], [class*="VibePage_wheel__"], [class*="PlayerBarDesktop_root"], [class*="PlayerBarDesktopWithBackgroundProgressBar_root"], [data-test-id="VIBE_PLAYERBAR"], [data-test-id="PLAYERBAR_DESKTOP"], [class*="FullscreenPlayerDesktop_root"], [data-test-id="FULLSCREEN_PLAYER_MODAL"]';
 const PLAYER_BLOCK='[class*="VibePage_playerBlock__"]';
 let marked=new Set(),timer=null,suspended=false,observer=null;
 let forced;try{forced=globalThis.matchMedia?.('(forced-colors: active)')}catch{}
 const active=()=>!suspended&&!document.hidden&&forced?.matches!==true&&document.documentElement?.getAttribute('data-fc-theme')==='on';
 function find(selector,scope=document,limit=180){try{return Array.from(scope.querySelectorAll(selector)).slice(0,limit)}catch{return []}}
 function rect(el){
  try{if(!el||el.hidden||el.isConnected===false||el.getClientRects&&!el.getClientRects().length)return null;
   const st=globalThis.getComputedStyle?.(el);if(!st||st.display==='none'||st.visibility==='hidden')return null;
   const {left,top,width,height}=el.getBoundingClientRect();if(![left,top,width,height].every(Number.isFinite)||width<1||height<1)return null;
   return {left,top,right:left+width,bottom:top+height,width,height};
  }catch{return null}
 }
 function coverage(a,b){if(!a||!b)return 0;return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))/(b.width*b.height)}
 function inPositionedLayer(node,scope){for(let el=node,i=0;el&&el!==scope&&i<5;el=el.parentElement||el.parentNode,i++){const pos=globalThis.getComputedStyle?.(el)?.position;if(pos==='absolute'||pos==='fixed')return true}return false}
 function canDecorate(node,scope,waveBox,scopeBox,known){
  if(node===scope||node===document.body||node===document.documentElement)return false;
  try{
   if(node.matches?.(WAVE)||node.matches?.(SHELL)||node.closest?.(PROTECTED)||find(PROTECTED,node,1).length)return false;
   // A confirmed background may sit inside the broad playerBlock layout,
   // but the wrapper itself and unknown children are never hidden.
   if(node.matches?.(PLAYER_BLOCK)||find(PLAYER_BLOCK,node,1).length||!known&&node.closest?.(PLAYER_BLOCK))return false;
   const tag=String(node.tagName||'').toUpperCase(),box=rect(node),st=globalThis.getComputedStyle?.(node);
   if(!box||!st||box.width<48||box.height<48)return false;
   // Meaningful copy cannot be a purely decorative background. A canvas has
   // no visible DOM text; a decorative SVG may have only title/desc metadata.
   if(tag!=='CANVAS'&&String(node.textContent||'').trim()!=='')return false;
   const positioned=inPositionedLayer(node,scope),inert=st.pointerEvents==='none';
   const large=box.width>=220&&box.height>=180&&(coverage(box,waveBox)>=.64||coverage(box,scopeBox)>=.58);
   // Exact VibePage background/animation slots are confirmed native CSS
   // decoration (including pseudo-elements). Their class never licenses
   // hiding controls, text or a clickable artist portrait.
   if(known){
    const name=String(node.className?.baseVal||node.className||'');
    if(/VibePage_(?:vibeAnimation|bigCardPanelBackground(?:_visible)?__)/.test(name))return positioned||inert;
    return (positioned||inert)&&large;
   }
   // Conservative fallback for class-hash churn: full-sized, positioned,
   // already pointer-transparent art only. Never infer from an arbitrary IMG,
   // interactive wrapper, controls or a small canvas (e.g. our spectrum).
   if(!large||!inert||!positioned)return false;
   if(tag==='CANVAS'||tag==='SVG')return true;
   return tag==='DIV'&&typeof st.backgroundImage==='string'&&st.backgroundImage!=='none'&&st.backgroundImage.trim()!=='';
  }catch{return false}
 }
 function clear(){for(const node of marked){if(node.getAttribute(ATTR)==='hidden')node.removeAttribute(ATTR)}marked.clear()}
 function scopes(){
  const roots=find(WAVE,document,8),result=[];
  for(const wave of roots){const box=rect(wave);if(!box||box.width<200||box.height<180)continue;
   const shell=wave.closest?.(SHELL)||wave;const shellBox=rect(shell)||box;
   result.push({scope:wave,waveBox:box,scopeBox:box});if(shell!==wave)result.push({scope:shell,waveBox:box,scopeBox:shellBox})
  }return result
 }
 function inspect(){
  if(!active()){stop();return}
  const next=new Set(),areas=scopes();if(!areas.length){stop();return}
  for(const {scope,waveBox,scopeBox} of areas){
   const known=find(EXACT,scope,80),candidates=find(FALLBACK,scope,220);
   for(const node of known)if(canDecorate(node,scope,waveBox,scopeBox,true))next.add(node);
   for(const node of candidates)if(!next.has(node)&&canDecorate(node,scope,waveBox,scopeBox,false))next.add(node);
  }
  for(const node of marked)if(!next.has(node)&&node.getAttribute(ATTR)==='hidden')node.removeAttribute(ATTR);
  for(const node of next)if(node.getAttribute(ATTR)!=='hidden')node.setAttribute(ATTR,'hidden');
  marked=next;
 }
 function stop(){if(timer!==null){clearInterval(timer);timer=null}clear()}
 function sync(){if(!active()||!scopes().length){stop();return}inspect();if(timer===null)timer=setInterval(inspect,800)}
 function visibility(){if(document.hidden)stop();else sync()}
 function pagehide(){suspended=true;stop()}
 function pageshow(){suspended=false;sync()}
 // Listen only to our theme/surface markers, not the site's per-frame DOM
 // updates. Bounded polling exists only on a visible themed My Wave surface.
 try{observer=new MutationObserver(sync);observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-fc-theme','data-fc-wave','data-fc-wave-shell']})}catch{}
 document.addEventListener('DOMContentLoaded',sync,{once:true});document.addEventListener('visibilitychange',visibility);
 window.addEventListener('pagehide',pagehide);window.addEventListener('pageshow',pageshow);window.addEventListener('resize',sync);forced?.addEventListener?.('change',sync);sync();
})();

;

;
/* Atmosphere Stage: original local-only canvas renderer.
   Spectrum values are supplied by the tab-audio analyser. This module owns no
   audio, network, DOM mutation except canvas size, timers, or animation loop. */
(()=>{
 'use strict';
 const TAU=Math.PI*2, N=120, MAX_BINS=48, MAX_PIXELS=3200000;
 const clamp=(n,min=0,max=1)=>typeof n==='number'&&Number.isFinite(n)?Math.min(max,Math.max(min,n)):min;
 const lerp=(a,b,t)=>a+(b-a)*t;
 const circle=Array.from({length:N},(_,i)=>{const a=i/N*TAU-Math.PI/2;return [Math.cos(a),Math.sin(a)]});
 const getColor=value=>typeof value==='string'&&/^#[a-f\d]{6}$/i.test(value)?value:'#c5efa1';
 const rgba=(hex,alpha)=>`rgba(${parseInt(hex.slice(1,3),16)},${parseInt(hex.slice(3,5),16)},${parseInt(hex.slice(5,7),16)},${clamp(alpha)})`;
 const white=(alpha)=>`rgba(255,255,255,${clamp(alpha)})`;
 const sample=(values,t)=>{
  const count=values.length;if(!count)return 0;
  const x=clamp(t)*(count-1),index=Math.floor(x);
  return lerp(values[index],values[Math.min(count-1,index+1)],x-index);
 };
 // Decorative dust placement uses a fixed seed; it never simulates a beat.
 const dust=Array.from({length:42},(_,i)=>{
  const fract=n=>n-Math.floor(n);
  return {a:TAU*fract(Math.sin((i+1)*127.1)*43758.5453),
   r:.335+.146*fract(Math.sin((i+7)*311.7)*19487.123),
   d:.65+1.25*fract(Math.sin((i+9)*61.7)*35812.736),
   alpha:.13+.29*fract(Math.sin((i+13)*91.9)*15894.31)};
 });
 function create(canvas){
  let ctx;try{ctx=canvas?.getContext?.('2d',{alpha:true})}catch{}
  let destroyed=false,prevTime=null,phase=0,smoothEnergy=0,previousMode='',lastWidth=0,lastHeight=0;
  const smooth=new Float32Array(MAX_BINS);
  let motion;try{motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')}catch{}
  function resetResponse(){smooth.fill(0);smoothEnergy=0;phase=0;prevTime=null}
  function ring(x,y,r,width,color){
   if(!(r>0))return;
   ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  function bloom(x,y,innerR,r,color,a){
   if(!(r>innerR&&r>0))return;
   const g=ctx.createRadialGradient(x,y,innerR,x,y,r);
   g.addColorStop(0,rgba(color,a*.26));g.addColorStop(.48,rgba(color,a));g.addColorStop(1,rgba(color,0));
   ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function particles(cx,cy,s,color,amount,live){
   for(let i=0;i<dust.length;i++){
    const p=dust[i],band=sample(smooth,i/(dust.length-1));
    const radius=s*(p.r+(live?band*.013*amount:0));
    const angle=p.a+(live?phase*(i%2===0?1:-1)*.025:0);
    const x=cx+Math.cos(angle)*radius,y=cy+Math.sin(angle)*radius;
    ctx.beginPath();ctx.arc(x,y,p.d*(s/600)*(1+(live?band*.55*amount:0)),0,TAU);
    ctx.fillStyle=rgba(color,p.alpha*(.55+amount*.36)+(live?band*.24:0));ctx.fill();
   }
  }
  // Curved closed paths from a mirrored FFT profile. Mirroring keeps both
  // sides balanced while actual input frequencies still determine each peak.
  function spectrumPath(cx,cy,base,range){
   const points=new Array(N);
   for(let i=0;i<N;i++){
    const folded=i<N/2?i/(N/2):(N-i)/(N/2);
    const power=sample(smooth,folded);
    // Slight adjacent-bin smoothing removes needle spikes without inventing motion.
    const p=(power*.68+sample(smooth,folded-.013)*.16+sample(smooth,folded+.013)*.16);
    const r=base+range*p;
    points[i]=[cx+circle[i][0]*r,cy+circle[i][1]*r];
   }
   const last=points[N-1];ctx.beginPath();ctx.moveTo((last[0]+points[0][0])*.5,(last[1]+points[0][1])*.5);
   for(let i=0;i<N;i++){
    const a=points[i],b=points[(i+1)%N];ctx.quadraticCurveTo(a[0],a[1],(a[0]+b[0])*.5,(a[1]+b[1])*.5);
   }
   ctx.closePath();
  }
  function orbit(cx,cy,s,color,amount,live){
   const base=s*.32,e=live?smoothEnergy*amount:0,amp=live?amount:0;
   const unit=Math.max(.7,s/620);
   bloom(cx,cy,s*.25,s*.495,color,.12+.17*e);
   ring(cx,cy,s*.304,.8*unit,rgba(color,.20));
   ring(cx,cy,s*.332,.8*unit,rgba(color,.17));
   ring(cx,cy,s*.407,.6*unit,white(.10));
   // Luminous, softly tapering spectral band. It stays circular without audio.
   const range=s*.075*amp;
   spectrumPath(cx,cy,base+.008*s,range);
   ctx.fillStyle=rgba(color,.08+e*.07);ctx.fill();
   ctx.lineWidth=(5.5+e*5)*unit;ctx.strokeStyle=rgba(color,.09+e*.08);ctx.stroke();
   ctx.lineWidth=(1.9+e*.8)*unit;ctx.strokeStyle=rgba(color,.68+e*.25);ctx.stroke();
   spectrumPath(cx,cy,base-.007*s,range*.62);ctx.lineWidth=.85*unit;ctx.strokeStyle=white(.30+e*.20);ctx.stroke();
   // Sparse spectral rays are linked to bins and only emerge with a real signal.
   if(live){
    for(let i=0;i<48;i++){
     const t=i<=24?i/24:(48-i)/24,p=sample(smooth,t)*amount;
     if(p<.08)continue;
     const a=i/48*TAU-Math.PI/2,r1=s*(.356+.066*p),r2=r1+s*.022*p;
     ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1);ctx.lineTo(cx+Math.cos(a)*r2,cy+Math.sin(a)*r2);
     ctx.lineWidth=unit;ctx.strokeStyle=rgba(color,.12+.43*p);ctx.stroke();
    }
   }
  }
  // Native artwork has little or no surrounding gutter. This compact variant
  // draws the true spectral contour within the existing circular edge, with
  // no filled center or extra artwork; it fits a canvas the size of the cover.
  function nativeOrbit(cx,cy,s,color,amount,live){
   const e=live?smoothEnergy*amount:0,amp=live?amount:0,unit=Math.max(.7,s/450);
   const base=s*.421,range=s*.048*amp;
   ring(cx,cy,s*.489,.85*unit,rgba(color,.36));
   spectrumPath(cx,cy,base,range);
   ctx.lineWidth=(5.4+e*3.1)*unit;ctx.strokeStyle='rgba(0,0,0,.42)';ctx.stroke();
   ctx.lineWidth=(4.2+e*2.7)*unit;ctx.strokeStyle=rgba(color,.22+e*.25);ctx.stroke();
   ctx.lineWidth=(1.65+e*.8)*unit;ctx.strokeStyle=rgba(color,.88+e*.1);ctx.stroke();
   spectrumPath(cx,cy,base+.009*s,range*.90);ctx.lineWidth=.65*unit;ctx.strokeStyle=white(.55+e*.23);ctx.stroke();
  }
  function edgeDust(cx,cy,s,color,amount,live,mode){
   for(let i=0;i<24;i++){
    const p=dust[i],band=sample(smooth,i/23),a=p.a+(live?phase*.018*(i%2?1:-1):0);
    const dx=Math.cos(a),dy=Math.sin(a),edge=mode==='pulse'?1/Math.max(Math.abs(dx),Math.abs(dy)):1;
    const r=s*(.466+(p.r-.335)*.10+(live?band*.009*amount:0))*edge;
    ctx.beginPath();ctx.arc(cx+dx*r,cy+dy*r,Math.max(.5,s/450)*p.d*(live?1+band*.4:1),0,TAU);
    ctx.fillStyle=rgba(color,p.alpha*.6+(live?band*.35:0));ctx.fill();
   }
  }
  function pulse(cx,cy,s,color,amount,live){
   const e=live?smoothEnergy*amount:0;
   bloom(cx,cy,s*.19,s*.495,color,.13+.24*e);
   // Four delicate corner brackets avoid the central square artwork, gently
   // opening and intensifying with the measured signal (not wall-clock time).
   const half=s*(.35+.027*e),len=s*(.055+.013*e),round=s*.018,unit=Math.max(.7,s/620);
   for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const x=cx+sx*half,y=cy+sy*half;
    ctx.beginPath();ctx.moveTo(x-sx*len,y);ctx.lineTo(x-sx*round,y);ctx.quadraticCurveTo(x,y,x,y-sy*round);ctx.lineTo(x,y-sy*len);
    ctx.lineWidth=3.5*unit;ctx.strokeStyle=rgba(color,.07+.11*e);ctx.stroke();
    ctx.lineWidth=1.1*unit;ctx.strokeStyle=rgba(color,.42+.43*e);ctx.stroke();
   }
  }
  function clear(){if(!ctx)return;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width||0,canvas.height||0)}
  function render(frame={}){
   if(destroyed||!ctx||!canvas)return false;
   const rect=canvas.getBoundingClientRect?.(),w=rect?.width,h=rect?.height;
   if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return false;
   const dpr=clamp(globalThis.devicePixelRatio||1,1,2);
   const ratio=Math.min(dpr,Math.sqrt(MAX_PIXELS/(w*h)),4096/w,4096/h);
   const width=Math.max(1,Math.floor(w*ratio)),height=Math.max(1,Math.floor(h*ratio));
   if(width!==lastWidth||height!==lastHeight){canvas.width=width;canvas.height=height;lastWidth=width;lastHeight=height}
   frame=frame&&typeof frame==='object'?frame:{};
   const mode=frame.mode==='pulse'||frame.mode==='orbit'?frame.mode:'cover';
   const color=getColor(frame.accent),amount=clamp(frame.intensity??65,0,100)/100;
   const supplied=frame.bins;
   const bins=Array.isArray(supplied)||(ArrayBuffer.isView(supplied)&&typeof supplied.slice==='function')
    ?Array.from(supplied.slice(0,MAX_BINS),v=>clamp(v)):[];
   const energy=clamp(frame.energy),reduced=motion?.matches===true;
   const live=frame.active===true&&!reduced&&amount>0&&(energy>.002||bins.some(v=>v>.002));
   if(previousMode!==mode){resetResponse();previousMode=mode}
   if(live){
    const t=globalThis.performance?.now?.()??Date.now(),dt=prevTime===null?16:clamp(t-prevTime,0,100);
    for(let i=0;i<smooth.length;i++){
     const target=sample(bins,i/(smooth.length-1)),current=smooth[i];
     smooth[i]=prevTime===null?target:lerp(current,target,1-Math.exp(-dt/(target>current?40:140)));
    }
    smoothEnergy=prevTime===null?energy:lerp(smoothEnergy,energy,1-Math.exp(-dt/(energy>smoothEnergy?48:155)));
    phase=(phase+Math.max(energy,0)*amount*dt/1000)%1000;prevTime=t;
   }else resetResponse();
   clear();ctx.setTransform(width/w,0,0,height/h,0,0);ctx.lineJoin='round';ctx.lineCap='round';
   const cx=w/2,cy=h/2,s=Math.min(w,h);
   if(mode==='orbit'){if(frame.nativeEdge===true)nativeOrbit(cx,cy,s,color,amount,live);else orbit(cx,cy,s,color,amount,live)}
   else if(mode==='pulse'&&frame.nativeEdge!==true)pulse(cx,cy,s,color,amount,live);
   // Cover-only remains a calm, unanimated background; particles are optional.
   else if(frame.particles===true&&!reduced)bloom(cx,cy,s*.26,s*.495,color,.065);
   if(frame.particles===true&&!reduced){if(frame.nativeEdge===true&&mode!=='cover')edgeDust(cx,cy,s,color,amount,live,mode);else if(frame.nativeEdge!==true)particles(cx,cy,s,color,amount,mode==='cover'?false:live)}
   return true;
  }
  function destroy(){if(destroyed)return;clear();resetResponse();destroyed=true;ctx=null;}
  return Object.freeze({render,destroy});
 }
 globalThis.FKStageVisual=Object.freeze({create});
})();

;

;
/* Native Atmosphere • in-place enhancement of existing player artwork only.
   No panel, duplicate image, body overlay, audio ownership or page API hooks. */
(()=>{
 'use strict';
 const FULL='[class*="FullscreenPlayerDesktop_root__"], [data-test-id="FULLSCREEN_PLAYER_MODAL"], [data-testid="FULLSCREEN_PLAYER_MODAL"]';
 const FULL_ART='[class*="FullscreenPlayerDesktopPoster_cover__"]';
 const VIBE='[class*="VibePage_root__"], [class*="VibeBlock_root__"]';
 const VIBE_ART='[class*="VibePage_albumCover__"]:not([class*="VibePage_albumCover_hidden__"]), [data-test-id="VIBE_ALBUM_COVER"], [data-testid="VIBE_ALBUM_COVER"]';
 const BAR='[data-test-id="PLAYERBAR_DESKTOP_COVER_CONTAINER"], [data-testid="PLAYERBAR_DESKTOP_COVER_CONTAINER"], [class*="PlayerBarDesktop_coverContainer__"], [class*="PlayerBarDesktopWithBackgroundProgressBar_coverContainer__"], [class*="VibePlayerBar_root__"], [data-test-id="VIBE_PLAYERBAR"]';
 const FULL_WRAPPER='[class*="FullscreenPlayerDesktopPoster_root__"]';
 const CONTROL='button,a[href],input,select,textarea,[role="button"],[role="link"],[role="slider"],[contenteditable="true"],h1,h2,h3,[role="heading"],[class*="FullscreenPlayerDesktopContent_title__"],[class*="FullscreenPlayerDesktopContent_artists__"],[class*="FullscreenPlayerDesktopContent_syncLyricsContent__"],[class*="FullscreenPlayerDesktopControls_root__"],[class*="FullscreenPlayerDesktopContent_slider__"],[class*="VibePage_entityMetaBody__"],[class*="VibePlayerbarTimecodeContent_trackName__"],[class*="VibePlayerbarTrackName_trackNameText__"],[class*="VibePlayerbarMeta_trackNameText__"],[class*="VibePlayerControls_root__"]';
 const CDN=new Set(['music-avatars.music.yandex.net','avatars.yandex.net','avatars.mds.yandex.net','avatars.mdst.yandex.net','avatars.mds.yandex.com','avatars.mdst.yandex.com']);
 const unit=v=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
 let timer=null,stale=null,last=null,enabled=false,suspended=false,particles=false,changed=new Set(),observer=null,scrollTimer=null,lastPath=null,lastPreset=null;
 let decorated=new Map(),ring=null,blurSurface=null,blurClass=null;
 let motion,forced;try{motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');forced=globalThis.matchMedia?.('(forced-colors: active)')}catch{}
 const html=()=>document.documentElement;
 const visible=()=>!document.hidden&&!suspended;
 const desktop=()=>Number(globalThis.innerWidth)>=800&&Number(globalThis.innerHeight)>=460;
 const active=()=>enabled&&visible()&&desktop()&&forced?.matches!==true&&html()?.getAttribute('data-fc-theme')==='on';
 function approvedCover(value){
  if(typeof value!=='string'||value.length>2048||/[\u0000-\u001f\u007f\\]/.test(value))return '';
  try{const u=new URL(value,location.href||location.origin);if(u.protocol!=='https:'||u.port||u.username||u.password||(!CDN.has(u.hostname)&&u.origin!==location.origin))return '';
   if(!/^\/get-music-(?:content|user|misc)\//i.test(u.pathname)&&!(u.origin===location.origin&&/^\/(?:cover|covers|images\/covers)\//i.test(u.pathname)))return '';
   u.hash='';return u.href;
  }catch{return ''}
 }
 const assetKey=url=>url.replace(/\/\d{1,5}x\d{1,5}(?=\?|$)/,'').split('?')[0];
 function current(){
  let track=null;try{track=globalThis.FKThemeState?.getCurrentTrack?.()||null}catch{}
  const raw=html()?.style.getPropertyValue('--fc-cover')||'',m=/^url\((?:"([^"\n]+)"|'([^'\n]+)'|([^\s()]+))\)$/.exec(raw.trim());
  const url=approvedCover(track?.url)||approvedCover(m&&(m[1]||m[2]||m[3]));return {url,trusted:typeof track?.url==='string'&&track.url.length>0,img:track?.img||null,node:track?.node||track?.img||null,kind:track?.kind||'',source:track?.source||''};
 }
 function rect(el,allowDecorative=false){
  try{if(!el||el.hidden||el.isConnected===false||(!allowDecorative&&el.getAttribute('aria-hidden')==='true')||(el.getClientRects&&!el.getClientRects().length))return null;
   const style=globalThis.getComputedStyle?.(el);if(style&&(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0))return null;
   const {left,top,width,height}=el.getBoundingClientRect();if(![left,top,width,height].every(Number.isFinite)||width<1||height<1)return null;
   return {left,top,width,height,right:left+width,bottom:top+height};
  }catch{return null}
 }
 const viewport=()=>({left:0,top:0,right:innerWidth,bottom:innerHeight});
 const fits=(a,b,pad=0)=>a.left>=b.left+pad&&a.right<=b.right-pad&&a.top>=b.top+pad&&a.bottom<=b.bottom-pad;
 const intersects=(a,b,pad=0)=>a.left<b.right+pad&&a.right>b.left-pad&&a.top<b.bottom+pad&&a.bottom>b.top-pad;
 const square=(x,y,n)=>({left:x-n/2,top:y-n/2,right:x+n/2,bottom:y+n/2,width:n,height:n});
 function find(selector,scope=document,limit=120){try{return Array.from(scope.querySelectorAll(selector)).slice(0,limit)}catch{return []}}
 function exactArtwork(scope,selector,track,kind){
  const choices=[];
  for(const slot of find(selector,scope,18)){
   if(!rect(slot,selector!==BAR)||String(slot.className||'').includes('albumCover_hidden__'))continue;
   const isImage=String(slot.tagName).toUpperCase()==='IMG';const images=isImage?[slot]:find('img',slot,8);
   // Explicit poster/album-cover slots can be background images. They are
   // styled in place only; their own URL is never copied, replaced, or loaded.
   if(!images.length&&selector!==BAR){const st=globalThis.getComputedStyle?.(slot);if(st?.backgroundImage&&st.backgroundImage!=='none'&&!slot.matches?.(CONTROL)&&!find(CONTROL,slot,1).length)images.push(slot)}
   for(const node of images){
    let r=rect(node,selector!==BAR);if(r&&node.getAttribute('data-fc-native-scale')==='on'&&mode()==='pulse'&&node.offsetWidth>0&&node.offsetHeight>0){const w=node.offsetWidth,h=node.offsetHeight,left=r.left+(r.width-w)/2,top=r.top+(r.height-h)/2;r={left,top,width:w,height:h,right:left+w,bottom:top+h}}if(!r||r.width<28||r.height<28||r.width/r.height<.8||r.width/r.height>1.25||!fits(r,viewport()))continue;
    if(node.closest?.('[class*="VibePage_artistCover__"],[class*="VibeArtistCover_root__"],[class*="VibePage_wheel__"]'))continue;
    const src=approvedCover(node.currentSrc||node.src),match=node===track.img||!!(src&&track.url&&assetKey(src)===assetKey(track.url));
    // Generic bar may include recommendation art. Only decorate its matching
    // current artwork unless we have the exact native desktop cover container.
    if(selector===BAR&&!match&&slot.getAttribute('data-test-id')!=='PLAYERBAR_DESKTOP_COVER_CONTAINER')continue;
    const score=(match?1000000:0)+r.width*r.height;
    choices.push({node,slot,scope,r,kind:r.width>=140&&r.height>=140&&kind!=='compact'?'large':'compact',score})
   }
  }
  choices.sort((a,b)=>b.score-a.score);return choices[0]||null
 }
 function snapshotArtwork(track){
  const node=track.node;if(!node||!track.trusted||node.isConnected===false)return null;
  try{
   if(node.closest?.('[class*="VibePage_artistCover__"],[class*="VibeArtistCover_root__"],[class*="VibePage_wheel__"],[data-test-id="VIBE_ARTIST_COVER"],[data-testid="VIBE_ARTIST_COVER"],[data-fc-owned]'))return null;
   const tag=String(node.tagName||'').toUpperCase();if(!['IMG','DIV','SPAN'].includes(tag)||tag!=='IMG'&&(node.matches?.(CONTROL)||find(CONTROL,node,1).length||String(node.textContent||'').trim()))return null;
   let r=rect(node,true);if(r&&node.getAttribute('data-fc-native-scale')==='on'&&mode()==='pulse'&&node.offsetWidth>0&&node.offsetHeight>0){const w=node.offsetWidth,h=node.offsetHeight,left=r.left+(r.width-w)/2,top=r.top+(r.height-h)/2;r={left,top,width:w,height:h,right:left+w,bottom:top+h}}
   if(!r||r.width<28||r.height<28||r.width/r.height<.8||r.width/r.height>1.25||!fits(r,viewport()))return null;
   let scope=null;const api=globalThis.FKThemeState;
   for(const surface of [api?.getFullscreenRoot?.(),api?.getWaveRoot?.(),api?.getWaveShell?.()])if(surface&&surface.contains?.(node)){scope=surface;break}
   if(!scope){scope=node.closest?.(FULL)||node.closest?.(VIBE)||node.closest?.(BAR);}
   if(!scope||!rect(scope))return null;
   // Theme's selected native node (incl. background/lazy variants) is preferred
   // to guessing from classes. No URL is assigned to it, and no DOM is added.
   return {node,slot:node,scope,r,kind:r.width>=140&&r.height>=140&&track.kind!=='player'?'large':'compact',score:2000000}
  }catch{return null}
 }
 function nativeArtwork(){
  const track=current(),chosen=snapshotArtwork(track);if(chosen)return [chosen];const full=find(FULL,document,10).filter(n=>!!rect(n));
  if(full.length){for(const scope of full){const selected=exactArtwork(scope,FULL_ART,track,'large')||exactArtwork(scope,FULL_WRAPPER,track,'large');if(selected)return [selected]}return []}
  for(const scope of find(VIBE,document,12)){if(!rect(scope))continue;const selected=exactArtwork(scope,VIBE_ART,track,'large');if(selected)return [selected]}
  const compact=exactArtwork(document,BAR,track,'compact');return compact?[compact]:[]
 }
 // Apply blur only on the existing native surface with an unused pseudo and
 // a verified local containing block. No native position/size/overflow is edited.
 function clearBlur(){if(blurSurface?.getAttribute('data-fc-art-blur')==='on'){blurSurface.removeAttribute('data-fc-art-blur');blurSurface.removeAttribute('data-fc-art-blur-position')}blurSurface=null;blurClass=null}
 function sameArea(a,b){return !!a&&!!b&&Math.abs(a.left-b.left)<=4&&Math.abs(a.top-b.top)<=4&&Math.abs(a.right-b.right)<=4&&Math.abs(a.bottom-b.bottom)<=4}
 function canBlur(el){
  try{
   const r=rect(el),st=globalThis.getComputedStyle?.(el);if(!r||!st||r.width<300||r.height<240||r.width>innerWidth*1.35||r.height>innerHeight*1.35||r.width*r.height>innerWidth*innerHeight*1.5)return false;
   // Existing native pseudo content is never replaced. Once our own marker is
   // active its generated pseudo is expected; class changes force revalidation.
   if(el!==blurSurface){const pseudo=globalThis.getComputedStyle?.(el,'::before');const value=pseudo?.content;if(value&&value!=='none'&&value!=='normal')return false;}
   const transformed=ps=>!!(ps.transform&&ps.transform!=='none'||ps.filter&&ps.filter!=='none'||ps.perspective&&ps.perspective!=='none'||/(?:layout|paint|strict|content)/.test(ps.contain||''));
   if(['relative','absolute','fixed','sticky'].includes(st.position)||transformed(st))return 'absolute';
   if(st.position!=='static')return false;
   // A static native shell can use a fixed pseudo only for a viewport-sized
   // surface with a matching fixed containing block; do not make it relative.
   let absBlock=null,fixedBlock=null;
   for(let p=el.parentElement||el.parentNode,pn=0;p&&pn<12;p=p.parentElement||p.parentNode,pn++){
    const ps=globalThis.getComputedStyle?.(p);if(!ps)break;
    if(!fixedBlock&&transformed(ps))fixedBlock=p;
    if(!absBlock&&(ps.position&&ps.position!=='static'||transformed(ps)))absBlock=p;
   }
   if(sameArea(r,viewport())&&(!fixedBlock||sameArea(r,rect(fixedBlock))))return 'fixed';
   return absBlock&&sameArea(r,rect(absBlock))?'absolute':false;
  }catch{return false}
 }
 function syncBlur(){
  if(!active()||html()?.getAttribute('data-fc-has-cover')!=='on'){clearBlur();return}
  const api=globalThis.FKThemeState;let desired=null;try{desired=api?.getFullscreenRoot?.()||api?.getWaveShell?.()||find('[data-fc-fullscreen="on"], [data-fc-wave-shell="on"]',document,2)[0]||null}catch{}
  if(blurSurface&&(blurSurface!==desired||blurClass!==String(blurSurface.className||'')))clearBlur();
  const placement=desired&&canBlur(desired);if(!placement){clearBlur();return}
  if(blurSurface!==desired){clearBlur();desired.setAttribute('data-fc-art-blur','on');blurSurface=desired;blurClass=String(desired.className||'')}
  if(desired.getAttribute('data-fc-art-blur-position')!==placement)desired.setAttribute('data-fc-art-blur-position',placement)
 }
 function removeRing(){if(!ring)return;try{ring.visual?.destroy()}catch{}ring.canvas?.remove();if(ring.promoted&&ring.host?.getAttribute('data-fc-native-ring-host')==='on')ring.host.removeAttribute('data-fc-native-ring-host');ring=null}
 function removeMarks(){for(const [node,kind] of decorated){if(node.getAttribute('data-fc-native-cover')===kind)node.removeAttribute('data-fc-native-cover');if(node.getAttribute('data-fc-native-scale')==='on')node.removeAttribute('data-fc-native-scale')}decorated.clear()}
 function drop(){removeRing();removeMarks()}
 function neutral(){last=null;if(stale!==null){clearTimeout(stale);stale=null}html()?.style.removeProperty('--fc-native-energy')}
 function mode(){const m=html()?.getAttribute('data-fc-stage-mode');return m==='orbit'||m==='pulse'?m:'cover'}
 function safeRingHost(candidate){
  if(candidate.kind!=='large')return null;
  // Compact spectral contour follows the existing image's inside edge. No
  // gutter is required, so tight native lyrics/title layouts remain intact.
  const {node,slot,scope,r}=candidate;let parent=node.parentElement||node.parentNode;
  const size=Math.round(Math.min(r.width,r.height)),area=square(r.left+r.width/2,r.top+r.height/2,size);
  if(size>980||!fits(area,viewport(),0))return null;
  for(let i=0;parent&&parent!==scope&&i<4;i++,parent=parent.parentElement||parent.parentNode){
   if(parent===document.body||parent===html()||String(parent.tagName).toUpperCase()==='PICTURE')continue;
   const structural=String(parent.className||'').includes('FullscreenPlayerDesktopPoster_root__')||String(parent.className||'').includes('VibePage_albumCover__');
   if(parent!==slot&&!structural)continue;
   const b=rect(parent),st=globalThis.getComputedStyle?.(parent);if(!b||!st||parent.matches?.(CONTROL))continue;
   if(Math.abs(b.width-r.width)>6||Math.abs(b.height-r.height)>6||Math.abs(b.left-r.left)>3||Math.abs(b.top-r.top)>3)continue;
   if(find(CONTROL,parent,16).length)continue;
   let promoted=ring?.host===parent&&ring.promoted===true;
   if(st.position==='static'){
    // An exact structural wrapper may be made relative in-place, but only
    // when it is a simple artwork slot with no prepositioned descendants.
    if(!structural||find('*',parent,48).some(el=>el!==ring?.canvas&&globalThis.getComputedStyle?.(el)?.position!=='static'))continue;
    promoted=true;
   }else if(!['relative','absolute','fixed','sticky'].includes(st.position))continue;
   const blocks=find(CONTROL,scope,180).filter(el=>el!==node&&el!==parent&&!(el.contains?.(node)&&rect(el)?.width<=r.width+10&&rect(el)?.height<=r.height+10));
   if(blocks.some(el=>{const box=rect(el);return box&&intersects(area,box,1)}))return null;
   return {host:parent,size,node,promoted}
  }return null
 }
 function render(){
  if(!active()){neutral();drop();clearBlur();return}
  const root=html(),preset=mode(),raw=root.style.getPropertyValue('--fc-stage-intensity'),intensity=raw===''?.65:unit(Number(raw)),accent=root.style.getPropertyValue('--fc-accent').trim();
  const live=last&&Date.now()-last.time<=850&&motion?.matches!==true&&preset!=='cover';
  const energy=live?last.energy*intensity:0;
  if(energy>.002)root.style.setProperty('--fc-native-energy',energy.toFixed(3));else root.style.removeProperty('--fc-native-energy');
  if(!ring?.visual)return;
  try{ring.visual.render({mode:preset,bins:live?last.bins:[],energy:live?last.energy:0,accent:/^#[a-f\d]{6}$/i.test(accent)?accent:'#c5efa1',intensity:intensity*100,particles:particles&&motion?.matches!==true,nativeEdge:true,active:!!live})}catch{}
 }
 function mountRing(candidate){
  const target=safeRingHost(candidate);if(!target||!globalThis.FKStageVisual?.create){removeRing();return}
  if(ring&&ring.canvas?.isConnected&&ring.host===target.host&&ring.node===target.node&&ring.size===target.size)return;
  removeRing();if(target.promoted){target.host.setAttribute('data-fc-native-ring-host','on');if(globalThis.getComputedStyle?.(target.host)?.position!=='relative'){target.host.removeAttribute('data-fc-native-ring-host');return}}const canvas=document.createElement('canvas');canvas.setAttribute('data-fc-owned','native-spectrum');canvas.setAttribute('aria-hidden','true');canvas.setAttribute('inert','');canvas.style.setProperty('width',target.size+'px');canvas.style.setProperty('height',target.size+'px');
  target.host.append(canvas);const cleanup=()=>{canvas.remove();if(target.promoted&&target.host.getAttribute('data-fc-native-ring-host')==='on')target.host.removeAttribute('data-fc-native-ring-host')};try{const visual=globalThis.FKStageVisual.create(canvas);if(!visual){cleanup();return}ring={...target,canvas,visual}}catch{cleanup()}
 }
 function inspect(){
  if(!active()){neutral();drop();clearBlur();return}
  syncBlur();const preset=mode();if(lastPath!==location.pathname||lastPreset!==preset){if(lastPath!==location.pathname)neutral();lastPath=location.pathname;lastPreset=preset}
  if(preset==='cover'){drop();render();return}
  const selected=nativeArtwork(),next=selected[0];
  for(const [node,kind] of decorated)if(!next||node!==next.node||kind!==next.kind){if(node.getAttribute('data-fc-native-cover')===kind)node.removeAttribute('data-fc-native-cover');if(node.getAttribute('data-fc-native-scale')==='on')node.removeAttribute('data-fc-native-scale');decorated.delete(node)}
  if(next){if(!decorated.has(next.node)){next.node.setAttribute('data-fc-native-cover',next.kind);decorated.set(next.node,next.kind);
   // Individual scale property does not overwrite native transform. Preserve
   // existing scale effects and do not scale a native interactive wrapper.
   const st=globalThis.getComputedStyle?.(next.node),isImg=String(next.node.tagName).toUpperCase()==='IMG';
   if(isImg&&(!st?.scale||st.scale==='none'||st.scale==='1'))next.node.setAttribute('data-fc-native-scale','on')
   }if(preset==='orbit'||preset==='pulse'&&particles)mountRing(next);else removeRing()
  }else removeRing();
  render()
 }
 function pause(){if(timer!==null){clearInterval(timer);timer=null}if(scrollTimer!==null){clearTimeout(scrollTimer);scrollTimer=null}lastPath=null;lastPreset=null;neutral();drop();clearBlur()}
 function resume(){if(!enabled||!visible()){pause();return}inspect();if(timer===null)timer=setInterval(inspect,400)}
 function handleVisibility(){if(visible())resume();else pause()}
 function onPageHide(){suspended=true;pause()}
 function onPageShow(){suspended=false;resume()}
 function onFrame(message){
  if(!active()){neutral();drop();clearBlur();return}
  if(message?.active!==true||!Array.isArray(message.bins)||!message.bins.length){neutral();render();return}
  last={bins:message.bins.slice(0,48).map(unit),energy:unit(message.energy),time:Date.now()};
  if(stale!==null)clearTimeout(stale);stale=setTimeout(()=>{stale=null;neutral();render()},850);render()
 }
 function apply(values){
  if(Object.prototype.hasOwnProperty.call(values,'themeEnabled'))enabled=values.themeEnabled===undefined||values.themeEnabled===true;
  if(Object.prototype.hasOwnProperty.call(values,'stageParticles'))particles=values.stageParticles===true;
  if(enabled)resume();else pause()
 }
 globalThis.FKNativeAtmosphere=Object.freeze({active,onFrame});
 document.addEventListener('visibilitychange',handleVisibility);window.addEventListener('pagehide',onPageHide);window.addEventListener('pageshow',onPageShow);
 window.addEventListener('resize',()=>{if(enabled)inspect()});window.addEventListener('scroll',()=>{if(decorated.size&&scrollTimer===null)scrollTimer=setTimeout(()=>{scrollTimer=null;inspect()},100)},{passive:true,capture:true});
 motion?.addEventListener?.('change',()=>render());forced?.addEventListener?.('change',()=>inspect());
 function attach(){if(observer||!html())return;try{observer=new MutationObserver(()=>{if(enabled)resume();else pause()});observer.observe(html(),{attributes:true,attributeFilter:['data-fc-theme','data-fc-stage-mode','data-fc-has-cover']})}catch{}}
 attach();document.addEventListener('DOMContentLoaded',()=>{attach();if(enabled)resume()},{once:true});
 chrome.storage.onChanged.addListener((changes,area)=>{if(area!=='local')return;const patch={};for(const k of ['themeEnabled','stageParticles'])if(Object.prototype.hasOwnProperty.call(changes,k)){changed.add(k);patch[k]=changes[k].newValue}if(Object.keys(patch).length)apply(patch)});
 chrome.storage.local.get(['themeEnabled','stageParticles']).then(values=>{const patch={};for(const k of ['themeEnabled','stageParticles'])if(!changed.has(k))patch[k]=values?.[k];apply(patch)}).catch(()=>{});
})();

;

mountAddonSettings(chrome);
})();

;return;}
Object.defineProperty(globalThis,"__YMUC_CATALOG_ADDON__",{value:true});
const core=(()=>{const module={exports:{}};
/* Yandex-Music-UnCensored core — pure, dependency-free utilities. */
(function(root,factory){const v=factory();if(typeof module==='object'&&module.exports)module.exports=v;else Object.defineProperty(root,'FKBrowserCore',{value:v,configurable:true});})(globalThis,()=>{
  'use strict';
  const HOSTS=new Set(['raw.githubusercontent.com']);
  const ROOT=/^\/(?:Hazzz895\/FckCensorData|fcensor-data\/FkCensorData(?:_0[1-9]|_[1-9][0-9])?)\//;
  const AUDIO=/^\/(?:Hazzz895\/FckCensorData|fcensor-data\/FkCensorData_(?:0[1-9]|[1-9][0-9]))\/(?:refs\/heads\/)?main\/tracks\/\d{1,20}$/;
  const EXTRA_AUDIO=/^\/(?:seuyh\/FckCensorDataAdditional|kotzillac\/FckCensorData|d1343243423234\/FckCensorData|S4YN3X\/FkCensorData|artikl95-source\/FckCensorData)\/(?:refs\/heads\/)?main\/tracks\/\d{1,20}$/;
  const PROJECT_BASE='https://raw.githubusercontent.com/Mag1c3R/Yandex-Music-UnCensored-Data/refs/heads/main/';
  const PROJECT_FILES=/^(?:index\.json|catalog\.json|tracks\/[0-9]{1,20}(?:\.mp3)?)$/;
  const PROJECT_AUDIO=/^tracks\/[0-9]{1,20}(?:\.mp3)?$/;
  const synthetic=id=>/^6000000\d{8}$/.test(String(id));
  // JSON numbers outside the safe integer range may have been rounded; preserve only exact strings/safe integers.
  const id=v=>(typeof v==='string'||typeof v==='bigint'||typeof v==='number'&&Number.isSafeInteger(v))?/^(\d{1,20})(?::\d{1,20})?$/.exec(String(v))?.[1]||'':'';
  function projectUrl(value,pattern=PROJECT_FILES){
    // The own repository must use a literal, canonical URL, not a normalized alias.
    try{return typeof value==='string'&&value.startsWith(PROJECT_BASE)&&new URL(value).href===value&&pattern.test(value.slice(PROJECT_BASE.length))}catch{return false}
  }
  function allowedUrl(value){try{if(projectUrl(value))return value;const u=new URL(value);return u.protocol==='https:'&&HOSTS.has(u.hostname)&&!u.username&&!u.password&&!u.port&&(ROOT.test(u.pathname)||EXTRA_AUDIO.test(u.pathname))?u.href:null}catch{return null}}
  function legacyAudioUrl(value){try{const u=allowedUrl(value);if(!u)return false;const p=new URL(u);return (AUDIO.test(p.pathname)||EXTRA_AUDIO.test(p.pathname))&&!p.search&&!p.hash}catch{return false}}
  function audioUrl(value){return projectUrl(value,PROJECT_AUDIO)||legacyAudioUrl(value)}
  function catalog(value){const map=new Map();const tracks=value?.tracks;if(!tracks||typeof tracks!=='object'||Array.isArray(tracks))return map;for(const [k,v] of Object.entries(tracks)){const key=id(k),url=allowedUrl(typeof v==='string'?v:v?.url);if(key&&url&&legacyAudioUrl(url)&&map.size<30000)map.set(key,url)}return map}
  function cleanText(v){return typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,320):''}
  function artists(v){return cleanText(Array.isArray(v)?v.map(x=>typeof x==='string'?x:x?.name).filter(Boolean).join(', '):v)}
  function duration(v){const n=Number(v);return Number.isFinite(n)&&n>0&&n<=24*60*60*1000?Math.round(n):0}
  function record(key,url,meta={},d){return {id:key,url,title:cleanText(meta.title),artists:artists(meta.artists),durationMs:duration(d??meta.durationMs),synthetic:synthetic(key)}}
  const PROJECT_SOURCES=new Map([
    ['legacy','https://github.com/Hazzz895/FckCensorData'],
    ['v2','https://github.com/fcensor-data/FkCensorData']
  ]);
  const PROJECT_RIGHTS=new Set(['artist_permission','rightsholder_permission','permissive_license','public_domain']);
  const MAX_TRACKS=30000;
  const numericId=v=>typeof v==='string'&&/^[0-9]{1,20}$/.test(v)&&v===v.trim();
  const version=v=>typeof v==='string'&&/^(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)$/.test(v)&&v===v.trim();
  const fields=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(v,k));
  const count=v=>Number.isSafeInteger(v)&&v>=0&&v<=MAX_TRACKS;
  const requireProject=(ok,message)=>{if(!ok)throw Error('Неверные данные проекта: '+message)};
  function projectIndex(value){
    requireProject(fields(value,['project','schemaVersion','version','counts','sources','tracks'])&&value.project==='Yandex-Music-UnCensored-Data'&&value.schemaVersion===1&&version(value.version),'формат индекса');
    requireProject(Array.isArray(value.tracks)&&value.tracks.length<=MAX_TRACKS,'число ID');
    requireProject(Array.isArray(value.sources)&&value.sources.length===PROJECT_SOURCES.size,'источники');
    const sources=new Map();
    for(const s of value.sources){
      requireProject(fields(s,['key','repository','count'])&&PROJECT_SOURCES.has(s.key)&&PROJECT_SOURCES.get(s.key)===s.repository&&!sources.has(s.key)&&count(s.count)&&s.count>0,'описание источника');
      sources.set(s.key,{declared:s.count,actual:0});
    }
    const ids=new Set();let localCount=0,overlap=0;
    for(const t of value.tracks){
      requireProject(fields(t,['id','kind','status','sources'])&&numericId(t.id)&&!ids.has(t.id)&&t.status==='pending_review','ID или статус');
      const local=synthetic(t.id);
      requireProject(t.kind===(local?'local_synthetic':'yandex_candidate'),'тип ID');
      requireProject(Array.isArray(t.sources)&&t.sources.length>=1&&t.sources.length<=sources.size&&new Set(t.sources).size===t.sources.length&&t.sources.every(s=>sources.has(s)),'источники ID');
      ids.add(t.id);if(local)localCount++;if(t.sources.length>1)overlap++;
      for(const s of t.sources)sources.get(s).actual++;
    }
    for(const s of sources.values())requireProject(s.declared===s.actual,'счётчик источника');
    const expected={unique:ids.size,overlap,local_synthetic:localCount,yandex_candidates:ids.size-localCount,unverified:ids.size};
    requireProject(fields(value.counts,Object.keys(expected))&&Object.entries(expected).every(([k,n])=>value.counts[k]===n),'счётчик индекса');
    return {version:value.version,ids,count:ids.size,localCount};
  }
  const metadataText=v=>typeof v==='string'&&v.length>0&&v.length<=320&&v===v.trim()&&!/[\u0000-\u001f\u007f]/.test(v);
  function evidenceUrl(value){
    try{
      if(typeof value!=='string'||value.length>2048||/[^\x21-\x7e]|\\/.test(value)||/[?#]/.test(value))return false;
      const authority=/^https:\/\/([^/]+)/i.exec(value)?.[1];
      if(!authority||/[:@]/.test(authority))return false;
      const u=new URL(value);
      const hostname=u.hostname.replace(/\.$/,'');
      return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$/.test(hostname)&&! /\.(?:local|internal|localhost|test|invalid)$/.test(hostname);
    }catch{return false}
  }
  function verifiedDate(v){
    if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v!==v.trim()||v.startsWith('0000'))return false;
    const d=new Date(v+'T00:00:00.000Z');
    return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v&&v<=new Date().toISOString().slice(0,10);
  }
  function projectCatalog(value){
    requireProject(fields(value,['schemaVersion','version','count','tracks'])&&value.schemaVersion===1&&version(value.version)&&count(value.count)&&Array.isArray(value.tracks)&&value.tracks.length===value.count,'формат каталога');
    const out=new Map();
    for(const t of value.tracks){
      requireProject(fields(t,['id','title','artists','durationMs','status','url','provenance'])&&numericId(t.id)&&!out.has(t.id)&&t.status==='verified','непроверенный или повторный ID');
      requireProject(metadataText(t.title)&&metadataText(t.artists)&&Number.isSafeInteger(t.durationMs)&&t.durationMs>0&&t.durationMs<=86400000,'метаданные');
      requireProject(projectUrl(t.url,PROJECT_AUDIO)&&(t.url===PROJECT_BASE+'tracks/'+t.id||t.url===PROJECT_BASE+'tracks/'+t.id+'.mp3'),'источник аудио');
      const p=t.provenance;
      requireProject(fields(p,['basis','evidenceUrl','verifiedAt'])&&PROJECT_RIGHTS.has(p.basis)&&evidenceUrl(p.evidenceUrl)&&verifiedDate(p.verifiedAt),'подтверждение прав');
      out.set(t.id,record(t.id,t.url,t));
    }
    return out;
  }
  function supplementalCatalog(list){
    const map=new Map();
    if(!Array.isArray(list))return map;
    for(const entry of list.slice(0,30000)){
      const key=String(entry?.id??'');
      if(!/^\d{1,20}$/.test(key)||typeof entry?.repo!=='string'||!/^[-A-Za-z0-9_]+\/[-A-Za-z0-9_]+$/.test(entry.repo))continue;
      const url='https://raw.githubusercontent.com/'+entry.repo+'/refs/heads/main/tracks/'+key;
      if(!EXTRA_AUDIO.test(new URL(url).pathname)||!audioUrl(url)||map.has(key))continue;
      map.set(key,record(key,allowedUrl(url),entry));
    }
    return map;
  }
  function v2Catalog(value){
    const map=new Map();
    if(!Array.isArray(value?.sources))return map;
    for(const src of value.sources.slice(0,200)){
      if(!src||!Array.isArray(src.tracksStorages))continue;
      const meta=src.tracks&&typeof src.tracks==='object'?src.tracks:{};
      function add(rawId,rawTarget,store,ms){
        const k=id(rawId),target=id(rawTarget);if(!k||!target||map.size>=30000&&!map.has(k))return;
        if(typeof store.urlTemplate!=='string'||(store.urlTemplate.match(/%%/g)||[]).length!==1)return;
        let url=store.urlTemplate.replace('%%',target);if(!/^https:\/\//.test(url))url='https://'+url;
        if(!legacyAudioUrl(url))return;
        const old=map.get(k), own=record(k,allowedUrl(url),meta[k]||{},ms);
        map.set(k,{...own,title:own.title||old?.title||'',artists:own.artists||old?.artists||'',durationMs:own.durationMs||old?.durationMs||0});
      }
      for(const store of src.tracksStorages.slice(0,512)){
        if(!store||typeof store!=='object')continue;
        if(Array.isArray(store.trackIds))for(const item of store.trackIds){const key=typeof item==='object'&&item?item.id:item;add(key,key,store,item?.durationMs)}
        if(store.tracks&&typeof store.tracks==='object'&&!Array.isArray(store.tracks))for(const [k,v] of Object.entries(store.tracks)){const target=typeof v==='object'&&v?v.id:v;add(k,target,store,v?.durationMs)}
      }
    }
    return map;
  }
  function decodedText(v){return cleanText(v.replace(/\\([\\[\]()*_|`])/g,'$1').replace(/&(?:amp|lt|gt|quot|apos|#39);/g,x=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'"})[x]))}
  function markdownNames(body){
    const map=new Map();if(typeof body!=='string')return map;
    for(const line of body.split('\n')){
      if(!line.startsWith('|'))continue;
      const track=/\[([^\n]*?)\]\(https:\/\/music\.yandex\.ru\/track\/(\d{1,20})\)/.exec(line);
      if(!track)continue;
      // Track link is confined to its own table cell; image markdown is not a title.
      const title=decodedText(track[1].split('|').at(-1).trim());
      const performers=[...line.slice(track.index+track[0].length).matchAll(/\[([^\n]*?)\]\(https:\/\/music\.yandex\.ru\/artist\/\d{1,20}\)/g)].map(x=>decodedText(x[1]));
      if(title)map.set(track[2],{title,artists:artists(performers)});
    }
    for(const row of body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
      const track=/<a\s+href="https:\/\/music\.yandex\.ru\/track\/(\d{1,20})"[^>]*>([^<]+)<\/a>/i.exec(row[1]);if(!track)continue;
      const performers=[...row[1].matchAll(/<a\s+href="https:\/\/music\.yandex\.ru\/artist\/\d{1,20}"[^>]*>([^<]+)<\/a>/gi)].map(x=>decodedText(x[1]));
      const title=decodedText(track[2]);if(title&&!map.has(track[1]))map.set(track[1],{title,artists:artists(performers)});
    }
    return map;
  }
  function mergeCatalog(legacy,v2,names=new Map(),extras=new Map()){
    const out=new Map();
    for(const [key,value] of legacy){const data=typeof value==='string'?{url:value}:value;if(!audioUrl(data?.url))continue;out.set(key,record(key,allowedUrl(data.url),data))}
    for(const [key,value] of v2){if(!audioUrl(value?.url))continue;const prev=out.get(key)||{};out.set(key,record(key,allowedUrl(value.url),{title:value.title||prev.title,artists:value.artists||prev.artists,durationMs:value.durationMs||prev.durationMs}))}
    for(const [key,value] of extras){if(!out.has(key)&&audioUrl(value?.url))out.set(key,record(key,allowedUrl(value.url),value))}
    for(const [key,value] of out){const n=names.get(key)||extras.get(key);if(n)out.set(key,{...value,title:value.title||cleanText(n.title),artists:value.artists||artists(n.artists)})}
    return out;
  }
  function searchNorm(v){return String(v??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim().slice(0,320)}
  function searchIndex(records,query){
    const q=searchNorm(query), terms=q.split(' ').filter(Boolean);
    return records.map(r=>{
      if(!q)return r.synthetic&&r.title?{r,score:1}:null;
      if(r.id===q)return {r,score:10000};
      const title=searchNorm(r.title),artist=searchNorm(r.artists),full=title+' '+artist;
      if(!terms.every(t=>full.includes(t)))return null;
      const score=(title===q?1000:title.startsWith(q)?300:title.includes(q)?100:0)+(artist===q?180:artist.includes(q)?70:0)+terms.reduce((s,t)=>s+(title.includes(t)?10:0),0)+(r.synthetic?4:0);
      return r.title?{r,score}:null;
    }).filter(Boolean).sort((a,b)=>b.score-a.score||a.r.title.localeCompare(b.r.title,'ru')||a.r.id.localeCompare(b.r.id)).map(x=>x.r);
  }
  function audioType(b){if(!b||b.length<3)return '';return (b[0]===73&&b[1]===68&&b[2]===51)||(b[0]===255&&(b[1]&224)===224&&(b[1]&6)!==0)?'audio/mpeg':''}
  function infoField(o){return o&&typeof o==='object'&&!o.error?['fileInfo','downloadInfo'].find(k=>o[k]&&typeof o[k]==='object'):undefined}
  function batchField(o){return o&&typeof o==='object'&&!o.error?['fileInfos','downloadInfos'].find(k=>Array.isArray(o[k])):undefined}
  function isPlayable(o,key){return !!(o&&typeof o==='object'&&!o.error&&(!o.trackId||id(o.trackId)===id(key))&&(typeof o.url==='string'&&o.url||Array.isArray(o.urls)&&o.urls.some(u=>typeof u==='string'&&u)))}
  function replacement(old,key,url){return {trackId:old.trackId??String(key),realId:old.realId??String(key),codec:'mp3',bitrate:320,transport:'raw',quality:old.quality||'hq',gain:false,urls:[url],url}}
  function replaceSingle(o,key,url){const k=infoField(o);return k&&id(key)&&typeof url==='string'&&url.startsWith('blob:')&&isPlayable(o[k],key)?{...o,[k]:replacement(o[k],key,url)}:o}
  function replaceBatch(o,map){const k=batchField(o);if(!k)return o;let changed=false;const result=o[k].map(entry=>{const key=id(entry?.trackId),url=map.get(key);if(!url||!String(url).startsWith('blob:')||!isPlayable(entry,key))return entry;changed=true;return replacement(entry,key,url)});return changed?{...o,[k]:result}:o}
  return Object.freeze({id,synthetic,allowedUrl,audioUrl,catalog,projectIndex,projectCatalog,supplementalCatalog,v2Catalog,markdownNames,mergeCatalog,searchIndex,audioType,infoField,batchField,isPlayable,replaceSingle,replaceBatch});
});

return module.exports;})();
const supplemental=(()=>{const module={exports:{}};
/* Дополнительный индекс: только ID и метаданные; аудио в сборку не входит. */
'use strict';
const FKSupplementalCatalog = Object.freeze([
  {
    "repo": "artikl95-source/FckCensorData",
    "id": "107367770",
    "title": "Смокиш",
    "artists": "Lida, Слава КПСС"
  },
  {
    "repo": "artikl95-source/FckCensorData",
    "id": "111948550",
    "title": "Кики",
    "artists": "Экспайн"
  },
  {
    "repo": "artikl95-source/FckCensorData",
    "id": "118851341",
    "title": "Толер (До предела)",
    "artists": "лучнадежды"
  },
  {
    "repo": "artikl95-source/FckCensorData",
    "id": "121004904",
    "title": "Новогодняя",
    "artists": "BOOKER"
  },
  {
    "repo": "artikl95-source/FckCensorData",
    "id": "25785332",
    "title": "Дисконнект",
    "artists": "Loc-Dog"
  },
  {
    "repo": "artikl95-source/FckCensorData",
    "id": "25785337",
    "title": "Присел и пиздец",
    "artists": "Loc-Dog"
  },
  {
    "repo": "artikl95-source/FckCensorData",
    "id": "25785339",
    "title": "Подгрузило",
    "artists": "Loc-Dog"
  },
  {
    "repo": "artikl95-source/FckCensorData",
    "id": "51039987",
    "title": "Я сошёл с ума",
    "artists": "1.Kla$"
  },
  {
    "repo": "artikl95-source/FckCensorData",
    "id": "51040068",
    "title": "Я хочу",
    "artists": "1.Kla$, CZAR"
  },
  {
    "repo": "artikl95-source/FckCensorData",
    "id": "72521790",
    "title": "Любит небо",
    "artists": "Loc-Dog х Koala х the First Station"
  },
  {
    "repo": "artikl95-source/FckCensorData",
    "id": "94960284",
    "title": "Есть че вспомнить",
    "artists": "Loc-Dog, GUF"
  },
  {
    "repo": "d1343243423234/FckCensorData",
    "id": "132521805"
  },
  {
    "repo": "kotzillac/FckCensorData",
    "id": "144998587",
    "title": "СВЕТЛАНА!",
    "artists": "NEXTIME"
  },
  {
    "repo": "kotzillac/FckCensorData",
    "id": "145242788",
    "title": "ALASKA PUFFER 2",
    "artists": "паранойя"
  },
  {
    "repo": "kotzillac/FckCensorData",
    "id": "146150936",
    "title": "АНТИСВЕТЛАНА",
    "artists": "NEXTIME"
  },
  {
    "repo": "S4YN3X/FkCensorData",
    "id": "111001123",
    "title": "Невменоз",
    "artists": "две тысячи ярдов"
  },
  {
    "repo": "S4YN3X/FkCensorData",
    "id": "113268472",
    "title": "стимуляторы",
    "artists": "две тысячи ярдов"
  },
  {
    "repo": "S4YN3X/FkCensorData",
    "id": "145467517",
    "title": "Uno dos tres",
    "artists": "KURT GUETTO, TRAKOV"
  },
  {
    "repo": "S4YN3X/FkCensorData",
    "id": "41152828",
    "title": "Витамин",
    "artists": "RASA, kavabanga Depo kolibri"
  },
  {
    "repo": "S4YN3X/FkCensorData",
    "id": "50534118",
    "title": "С особым настроением",
    "artists": "УННВ"
  },
  {
    "repo": "S4YN3X/FkCensorData",
    "id": "67304889",
    "title": "Ананасовый сироп",
    "artists": "Natan, Ганвест"
  },
  {
    "repo": "seuyh/FckCensorDataAdditional",
    "id": "105628871"
  },
  {
    "repo": "seuyh/FckCensorDataAdditional",
    "id": "106476833"
  },
  {
    "repo": "seuyh/FckCensorDataAdditional",
    "id": "106844308"
  },
  {
    "repo": "seuyh/FckCensorDataAdditional",
    "id": "107482028"
  },
  {
    "repo": "seuyh/FckCensorDataAdditional",
    "id": "107827233"
  },
  {
    "repo": "seuyh/FckCensorDataAdditional",
    "id": "112873872"
  },
  {
    "repo": "seuyh/FckCensorDataAdditional",
    "id": "124085087"
  },
  {
    "repo": "seuyh/FckCensorDataAdditional",
    "id": "131240179"
  },
  {
    "repo": "seuyh/FckCensorDataAdditional",
    "id": "137656533"
  },
  {
    "repo": "seuyh/FckCensorDataAdditional",
    "id": "77226183"
  },
  {
    "repo": "seuyh/FckCensorDataAdditional",
    "id": "99697486"
  },
  {
    "repo": "seuyh/FckCensorDataAdditional",
    "id": "99697494"
  }
].map(Object.freeze));
if(typeof module==='object'&&module.exports)module.exports=FKSupplementalCatalog;

return module.exports;})();
function createBrowserService(C,supplemental,{getStorage=()=>localStorage,fetchImpl=(...args)=>globalThis.fetch(...args)}={}){
const storageKey='ymuc:desktop:catalog:v1';
const networkMode='browser';
const EXTRAS=C.supplementalCatalog(supplemental);
function encodeAudio(bytes){const parts=[];for(let i=0;i<bytes.length;i+=32768)parts.push(String.fromCharCode(...bytes.subarray(i,i+32768)));return btoa(parts.join(''))}
const LEGACY='https://raw.githubusercontent.com/Hazzz895/FckCensorData/refs/heads/main/';
const V2='https://raw.githubusercontent.com/fcensor-data/FkCensorData/refs/heads/main/';
const OWN='https://raw.githubusercontent.com/Mag1c3R/Yandex-Music-UnCensored-Data/refs/heads/main/';
const SOURCES=new Set([LEGACY+'list.json',V2+'list_v2.json',LEGACY+'README.md',V2+'README.md',OWN+'index.json',OWN+'catalog.json']);
const TTL=6*60*60*1000, PARTIAL_TTL=5*60*1000, RETRY=60000;
const MAX_AUDIO=24*1024*1024, MAX_CATALOG=2*1024*1024;
const DEFAULTS=Object.freeze({enabled:false,themeEnabled:true,stageMode:'cover',stageIntensity:65,stageParticles:false,allowExternalSources:false});
const ownAudioUrl=url=>typeof url==='string'&&url.startsWith(OWN)&&C.audioUrl(url);
const obj=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const has=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
const known=k=>has(DEFAULTS,k);
const stamp=n=>Number.isSafeInteger(n)&&n>=0&&n<=Date.now()?n:0;
const validID=id=>typeof id==='string'&&/^\d{1,20}$/.test(id);
const SOURCE_KEYS=['legacy','v2','legacyNames','v2Names','ownIndex','ownCatalog'];
const ERROR_CODES=new Set(['network','offline','connection','blocked','transport','proxy','dns','tls','timeout','redirect','too-large','invalid-catalog','catalog-loading','not-mp3','not-listed','external-disabled','disabled','busy','revoked','invalid-request','storage','unavailable']);
const fail=code=>Object.assign(Error(code),{code});
const safeCode=value=>typeof value==='string'&&(ERROR_CODES.has(value)||/^http-[1-5][0-9]{2}$/.test(value))?value:'network';
function codeOf(error){
  if(error?.name==='AbortError')return 'timeout';
  // Electron's redirect:error emits an Error, not the redirect event; network
  // exceptions may contain proxy/DNS/TLS codes. Return labels, never raw messages.
  const value=[error?.code,error?.cause?.code,error?.message].filter(x=>typeof x==='string').join(' ').slice(0,512);
  if(/ERR_(?:PROXY|TUNNEL_CONNECTION|NO_SUPPORTED_PROXIES)|PROXY_AUTH/i.test(value))return 'proxy';
  if(/ERR_NAME_NOT_RESOLVED|ERR_NAME_RESOLUTION_FAILED|ENOTFOUND|EAI_AGAIN/i.test(value))return 'dns';
  if(/ERR_(?:CERT|SSL)|CERT_(?:HAS_EXPIRED|NOT_YET_VALID|SIGNATURE_FAILURE)|SELF_SIGNED_CERT/i.test(value))return 'tls';
  if(/ERR_(?:CONNECTION_)?TIMED_OUT|ETIMEDOUT/i.test(value))return 'timeout';
  if(/attempted to redirect|redirect count exceeded|unexpected redirect|ERR_TOO_MANY_REDIRECTS/i.test(value))return 'redirect';
  if(/ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|ENETUNREACH/i.test(value))return 'offline';
  if(/ERR_BLOCKED_BY|ERR_ACCESS_DENIED|EACCES/i.test(value))return 'blocked';
  if(/ERR_CONNECTION_(?:RESET|REFUSED|CLOSED|ABORTED|FAILED)|ERR_ADDRESS_UNREACHABLE|ECONNRESET|ECONNREFUSED/i.test(value))return 'connection';
  return safeCode(error?.code);
}
function explain(code){return ({network:'Сетевая ошибка (GitHub; возможны CORS/CSP)',offline:'Нет сетевого подключения',connection:'Соединение с GitHub прервано',blocked:'Сетевой доступ отклонён',transport:'Транспорт Electron недоступен',proxy:'Ошибка системного прокси',dns:'Не удалось определить адрес GitHub',tls:'Ошибка защищённого соединения с GitHub',timeout:'Источник не ответил вовремя',redirect:'Перенаправление источника отклонено','too-large':'Файл слишком большой','invalid-catalog':'Неверный формат каталога','catalog-loading':'Каталог ещё загружается. Повторите после загрузки.', 'not-mp3':'Источник не содержит MP3','not-listed':'ID отсутствует в разрешённых каталогах','external-disabled':'Сторонние источники не разрешены',disabled:'Выключено',busy:'Источник занят',revoked:'Запись больше недоступна','invalid-request':'Недопустимый запрос',storage:'Не удалось сохранить настройки',unavailable:'Служба недоступна'})[code]||(/^http-[1-5][0-9]{2}$/.test(code)?'Источник вернул HTTP '+code.slice(5):'Источник недоступен')}
const countOf=value=>value instanceof Map?value.size:value?.parsed instanceof Map?value.parsed.size:value?.parsed?.count||0;
function sourceSnapshot(value,previous,error=null,checkedAt=Date.now()){
  const count=countOf(value),updatedAt=error?stamp(previous?.updatedAt)||stamp(value?.updated):checkedAt;
  return {state:error?(updatedAt?'cached':'failed'):'fresh',count,checkedAt,updatedAt,code:error?codeOf(error):''};
}
function idleSources(){return Object.fromEntries(SOURCE_KEYS.map(key=>[key,{state:'idle',count:0,checkedAt:0,updatedAt:0,code:''}]))}
function normalize(key,value){
  if(key==='enabled'||key==='stageParticles'||key==='allowExternalSources')return value===true;
  if(key==='themeEnabled')return typeof value==='boolean'?value:DEFAULTS.themeEnabled;
  if(key==='stageMode')return ['cover','pulse','orbit'].includes(value)?value:DEFAULTS.stageMode;
  if(key==='stageIntensity'){
    const n=typeof value==='number'||typeof value==='string'&&value.length<=16&&value.trim()!==''?Number(value):NaN;
    return Number.isFinite(n)?Math.max(0,Math.min(100,Math.round(n))):DEFAULTS.stageIntensity;
  }
}
function readSaved(){
  try {const raw=getStorage().getItem(storageKey);if(typeof raw==='string'&&raw.length<=4096){const prefs=JSON.parse(raw);if(obj(prefs))return {prefs}}}catch{}
  return {};
}
function externalRecords(map){
  const valid=new Map([...map].filter(([id])=>validID(id)).slice(0,30000));
  return new Map([...C.mergeCatalog(valid,new Map())].filter(([,r])=>!ownAudioUrl(r.url)));
}
function assemble({legacy=new Map(),v2=new Map(),legacyNames=new Map(),v2Names=new Map(),ownIndex=null,ownCatalog=null,ownState='unavailable',updated=0,partial=true,error='',sourceStatus=idleSources()}){
  const entries=ownCatalog?.parsed||new Map();
  const names=new Map(legacyNames);for(const [id,n] of v2Names){const old=names.get(id)||{};names.set(id,{title:n.title||old.title||'',artists:n.artists||old.artists||''})}
  const index=C.mergeCatalog(legacy,v2,names,EXTRAS);
  return {legacy,v2,legacyNames,v2Names,ownIndex,ownCatalog,ownState,updated,partial,error,entries,index,sourceStatus};
}
  const saved=readSaved(),prefs={...DEFAULTS};
  for(const key of Object.keys(DEFAULTS))if(obj(saved.prefs)&&has(saved.prefs,key))prefs[key]=normalize(key,saved.prefs[key]);
  let cache=null,task=null,attempted=0,revision=0,generation=0,storageState='idle';
  const seed=null;let seedPending=false;
  let lastAudio={state:'idle',code:'',origin:'',checkedAt:0};
  const inflight=new Map(),listeners=new Set();
  function emit(changes){for(const listener of listeners){try{listener(changes,'local')}catch{}}}
  function onChanged(listener){if(typeof listener!=='function')throw Error('Listener required');listeners.add(listener);return ()=>listeners.delete(listener)}
  async function save(){
    // Only preferences persist here. Catalog cache is memory-only, never touches the host's data.
    try{getStorage().setItem(storageKey,JSON.stringify(prefs));storageState='ok'}catch{storageState='failed'}
  }
  async function get(keys){
    const requested=keys===null||keys===undefined?Object.keys(DEFAULTS):typeof keys==='string'?[keys]:Array.isArray(keys)?keys.slice(0,64):[];
    return Object.fromEntries(requested.filter(k=>typeof k==='string'&&known(k)).map(k=>[k,prefs[k]]));
  }
  async function set(value){
    if(!obj(value))throw Error('Некорректные настройки');
    const changes={};
    for(const key of Object.keys(DEFAULTS))if(has(value,key)){
      const v=normalize(key,value[key]);if(prefs[key]!==v){changes[key]={oldValue:prefs[key],newValue:v};prefs[key]=v}
    }
    if(!Object.keys(changes).length)return;
    if(changes.enabled||changes.allowExternalSources)generation++;
    if(changes.allowExternalSources)changes.catalog={oldValue:revision,newValue:++revision};
    emit(changes);
    await save();
  }
  async function bounded(url,limit,timeout,cacheMode='default'){
    if(!(SOURCES.has(url)||C.audioUrl(url))||C.allowedUrl(url)!==url)throw fail('invalid-request');
    const ctrl=new AbortController();let timer;
    const expiry=new Promise((_,reject)=>{timer=setTimeout(()=>{ctrl.abort();reject(fail('timeout'))},timeout)});
    const work=(async()=>{
      const response=await fetchImpl(url,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:cacheMode});
      const cancel=()=>{try{Promise.resolve(response?.body?.cancel()).catch(()=>{})}catch{};ctrl.abort()};
      if(ctrl.signal.aborted){cancel();throw fail('timeout')}
      if(response.redirected||response.url!==url){cancel();throw fail('redirect')}
      if(!response.ok){cancel();throw fail(safeCode('http-'+response.status))}
      if(!response.body)throw fail('network');
      if(Number(response.headers.get('content-length'))>limit){cancel();throw fail('too-large')}
      const reader=response.body.getReader(),chunks=[];let total=0;
      try{
        for(;;){const {done,value}=await reader.read();if(ctrl.signal.aborted)throw fail('timeout');if(done)break;total+=value.byteLength;
          if(total>limit){void reader.cancel().catch(()=>{});ctrl.abort();throw fail('too-large')}
          chunks.push(value)}
      }finally{reader.releaseLock()}
      const out=new Uint8Array(total);let offset=0;for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.byteLength}return out;
    })();
    try{return await Promise.race([work,expiry])}finally{clearTimeout(timer)}
  }
  async function text(url){return new TextDecoder().decode(await bounded(url,MAX_CATALOG,8000,'no-cache'))}
  async function json(url){const body=await text(url);try{return JSON.parse(body)}catch{throw fail('invalid-catalog')}}
  async function source(url,parse){
    const raw=await json(url);let declared=0;
    if(parse===C.catalog){if(!obj(raw?.tracks))throw fail('invalid-catalog');declared=Object.keys(raw.tracks).length}
    else{if(!Array.isArray(raw?.sources)||raw.sources.some(src=>!obj(src)||has(src,'tracksStorages')&&!Array.isArray(src.tracksStorages)))throw fail('invalid-catalog');
      for(const src of raw.sources)for(const storage of src.tracksStorages||[]){if(!obj(storage)||has(storage,'trackIds')&&!Array.isArray(storage.trackIds)||has(storage,'tracks')&&!obj(storage.tracks))throw fail('invalid-catalog');declared+=(Array.isArray(storage.trackIds)?storage.trackIds.length:0)+(obj(storage.tracks)?Object.keys(storage.tracks).length:0)}}
    const entries=externalRecords(parse(raw));if(declared&&!entries.size)throw fail('invalid-catalog');return entries;
  }
  async function names(url){const map=C.markdownNames(await text(url));if(!map.size)throw fail('invalid-catalog');return map}
  async function projectSource(file,parse){const raw=await json(OWN+file);try{return {raw,parsed:parse(raw),updated:Date.now()}}catch{throw fail('invalid-catalog')}}
  async function load(force=false,allowStale=false){
    if(task)return allowStale&&cache?cache:task;
    if(!force&&!seedPending&&cache&&Date.now()-cache.updated<(cache.partial?PARTIAL_TTL:TTL))return cache;
    if(!force&&Date.now()-attempted<RETRY)return cache||assemble({error:'Повторная попытка через минуту'});
    attempted=Date.now();seedPending=false;
    task=(async()=>{
      const [old,extended,oldNames,newNames,ownIndexResult,ownCatalogResult]=await Promise.allSettled([
        source(LEGACY+'list.json',C.catalog),source(V2+'list_v2.json',C.v2Catalog),names(LEGACY+'README.md'),names(V2+'README.md'),projectSource('index.json',C.projectIndex),projectSource('catalog.json',C.projectCatalog)
      ]);
      const bundled=new Set();
      const choose=(key,result,oldValue,fallback=new Map())=>{
        if(result.status==='fulfilled')return result.value;
        // A successful network list (even empty) has priority over the seed.
        // Never reintroduce removed records by unioning seed into live data.
        if(seed?.[key]!=null&&!cache?.sourceStatus?.[key]?.updatedAt){bundled.add(key);return seed[key]}
        return oldValue||fallback;
      };
      const legacy=choose('legacy',old,cache?.legacy),v2=choose('v2',extended,cache?.v2),legacyNames=choose('legacyNames',oldNames,cache?.legacyNames),v2Names=choose('v2Names',newNames,cache?.v2Names);
      const ownIndex=choose('ownIndex',ownIndexResult,cache?.ownIndex,null),ownCatalog=choose('ownCatalog',ownCatalogResult,cache?.ownCatalog,null);
      const ownSuccess=Number(ownIndexResult.status==='fulfilled')+Number(ownCatalogResult.status==='fulfilled');
      const ownState=ownSuccess===2?'ready':ownSuccess===1?'partial':bundled.has('ownIndex')&&!ownCatalog?'bundled':ownIndex||ownCatalog?'cached':'unavailable';
      const all=[old,extended,oldNames,newNames,ownIndexResult,ownCatalogResult];
      const partial=all.some(x=>x.status==='rejected');
      const checkedAt=Date.now();
      const values=[legacy,v2,legacyNames,v2Names,ownIndex,ownCatalog];
      const sourceStatus=Object.fromEntries(SOURCE_KEYS.map((key,i)=>[key,bundled.has(key)?
        {state:'bundled',count:countOf(values[i]),checkedAt,updatedAt:0,code:codeOf(all[i].reason||fail('network'))}:
        sourceSnapshot(values[i],cache?.sourceStatus?.[key],all[i].status==='rejected'?all[i].reason||fail('network'):null,checkedAt)]));
      const updated=[old,extended,ownIndexResult,ownCatalogResult].some(x=>x.status==='fulfilled')?checkedAt:cache?.updated||0;
      const error=bundled.size?'Сеть недоступна для части источников; используется встроенный индекс, аудио требует сети':ownState==='unavailable'?'Браузер не смог загрузить каталог (сеть, CORS или CSP). Оформление остаётся доступным.':ownState==='cached'?'Браузер не смог обновить каталог; используется кэш текущей сессии.':ownState==='partial'?'База обновлена частично; сеть, CORS или CSP могут блокировать часть источников.':partial?'Некоторые источники индекса недоступны':'';
      const next=assemble({legacy,v2,legacyNames,v2Names,ownIndex,ownCatalog,ownState,updated,partial,error,sourceStatus});
      // Metadata/status refresh is not automatically a playback revision.
      // Compare eligible IDs and their ordered candidates, including fallbacks.
      // Only a changed mapping invalidates the renderer's in-flight audio/blobs.
      const mappingChanged=!sameAudioMapping(cache,next);
      cache=next;
      if(mappingChanged)emit({catalog:{oldValue:revision,newValue:++revision}});
      try{await save()}catch{}
      emit({catalogState:{newValue:checkedAt}});
      return cache;
    })().finally(()=>task=null);if(allowStale&&cache){void task.catch(()=>{});return cache}return task;
  }
  function effectiveEntries(cat){
    if(!cat)return new Map();
    if(!prefs.allowExternalSources)return cat.entries;
    return new Map([...cat.index,...cat.entries]);
  }
  function audioCandidates(cat,id){
    const own=cat?.entries.get(id)?.url;
    const external=prefs.allowExternalSources?[cat?.v2.get(id)?.url,cat?.legacy.get(id)?.url,EXTRAS.get(id)?.url]:[];
    // A validated V2 storage alias is explicit in the manifest; no fuzzy title/artist match.
    return [...new Set([own,...external])].filter(url=>url&&C.audioUrl(url));
  }
  function sameAudioMapping(a,b){
    const old=effectiveEntries(a),next=effectiveEntries(b);
    if(old.size!==next.size)return false;
    for(const id of old.keys()){
      if(!next.has(id))return false;
      const x=audioCandidates(a,id),y=audioCandidates(b,id);
      if(x.length!==y.length||x.some((url,i)=>url!==y[i]))return false;
    }
    return true;
  }
  function availability(cat,records){
    if(!prefs.enabled)return {availabilityCode:'disabled',availabilityText:'Антицензура выключена'};
    if(records.length)return {availabilityCode:'candidates',availabilityText:'Есть кандидаты для восстановления; воспроизведение не гарантировано'};
    if(!prefs.allowExternalSources)return {availabilityCode:'external-disabled',availabilityText:'Антицензура: нет доступных аудиозаписей; внешние источники выключены'};
    if(!cat||cat.ownState==='unavailable')return {availabilityCode:'unavailable',availabilityText:'Нет доступных аудиозаписей; каталог недоступен'};
    return {availabilityCode:'empty',availabilityText:'Нет доступных аудиозаписей в каталоге'};
  }
  async function summary(force=false){
    const cat=prefs.enabled||force?await load(force):cache;
    const records=[...effectiveEntries(cat).values()];
    const syntheticIds=records.filter(r=>r.synthetic).map(r=>r.id);
    const index=cat?.ownIndex?.parsed,approved=cat?.ownCatalog?.parsed;
    const indexedIds=new Set([...(cat?.index||EXTRAS).keys(),...(index?.ids||[]),...(approved?.keys()||[])]);
    const indexedNamed=new Set([...(cat?.index||EXTRAS),...(approved||[])].filter(([,r])=>r.title).map(([id])=>id));
    const externalCandidateCount=prefs.allowExternalSources?records.filter(r=>!approved?.has(r.id)).length:0;
    const seedUsed=!!cat&&Object.values(cat.sourceStatus).some(value=>value.state==='bundled');
    const bundledIDs=new Set(),otherIDs=new Set(EXTRAS.keys());
    for(const key of ['legacy','v2'])for(const id of cat?.[key]?.keys()||[])(cat.sourceStatus[key].state==='bundled'?bundledIDs:otherIDs).add(id);
    const seedCandidateCount=prefs.allowExternalSources?records.filter(r=>!approved?.has(r.id)&&bundledIDs.has(r.id)&&!otherIDs.has(r.id)).length:0;
    return {ok:true,enabled:prefs.enabled,...availability(cat,records),seedUsed,seedCandidateCount,seedGeneratedAt:seedUsed?seed?.generatedAt||0:0,count:records.length,named:records.filter(r=>r.title).length,restored:syntheticIds.length,updated:cat?.updated||0,error:cat?.error||'',
      ids:prefs.enabled?records.map(r=>r.id):[],syntheticIds:prefs.enabled?syntheticIds:[],indexedCount:indexedIds.size,indexedNamed:indexedNamed.size,
      externalAllowed:prefs.allowExternalSources,externalCount:(cat?.index||EXTRAS).size,externalPlayableCount:externalCandidateCount,externalCandidateCount,candidateCount:records.length,verifiedCount:approved?.size||0,
      sourceStatus:cat?.sourceStatus||idleSources(),lastAudio,networkMode,storageState,
      ownIndexCount:index?.count||0,ownAudioCount:approved?.size||0,ownMatchedCount:index?records.reduce((n,r)=>n+Number(index.ids.has(r.id)),0):0,
      ownVersion:index?.version||cat?.ownCatalog?.raw?.version||'',ownUpdated:cat?.ownIndex?.updated||0,ownState:cat?.ownState||'unavailable'};
  }
  async function search(query){
    if(!prefs.enabled)return {ok:true,enabled:false,results:[],total:0};
    const cat=await load(false,true);if(!prefs.enabled)return {ok:true,enabled:false,results:[],total:0};
    const matches=C.searchIndex([...effectiveEntries(cat).values()],query);
    return {ok:true,enabled:true,total:matches.length,results:matches.slice(0,40).map(({id,title,artists,synthetic,durationMs})=>({id,title,artists,synthetic,durationMs,source:cat.entries.has(id)?'verified':'external'}))};
  }
  function reportAudio(state,code='',origin=''){
    lastAudio={state,code,origin,checkedAt:Date.now()};
    return {ok:false,code,error:explain(code)};
  }
  async function audio(id){
    if(!prefs.enabled)return reportAudio('failed','disabled');
    const deadline=performance.now()+6500,gen=generation;
    let cat;
    if(cache){cat=await load(false,true)}else{
      // The player receives IDs only after catalogue loading. If a separate
      // request arrives sooner, do not spend its entire 7.5-second IPC budget
      // on metadata; start bounded catalogue loading and let it retry.
      let timer;
      try{cat=await Promise.race([load(false,true),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1000)})])}
      finally{clearTimeout(timer)}
    }
    if(!prefs.enabled||gen!==generation)return reportAudio('failed','disabled');
    if(!cat)return reportAudio('failed','catalog-loading');
    const candidates=audioCandidates(cat,id);
    if(!candidates.length)return reportAudio('failed',!prefs.allowExternalSources&&cat?.index.has(id)?'external-disabled':'not-listed');
    const requestKey=gen+':'+revision+':'+id;
    if(inflight.has(requestKey))return inflight.get(requestKey);
    if(inflight.size>=2)return reportAudio('failed','busy');
    const work=(async()=>{
      let code='timeout',origin='';
      for(const [i,url] of candidates.entries()){
        origin=ownAudioUrl(url)?'verified':url.startsWith(LEGACY)||url.startsWith('https://raw.githubusercontent.com/Hazzz895/FckCensorData/')?'legacy':url.includes('/fcensor-data/')?'v2':'supplemental';
        // Consent, exact map ID and catalogue membership are checked before/after each request.
        if(!prefs.enabled||gen!==generation)return reportAudio('failed','revoked',origin);
        if(!audioCandidates(cache,id).includes(url))continue;
        let remaining=Math.min(6500,deadline-performance.now());if(remaining<=0)break;
        if(i<candidates.length-1)remaining=Math.max(1,Math.min(3000,remaining-1000*(candidates.length-i-1)));
        try{
          const bytes=await bounded(url,MAX_AUDIO,remaining);if(bytes.length<128||!C.audioType(bytes))throw fail('not-mp3');
          if(!prefs.enabled||gen!==generation||!audioCandidates(cache,id).includes(url))return reportAudio('failed','revoked',origin);
          lastAudio={state:'ok',code:'',origin,checkedAt:Date.now()};
          return {ok:true,base64:encodeAudio(bytes),mime:'audio/mpeg'};
        }catch(error){code=codeOf(error)}
      }
      return reportAudio('failed',code,origin);
    })().finally(()=>inflight.delete(requestKey));inflight.set(requestKey,work);return work;
  }
  async function sendMessage(msg){
    const bad={ok:false,code:'invalid-request',error:'Недопустимый запрос'};
    if(!obj(msg)||!has(msg,'type')||typeof msg.type!=='string')return bad;
    const fields=(...expected)=>Object.keys(msg).length===expected.length&&expected.every(k=>has(msg,k));
    try{
      if(['catalog','status','refresh'].includes(msg.type)&&fields('type'))return await summary(msg.type==='refresh');
      if(msg.type==='toggle'&&fields('type','enabled')&&typeof msg.enabled==='boolean'){await set({enabled:msg.enabled});return await summary()}
      if(msg.type==='search'&&fields('type','query')&&typeof msg.query==='string'&&msg.query.length<=320)return await search(msg.query);
      if(msg.type==='audio'&&fields('type','id')&&validID(msg.id))return await audio(msg.id);
      return bad;
    }catch(error){const code=codeOf(error);return {ok:false,code,error:explain(code)}}
  }
  return Object.freeze({sendMessage,get,set,onChanged});
}
const addonService=createBrowserService(core,supplemental);
(()=>{
"use strict";
function isMusicLocation(location){
  try{
    const u=new URL(location.href);
    if(u.username||u.password||u.port)return false;
    return (u.protocol==='music-application:'&&u.hostname==='desktop')||
      (u.protocol==='https:'&&/^music\.yandex\.(ru|com|by|kz|uz)$/.test(u.hostname));
  }catch{return false}
}
function canBridge(location){
  if(!isMusicLocation(location))return false;
  try{
    const u=new URL(location.href), expected=u.protocol+'//'+u.hostname;
    // Electron registers the desktop scheme as standard/secure. If a target
    // release instead serializes the origin as null, fail closed. No '*'.
    return typeof location.origin==='string'&&location.origin===expected;
  }catch{return false}
}
function sameMusicOrigin(u,location){
  try{
    const own=new URL(location.href);
    return isMusicLocation(location)&&!u.username&&!u.password&&!u.port&&
      u.protocol===own.protocol&&u.hostname===own.hostname;
  }catch{return false}
}
if(!canBridge(location)||window.__fkBrowserInstalled)return;
const module=undefined;
function trackIdFromNativeUrl(value,location){
  try{
    if(typeof value!=='string'||value.length>2048)return '';
    const u=new URL(value,location.href);
    if(!sameMusicOrigin(u,location))return '';
    const direct=/^\/(?:album\/\d+\/)?track\/(\d{1,20})\/?$/.exec(u.pathname)?.[1]||'';
    const query=u.searchParams.getAll('trackId');
    if(query.length>1||query.length===1&&!/^\d{1,20}$/.test(query[0]))return '';
    if(direct)return query.length&&query[0]!==direct?'':direct;
    // The exported desktop renderer links a current track to its album with
    // ?trackId=. Never infer an ID from arbitrary page links or search params.
    if(!/^\/album\/\d+\/?$/.test(u.pathname))return '';
    return query[0]||'';
  }catch{return ''}
}
function readDesktopTrackIdentity(doc,location,metadataTitle){
  const normalize=value=>typeof value==='string'?value.normalize('NFKC').toLocaleLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim():'';
  const title=normalize(metadataTitle);
  if(!title)return null;
  try{
    const url=new URL(location.href);
    if(url.protocol!=='music-application:'||url.hostname!=='desktop'||url.port||url.username||url.password)return null;
    const identities=new Set();
    const nodes=doc.querySelectorAll('[data-test-id="VIBE_PLAYERBAR"], [data-test-id="PLAYERBAR_DESKTOP"], section[class*="PlayerBarDesktop"], [data-test-id="NEXT_TRACK_BUTTON"]');
    // Read only the current entity ID/title of a visible playback model. No
    // controller commands, API client, credentials, or other model data.
    let count=0;for(const node of nodes){
      if(count++>=12)break;
      if(node.hidden||node.isConnected===false||node.getAttribute?.('aria-hidden')==='true'||node.getClientRects&&!node.getClientRects().length)continue;
      const key=Object.keys(node).find(k=>k.startsWith('__reactFiber'));
      for(let f=key&&node[key],n=0;f&&n<220;f=f.return,n++){
        const root=f.memoizedProps?.value;
        if(!root||root.isRootModel!==true)continue;
        const meta=root.sonataState?.entityMeta;
        const id=typeof meta?.id==='string'||typeof meta?.id==='number'&&Number.isSafeInteger(meta.id)?String(meta.id):'';
        if(/^\d{1,20}$/.test(id)&&normalize(meta?.title)===title)identities.add(id);
      }
    }
    return identities.size===1?{id:identities.values().next().value,title}:null;
  }catch{return null}
}

;
/* Yandex-Music-UnCensored core — pure, dependency-free utilities. */
(function(root,factory){const v=factory();if(typeof module==='object'&&module.exports)module.exports=v;else Object.defineProperty(root,'FKBrowserCore',{value:v,configurable:true});})(globalThis,()=>{
  'use strict';
  const HOSTS=new Set(['raw.githubusercontent.com']);
  const ROOT=/^\/(?:Hazzz895\/FckCensorData|fcensor-data\/FkCensorData(?:_0[1-9]|_[1-9][0-9])?)\//;
  const AUDIO=/^\/(?:Hazzz895\/FckCensorData|fcensor-data\/FkCensorData_(?:0[1-9]|[1-9][0-9]))\/(?:refs\/heads\/)?main\/tracks\/\d{1,20}$/;
  const EXTRA_AUDIO=/^\/(?:seuyh\/FckCensorDataAdditional|kotzillac\/FckCensorData|d1343243423234\/FckCensorData|S4YN3X\/FkCensorData|artikl95-source\/FckCensorData)\/(?:refs\/heads\/)?main\/tracks\/\d{1,20}$/;
  const PROJECT_BASE='https://raw.githubusercontent.com/Mag1c3R/Yandex-Music-UnCensored-Data/refs/heads/main/';
  const PROJECT_FILES=/^(?:index\.json|catalog\.json|tracks\/[0-9]{1,20}(?:\.mp3)?)$/;
  const PROJECT_AUDIO=/^tracks\/[0-9]{1,20}(?:\.mp3)?$/;
  const synthetic=id=>/^6000000\d{8}$/.test(String(id));
  const id=v=>/^(\d{1,20})(?::\d{1,20})?$/.exec(String(v??''))?.[1]||'';
  function projectUrl(value,pattern=PROJECT_FILES){
    // The own repository must use a literal, canonical URL, not a normalized alias.
    try{return typeof value==='string'&&value.startsWith(PROJECT_BASE)&&new URL(value).href===value&&pattern.test(value.slice(PROJECT_BASE.length))}catch{return false}
  }
  function allowedUrl(value){try{if(projectUrl(value))return value;const u=new URL(value);return u.protocol==='https:'&&HOSTS.has(u.hostname)&&!u.username&&!u.password&&!u.port&&(ROOT.test(u.pathname)||EXTRA_AUDIO.test(u.pathname))?u.href:null}catch{return null}}
  function legacyAudioUrl(value){try{const u=allowedUrl(value);if(!u)return false;const p=new URL(u);return (AUDIO.test(p.pathname)||EXTRA_AUDIO.test(p.pathname))&&!p.search&&!p.hash}catch{return false}}
  function audioUrl(value){return projectUrl(value,PROJECT_AUDIO)||legacyAudioUrl(value)}
  function catalog(value){const map=new Map();const tracks=value?.tracks;if(!tracks||typeof tracks!=='object'||Array.isArray(tracks))return map;for(const [k,v] of Object.entries(tracks)){const key=id(k),url=allowedUrl(typeof v==='string'?v:v?.url);if(key&&url&&legacyAudioUrl(url)&&map.size<30000)map.set(key,url)}return map}
  function cleanText(v){return typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,320):''}
  function artists(v){return cleanText(Array.isArray(v)?v.map(x=>typeof x==='string'?x:x?.name).filter(Boolean).join(', '):v)}
  function duration(v){const n=Number(v);return Number.isFinite(n)&&n>0&&n<=24*60*60*1000?Math.round(n):0}
  function record(key,url,meta={},d){return {id:key,url,title:cleanText(meta.title),artists:artists(meta.artists),durationMs:duration(d??meta.durationMs),synthetic:synthetic(key)}}
  const PROJECT_SOURCES=new Map([
    ['legacy','https://github.com/Hazzz895/FckCensorData'],
    ['v2','https://github.com/fcensor-data/FkCensorData']
  ]);
  const PROJECT_RIGHTS=new Set(['artist_permission','rightsholder_permission','permissive_license','public_domain']);
  const MAX_TRACKS=30000;
  const numericId=v=>typeof v==='string'&&/^[0-9]{1,20}$/.test(v)&&v===v.trim();
  const version=v=>typeof v==='string'&&/^(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)$/.test(v)&&v===v.trim();
  const fields=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(v,k));
  const count=v=>Number.isSafeInteger(v)&&v>=0&&v<=MAX_TRACKS;
  const requireProject=(ok,message)=>{if(!ok)throw Error('Неверные данные проекта: '+message)};
  function projectIndex(value){
    requireProject(fields(value,['project','schemaVersion','version','counts','sources','tracks'])&&value.project==='Yandex-Music-UnCensored-Data'&&value.schemaVersion===1&&version(value.version),'формат индекса');
    requireProject(Array.isArray(value.tracks)&&value.tracks.length<=MAX_TRACKS,'число ID');
    requireProject(Array.isArray(value.sources)&&value.sources.length===PROJECT_SOURCES.size,'источники');
    const sources=new Map();
    for(const s of value.sources){
      requireProject(fields(s,['key','repository','count'])&&PROJECT_SOURCES.has(s.key)&&PROJECT_SOURCES.get(s.key)===s.repository&&!sources.has(s.key)&&count(s.count)&&s.count>0,'описание источника');
      sources.set(s.key,{declared:s.count,actual:0});
    }
    const ids=new Set();let localCount=0,overlap=0;
    for(const t of value.tracks){
      requireProject(fields(t,['id','kind','status','sources'])&&numericId(t.id)&&!ids.has(t.id)&&t.status==='pending_review','ID или статус');
      const local=synthetic(t.id);
      requireProject(t.kind===(local?'local_synthetic':'yandex_candidate'),'тип ID');
      requireProject(Array.isArray(t.sources)&&t.sources.length>=1&&t.sources.length<=sources.size&&new Set(t.sources).size===t.sources.length&&t.sources.every(s=>sources.has(s)),'источники ID');
      ids.add(t.id);if(local)localCount++;if(t.sources.length>1)overlap++;
      for(const s of t.sources)sources.get(s).actual++;
    }
    for(const s of sources.values())requireProject(s.declared===s.actual,'счётчик источника');
    const expected={unique:ids.size,overlap,local_synthetic:localCount,yandex_candidates:ids.size-localCount,unverified:ids.size};
    requireProject(fields(value.counts,Object.keys(expected))&&Object.entries(expected).every(([k,n])=>value.counts[k]===n),'счётчик индекса');
    return {version:value.version,ids,count:ids.size,localCount};
  }
  const metadataText=v=>typeof v==='string'&&v.length>0&&v.length<=320&&v===v.trim()&&!/[\u0000-\u001f\u007f]/.test(v);
  function evidenceUrl(value){
    try{
      if(typeof value!=='string'||value.length>2048||/[^\x21-\x7e]|\\/.test(value)||/[?#]/.test(value))return false;
      const authority=/^https:\/\/([^/]+)/i.exec(value)?.[1];
      if(!authority||/[:@]/.test(authority))return false;
      const u=new URL(value);
      const hostname=u.hostname.replace(/\.$/,'');
      return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$/.test(hostname)&&! /\.(?:local|internal|localhost|test|invalid)$/.test(hostname);
    }catch{return false}
  }
  function verifiedDate(v){
    if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v!==v.trim()||v.startsWith('0000'))return false;
    const d=new Date(v+'T00:00:00.000Z');
    return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v&&v<=new Date().toISOString().slice(0,10);
  }
  function projectCatalog(value){
    requireProject(fields(value,['schemaVersion','version','count','tracks'])&&value.schemaVersion===1&&version(value.version)&&count(value.count)&&Array.isArray(value.tracks)&&value.tracks.length===value.count,'формат каталога');
    const out=new Map();
    for(const t of value.tracks){
      requireProject(fields(t,['id','title','artists','durationMs','status','url','provenance'])&&numericId(t.id)&&!out.has(t.id)&&t.status==='verified','непроверенный или повторный ID');
      requireProject(metadataText(t.title)&&metadataText(t.artists)&&Number.isSafeInteger(t.durationMs)&&t.durationMs>0&&t.durationMs<=86400000,'метаданные');
      requireProject(projectUrl(t.url,PROJECT_AUDIO)&&(t.url===PROJECT_BASE+'tracks/'+t.id||t.url===PROJECT_BASE+'tracks/'+t.id+'.mp3'),'источник аудио');
      const p=t.provenance;
      requireProject(fields(p,['basis','evidenceUrl','verifiedAt'])&&PROJECT_RIGHTS.has(p.basis)&&evidenceUrl(p.evidenceUrl)&&verifiedDate(p.verifiedAt),'подтверждение прав');
      out.set(t.id,record(t.id,t.url,t));
    }
    return out;
  }
  function supplementalCatalog(list){
    const map=new Map();
    if(!Array.isArray(list))return map;
    for(const entry of list.slice(0,30000)){
      const key=String(entry?.id??'');
      if(!/^\d{1,20}$/.test(key)||typeof entry?.repo!=='string'||!/^[-A-Za-z0-9_]+\/[-A-Za-z0-9_]+$/.test(entry.repo))continue;
      const url='https://raw.githubusercontent.com/'+entry.repo+'/refs/heads/main/tracks/'+key;
      if(!EXTRA_AUDIO.test(new URL(url).pathname)||!audioUrl(url)||map.has(key))continue;
      map.set(key,record(key,allowedUrl(url),entry));
    }
    return map;
  }
  function v2Catalog(value){
    const map=new Map();
    if(!Array.isArray(value?.sources))return map;
    for(const src of value.sources.slice(0,200)){
      if(!src||!Array.isArray(src.tracksStorages))continue;
      const meta=src.tracks&&typeof src.tracks==='object'?src.tracks:{};
      function add(rawId,rawTarget,store,ms){
        const k=id(rawId),target=id(rawTarget);if(!k||!target||map.size>=30000&&!map.has(k))return;
        if(typeof store.urlTemplate!=='string'||(store.urlTemplate.match(/%%/g)||[]).length!==1)return;
        let url=store.urlTemplate.replace('%%',target);if(!/^https:\/\//.test(url))url='https://'+url;
        if(!legacyAudioUrl(url))return;
        const old=map.get(k), own=record(k,allowedUrl(url),meta[k]||{},ms);
        map.set(k,{...own,title:own.title||old?.title||'',artists:own.artists||old?.artists||'',durationMs:own.durationMs||old?.durationMs||0});
      }
      for(const store of src.tracksStorages.slice(0,512)){
        if(!store||typeof store!=='object')continue;
        if(Array.isArray(store.trackIds))for(const item of store.trackIds){const key=typeof item==='object'&&item?item.id:item;add(key,key,store,item?.durationMs)}
        if(store.tracks&&typeof store.tracks==='object'&&!Array.isArray(store.tracks))for(const [k,v] of Object.entries(store.tracks)){const target=typeof v==='object'&&v?v.id:v;add(k,target,store,v?.durationMs)}
      }
    }
    return map;
  }
  function decodedText(v){return cleanText(v.replace(/\\([\\[\]()*_|`])/g,'$1').replace(/&(?:amp|lt|gt|quot|apos|#39);/g,x=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'"})[x]))}
  function markdownNames(body){
    const map=new Map();if(typeof body!=='string')return map;
    for(const line of body.split('\n')){
      if(!line.startsWith('|'))continue;
      const track=/\[([^\n]*?)\]\(https:\/\/music\.yandex\.ru\/track\/(\d{1,20})\)/.exec(line);
      if(!track)continue;
      // Track link is confined to its own table cell; image markdown is not a title.
      const title=decodedText(track[1].split('|').at(-1).trim());
      const performers=[...line.slice(track.index+track[0].length).matchAll(/\[([^\n]*?)\]\(https:\/\/music\.yandex\.ru\/artist\/\d{1,20}\)/g)].map(x=>decodedText(x[1]));
      if(title)map.set(track[2],{title,artists:artists(performers)});
    }
    for(const row of body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
      const track=/<a\s+href="https:\/\/music\.yandex\.ru\/track\/(\d{1,20})"[^>]*>([^<]+)<\/a>/i.exec(row[1]);if(!track)continue;
      const performers=[...row[1].matchAll(/<a\s+href="https:\/\/music\.yandex\.ru\/artist\/\d{1,20}"[^>]*>([^<]+)<\/a>/gi)].map(x=>decodedText(x[1]));
      const title=decodedText(track[2]);if(title&&!map.has(track[1]))map.set(track[1],{title,artists:artists(performers)});
    }
    return map;
  }
  function mergeCatalog(legacy,v2,names=new Map(),extras=new Map()){
    const out=new Map();
    for(const [key,value] of legacy){const data=typeof value==='string'?{url:value}:value;if(!audioUrl(data?.url))continue;out.set(key,record(key,allowedUrl(data.url),data))}
    for(const [key,value] of v2){if(!audioUrl(value?.url))continue;const prev=out.get(key)||{};out.set(key,record(key,allowedUrl(value.url),{title:value.title||prev.title,artists:value.artists||prev.artists,durationMs:value.durationMs||prev.durationMs}))}
    for(const [key,value] of extras){if(!out.has(key)&&audioUrl(value?.url))out.set(key,record(key,allowedUrl(value.url),value))}
    for(const [key,value] of out){const n=names.get(key)||extras.get(key);if(n)out.set(key,{...value,title:value.title||cleanText(n.title),artists:value.artists||artists(n.artists)})}
    return out;
  }
  function searchNorm(v){return String(v??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim().slice(0,320)}
  function searchIndex(records,query){
    const q=searchNorm(query), terms=q.split(' ').filter(Boolean);
    return records.map(r=>{
      if(!q)return r.synthetic&&r.title?{r,score:1}:null;
      if(r.id===q)return {r,score:10000};
      const title=searchNorm(r.title),artist=searchNorm(r.artists),full=title+' '+artist;
      if(!terms.every(t=>full.includes(t)))return null;
      const score=(title===q?1000:title.startsWith(q)?300:title.includes(q)?100:0)+(artist===q?180:artist.includes(q)?70:0)+terms.reduce((s,t)=>s+(title.includes(t)?10:0),0)+(r.synthetic?4:0);
      return r.title?{r,score}:null;
    }).filter(Boolean).sort((a,b)=>b.score-a.score||a.r.title.localeCompare(b.r.title,'ru')||a.r.id.localeCompare(b.r.id)).map(x=>x.r);
  }
  function audioType(b){if(!b||b.length<3)return '';return (b[0]===73&&b[1]===68&&b[2]===51)||(b[0]===255&&(b[1]&224)===224&&(b[1]&6)!==0)?'audio/mpeg':''}
  function infoField(o){return o&&typeof o==='object'&&!o.error?['fileInfo','downloadInfo'].find(k=>o[k]&&typeof o[k]==='object'):undefined}
  function batchField(o){return o&&typeof o==='object'&&!o.error?['fileInfos','downloadInfos'].find(k=>Array.isArray(o[k])):undefined}
  function isPlayable(o,key){return !!(o&&typeof o==='object'&&!o.error&&(!o.trackId||id(o.trackId)===id(key))&&(typeof o.url==='string'&&o.url||Array.isArray(o.urls)&&o.urls.some(u=>typeof u==='string'&&u)))}
  function replacement(old,key,url){return {trackId:old.trackId??String(key),realId:old.realId??String(key),codec:'mp3',bitrate:320,transport:'raw',quality:old.quality||'hq',gain:false,urls:[url],url}}
  function replaceSingle(o,key,url){const k=infoField(o);return k&&id(key)&&typeof url==='string'&&url.startsWith('blob:')&&isPlayable(o[k],key)?{...o,[k]:replacement(o[k],key,url)}:o}
  function replaceBatch(o,map){const k=batchField(o);if(!k)return o;let changed=false;const result=o[k].map(entry=>{const key=id(entry?.trackId),url=map.get(key);if(!url||!String(url).startsWith('blob:')||!isPlayable(entry,key))return entry;changed=true;return replacement(entry,key,url)});return changed?{...o,[k]:result}:o}
  return Object.freeze({id,synthetic,allowedUrl,audioUrl,catalog,projectIndex,projectCatalog,supplementalCatalog,v2Catalog,markdownNames,mergeCatalog,searchIndex,audioType,infoField,batchField,isPlayable,replaceSingle,replaceBatch});
});

;

;
/* MAIN world: адаптер webpack-ресурса веб-плеера. Нативные ошибки не подавляются. */
(()=>{
  'use strict';
  const C=globalThis.FKBrowserCore;if(!C||window.__fkBrowserInstalled)return;
  Object.defineProperty(window,'__fkBrowserInstalled',{value:true});
  const channel='fk-browser-v1', origin=location.origin;
  let catalog=new Set(), synthetic=new Set(), enabled=false, generation=0, catalogRevision=null, seq=0, req=null, scans=0, hooked=0;
  const primary=new Map();
  const waiting=new Map(), pendingAudio=new Map(), blobs=new Map(), retiredUrls=new Set(), inspected=new WeakSet(), patched=new WeakSet();
  const LIFE=15*60*1000, MAX_BLOBS=4, HARD_BLOBS=8, BLOB_GRACE=4000;
  function post(type,data={}){window.postMessage({channel,side:'page',type,...data},origin)}
  function reset(){stopFallback();primary.clear();generation++;for(const x of waiting.values()){clearTimeout(x.timer);x.finish(null)}waiting.clear();pendingAudio.clear();
    for(const [id,x] of blobs){
      // A native media element may already be decoding a blob. Keep only that
      // URL alive for the current playback, never cache it by ID again.
      if(pinned(x.url))retiredUrls.add(x.url);else URL.revokeObjectURL(x.url);
      blobs.delete(id)
    }
  }
  function prune(protectedUrl=''){
    for(const url of retiredUrls)if(!pinned(url)){URL.revokeObjectURL(url);retiredUrls.delete(url)}
    for(const [id,x] of blobs){if(x.url!==protectedUrl&&Date.now()-x.time>LIFE&&!pinned(x.url)){URL.revokeObjectURL(x.url);blobs.delete(id)}}
    for(const [id,x] of blobs){if(blobs.size<=MAX_BLOBS)break;if(x.url!==protectedUrl&&Date.now()-x.time>BLOB_GRACE&&!pinned(x.url)){URL.revokeObjectURL(x.url);blobs.delete(id)}}
    for(const [id,x] of primary){if(Date.now()-x.time>LIFE&&!pinned(x.url))primary.delete(id)}
  }
  function isSynthetic(id){return synthetic.has(id)||/^6000000\d{8}$/.test(id)}
  function nativeId(id){return !!id&&catalog.has(id)&&!isSynthetic(id)}
  function rememberPrimary(id,url,kind){primary.set(id,{url,kind,time:Date.now(),active:trackInBar()?.id===id});while(primary.size>50)primary.delete(primary.keys().next().value)}
  window.addEventListener('message',e=>{
    const d=e.data;if(e.source!==window||e.origin!==origin||d?.channel!==channel)return;
    if(d.side==='page'&&d.type==='pause-native'){pauseNative();return}
    if(d.side!=='extension')return;
    if(d.type==='player-status-request'&&typeof d.token==='string'&&d.token.length<=80){
      post('player-status',{token:d.token,enabled,hooked,count:catalog.size,hasMedia,runtime:!!req,scans:Math.min(scans,100000)});return
    }
    if(d.type==='catalog'){
      const was=enabled;enabled=d.enabled===true;
      const next=new Set(Array.isArray(d.ids)?d.ids.filter(x=>typeof x==='string'&&/^\d{1,20}$/.test(x)).slice(0,30000):[]);
      synthetic=new Set(Array.isArray(d.syntheticIds)?d.syntheticIds.filter(x=>typeof x==='string'&&/^\d{1,20}$/.test(x)).slice(0,30000):[]);
      const nextRevision=Number.isSafeInteger(d.revision)?d.revision:catalogRevision;
      if(was&&!enabled||catalogRevision!==null&&nextRevision!==catalogRevision)reset();else {
        if(fallback&&!next.has(fallback.id))stopFallback();
        for(const [id,x] of blobs){if(!next.has(id)&&!pinned(x.url)){URL.revokeObjectURL(x.url);blobs.delete(id)}}
      }
      catalogRevision=nextRevision;catalog=next;if(fallback&&!nativeId(fallback.id))stopFallback();scheduleFallback(0);return
    }
    if(d.type==='audio'){
      const w=waiting.get(d.token);if(!w)return;waiting.delete(d.token);clearTimeout(w.timer);
      if(!enabled||w.gen!==generation||!catalog.has(w.id)||!d.ok||d.mime!=='audio/mpeg'||typeof d.base64!=='string'||d.base64.length>34*1024*1024){w.finish(null);return}
      try{const raw=atob(d.base64),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);if(!C.audioType(bytes)){w.finish(null);return}const url=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));blobs.set(w.id,{url,time:Date.now()});prune(url);w.finish(url)}catch{w.finish(null)}
    }
  });
  function replacement(id){
    if(!enabled||!catalog.has(id))return Promise.resolve(null);
    const cached=blobs.get(id);if(cached){cached.time=Date.now();blobs.delete(id);blobs.set(id,cached);return Promise.resolve(cached.url)}
    if(pendingAudio.has(id))return pendingAudio.get(id);
    prune();if(waiting.size>=2||blobs.size+retiredUrls.size+waiting.size>=HARD_BLOBS)return Promise.resolve(null);
    const token='fk'+Date.now()+'x'+(++seq),gen=generation;
    const job=new Promise(finish=>{const timer=setTimeout(()=>{waiting.delete(token);finish(null)},7500);waiting.set(token,{finish,timer,id,gen});post('audio',{id,token})});
    pendingAudio.set(id,job);job.finally(()=>{if(pendingAudio.get(id)===job)pendingAudio.delete(id)});return job;
  }
  function patch(proto){
    if(!proto||patched.has(proto)||typeof proto.getFileInfo!=='function')return;
    const native=proto.getFileInfo, originalBatch=proto.getFileInfoBatch;
    const single=async function(...args){
      const o=await Reflect.apply(native,this,args);const key=C.id(args[0]?.trackId);const f=C.infoField(o);
      if(!enabled||!nativeId(key)||!f||!C.isPlayable(o[f],key))return o;
      try{const revision=generation,url=await replacement(key);if(revision!==generation||!enabled||!nativeId(key)||!url)return o;const result=C.replaceSingle(o,key,url);if(result!==o)rememberPrimary(key,url,'single');return result}catch{return o}
    };
    try{proto.getFileInfo=single;if(proto.getFileInfo!==single)return;patched.add(proto);hooked++}catch{return}
    if(typeof originalBatch==='function'){
      try{proto.getFileInfoBatch=async function(...args){
        const o=await Reflect.apply(originalBatch,this,args);const f=C.batchField(o);
        if(!enabled||!f)return o;
        const keys=[...new Set(o[f].map(x=>C.id(x?.trackId)).filter(nativeId))].slice(0,2);
        if(keys.length===0)return o;
        try{const revision=generation,pairs=await Promise.all(keys.map(async k=>[k,await replacement(k)]));if(revision!==generation)return o;const map=new Map(pairs.filter(([k,v])=>v&&enabled&&nativeId(k)));const result=C.replaceBatch(o,map);
          const outField=C.batchField(result);if(result!==o&&outField)for(const item of result[outField]||[]){
            const id=C.id(item?.trackId),url=map.get(id);if(url&&(item?.url===url||item?.urls?.includes?.(url)))rememberPrimary(id,url,'batch')
          }return result}catch{return o}
      }}catch{}
    }
  }
  function examine(value){try{if(typeof value==='function'){patch(value.prototype);return}if(value&&typeof value==='object')for(const v of Object.values(value))if(typeof v==='function')patch(v.prototype)}catch{}}
  function findRuntime(){
    const chunks=window.webpackChunk_N_E;
    if(!req&&Array.isArray(chunks)&&typeof chunks.push==='function'&&chunks.push!==Array.prototype.push){
      try{const length=chunks.length;chunks.push([[Symbol('fk-browser-runtime')],{},r=>{req=r}]);if(chunks.length>length)chunks.pop()}catch{}
    }
    if(!req?.m)return;
    for(const [key,factory] of Object.entries(req.m)){
      if(typeof factory!=='function'||inspected.has(factory))continue;
      if(!/get-file-info|resources\/v2\/file-info|getFileInfoBatch/.test(String(factory))){inspected.add(factory);continue}
      try{examine(req(key));inspected.add(factory)}catch{}
    }
  }
  // A second path for sites that no longer consume the webpack resource we patch:
  // let the native player keep its state and mirror it to a local MP3, only after an exact ID match.
  const mediaProto=globalThis.HTMLMediaElement?.prototype;
  const hasMedia=!!(mediaProto&&typeof mediaProto.play==='function'&&typeof mediaProto.pause==='function'&&globalThis.document?.querySelectorAll);
  const originalPlay=hasMedia?mediaProto.play:null,originalPause=hasMedia?mediaProto.pause:null;
  const mediaSeen=new Map(),eventSeen=new WeakSet(),ownedAudio=new WeakSet(),failed=new Map();
  let fallback=null,candidate=null,fallbackTimer=null;
  function siteMedia(m){return !!m&&String(m.tagName).toUpperCase()==='AUDIO'&&!ownedAudio.has(m)&&!m.dataset?.fkRestored}
  function sourceOf(m){try{return String(m?.currentSrc||m?.src||'')}catch{return ''}}
  function playing(m){return siteMedia(m)&&!m.paused&&!m.ended}
  function trackMedia(m){
    if(!siteMedia(m))return;
    mediaSeen.delete(m);mediaSeen.set(m,Date.now());
    if(!eventSeen.has(m)){
      eventSeen.add(m);
      try{for(const t of ['pause','playing','seeking','seeked','volumechange','ratechange','ended','emptied','error'])m.addEventListener(t,()=>{if(fallback?.native===m||enabled)scheduleFallback(0)})}catch{}
    }
    while(mediaSeen.size>16){const old=mediaSeen.keys().next().value;if(old===fallback?.native){mediaSeen.delete(old);mediaSeen.set(old,Date.now());continue}mediaSeen.delete(old)}
  }
  function discoverMedia(){
    if(!hasMedia)return;
    try{let count=0;for(const m of document.querySelectorAll('audio')){if(count++>=20)break;if(siteMedia(m)&&(!m.paused||mediaSeen.has(m)))trackMedia(m)}}catch{}
  }
  function pauseNative(){
    if(!hasMedia)return;
    stopFallback();discoverMedia();for(const m of mediaSeen.keys())if(playing(m)){try{Reflect.apply(originalPause,m,[])}catch{}}
  }
  function announceNative(m){
    if(!siteMedia(m))return;trackMedia(m);
    // Sent only when a site audio is about to play; the restore panel can pause its separate audio.
    post('native-started');scheduleFallback(0)
  }
  function installMediaWatcher(){
    if(!hasMedia)return;
    try{mediaProto.play=function(...args){
      if(!siteMedia(this))return Reflect.apply(originalPlay,this,args);
      trackMedia(this);
      const result=Reflect.apply(originalPlay,this,args);
      if(result&&typeof result.then==='function'){result.then(()=>{if(playing(this))announceNative(this)},()=>{});}
      else if(playing(this))announceNative(this);
      return result
    }}catch{}
    try{document.addEventListener('play',e=>{if(siteMedia(e.target)){trackMedia(e.target);announceNative(e.target)}},true)}catch{}
  }
  function normalized(s){return String(s||'').normalize('NFKC').toLocaleLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
  function trackInBar(){
    if(!hasMedia)return null;
    // Never use links elsewhere on the page (album lists, search results, URL etc.).
    const selector='[class*="PlayerBar"], [class*="playerBar"], [class*="PlayerControls"], [class*="player-controls"], [data-testid="player" i], [data-testid="player-bar" i], [data-testid="player-controls" i], [data-test-id="player-bar" i], [data-test-id="PLAYERBAR_DESKTOP"], [data-testid="PLAYERBAR_DESKTOP"], [data-test-id="VIBE_PLAYERBAR"], [data-testid="VIBE_PLAYERBAR"]';
    const identities=new Map();
    try{
      let barCount=0;for(const bar of document.querySelectorAll(selector)){
        if(barCount++>=32)break;
        if(bar.hidden||bar.isConnected===false||bar.getAttribute?.('aria-hidden')==='true')continue;
        if(typeof bar.getClientRects==='function'&&!bar.getClientRects().length)continue;
        let linkCount=0;for(const link of bar.querySelectorAll('a[href]')){
          if(linkCount++>=20)break;
          const id=trackIdFromNativeUrl(link.href||link.getAttribute?.('href'),location);if(!id)continue;
          let titles=identities.get(id);if(!titles){titles=new Set();identities.set(id,titles)}
          for(const label of [link.textContent,link.getAttribute?.('title'),link.getAttribute?.('aria-label')]){const n=normalized(label);if(n)titles.add(n)}
        }
      }
      const actualTitle=globalThis.navigator?.mediaSession?.metadata?.title, metadata=normalized(actualTitle);
      const model=readDesktopTrackIdentity(document,location,actualTitle);
      if(identities.size===0)return model;
      if(identities.size!==1)return null;
      const [id,titles]=identities.entries().next().value;
      if(model&&model.id!==id)return null;
      if(metadata&&titles.size&&!titles.has(metadata))return null;
      return {id,title:metadata||[...titles][0]||''}
    }catch{return null}
  }
  function activeNative(){
    discoverMedia();let selected=null;
    for(const m of mediaSeen.keys())if(playing(m)&&sourceOf(m)){
      if(selected&&selected!==m)return null;selected=m
    }
    return selected
  }
  // The native download-info source appends #t=<position> to its URL.
  // Match only the exact base of a blob we issued. Preserve the actual source
  // (and its media seek fragment); a query or a different URL is not equivalent.
  function matchesOwnedBlob(source,url){return typeof source==='string'&&typeof url==='string'&&url.startsWith('blob:')&&(source===url||source.startsWith(url+'#'))}
  function pinned(url){
    if(fallback?.url===url)return true;
    for(const m of mediaSeen.keys())if(!m.ended&&matchesOwnedBlob(sourceOf(m),url))return true;
    return false
  }
  function primaryActive(id,m){
    const src=sourceOf(m),r=primary.get(id);
    // Batch results may merely have been prefetched: suppress shadow only for an exact URL.
    // A single result requested while the identified track is current also gives weak protection
    // against duplicating a just-returned replacement; the grace period is short to avoid a dead path.
    return [...retiredUrls].some(url=>matchesOwnedBlob(src,url))||!!(r&&(matchesOwnedBlob(src,r.url)||(r.kind==='single'&&r.active&&Date.now()-r.time<4000)))
  }
  function sameNative(s,requirePlaying=false){
    return enabled&&nativeId(s.id)&&trackInBar()?.id===s.id&&siteMedia(s.native)&&!s.native.ended&&sourceOf(s.native)===s.src&&(!requirePlaying||!s.native.paused)&&!primaryActive(s.id,s.native)
  }
  function rememberFailure(s){
    failed.set(s.id+'|'+s.src,Date.now());while(failed.size>16)failed.delete(failed.keys().next().value)
  }
  function stopFallback(s=fallback){
    if(!s||s!==fallback)return;
    fallback=null;candidate=null;
    try{if(s.audio){Reflect.apply(originalPause,s.audio,[]);s.audio.removeAttribute?.('src');s.audio.load?.()}}catch{}
    try{if(s.ownsMute)s.native.muted=s.originalMuted}catch{}
    s.ownsMute=false;
  }
  function mirrorPosition(s,force=false){
    const t=Number(s.native.currentTime),d=Number(s.audio.duration);
    if(!Number.isFinite(t)||t<0)return true;
    if(Number.isFinite(d)&&d>0&&t>=d-.06)return false;
    if(force||Math.abs(Number(s.audio.currentTime)-t)>.75){try{s.audio.currentTime=t}catch{if(force)return false}}
    return true
  }
  function mirrorControls(s){
    const v=s.native.volume,r=s.native.playbackRate;
    if(Number.isFinite(v)&&v>=0&&v<=1&&s.audio.volume!==v)s.audio.volume=v;
    if(Number.isFinite(r)&&r>0&&s.audio.playbackRate!==r){try{s.audio.playbackRate=r}catch{}}
  }
  function fail(s){if(s!==fallback)return;rememberFailure(s);stopFallback(s);scheduleFallback(500)}
  async function beginFallback(c){
    const s={id:c.id,native:c.native,src:c.src,audio:null,url:null,ownsMute:false,active:false,restarting:false};
    fallback=s;
    let url;try{url=await replacement(s.id)}catch{}
    if(s!==fallback)return;
    if(!sameNative(s,true)||activeNative()!==s.native){stopFallback(s);return}
    if(!url){fail(s);return}
    try{
      const a=document.createElement('audio');s.audio=a;s.url=url;ownedAudio.add(a);if(a.dataset)a.dataset.fkRestored='true';
      a.preload='auto';a.src=url;a.muted=true;mirrorControls(s);
      // A replacement may not seek until metadata loads. During loading it is always silent.
      try{a.addEventListener('loadedmetadata',()=>{if(s===fallback&&!mirrorPosition(s,true))fail(s)});a.addEventListener('error',()=>fail(s));a.addEventListener('ended',()=>fail(s))}catch{}
      try{mirrorPosition(s,true)}catch{}
      await Reflect.apply(originalPlay,a,[]);
      if(s!==fallback)return;
      if(a.paused||a.ended||!sameNative(s,true)||activeNative()!==s.native){stopFallback(s);return}
      if(!mirrorPosition(s,true)){fail(s);return}
      // Until play has actually resolved successfully, we never mute or pause the site's audio.
      s.originalMuted=!!s.native.muted;s.ownsMute=true;s.native.muted=true;
      a.muted=s.originalMuted;s.active=true;scheduleFallback(0)
    }catch{fail(s)}
  }
  function syncFallback(s){
    if(!sameNative(s)){stopFallback(s);return}
    const m=activeNative();
    if((!s.native.paused&&m!==s.native)||(m&&m!==s.native)){stopFallback(s);return}
    if(!s.active)return;
    try{
      mirrorControls(s);
      // While we own native.muted, a site/user unmute means the desired audio is unmuted.
      if(!s.native.muted){s.originalMuted=false;s.native.muted=true}
      s.audio.muted=s.originalMuted;
      if(!mirrorPosition(s)){fail(s);return}
      if(s.native.paused){
        if(!s.audio.paused)Reflect.apply(originalPause,s.audio,[])
      }else if(s.audio.paused&&!s.restarting){
        s.restarting=true;
        Promise.resolve(Reflect.apply(originalPlay,s.audio,[])).then(()=>{s.restarting=false;if(s===fallback&&(!sameNative(s)||s.audio.paused))fail(s)},()=>{s.restarting=false;fail(s)})
      }
    }catch{fail(s)}
  }
  function fallbackTick(){
    if(!enabled){stopFallback();candidate=null;return}
    if(fallback){syncFallback(fallback);return}
    const m=activeNative();if(!m){candidate=null;return}
    const track=trackInBar();
    if(!track||!nativeId(track.id)||primaryActive(track.id,m)){candidate=null;return}
    const src=sourceOf(m);if(!src){candidate=null;return}
    const blockedAt=failed.get(track.id+'|'+src);if(blockedAt&&Date.now()-blockedAt<30_000){candidate=null;return}
    // Avoid a track with metadata or native source still changing during a transition.
    if(!candidate||candidate.id!==track.id||candidate.native!==m||candidate.src!==src||candidate.title!==track.title){candidate={...track,native:m,src,time:Date.now()};return}
    if(Date.now()-candidate.time>=450)void beginFallback(candidate)
  }
  function scheduleFallback(delay){
    if(!hasMedia)return;
    if(fallbackTimer!==null){if(delay!==0)return;clearTimeout(fallbackTimer)}
    fallbackTimer=setTimeout(()=>{fallbackTimer=null;try{fallbackTick()}catch{stopFallback()}scheduleFallback(fallback?250:enabled?600:2000)},delay)
  }
  installMediaWatcher();scheduleFallback(600);
  function tick(){try{if(enabled) findRuntime();prune()}catch{}scans++;setTimeout(tick,scans<50?200:2500)}
  post('hello');setTimeout(()=>post('hello'),1000);tick();
  Object.defineProperty(window,'__fkBrowserStatus',{value:()=>({enabled,count:catalog.size,hooked,pending:waiting.size,cached:blobs.size,fallback:fallback?.active?'playing':fallback?'loading':'idle'}),configurable:true});
})();

;

})();
;
(()=>{
"use strict";
function isMusicLocation(location){
  try{
    const u=new URL(location.href);
    if(u.username||u.password||u.port)return false;
    return (u.protocol==='music-application:'&&u.hostname==='desktop')||
      (u.protocol==='https:'&&/^music\.yandex\.(ru|com|by|kz|uz)$/.test(u.hostname));
  }catch{return false}
}
function canBridge(location){
  if(!isMusicLocation(location))return false;
  try{
    const u=new URL(location.href), expected=u.protocol+'//'+u.hostname;
    // Electron registers the desktop scheme as standard/secure. If a target
    // release instead serializes the origin as null, fail closed. No '*'.
    return typeof location.origin==='string'&&location.origin===expected;
  }catch{return false}
}
function sameMusicOrigin(u,location){
  try{
    const own=new URL(location.href);
    return isMusicLocation(location)&&!u.username&&!u.password&&!u.port&&
      u.protocol===own.protocol&&u.hostname===own.hostname;
  }catch{return false}
}
if(!isMusicLocation(location)||globalThis.__YMUC_DESKTOP_RENDERER_INSTALLED__)return;
Object.defineProperty(globalThis,"__YMUC_DESKTOP_RENDERER_INSTALLED__",{value:true});
function createDesktopChrome(api,location){
  const UNAVAILABLE='Служба UnCensored недоступна. Перезапусти приложение.';
  const id='ymuc-desktop-private', localTab=0;
  const getURL=file=>'ymuc-desktop://internal/'+file;
  const messageListeners=new Set(), storageListeners=new Set();
  const unavailable=()=>({ok:false,error:UNAVAILABLE});
  const safeApi=api&&typeof api.sendMessage==='function'&&typeof api.get==='function'&&typeof api.set==='function'&&typeof api.onChanged==='function';
  const knownMessages=new Set(['catalog','search','audio','status','refresh','toggle']);
  const notify=(patch,area='local')=>{
    if(area!=='local'||!patch||typeof patch!=='object')return;
    for(const fn of storageListeners){try{fn(patch,'local')}catch{}}
  };
  if(safeApi){try{api.onChanged(notify)}catch{}}
  async function sendMessage(message){
    if(!message||typeof message!=='object')return {ok:false,error:'Неверный запрос'};
    const type=message.type,tabId=message.tabId??localTab;
    if(type==='stage-capture-status'||type==='stage-capture-stop')return {ok:tabId===localTab,active:false,tabId};
    if(type==='stage-capture-start')return {ok:false,active:false,tabId,error:'Спектр звука недоступен в этом режиме приложения'};
    if(!knownMessages.has(type))return {ok:false,error:'Неподдерживаемый запрос'};
    if(!safeApi)return unavailable();
    try{return await api.sendMessage(message)||unavailable()}catch{return unavailable()}
  }
  async function dispatch(tabId,message){
    if(tabId!==localTab||!isMusicLocation(location))return {ok:false,error:'Неизвестное окно'};
    let request;
    if(message?.kind==='open-restored')request={kind:'open-restored'};
    else if(['native-theme-status','native-wave-diagnostics'].includes(message?.type))request={type:message.type};
    else return {ok:false,error:'Неподдерживаемый запрос'};
    // Dispatch to private content listeners, never into the page or the main IPC.
    // These listeners only implement synchronous responses in v0.4.8.
    const sender={id,url:getURL('popup.html')};
    for(const fn of messageListeners){
      let response,answered=false;
      try{fn(request,sender,value=>{if(!answered){answered=true;response=value}})}catch{}
      if(answered)return response;
    }
    return {ok:false,error:'Компонент ещё не готов'};
  }
  const listeners=set=>({addListener:fn=>{if(typeof fn==='function')set.add(fn)},removeListener:fn=>set.delete(fn)});
  return Object.freeze({
    runtime:Object.freeze({id,getURL,sendMessage,onMessage:listeners(messageListeners)}),
    storage:Object.freeze({
      local:Object.freeze({
        get:async keys=>{if(!safeApi)throw Error(UNAVAILABLE);return api.get(keys)},
        set:async values=>{if(!safeApi)throw Error(UNAVAILABLE);return api.set(values)}
      }),onChanged:listeners(storageListeners)
    }),
    tabs:Object.freeze({query:async()=>isMusicLocation(location)?[{id:localTab,url:location.href}]:[],sendMessage:dispatch}),
  });
}
function attachPrivateStyles(root,css){
  try{
    if(root&&'adoptedStyleSheets' in root&&typeof CSSStyleSheet==='function'){
      const sheet=new CSSStyleSheet();sheet.replaceSync(css);
      root.adoptedStyleSheets=[...root.adoptedStyleSheets,sheet];return;
    }
  }catch{}
  const style=document.createElement('style');style.textContent=css;root.append(style);
}
function makePopupNode(tree,svg=false){
  if(typeof tree==='string')return document.createTextNode(tree);
  const namespace=svg||tree.tag==='svg';
  const node=namespace?document.createElementNS('http://www.w3.org/2000/svg',tree.tag):document.createElement(tree.tag);
  for(const [key,value] of Object.entries(tree.attrs||{}))node.setAttribute(key==='viewbox'?'viewBox':key,value??'');
  for(const child of tree.children||[])node.append(makePopupNode(child,namespace));
  return node;
}
function installEditableKeyShield(root){
  const composing=new WeakSet();
  function editable(target){
    return !!target&&!target.disabled&&(target.isContentEditable===true||
      target.tagName==='TEXTAREA'||(target.tagName==='INPUT'&&
        ['text','search','email','password','tel','url','number'].includes(target.type)));
  }
  function stop(event){if(editable(event.target))event.stopPropagation()}
  for(const type of ['keydown','keypress','keyup'])root.addEventListener(type,stop,false);
  root.addEventListener('compositionstart',event=>{if(editable(event.target))composing.add(event.target)},true);
  root.addEventListener('compositionend',event=>{if(event.target)composing.delete(event.target)},true);
  return {isComposing:event=>event.isComposing===true||event.keyCode===229||
    event.key==='Process'||composing.has(event.target)};
}
function trackIdFromNativeUrl(value,location){
  try{
    if(typeof value!=='string'||value.length>2048)return '';
    const u=new URL(value,location.href);
    if(!sameMusicOrigin(u,location))return '';
    const direct=/^\/(?:album\/\d+\/)?track\/(\d{1,20})\/?$/.exec(u.pathname)?.[1]||'';
    const query=u.searchParams.getAll('trackId');
    if(query.length>1||query.length===1&&!/^\d{1,20}$/.test(query[0]))return '';
    if(direct)return query.length&&query[0]!==direct?'':direct;
    // The exported desktop renderer links a current track to its album with
    // ?trackId=. Never infer an ID from arbitrary page links or search params.
    if(!/^\/album\/\d+\/?$/.test(u.pathname))return '';
    return query[0]||'';
  }catch{return ''}
}
function runRendererComponent(states,name,start){
  try{start();states[name]='started'}catch{states[name]='failed'}
}
function createPlayerMonitor(location,world=window,timers={
  setTimeout:(...args)=>globalThis.setTimeout(...args),
  clearTimeout:(...args)=>globalThis.clearTimeout(...args)
}){
  let pending=null,sequence=0;
  const valid=canBridge(location);
  const channel='fk-browser-v1';
  function finish(state){
    if(!pending)return;
    const current=pending;pending=null;timers.clearTimeout(current.timer);current.resolve(state);
  }
  if(valid)world.addEventListener('message',event=>{
    const d=event.data;
    if(event.source!==world||event.origin!==location.origin||d?.channel!==channel||d.side!=='page'||d.type!=='player-status'||d.token!==pending?.token)return;
    const uint=value=>Number.isSafeInteger(value)&&value>=0&&value<=100000;
    if(typeof d.enabled!=='boolean'||typeof d.hasMedia!=='boolean'||typeof d.runtime!=='boolean'||!uint(d.hooked)||!uint(d.count)||!uint(d.scans))return;
    finish({state:'ready',enabled:d.enabled,hooked:d.hooked,count:d.count,hasMedia:d.hasMedia,runtime:d.runtime,scans:d.scans});
  });
  async function read(){
    if(!valid)return {state:'origin'};
    if(pending)return pending.promise;
    const token='ymuc-'+Date.now().toString(36)+'-'+(++sequence).toString(36);
    let resolve;const promise=new Promise(r=>resolve=r);
    pending={token,resolve,promise,timer:timers.setTimeout(()=>finish({state:'timeout'}),1800)};
    try{world.postMessage({channel,side:'extension',type:'player-status-request',token},location.origin)}
    catch{finish({state:'timeout'})}
    return promise;
  }
  return {read};
}
const chrome=createDesktopChrome(addonService,location);
const rendererComponents=Object.create(null), playerMonitor=createPlayerMonitor(location);
if(canBridge(location)){runRendererComponent(rendererComponents,"bridge",()=>{
;
/* Изолированный мир. Пропускаем только ID, никогда URL или команды страницы. */
(()=>{
  'use strict';
  const channel='fk-browser-v1', origin=location.origin;
  let catalogBusy=false, catalogAgain=false, revision=0, requests=0;
  function post(type,data){window.postMessage({channel,side:'extension',type,...data},origin)}
  async function send(msg){try{return await chrome.runtime.sendMessage(msg)}catch{return {ok:false,error:'Расширение недоступно'}}}
  async function catalog(){
    if(catalogBusy){catalogAgain=true;return}
    catalogBusy=true;
    try{do{
      catalogAgain=false;
      const before=revision,r=await send({type:'catalog'});
      if(before===revision)post('catalog',{enabled:r?.ok&&r.enabled===true,ids:r?.ids||[],syntheticIds:r?.syntheticIds||[],revision:before,error:r?.error||''});
      else catalogAgain=true;
    }while(catalogAgain)}finally{catalogBusy=false}
  }
  window.addEventListener('message',async e=>{
    const d=e.data;if(e.source!==window||e.origin!==origin||d?.channel!==channel||d.side!=='page')return;
    if(d.type==='hello'){catalog();return}
    if(d.type==='audio'&&typeof d.token==='string'&&d.token.length<=50&&/^\d{1,20}$/.test(d.id||'')){
      if(requests>=2){post('audio',{token:d.token,ok:false});return}
      requests++;try{const before=revision,r=await send({type:'audio',id:d.id});
        if(before!==revision){post('audio',{token:d.token,ok:false});return}
        post('audio',{token:d.token,ok:r?.ok===true,base64:r?.base64||'',mime:r?.mime||'',error:r?.error||''})
      }finally{requests--}
    }
  });
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local'||!(changes.enabled||changes.catalog||changes.catalogV2||changes.allowExternalSources))return;
    revision++;
    // Revoke permission immediately; do not let an old request or cached
    // catalog continue to grant an external source after consent changes.
    if(changes.enabled&&changes.enabled.newValue!==true||changes.allowExternalSources&&changes.allowExternalSources.newValue!==true)
      post('catalog',{enabled:false,ids:[],syntheticIds:[],revision,error:''});
    catalog();
  });
  catalog();setInterval(catalog,5*60*1000);
})();

;
})}else rendererComponents.bridge="origin";
runRendererComponent(rendererComponents,"search",()=>{
;
/* Изолированный поиск восстановленных записей. Не подменяет каталог и DOM Яндекс Музыки. */
(()=>{
  'use strict';
  const CHANNEL='fk-browser-v1', MAX_QUERY=160, MAX_BASE64=32*1024*1024;
  const css=`
  :host{all:initial;--ink:#f4f3ef;--muted:#a6a8ad;--base:#0c0d0f;--layer:#17191c;--edge:#303237;--lime:#d9ff65;position:fixed;right:18px;bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:2147483646;color:var(--ink);font:13px/1.45 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color-scheme:dark;display:flex;flex-direction:column;align-items:flex-end;gap:9px;max-width:calc(100vw - 36px);pointer-events:none}
  *{box-sizing:border-box}button,input,audio{font:inherit}button{cursor:pointer}button:focus-visible,input:focus-visible{outline:2px solid var(--lime);outline-offset:3px}button:disabled,input:disabled{cursor:default;opacity:.5}[hidden]{display:none!important}.launcher,.panel{pointer-events:auto}
  .launcher{border:1px solid #373b30;color:var(--ink);background:var(--base);border-radius:11px;box-shadow:0 6px 24px #0009;padding:7px 10px 7px 7px;display:flex;align-items:center;gap:9px;font-weight:650;font-size:12px;transition:border-color .15s,background .15s}.launcher:hover{background:#1b2017;border-color:#687c43}.launcher[aria-expanded=true]{border-color:#65754a}.launch-text{line-height:1.15}.launch-count{font:700 10px/1.2 system-ui;background:#2c3720;color:var(--lime);border-radius:5px;padding:3px 6px;min-width:20px;text-align:center}.launch-chevron{display:block;width:7px;height:7px;border:solid #a6a8ad;border-width:2px 2px 0 0;transform:rotate(-45deg);margin:0 1px 0 2px}.launcher[aria-expanded=true] .launch-chevron{transform:rotate(135deg)}
  .mark,.brandmark{display:grid;place-items:center;flex:none;border-radius:8px;background:var(--lime);color:#182010;overflow:hidden} .mark{width:29px;height:29px}.brandmark{width:36px;height:36px;border-radius:10px;box-shadow:inset 0 0 0 1px #efffc455}.waves{display:flex;align-items:center;gap:2px;transform:skewX(-11deg)}.waves i{display:block;width:2.5px;border-radius:5px;background:currentColor;height:9px}.waves i:nth-child(2){height:15px}.waves i:nth-child(3){height:19px}.waves i:nth-child(4){height:12px}.brandmark .waves{gap:3px}.brandmark .waves i{width:3px;height:13px}.brandmark .waves i:nth-child(2){height:22px}.brandmark .waves i:nth-child(3){height:26px}.brandmark .waves i:nth-child(4){height:16px}
  .panel{width:374px;max-width:100%;max-height:min(65vh,560px,calc(100dvh - 156px));display:flex;flex-direction:column;border:1px solid var(--edge);border-radius:14px;background:var(--base);box-shadow:0 14px 54px #000b;overflow:hidden}.panel.with-player{max-height:min(72vh,620px,calc(100dvh - 156px))}
  header{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:15px 15px 13px}.identity{display:flex;align-items:center;gap:10px;min-width:0}.title{margin:0;font-size:15px;line-height:1.25;font-weight:760;letter-spacing:-.3px}.sub{color:var(--muted);font-size:10px;margin:4px 0 0;line-height:1.2;letter-spacing:.1px;overflow-wrap:anywhere}.close,.native-toggle{border:1px solid #303237;background:#17191c;color:#bcc0c6;border-radius:7px;width:34px;height:34px;display:grid;place-items:center;flex:none;transition:background .15s,color .15s}.close:hover,.native-toggle:hover{background:#292c30;color:#fff}.close-symbol{font-size:20px;line-height:1;font-family:Arial,sans-serif}
  .search{display:flex;flex:none;gap:7px;padding:0 15px 11px}.search-wrap{display:flex;align-items:center;gap:9px;min-width:0;flex:1;background:var(--layer);border:1px solid #303237;border-radius:9px;padding:0 10px}.search-wrap:focus-within{border-color:#a6c45b}.search-icon{width:12px;height:12px;border:1.5px solid #9fa4aa;border-radius:50%;position:relative;flex:none;margin-right:2px;margin-bottom:2px}.search-icon:after{content:'';position:absolute;right:-5px;bottom:-3px;width:6px;height:1.5px;background:#9fa4aa;transform:rotate(45deg);border-radius:2px}.field{min-width:0;flex:1;background:transparent;border:0;color:var(--ink);padding:10px 0;outline:none!important;font-size:12px}.field::placeholder{color:#8e9299}.find{border:0;border-radius:8px;background:var(--lime);color:#161d0f;font-weight:780;padding:8px 13px;font-size:11px;transition:background .15s}.find:hover{background:#e8ffaf}
  .route{margin:0 15px 10px;align-self:flex-start;border:1px solid #34393a;border-radius:6px;background:#17191c;color:var(--lime);padding:5px 8px;font-size:10px;text-align:left}.route:hover{background:#222823}.resultsbar{display:flex;align-items:center;gap:8px;justify-content:space-between;min-height:30px;padding:0 15px 8px;flex:none}.status{color:var(--muted);font-size:11px;min-width:0;line-height:1.3;overflow-wrap:anywhere}.status.error,.play-status.error{color:#ffb5a1}.result-count{font-size:10px;line-height:1.4;font-weight:700;border-radius:6px;padding:3px 7px;border:1px solid #353d29;background:#171e12;color:var(--lime);white-space:nowrap;flex:none}
  .empty{color:var(--muted);margin:2px 15px 13px;padding:13px 10px;border:1px dashed #303237;border-radius:9px;text-align:center;font-size:11px;line-height:1.5}.empty strong{display:block;color:var(--ink);font-size:12px;margin-bottom:2px}
  .list{min-height:0;flex:0 1 auto;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#373a40 transparent;padding:0 9px 8px}.row{display:flex;align-items:center;gap:10px;border-radius:9px;padding:9px 6px;min-height:61px;border:1px solid transparent;transition:background .12s,border-color .12s}.row+.row{box-shadow:0 -1px 0 #222428}.row:hover{background:#17191c;border-color:#26292e;box-shadow:none}.row:has(.play.active){background:#181d15;border-color:#37412b;box-shadow:none}
  .play{width:40px;height:40px;border:1px solid #33363b;border-radius:9px;background:#202226;color:var(--lime);font-weight:bold;flex:none;font-size:13px;display:grid;place-items:center;transition:background .15s,color .15s}.play:hover,.play.active{background:var(--lime);color:#111b09;border-color:var(--lime)}.glyph{display:inline-block;width:12px;height:12px;position:relative;flex:none}.glyph:before,.glyph:after{content:'';position:absolute}.glyph-play:before{left:3px;top:0;width:0;height:0;border-style:solid;border-width:6px 0 6px 9px;border-color:transparent transparent transparent currentColor}.glyph-pause:before,.glyph-pause:after{width:3px;height:12px;background:currentColor;border-radius:1px;left:2px;top:0}.glyph-pause:after{left:8px}.glyph-stop:before{inset:2px;border-radius:1px;background:currentColor}.glyph-volume:before{width:5px;height:5px;background:currentColor;left:0;top:4px}.glyph-volume:after{width:0;height:0;top:0;left:3px;border-width:6px 6px 6px 0;border-style:solid;border-color:transparent currentColor transparent transparent}.glyph-volume-mute:before{width:5px;height:5px;background:currentColor;left:0;top:4px}.glyph-volume-mute:after{width:13px;height:1.5px;border-radius:2px;background:currentColor;left:-1px;top:6px;transform:rotate(-45deg)}.glyph-native:before{left:0;right:0;top:1px;bottom:1px;border:1px solid currentColor;border-radius:2px}.glyph-native:after{left:4px;top:4px;width:0;height:0;border-width:2px 0 2px 4px;border-style:solid;border-color:transparent transparent transparent currentColor}
  .track{overflow:hidden;flex:1;min-width:0}.track-name,.artist{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.track-name{font-weight:680;font-size:12.5px;letter-spacing:-.1px}.artist{font-size:11px;color:var(--muted);margin-top:3px}.meta{display:flex;align-items:flex-end;flex-direction:column;flex:none;gap:4px}.tag{display:flex;align-items:center;gap:4px;font-size:9px;font-weight:700;letter-spacing:.15px;line-height:1.3;border-radius:5px;padding:3px 5px;color:#c3c5ca;background:#23252a;border:1px solid #303237;white-space:nowrap}.tag.synthetic{color:var(--lime);background:#25301b;border-color:#3a4b29}.tag.synthetic:before{content:'';width:5px;height:5px;border-radius:50%;background:var(--lime)}.duration{font-size:10px;color:#a6a8ad;font-variant-numeric:tabular-nums}
  .now{border-top:1px solid #303237;padding:12px 15px 10px;background:var(--layer);flex:none}.now-head{display:flex;align-items:center;gap:8px;min-width:0}.now-info{min-width:0;flex:1}.now-kicker{font-size:9px;font-weight:750;letter-spacing:.7px;color:var(--lime);margin:0 0 3px}.now-name{margin:0;font-weight:720;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.play-status{font-size:10px;line-height:1.35;color:var(--muted);margin:5px 0 8px;overflow-wrap:anywhere}
  .player-controls{display:flex;align-items:center;gap:9px}.main-play{display:grid;place-items:center;background:var(--lime);color:#17200f;border:0;border-radius:8px;width:40px;height:40px;flex:none}.main-play:hover{background:#e8ffaf}.timeline{display:flex;flex-direction:column;flex:1;min-width:0;gap:3px}.seek,.volume{width:100%;min-width:0;accent-color:var(--lime);cursor:pointer;height:10px;margin:0;padding:0}.time{display:flex;justify-content:space-between;color:var(--muted);font-size:9px;font-variant-numeric:tabular-nums}.control-icon{width:25px;height:25px;border:1px solid #34363b;border-radius:6px;background:#222428;color:#b9bdc2;display:grid;place-items:center;padding:0;flex:none}.control-icon:hover{color:var(--lime);background:#2b3026}.volume-group{display:flex;align-items:center;justify-content:center;gap:6px;flex:none}.volume-panel{display:flex;align-items:center;width:45px}.control-icon{width:30px;height:30px}.audio{display:block;width:100%;height:34px;margin-top:8px}.stop{width:34px;height:34px;padding:0;display:grid;place-items:center;border:1px solid #303237;background:#212328;border-radius:7px;color:#c2c5ca;flex:none}.stop:hover{color:#fff;background:#34363b}.note{display:flex;align-items:flex-start;gap:7px;font-size:10px;line-height:1.4;color:#a6a8ad;padding:9px 15px;border-top:1px solid #282a2d;flex:none}.info-mark{display:grid;place-items:center;border:1px solid #61666d;width:13px;height:13px;border-radius:50%;font-size:9px;font-weight:700;line-height:1;flex:none;margin-top:1px}
  @media(max-width:480px){:host{right:8px;bottom:calc(72px + env(safe-area-inset-bottom,0px));max-width:calc(100vw - 16px)}.panel{width:calc(100vw - 16px);max-height:min(58vh,calc(100dvh - 136px))}.panel.with-player{max-height:min(70vh,calc(100dvh - 136px))}.row{gap:8px}.tag{font-size:8px}.play{width:38px;height:38px}.brandmark{width:32px;height:32px}header{padding:12px 12px 10px}.search{padding:0 12px 9px}.resultsbar{padding:0 12px 7px}.now{padding:10px 12px}.note{padding:7px 12px}}
  @media(max-height:500px){.panel{overflow-y:auto}.list{min-height:110px;flex-shrink:0}.panel.with-player .list{min-height:90px}}
  @media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}}
  `;
  let host,ui,enabled=false,opened=false,dismissed=false,lastRoute='',lastSiteQuery='',lastDirectId='',querySeq=0,playSeq=0,debounce,blobUrl='',currentId='',currentSource='',playingRow=null,activeQuery='',nativeOpen=false,lastVolume=1;
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n};
  const logo=cls=>{const box=el('span',cls),waves=el('span','waves');box.setAttribute('aria-hidden','true');for(let i=0;i<4;i++)waves.append(el('i'));box.append(waves);return box};
  function glyph(button,name){if(button.dataset.glyph===name)return;button.dataset.glyph=name;const icon=el('span','glyph glyph-'+name);icon.setAttribute('aria-hidden','true');button.replaceChildren(icon)}
  function iconButton(cls,icon,label){const b=el('button',cls);b.type='button';b.setAttribute('aria-label',label);b.title=label;glyph(b,icon);return b}
  const clean=v=>String(v??'').trim().slice(0,MAX_QUERY);
  const isId=v=>/^\d{1,20}$/.test(String(v??''));
  function routeInfo(){
    try{
      const u=new URL(location.href);
      if(/^\/search(?:\/|$)/.test(u.pathname))return {query:clean(u.searchParams.get('text')??u.searchParams.get('query')??u.searchParams.get('q')??''),id:''};
      return {query:'',id:trackIdFromNativeUrl(location.href,location)};
    }catch{return {query:'',id:''}}
  }
  function isSearchField(n){
    if(!(n instanceof HTMLInputElement)||n.disabled||n.readOnly||['password','email','tel','url','number','hidden'].includes(n.type))return false;
    const hint=[n.type,n.getAttribute('role'),n.name,n.id,n.getAttribute('placeholder'),n.getAttribute('aria-label'),n.getAttribute('data-testid')].filter(Boolean).join(' ').toLowerCase();
    return /search|поиск|искать/.test(hint)||(/^\/search(?:\/|$)/.test(location.pathname)&&(n.name==='text'||n.name==='q'))
  }
  function setStatus(s,error=false){ui.status.textContent=s;ui.status.classList.toggle('error',error)}
  function setPlayStatus(s,error=false){ui.playStatus.textContent=s;ui.playStatus.classList.toggle('error',error)}
  function setOpened(on){opened=Boolean(on&&enabled);ui.panel.hidden=!opened;ui.launcher.setAttribute('aria-expanded',String(opened))}
  function updateLauncher(n){
    n=Math.max(0,Number(n)||0);ui.launchCount.hidden=!n;ui.launchCount.textContent=String(n);
    ui.resultCount.hidden=!n;ui.resultCount.textContent=n.toLocaleString('ru-RU');ui.launcher.setAttribute('aria-label',n?'Восстановленные треки — найдено '+n:'Восстановленные треки')
  }
  function showEmpty(show,primary='Запись не найдена',secondary='Попробуй другое название, исполнителя или ID.'){
    ui.empty.hidden=!show;ui.emptyTitle.textContent=primary;ui.emptyBody.textContent=secondary
  }
  function formatTime(s){s=Number(s);s=Number.isFinite(s)?Math.max(0,Math.floor(s)):0;return s>=3600?Math.floor(s/3600)+':'+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0'):Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
  function selectPlayer(show){ui.now.hidden=!show;ui.panel.classList.toggle('with-player',show)}
  function nativeControls(show){
    nativeOpen=Boolean(show&&blobUrl&&enabled);ui.audio.hidden=!nativeOpen;ui.nativeToggle.setAttribute('aria-pressed',String(nativeOpen));ui.nativeToggle.title=nativeOpen?'Свернуть стандартный плеер':'Стандартный аудиоплеер';ui.nativeToggle.setAttribute('aria-label',ui.nativeToggle.title)
  }
  function updateControls(){
    const available=Boolean(enabled&&blobUrl&&currentId),playing=available&&!ui.audio.paused&&!ui.audio.ended;
    ui.playerControls.hidden=!available;ui.nativeToggle.disabled=!available;ui.mainPlay.disabled=!available;
    glyph(ui.mainPlay,playing?'pause':'play');ui.mainPlay.setAttribute('aria-label',playing?'Пауза':'Воспроизвести');
    ui.mainPlay.setAttribute('aria-pressed',String(playing));
    if(playingRow){glyph(playingRow,playing?'pause':'play');playingRow.setAttribute('aria-label',(playing?'Пауза: ':'Воспроизвести: ')+(playingRow.dataset.trackTitle||'трек'));playingRow.setAttribute('aria-pressed',String(playing))}
    const total=Number(ui.audio.duration),current=Number(ui.audio.currentTime)||0,seekable=available&&Number.isFinite(total)&&total>0;
    ui.seek.disabled=!seekable;ui.seek.value=seekable?String(Math.round(Math.min(1,Math.max(0,current/total))*1000)):'0';
    ui.timeCurrent.textContent=formatTime(current);ui.timeTotal.textContent=seekable?formatTime(total):'0:00';
    const volume=Number(ui.audio.volume),muted=!!ui.audio.muted||volume===0;
    ui.volume.value=String(Number.isFinite(volume)?Math.round(volume*100):100);
    glyph(ui.mute,muted?'volume-mute':'volume');ui.mute.setAttribute('aria-label',muted?'Включить звук':'Выключить звук');ui.mute.setAttribute('aria-pressed',String(muted))
  }
  async function toggleAudio(){
    if(!enabled||!blobUrl||!currentId)return;
    const seq=playSeq;
    if(!ui.audio.paused&&!ui.audio.ended){ui.audio.pause();return}
    if(ui.audio.ended){try{ui.audio.currentTime=0}catch{}}
    try{await ui.audio.play()}catch{if(seq===playSeq&&enabled){nativeControls(true);setPlayStatus('Нажми ▶ в стандартном плеере.');ui.audio.focus()}}
    if(seq===playSeq)updateControls()
  }
  function seekAudio(){
    if(!enabled||!blobUrl||!currentId)return;
    const duration=Number(ui.audio.duration),v=Number(ui.seek.value);
    if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(v))return;
    try{ui.audio.currentTime=duration*Math.min(1000,Math.max(0,v))/1000}catch{}
    updateControls()
  }
  function setVolume(){
    if(!enabled||!blobUrl||!currentId)return;
    const value=Number(ui.volume.value);if(!Number.isFinite(value))return;
    try{ui.audio.volume=Math.max(0,Math.min(100,value))/100;if(ui.audio.volume>0){lastVolume=ui.audio.volume;ui.audio.muted=false}}catch{}
    updateControls()
  }
  function toggleMute(){
    if(!enabled||!blobUrl||!currentId)return;
    try{if(ui.audio.muted||ui.audio.volume===0){if(ui.audio.volume===0)ui.audio.volume=lastVolume||1;ui.audio.muted=false}else{lastVolume=ui.audio.volume;ui.audio.muted=true}}catch{}
    updateControls()
  }
  function stopAudio(message='',keepNow=false){
    playSeq++;currentId='';currentSource='';
    if(playingRow){playingRow.classList.remove('active');glyph(playingRow,'play');playingRow.setAttribute('aria-pressed','false');playingRow.setAttribute('aria-label','Воспроизвести: '+(playingRow.dataset.trackTitle||'трек'))}playingRow=null;
    ui.audio.pause();ui.audio.removeAttribute('src');ui.audio.load();
    if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=''}
    nativeControls(false);selectPlayer(keepNow);updateControls();
    if(message)setPlayStatus(message)
  }
  function onAudioReady(){
    if(!enabled||!blobUrl||!currentId||ui.audio.paused)return;
    // Отправляется только после начала реального воспроизведения, не при загрузке.
    if(canBridge(location)){
      try{window.postMessage({channel:CHANNEL,side:'page',type:'pause-native'},location.origin)}catch{}
      setPlayStatus('Локальная версия · воспроизведение');
    }else setPlayStatus('Локальная версия · приостанови штатный плеер вручную');updateControls()
  }
  function binary(base64,mime){
    if(typeof base64!=='string'||!base64.length||base64.length>MAX_BASE64)throw new Error('Некорректный размер аудио');
    if(typeof mime!=='string'||!/^audio\/[a-z0-9.+-]{1,30}$/i.test(mime))throw new Error('Неподдерживаемый тип аудио');
    const raw=atob(base64),chunks=[];
    for(let i=0;i<raw.length;i+=65536){
      const size=Math.min(65536,raw.length-i),chunk=new Uint8Array(size);
      for(let j=0;j<size;j++)chunk[j]=raw.charCodeAt(i+j);
      chunks.push(chunk)
    }
    return new Blob(chunks,{type:mime})
  }
  async function send(msg){
    try{return await chrome.runtime.sendMessage(msg)}catch{return {ok:false,error:'Служба приложения недоступна. Перезапусти приложение.'}}
  }
  async function play(record,button){
    if(!enabled||!isId(record.id))return;
    if(currentId===record.id&&blobUrl){
      await toggleAudio();
      return
    }
    if(currentId===record.id&&!blobUrl)return;
    stopAudio();
    const seq=playSeq;currentId=record.id;currentSource=record.source;playingRow=button;button.classList.add('active');
    selectPlayer(true);updateControls();ui.nowName.textContent=record.title+(record.artists?' · '+record.artists:'');
    setPlayStatus('Загружается аудио…');
    const r=await send({type:'audio',id:record.id});
    if(seq!==playSeq||!enabled)return;
    if(!r?.ok){stopAudio('',true);setPlayStatus(r?.error||'Не удалось загрузить аудио.',true);return}
    try{
      blobUrl=URL.createObjectURL(binary(r.base64,r.mime||'audio/mpeg'));ui.audio.src=blobUrl;nativeControls(false);updateControls();
      setPlayStatus('Аудио готово');
      await toggleAudio()
    }catch(e){if(seq===playSeq){stopAudio('',true);setPlayStatus(e.message||'Аудио повреждено.',true)}}
  }
  function duration(ms){
    const sec=Math.floor(Number(ms)/1000);
    return Number.isFinite(sec)&&sec>0&&sec<36000?Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'):''
  }
  function renderResults(results){
    ui.list.replaceChildren();
    for(const item of results){
      if(!item||!isId(item.id))continue;
      const rec={id:String(item.id),title:clean(item.title)||'Трек '+item.id,artists:clean(Array.isArray(item.artists)?item.artists.join(', '):item.artists),synthetic:item.synthetic===true,source:item.source==='external'?'external':'verified',durationMs:item.durationMs};
      const row=el('div','row'),button=iconButton('play','play','Воспроизвести '+rec.title),track=el('div','track'),name=el('span','track-name',rec.title),artist=el('span','artist',rec.artists||'Неизвестный исполнитель'),meta=el('div','meta'),tag=el('span','tag'+(rec.synthetic?' synthetic':''),rec.source==='external'?'ВНЕШНИЙ':rec.synthetic?'ВОССТАНОВЛЕН':'ИЗ БАЗЫ');
      button.dataset.trackTitle=rec.title;button.setAttribute('aria-pressed','false');tag.title=rec.source==='external'?'Внешний источник: права не проверены. Используй записи с необходимыми правами.':'Проверенная запись из собственной базы, не часть каталога Яндекса';
      name.title=rec.title;artist.title=rec.artists;track.append(name,artist);meta.append(tag);
      const time=duration(rec.durationMs);if(time)meta.append(el('span','duration',time));
      row.append(button,track,meta);ui.list.append(row);
      if(currentId===rec.id){if(playingRow)playingRow.classList.remove('active');button.classList.add('active');playingRow=button;updateControls()}
      button.addEventListener('click',()=>play(rec,button))
    }
  }
  async function search(q,{automatic=false,force=false}={}){
    q=clean(q);if(!enabled||(!opened&&!automatic))return;
    clearTimeout(debounce);
    if(!force&&activeQuery===q&&ui.list.childElementCount>0){if(automatic&&!dismissed)setOpened(true);return}
    activeQuery=q;const seq=++querySeq;
    setStatus('Поиск в базе…');showEmpty(false);ui.list.replaceChildren();updateLauncher(0);
    const r=await send({type:'search',query:q});
    if(seq!==querySeq||!enabled)return;
    if(!r?.ok){setStatus(r?.error||'База недоступна.',true);showEmpty(true,'Не удалось выполнить поиск','Проверь соединение и повтори запрос.');return}
    const rows=Array.isArray(r.results)?r.results.slice(0,50):[],total=Math.max(rows.length,Number.isFinite(r.total)?r.total:0);
    renderResults(rows);updateLauncher(total);
    setStatus(total>0?(total>rows.length?'Показано '+rows.length+' из '+total:'Результаты из локальной базы'):q?'Ничего не найдено':'Каталог пуст');
    showEmpty(!total,q?'Запись не найдена':'Нет доступных записей',q?'Попробуй другое название, исполнителя или ID.':'Обнови базу в настройках и повтори поиск.');
    if(automatic&&total>0&&rows.length>0&&!dismissed)setOpened(true)
  }
  function queueSearch(q,automatic=false,force=false){clearTimeout(debounce);querySeq++;debounce=setTimeout(()=>search(q,{automatic,force}),250)}
  function manualOpen(allowEmpty=false){
    if(!enabled)return;
    dismissed=false;setOpened(true);
    const route=routeInfo(),q=clean(ui.input.value)||(!allowEmpty?route.id:'')||route.query;
    ui.input.value=q;search(q,{force:true});ui.input.focus({preventScroll:true})
  }
  function syncSite(force=false){
    if(!enabled)return;
    const href=location.href;if(!force&&href===lastRoute)return;lastRoute=href;
    const route=routeInfo();lastDirectId=route.id;
    ui.route.hidden=!lastDirectId;
    if(route.query!==lastSiteQuery||force){
      lastSiteQuery=route.query;
      if(route.query){ui.input.value=route.query;queueSearch(route.query,true,true)}
      else if(opened&&force)queueSearch(ui.input.value,false,true)
      else {clearTimeout(debounce);querySeq++;updateLauncher(0);activeQuery='';ui.list.replaceChildren();if(opened){setStatus('Введи название или артиста');showEmpty(false)}}
    }
  }
  function applyEnabled(on){
    on=on===true;if(on===enabled)return;enabled=on;
    host.hidden=!enabled;
    if(!enabled){setOpened(false);clearTimeout(debounce);querySeq++;activeQuery='';updateLauncher(0);ui.list.replaceChildren();stopAudio();return}
    syncSite(true)
  }
  function mount(){
    if(host||!document.documentElement)return;
    host=el('div');host.dataset.fkRestoreRoot='true';host.hidden=true;host.style.setProperty('display','none','important');
    const root=host.attachShadow({mode:'closed'});
    const keyboardShield=installEditableKeyShield(root);
    attachPrivateStyles(root,css);
    const launcher=el('button','launcher'),mark=logo('mark'),launcherText=el('span','launch-text','Восстановленные треки'),launchCount=el('span','launch-count'),chevron=el('span','launch-chevron');
    launcher.type='button';launcher.setAttribute('aria-expanded','false');launcher.setAttribute('aria-label','Восстановленные треки');launchCount.hidden=true;chevron.setAttribute('aria-hidden','true');launcher.append(mark,launcherText,launchCount,chevron);
    const panel=el('section','panel');panel.hidden=true;panel.setAttribute('aria-label','Восстановленные треки');panel.setAttribute('role','region');
    const header=el('header'),identity=el('div','identity'),brand=logo('brandmark'),heading=el('div'),title=el('h2','title','Восстановленные треки'),sub=el('p','sub','Yandex-Music-UnCensored · локальный каталог'),close=el('button','close');
    close.type='button';close.setAttribute('aria-label','Свернуть');close.title='Свернуть (Esc)';const closeSign=el('span','close-symbol','×');closeSign.setAttribute('aria-hidden','true');close.append(closeSign);heading.append(title,sub);identity.append(brand,heading);header.append(identity,close);
    const form=el('form','search'),searchWrap=el('div','search-wrap'),searchIcon=el('span','search-icon'),input=el('input','field'),find=el('button','find','Найти');searchIcon.setAttribute('aria-hidden','true');input.type='search';input.maxLength=MAX_QUERY;input.placeholder='Трек, артист или ID';input.setAttribute('aria-label','Поиск в базе');find.type='submit';searchWrap.append(searchIcon,input);form.append(searchWrap,find);
    const route=el('button','route','Найти текущий трек по ID');route.type='button';route.hidden=true;
    const resultsBar=el('div','resultsbar'),status=el('div','status','Введи название или артиста'),resultCount=el('span','result-count');status.setAttribute('aria-live','polite');resultCount.hidden=true;resultCount.setAttribute('aria-label','Число результатов');resultsBar.append(status,resultCount);
    const list=el('div','list'),empty=el('div','empty'),emptyTitle=el('strong'),emptyBody=el('span');empty.hidden=true;empty.append(emptyTitle,emptyBody);
    const now=el('div','now'),nowHead=el('div','now-head'),nowInfo=el('div','now-info'),nowKicker=el('p','now-kicker','ЛОКАЛЬНЫЙ ПЛЕЕР'),nowName=el('p','now-name'),playStatus=el('p','play-status'),nativeToggle=iconButton('native-toggle','native','Стандартный аудиоплеер'),stop=iconButton('stop','stop','Остановить');
    now.hidden=true;playStatus.setAttribute('aria-live','polite');nativeToggle.setAttribute('aria-pressed','false');nativeToggle.disabled=true;nowInfo.append(nowKicker,nowName);nowHead.append(nowInfo,nativeToggle,stop);
    const playerControls=el('div','player-controls'),mainPlay=iconButton('main-play','play','Воспроизвести'),timeline=el('div','timeline'),seek=el('input','seek'),time=el('div','time'),timeCurrent=el('span','time-current','0:00'),timeTotal=el('span','time-total','0:00'),volumeGroup=el('div','volume-group'),mute=iconButton('control-icon mute','volume','Выключить звук'),volumePanel=el('div','volume-panel'),volume=el('input','volume');
    mainPlay.disabled=true;mainPlay.setAttribute('aria-pressed','false');seek.type='range';seek.min='0';seek.max='1000';seek.step='1';seek.value='0';seek.disabled=true;seek.setAttribute('aria-label','Позиция воспроизведения');time.append(timeCurrent,timeTotal);timeline.append(seek,time);volume.type='range';volume.min='0';volume.max='100';volume.step='1';volume.value='100';volume.setAttribute('aria-label','Громкость');volumePanel.append(volume);mute.setAttribute('aria-pressed','false');volumeGroup.append(mute,volumePanel);playerControls.append(mainPlay,timeline,volumeGroup);playerControls.hidden=true;
    const audio=el('audio','audio');audio.controls=true;audio.preload='auto';audio.hidden=true;audio.dataset.fkRestored='true';now.append(nowHead,playStatus,playerControls,audio);
    const note=el('footer','note'),info=el('span','info-mark','i'),noteText=el('span',null,'Внешняя база — треки не добавляются в официальный каталог Яндекса.');info.setAttribute('aria-hidden','true');note.append(info,noteText);
    panel.append(header,form,route,resultsBar,list,empty,now,note);root.append(panel,launcher);document.documentElement.append(host);
    ui={panel,launcher,launcherText,launchCount,resultCount,input,route,status,list,empty,emptyTitle,emptyBody,now,nowName,playStatus,audio,playerControls,mainPlay,seek,timeCurrent,timeTotal,volume,mute,nativeToggle};
    launcher.addEventListener('click',()=>{if(opened){dismissed=true;setOpened(false)}else manualOpen()});
    close.addEventListener('click',()=>{dismissed=true;setOpened(false);launcher.focus({preventScroll:true})});
    form.addEventListener('submit',e=>{e.preventDefault();search(input.value,{force:true})});
    input.addEventListener('input',()=>queueSearch(input.value,false,true));
    route.addEventListener('click',()=>{if(lastDirectId){input.value=lastDirectId;search(lastDirectId,{force:true})}});
    stop.addEventListener('click',()=>stopAudio());mainPlay.addEventListener('click',()=>toggleAudio());seek.addEventListener('input',seekAudio);volume.addEventListener('input',setVolume);mute.addEventListener('click',toggleMute);nativeToggle.addEventListener('click',()=>nativeControls(!nativeOpen));
    audio.addEventListener('playing',onAudioReady);
    audio.addEventListener('pause',()=>{if(enabled&&blobUrl&&currentId){setPlayStatus('Пауза');updateControls()}});
    audio.addEventListener('ended',()=>{if(currentId){setPlayStatus('Воспроизведение завершено');updateControls()}});
    for(const event of ['timeupdate','durationchange','loadedmetadata','seeked','volumechange'])audio.addEventListener(event,updateControls);
    audio.addEventListener('error',()=>{if(currentId&&blobUrl){stopAudio('',true);setPlayStatus('Браузер не смог воспроизвести запись.',true)}});
    panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&!keyboardShield.isComposing(e)){e.stopPropagation();dismissed=true;setOpened(false);launcher.focus({preventScroll:true})}});
    // Прямые стили не дают странице случайно переопределить видимость изолированного корня.
    const realApply=applyEnabled;function toggle(on){realApply(on);if(enabled)host.style.removeProperty('display');else host.style.setProperty('display','none','important')}
    chrome.storage.local.get(['enabled']).then(v=>toggle(v.enabled)).catch(()=>toggle(false));
    chrome.storage.onChanged.addListener((changes,area)=>{
      if(area!=='local')return;
      if(changes.enabled)toggle(changes.enabled.newValue);
      if(changes.allowExternalSources&&changes.allowExternalSources.newValue!==true){
        if(currentSource==='external')stopAudio();
        querySeq++;activeQuery='';ui.list.replaceChildren();updateLauncher(0);
      }
      if((changes.catalog||changes.allowExternalSources)&&enabled&&(opened||lastSiteQuery))queueSearch(ui.input.value,!!lastSiteQuery,true)
    });
    chrome.runtime.onMessage.addListener((msg,sender,respond)=>{if(msg?.kind!=='open-restored')return;if(enabled)manualOpen(true);respond?.({ok:enabled})});
    document.addEventListener('input',e=>{if(!enabled||!isSearchField(e.target))return;const q=clean(e.target.value);if(!q){lastSiteQuery='';clearTimeout(debounce);querySeq++;activeQuery='';ui.input.value='';ui.list.replaceChildren();updateLauncher(0);if(opened){setStatus('Введи название или артиста');showEmpty(false)};return}lastSiteQuery=q;ui.input.value=q;queueSearch(q,true,true)},true);
    window.addEventListener('message',e=>{const d=e.data;if(e.source===window&&e.origin===location.origin&&d?.channel===CHANNEL&&d.side==='page'&&d.type==='native-started'&&blobUrl&&!ui.audio.paused)ui.audio.pause()});
    window.addEventListener('popstate',()=>syncSite());window.addEventListener('hashchange',()=>syncSite());
    window.addEventListener('pagehide',()=>stopAudio());
    setInterval(()=>{if(!host.isConnected&&document.documentElement)document.documentElement.append(host);syncSite()},850);
  }
  if(document.documentElement)mount();else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();

;
});
runRendererComponent(rendererComponents,"theme",()=>{
;
/* Original isolated-world visual theme. No changes to playback, catalog or page APIs. */
(()=>{
  'use strict';
  const ATTR='data-fc-theme', FULLSCREEN_ATTR='data-fc-fullscreen', WAVE_ATTR='data-fc-wave', WAVE_SHELL_ATTR='data-fc-wave-shell', COVER_ATTR='data-fc-has-cover', MODE_ATTR='data-fc-stage-mode', INTENSITY='--fc-stage-intensity', HOST='fc-atmosphere', VARS=['--fc-accent','--fc-accent-rgb','--fc-cover',INTENSITY,'--fc-cover-fallback'];
  const SETTINGS=['themeEnabled','stageMode','stageIntensity'], changedKeys=new Set();
  let stageMode='cover',stageIntensity=65;
  const PLAYER='[class*="PlayerBar"], [class*="playerBar"], [class*="PlayerControls"], [class*="player-controls"], [data-testid="player" i], [data-testid="player-bar" i], [data-testid="player-controls" i], [data-test-id="player-bar" i], [data-test-id="PLAYERBAR_DESKTOP"]';
  // Known native My Wave surfaces: use the actual album cover, not the artist promo or wheel thumbnails.
  const VIBE='[class*="VibePage_root__"]', VIBE_COVER='[class*="VibePage_albumCover"]:not([class*="VibePage_albumCover_hidden"])', VIBE_BAR='[class*="VibePlayerBar_root"],[data-test-id="VIBE_PLAYERBAR"],[data-testid="VIBE_PLAYERBAR"]';
  const VIBE_TEST_COVER='[data-test-id="VIBE_ALBUM_COVER"],[data-testid="VIBE_ALBUM_COVER"]';
  const BAR_COVER='[data-test-id="PLAYERBAR_DESKTOP_COVER_CONTAINER"],[data-testid="PLAYERBAR_DESKTOP_COVER_CONTAINER"],[class*="PlayerBarDesktop_coverContainer__"],[class*="PlayerBarDesktopWithBackgroundProgressBar_coverContainer__"]';
  const ENTITY_IMAGE='[data-test-id="ENTITY_COVER_IMAGE"],[data-testid="ENTITY_COVER_IMAGE"]';
  const WAVE_ROOTS=[VIBE,'[class*="VibePage_root"]','[class*="VibeWidget_root"]','[class*="MainPage_vibeWidgetContainer"]','[class*="MainPage_vibe__"]','[class*="VibeBlock_root__"]'];
  const WAVE_LAYOUT='[class*="DefaultLayout_rootNewVibe"],[class*="DefaultLayout_rootNewWave"],[class*="DefaultLayout_root__"],[class*="CommonLayout_root__"]';
  const WAVE_KNOWN_SHELL='[class*="DefaultLayout_rootNewVibe"],[class*="DefaultLayout_rootNewWave"]';
  const WAVE_WRAP='[class*="MainPage_vibeWidgetContainer"],[class*="MainPage_vibe__"],[class*="CommonLayout_content__"]';
  const WAVE_PLAY_AREA='[class*="VibePage_playerBlock"],[class*="VibePage_player__"],[class*="VibePlayerBar_root"]';
  const WAVE_EXCLUDE='[class*="VibePage_artistCover"],[class*="VibeArtistCover_root"],[class*="VibePage_wheel"],[class*="VibeCardView_root"],[class*="VibeContext_root"],[class*="VibePage_albumCover_hidden"],[class*="VibePage_player_hidden"],[data-test-id="VIBE_ARTIST_COVER"],[data-testid="VIBE_ARTIST_COVER"]';
  const VIBE_TITLE='[data-test-id="VIBE_PLAYERBAR_TRACK_NAME"],[data-testid="VIBE_PLAYERBAR_TRACK_NAME"],[class*="VibePlayerbarMeta_trackNameText"], [class*="VibePlayerbarTrackName_trackNameText__"], [class*="VibePlayerbarTimecodeContent_trackName__"]';
  const VIBE_ARTIST='[class*="VibePlayerbarMeta_author"], [class*="VibePlayerbarMeta_artists__"]';
  const FULLSCREEN='[class*="FullscreenPlayerDesktop_root__"],[data-test-id="FULLSCREEN_PLAYER_MODAL"],[data-testid="FULLSCREEN_PLAYER_MODAL"]', FULLSCREEN_COVER='[class*="FullscreenPlayerDesktopPoster_cover__"]', FULLSCREEN_POSTER='[class*="FullscreenPlayerDesktopPoster_root__"]';
  const FULLSCREEN_TITLE='[class*="FullscreenPlayerDesktopContent_title__"]', FULLSCREEN_ARTIST='[class*="FullscreenPlayerDesktopContent_artists__"]';
  const CDN=new Set(['avatars.yandex.net','avatars.mds.yandex.net','avatars.mdst.yandex.net','avatars.mds.yandex.com','avatars.mdst.yandex.com','avatars.yandex.ru','avatars.mds.yandex.ru','avatars.mdst.yandex.ru','avatars.yandex.com','music-avatars.music.yandex.net']);
  const FALLBACK=['#d9ff65','#8fe8ff','#b8adff','#ffb4bc','#ffd58a','#8cf2c5','#f4acff','#a2c6ff'];
  let enabled=false,suspended=false,generation=0,interval=null,root=null,host=null,key=null,pending=null,currentTrack=null,fullscreenRoot=null,waveRoot=null,waveShell=null;
  const paletteCache=new Map();let localTried=new WeakMap();
  function safeCover(raw,visual=false,loaded=false,depth=0){
    // Metadata/lazy candidates never gain the trust of a verified visible native
    // cover. Local blob/raster data and broadened same-origin routes are allowed
    // only for already-displayed artwork, never arbitrary external hosts.
    if(typeof raw!=='string'||!raw.trim()||/[\u0000-\u001f\u007f\\]/.test(raw))return '';
    let value=raw.trim();
    if(/^data:/i.test(value))return visual&&loaded&&value.length>=64&&value.length<=393216&&/^data:image\/(?:png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/]+={0,2}$/i.test(value)?value:'';
    if(value.length>4096)return '';
    try{
      if(/^blob:/i.test(value)){
        const u=new URL(value);return visual&&loaded&&u.origin===location.origin?u.href:'';
      }
      const host=/^([A-Za-z0-9.-]+)\//.exec(value);if(host&&CDN.has(host[1].toLowerCase()))value='https://'+value;
      const u=new URL(value,location.href||location.origin),cdn=CDN.has(u.hostname),same=u.origin===location.origin;
      if(u.protocol!=='https:'||u.port||u.username||u.password||(!cdn&&!same))return '';
      const path=u.pathname;
      if(same&&path==='/_next/image'){
        // Next's same-origin image proxy must not be used to cause a request to
        // an arbitrary external URL. Validate the embedded target independently.
        const target=u.searchParams.get('url');if(depth||!target||!safeCover(target,visual,loaded,depth+1))return '';
      }else if(!/^\/get-music-(?:content|user|misc)\//i.test(path)&&!(same&&/^\/(?:cover|covers|images\/covers)\//i.test(path))){
        if(!visual)return '';
        const raster=/\.(?:png|jpe?g|webp|gif|avif)(?:$|\/)/i.test(path);
        const avatar=cdn&&(/^\/get-[a-z0-9-]+\//i.test(path)||path==='/i'&&u.searchParams.has('id'));
        if(!(raster||avatar||loaded===true&&(same||cdn)))return '';
      }
      u.hash='';return u.href;
    }catch{return ''}
  }
  function metadata(){try{return navigator.mediaSession?.metadata||null}catch{return null}}
  function text(v){return typeof v==='string'?v.slice(0,200):''}
  function metadataCover(meta){
    let best='',score=-1;
    // Prefer a moderate-size existing image over huge album-art files.
    for(const entry of Array.isArray(meta?.artwork)?meta.artwork.slice(0,12):[]){
      const url=safeCover(entry?.src);if(!url)continue;
      const size=/^(\d{1,5})x(\d{1,5})$/.exec(entry.sizes||'');
      const extent=size?Math.max(Number(size[1]),Number(size[2])):0;
      const next=extent?2000-Math.abs(400-extent):0;
      if(!best||next>score){best=url;score=next}
    }return best
  }
  function visible(el,art=false){
    try{
      if(!el||el.hidden||el.isConnected===false||(!art&&el.getAttribute('aria-hidden')==='true')||el.getClientRects?.().length===0||el.closest?.(art?'[hidden]':'[hidden],[aria-hidden="true"]'))return false;
      if(typeof getComputedStyle==='function'){
        const style=getComputedStyle(el);if(style.visibility==='hidden'||style.display==='none'||style.opacity==='0')return false;
      }
      return true;
    }catch{return false}
  }
  function identity(raw){
    // Yandex supplies the same CDN cover with different dimension suffixes.
    // Compare those asset identities without treating unrelated hosts as equal.
    if(/^(?:blob:|data:)/i.test(raw))return raw;
    try{const u=new URL(raw);return (CDN.has(u.hostname)?'ym-cover':u.origin)+u.pathname.replace(/\/(?:\d{1,5}x\d{1,5}|orig)\/?$/i,'')+u.search}catch{return raw}
  }
  function resolution(raw){if(/\/orig(?:[/?#]|$)/i.test(raw))return 100000;const size=/\/(\d{1,5})x(\d{1,5})(?:[/?#]|$)/i.exec(raw);return size?Math.max(Number(size[1]),Number(size[2])):0}
  function largerTrackCover(url,kind){
    // CDN's terminal WxH variant is a size selector, not part of the track ID.
    // Only upgrade small, unsigned, square get-music-content artworks; leave
    // other resources/hosts/paths untouched. Reuse the already loaded local img.
    try{const u=new URL(url),size=/\/(\d{2,3})x(\d{2,3})$/i.exec(u.pathname);
      if(!CDN.has(u.hostname)||!/^\/get-music-content\//i.test(u.pathname)||u.search||!size||size[1]!==size[2]||Number(size[1])<24||Number(size[1])>(kind==='fullscreen'?400:200))return url;
      u.pathname=u.pathname.slice(0,-size[0].length)+(kind==='fullscreen'?'/800x800':'/600x600');return safeCover(u.href)||url;
    }catch{return url}
  }
  function srcsetPick(value){
    if(typeof value!=='string'||value.length>16384)return '';
    let best='',weight=-1;
    for(const entry of value.split(',').slice(0,16)){
      const parts=entry.trim().split(/\s+/),raw=parts[0];if(!raw||/^(?:blob:|data:)/i.test(raw))continue;
      const url=safeCover(raw,true,false);if(!url)continue;
      const size=/^(\d+(?:\.\d+)?)([wx])$/.exec(parts[1]||'');const n=size?Number(size[1])*(size[2]==='x'?100:1):resolution(url);
      if(n>weight){weight=n;best=url}
    }return best
  }
  function imgUrl(img){
    const loaded=img.complete===true&&img.naturalWidth>=24&&img.naturalHeight>=24;
    const shown=img.currentSrc||img.src;
    const lazyCandidates=[img.getAttribute?.('data-src'),img.getAttribute?.('data-original'),img.getAttribute?.('data-lazy-src')];
    if(/^data:/i.test(shown||'')){for(const raw of lazyCandidates){const url=safeCover(raw,true,false);if(url)return {url,source:'lazy'}}}
    for(const raw of [img.currentSrc,img.src,img.getAttribute?.('src')]){const url=safeCover(raw,true,loaded&&raw===shown);if(url)return {url,source:'img'}}
    for(const raw of lazyCandidates){const url=safeCover(raw,true,false);if(url)return {url,source:'lazy'}}
    for(const raw of [img.srcset,img.getAttribute?.('srcset'),img.getAttribute?.('data-srcset')]){const url=srcsetPick(raw);if(url)return {url,source:'srcset'}}
    try{for(const src of Array.from(img.closest?.('picture')?.querySelectorAll('source[srcset]')||[]).slice(0,8)){
      const media=src.getAttribute?.('media');if(media&&typeof matchMedia==='function'&&!matchMedia(media).matches)continue;
      const url=srcsetPick(src.srcset||src.getAttribute?.('srcset'));if(url)return {url,source:'srcset'}
    }}catch{}return null
  }
  function eligibleBox(node,kind){
    if(!visible(node,true)||node.closest?.(WAVE_EXCLUDE))return null;
    const box=node.getBoundingClientRect?.(),w=box?.width||node.naturalWidth,h=box?.height||node.naturalHeight;
    if(w<24||h<24||w/h<.65||w/h>1.55)return null;
    if(kind.startsWith('vibe-')&&(w>200||h>200))return null;
    if(typeof getComputedStyle==='function'){try{let parent=node.parentElement||node.parentNode;for(let n=0;parent&&n<6;n++,parent=parent.parentElement||parent.parentNode){const s=getComputedStyle(parent);if(s.display==='none'||s.visibility==='hidden'||s.opacity==='0')return null}}catch{}}
    if(box&&Number.isFinite(box.bottom)&&typeof innerHeight==='number'&&(box.bottom<=0||box.top>=innerHeight||(kind==='player'&&box.bottom<innerHeight*.55)))return null;
    if(box&&Number.isFinite(box.right)&&typeof innerWidth==='number'&&(box.right<=0||box.left>=innerWidth))return null;
    return box||{width:w,height:h}
  }
  function addCandidate(found,candidate){
    const id=identity(candidate.url),prior=found.get(id);
    if(!prior||(candidate.score||0)>(prior.score||0)||((candidate.score||0)===(prior.score||0)&&(!prior.img?.complete&&candidate.img?.complete||resolution(candidate.url)>resolution(prior.url))))found.set(id,candidate)
  }
  function collectImage(found,img,kind,score=0){
    if(!eligibleBox(img,kind))return;const item=imgUrl(img);if(!item)return;
    addCandidate(found,{...item,img,node:img,kind,score});
  }
  function imagesIn(roots,kind){
    const found=new Map();let count=0;
    try{for(const area of roots){
      if(count++>=20)break;if(!visible(area,true)||area.closest?.(WAVE_EXCLUDE))continue;
      if(area.tagName==='IMG')collectImage(found,area,kind);
      let inspected=0;for(const img of area.querySelectorAll('img')){if(inspected++>=20)break;collectImage(found,img,kind)}
    }}catch{}return found
  }
  function cssImage(value){
    if(typeof value!=='string'||value.length>400000||value==='none')return '';
    const urls=[];const re=/url\(\s*(?:"([^"\\]+)"|'([^'\\]+)'|([^()"'\\\s]+))\s*\)/gi;let m;
    while((m=re.exec(value))&&urls.length<12){const url=safeCover(m[1]||m[2]||m[3],true,'css');if(url)urls.push(url)}
    if(!urls.length)return '';
    const ids=new Set(urls.map(identity));if(ids.size===1)return urls.sort((a,b)=>resolution(b)-resolution(a))[0];
    // Different layer images are ambiguous. A CSS image-set is a list of
    // alternate renditions; choose its first valid candidate if identities vary.
    if(/^(?:-webkit-)?image-set\(/i.test(value.trim()))return urls[0];
    return ''
  }
  function collectBackground(found,node,kind,score=0){
    if(typeof getComputedStyle!=='function'||!eligibleBox(node,kind))return;
    try{
      const style=getComputedStyle(node),url=cssImage(style.backgroundImage);
      if(url){addCandidate(found,{url,img:null,node,kind,source:'background',score});return}
      for(const pseudo of ['::before','::after']){
        const p=getComputedStyle(node,pseudo);if(!p||!p.content||p.content==='none'||p.content==='normal'||p.display==='none'||p.visibility==='hidden'||p.opacity==='0')continue;
        const u=cssImage(p.backgroundImage)||cssImage(p.content);if(u){addCandidate(found,{url:u,img:null,node,kind,source:'pseudo',score});return}
      }
    }catch{}
  }
  function backgroundImages(roots,kind,nested=true){
    const found=new Map();let inspected=0;
    for(const area of Array.from(roots).slice(0,16)){try{
      if(!visible(area,true)||area.closest?.(WAVE_EXCLUDE))continue;
      collectBackground(found,area,kind);if(!nested)continue;
      // Actual cover slot can be a wrapper, with the background image on a
      // nested visual span/div or a pseudo-element of that nested element.
      for(const node of area.querySelectorAll('*')){if(inspected++>=80)break;collectBackground(found,node,kind)}
    }catch{}}return found
  }
  function allIn(roots,selector,limit=24){
    const out=[];for(const area of roots){try{if(!area||!visible(area))continue;if(area.matches?.(selector)&&!out.includes(area))out.push(area);for(const node of area.querySelectorAll(selector)){if(out.length>=limit)break;if(!out.includes(node))out.push(node)}}catch{}}
    return out.slice(0,limit)
  }
  function waveScopes(wave){
    if(!wave)return [];
    let shell=wave;try{shell=wave.closest?.(WAVE_LAYOUT)||wave.closest?.(WAVE_WRAP)||wave}catch{}
    return shell===wave?[wave]:[wave,shell]
  }
  function geometryAnchor(scopes){
    const title=allIn(scopes,VIBE_TITLE,12);for(const el of title){const b=el.getBoundingClientRect?.();if(visible(el)&&Number.isFinite(b?.left)&&Number.isFinite(b?.right)&&Number.isFinite(b?.top)&&Number.isFinite(b?.bottom)&&b.width>4&&b.height>4)return {x:(b.left+b.right)/2,y:(b.top+b.bottom)/2,kind:'title'}}
    for(const el of allIn(scopes,VIBE_BAR,12)){const b=el.getBoundingClientRect?.();if(visible(el)&&Number.isFinite(b?.left)&&Number.isFinite(b?.right)&&Number.isFinite(b?.top)&&b.width>20)return {x:(b.left+b.right)/2,y:b.top,kind:'bar'}}
    return null
  }
  function geometryScore(node,box,anchor){
    const b=node.getBoundingClientRect?.();if(!b||b.width<30||b.height<30||b.width>200||b.height>200||b.width/b.height<.70||b.width/b.height>1.42)return null;
    const x=(b.left+b.right)/2,y=(b.top+b.bottom)/2;
    const viewportWidth=typeof innerWidth==='number'?innerWidth:box.width,screenLeft=typeof innerWidth==='number'?0:box.left;
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<screenLeft+viewportWidth*.46||x>box.right-box.width*.025||x<box.left||y<box.top+box.height*.28||y>box.bottom-box.height*.04)return null;
    if(!anchor)return 0; // Without a native anchor, do not guess between two different covers.
    const dx=Math.abs(x-anchor.x),dy=anchor.y-y,expected=Math.max(42,b.height*.72);
    if(dx>Math.max(180,box.width*.18)||dy < -Math.min(35,b.height*.35)||dy>box.height*.32)return null;
    return 100-Math.min(60,dx*.32)-Math.min(42,Math.abs(dy-expected)*.22)+(node.closest?.(WAVE_PLAY_AREA)?12:0)
  }
  function scopedGeometryImages(wave){
    const found=new Map(),scopes=waveScopes(wave);if(!scopes.length)return found;
    const shell=scopes.at(-1),box=shell.getBoundingClientRect?.();if(!box||box.width<300||box.height<200)return found;
    const anchor=geometryAnchor(scopes);let inspected=0;
    // The current player may be a sibling of VibePage root. Exact shell is
    // bounded here: no document-wide image or arbitrary URL scan.
    try{for(const node of shell.querySelectorAll('img,div,span,a,picture')){
      if(inspected++>=900)break;if(!visible(node,true)||node.closest?.(WAVE_EXCLUDE))continue;
      const score=geometryScore(node,box,anchor);if(score===null)continue;
      if(node.tagName==='IMG')collectImage(found,node,'vibe-geometry',score);else collectBackground(found,node,'vibe-geometry',score)
    }}catch{}
    // A decisive native title/player proximity wins; close ties remain neutral.
    if(found.size>1&&anchor){const order=[...found.values()].sort((a,b)=>b.score-a.score);if(order[0].score>=55&&order[0].score-order[1].score>=20)return new Map([[identity(order[0].url),order[0]]])}
    return found
  }
  function vibeImages(wave){
    let scopes=waveScopes(wave);if(!scopes.length){try{scopes=Array.from(document.querySelectorAll(VIBE)).slice(0,8)}catch{scopes=[]}}
    let slots=allIn(scopes,VIBE_TEST_COVER,16);
    if(wave&&!slots.length){try{slots=Array.from(document.querySelectorAll(VIBE_TEST_COVER)).filter(el=>visible(el,true)&&!el.closest?.(WAVE_EXCLUDE)).slice(0,16)}catch{}}
    // Native web contract: VIBE_ALBUM_COVER is the actual small album link,
    // while VIBE_ARTIST_COVER is a separate promotional portrait.
    for(const roots of [slots,allIn(scopes,VIBE_COVER,16)]){
      const exact=imagesIn(roots,'vibe-cover');if(exact.size)return exact;
      const styled=backgroundImages(roots,'vibe-cover');if(styled.size)return styled;
    }
    try{
      const localBars=allIn(scopes,VIBE_BAR,16),known=allIn(localBars,ENTITY_IMAGE,16);
      const exact=imagesIn(known,'vibe-player');if(exact.size)return exact;
      const local=imagesIn(localBars,'vibe-player');if(local.size)return local;
      const localBg=backgroundImages(localBars,'vibe-player');if(localBg.size)return localBg;
      const bars=document.querySelectorAll(VIBE_BAR),bar=imagesIn(bars,'vibe-player');if(bar.size)return bar;
      const barBg=backgroundImages(bars,'vibe-player');if(barBg.size)return barBg;
      if(wave){const area=imagesIn(allIn(scopes,WAVE_PLAY_AREA,16),'vibe-player');if(area.size)return area}
    }catch{}
    return scopedGeometryImages(wave)
  }
  function barImages(){try{const exact=Array.from(document.querySelectorAll(BAR_COVER)).slice(0,12),images=imagesIn(exact,'player');if(images.size)return images;const styled=backgroundImages(exact,'player');if(styled.size)return styled;return imagesIn(document.querySelectorAll(PLAYER),'player')}catch{return new Map()}}
  function firstText(roots,selector){
    try{for(const area of roots){if(!visible(area))continue;for(const el of area.querySelectorAll(selector)){if(!visible(el))continue;const value=text(el.textContent).trim();if(value)return value}}}catch{}return ''
  }
  function findFullscreen(){
    // The native desktop modal stays on the playlist/album URL. Never infer
    // fullscreen from URL, body size, or an arbitrary page image.
    let best=null,area=0,count=0;
    try{for(const panel of document.querySelectorAll(FULLSCREEN)){
      if(count++>=8)break;if(!visible(panel))continue;
      const box=panel.getBoundingClientRect?.();if(!box||box.width<300||box.height<200)continue;
      if(typeof innerWidth==='number'&&(box.width<innerWidth*.45||box.right<=0||box.left>=innerWidth))continue;
      if(typeof innerHeight==='number'&&(box.height<innerHeight*.45||box.bottom<=0||box.top>=innerHeight))continue;
      if(box.width*box.height>=area){area=box.width*box.height;best=panel}
    }}catch{}return best
  }
  function updateFullscreen(panel){
    if(panel!==fullscreenRoot){fullscreenRoot?.removeAttribute(FULLSCREEN_ATTR);fullscreenRoot=panel}
    if(panel&&panel.getAttribute(FULLSCREEN_ATTR)!=='on')panel.setAttribute(FULLSCREEN_ATTR,'on');
  }
  function fullscreenImages(panel){
    if(!panel)return new Map();
    let coverRoots=[],posterRoots=[];
    try{coverRoots=Array.from(panel.querySelectorAll(FULLSCREEN_COVER)).slice(0,12);posterRoots=Array.from(panel.querySelectorAll(FULLSCREEN_POSTER)).slice(0,12)}catch{}
    const direct=imagesIn(coverRoots,'fullscreen');if(direct.size)return direct;
    const nested=imagesIn(posterRoots,'fullscreen');if(nested.size)return nested;
    return backgroundImages(coverRoots,'fullscreen');
  }
  function waveRegion(el){
    if(!visible(el))return false;const b=el.getBoundingClientRect?.();if(!b||b.width<300||b.height<200)return false;
    if(typeof innerWidth==='number'&&(b.width<innerWidth*.30||b.right<=0||b.left>=innerWidth))return false;
    if(typeof innerHeight==='number'&&(b.height<innerHeight*.30||b.bottom<=0||b.top>=innerHeight))return false;
    return true
  }
  function findWave(){
    // Exact known My Wave component, never inferred from generic home route or artwork.
    for(const selector of WAVE_ROOTS){try{let best=null,size=0,count=0;
      for(const node of document.querySelectorAll(selector)){if(count++>=12)break;if(!waveRegion(node))continue;const b=node.getBoundingClientRect();if(b.width*b.height>=size){best=node;size=b.width*b.height}}
      if(best)return best;
    }catch{}}
    // Newer versions may rename the internal component, but the explicit wave
    // layout plus a native current-player control remains adequate evidence.
    try{for(const shell of Array.from(document.querySelectorAll(WAVE_KNOWN_SHELL)).slice(0,8)){
      if(!waveRegion(shell))continue;
      if(shell.querySelector?.(VIBE_BAR+', [data-test-id="MY_VIBE_PAUSE_BUTTON"], [data-test-id="MY_VIBE_PLAY_BUTTON"]'))return shell;
    }}catch{}return null
  }
  function updateWave(wave){
    let shell=null;
    if(wave){try{shell=wave.closest?.(WAVE_LAYOUT)||wave.closest?.(WAVE_WRAP)||wave}catch{shell=wave}}
    if(waveRoot!==wave){waveRoot?.removeAttribute(WAVE_ATTR);waveRoot=wave}
    if(waveShell!==shell){waveShell?.removeAttribute(WAVE_SHELL_ATTR);waveShell=shell}
    if(wave&&wave.getAttribute(WAVE_ATTR)!=='on')wave.setAttribute(WAVE_ATTR,'on');
    if(shell&&shell.getAttribute(WAVE_SHELL_ATTR)!=='on')shell.setAttribute(WAVE_SHELL_ATTR,'on');
  }
  function readCover(panel=findFullscreen(),wave=panel?null:findWave()){
    const meta=metadata(),preferred=metadataCover(meta),vibes=panel?fullscreenImages(panel):vibeImages(wave),bars=barImages(),metaIdentity=identity(preferred);
    const exact=vibes.size===1?vibes.values().next().value:null;
    const match=vibes.get(metaIdentity)||bars.get(metaIdentity);
    let title='',artist='';
    try{const roots=panel?[panel]:wave?[...waveScopes(wave),...document.querySelectorAll(VIBE_BAR)]:document.querySelectorAll(VIBE_BAR);title=firstText(roots,panel?FULLSCREEN_TITLE:VIBE_TITLE);artist=firstText(roots,panel?FULLSCREEN_ARTIST:VIBE_ARTIST)}catch{}
    const titleMatches=!(panel||wave)||!title||!text(meta?.title)||title.trim().toLowerCase()===text(meta?.title).trim().toLowerCase();
    // A visible native fullscreen poster is authoritative, even if the media
    // session or background My Wave player still describes the former track.
    let candidate=null;
    if(exact){candidate=exact;if(preferred&&identity(exact.url)===metaIdentity&&resolution(preferred)>resolution(exact.url))candidate={...exact,url:preferred}}
    else if(preferred&&titleMatches)candidate={url:preferred,img:match?.img||null,node:match?.node||null,source:match?.source||'metadata',kind:match?.kind||'metadata'};
    else if(!panel&&!wave&&!vibes.size&&bars.size===1&&titleMatches)candidate=bars.values().next().value;
    const metaMatches=titleMatches&&(!exact||!preferred||identity(exact.url)===metaIdentity);
    title=title||(metaMatches?text(meta?.title):'');artist=artist||(metaMatches&&(!title||title===text(meta?.title))?text(meta?.artist):'');
    const original=candidate?.url||'',kind=candidate?.kind||'none';
    const url=(kind==='fullscreen'||kind.startsWith('vibe-'))?largerTrackCover(original,kind):original;
    const fallbackUrl=url!==original?original:'';return {url,fallbackUrl,img:candidate?.img||null,node:candidate?.node||candidate?.img||null,source:candidate?.source||'none',kind,title,artist,key:url?'image:'+url:'track:'+title+'|'+artist+'|'+text(meta?.album),fullscreen:!!panel,wave:!!wave}
  }
  function fallback(seed){
    if(seed==='track:||')return FALLBACK[0];
    let hash=2166136261;for(let i=0;i<seed.length;i++){hash=Math.imul(hash^seed.charCodeAt(i),16777619)}
    return FALLBACK[(hash>>>0)%FALLBACK.length]
  }
  function brighten(rgb){
    let [r,g,b]=rgb.map(v=>v/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
    if(d<.08)return '';
    let h=(max===r?(g-b)/d+(g<b?6:0):max===g?(b-r)/d+2:(r-g)/d+4)*60;
    const l=.76,s=.68,c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h/60%2-1)),m=l-c/2;
    const values=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
    return '#'+values.map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('')
  }
  function sample(img){
    try{
      if(!img||!img.naturalWidth||!img.naturalHeight)return '';
      const canvas=document.createElement('canvas');canvas.width=canvas.height=24;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return '';
      ctx.drawImage(img,0,0,24,24);
      const data=ctx.getImageData(0,0,24,24).data,bins=new Map();
      for(let i=0;i+3<data.length;i+=4){
        const r=data[i],g=data[i+1],b=data[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b),delta=hi-lo;
        if(data[i+3]<160||hi<45||lo>228||delta<25)continue;
        const id=(r>>5)*64+(g>>5)*8+(b>>5),w=.4+delta/255;
        let bin=bins.get(id);if(!bin){bin=[0,0,0,0];bins.set(id,bin)}
        bin[0]+=w;bin[1]+=r*w;bin[2]+=g*w;bin[3]+=b*w;
      }
      let best=null;for(const bin of bins.values())if(!best||bin[0]>best[0])best=bin;
      return best?brighten(best.slice(1).map(v=>v/best[0])):''
    }catch{return ''} // Cross-origin canvas taint and unsupported images are normal.
  }
  function setAccent(hex){
    if(!root||!enabled)return;
    root.style.setProperty(VARS[0],hex);
    root.style.setProperty(VARS[1],[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(','));
  }
  function applyPreset(){
    if(!enabled||!root)return;
    if(root.getAttribute(MODE_ATTR)!==stageMode)root.setAttribute(MODE_ATTR,stageMode);
    const normalized=String(stageIntensity/100);
    if(root.style.getPropertyValue(INTENSITY)!==normalized)root.style.setProperty(INTENSITY,normalized);
  }
  function clearRoot(target){if(target){target.removeAttribute(ATTR);target.removeAttribute(MODE_ATTR);target.removeAttribute(COVER_ATTR);for(const v of VARS)target.style.removeProperty(v)}}
  function ensureHost(nativeSurface){
    const target=document.documentElement;if(!target)return false;
    if(root!==target){clearRoot(root);root=target;key=null;root.setAttribute(ATTR,'on')}
    if(root.getAttribute(ATTR)!=='on')root.setAttribute(ATTR,'on');
    applyPreset();
    // Native fullscreen/Wave is painted directly; no redundant fixed wallpaper DOM.
    if(nativeSurface){host?.remove();host=null;return true}
    if(document.body&&host?.parentNode!==document.body){
      host?.remove();host=null;
      if(!document.getElementById(HOST)){host=document.createElement('div');host.id=HOST;host.setAttribute('aria-hidden','true');host.setAttribute('data-fc-owned','atmosphere');document.body.append(host)}
    }
    return true
  }
  function cancelSample(){
    if(!pending)return;
    const p=pending;pending=null;clearTimeout(p.timer);p.image.onload=p.image.onerror=null;
    // Stop only our detached sampling image, never an image owned by the web player.
    try{p.image.removeAttribute('src')}catch{}
  }
  function cache(key,accent){paletteCache.delete(key);paletteCache.set(key,accent);while(paletteCache.size>20)paletteCache.delete(paletteCache.keys().next().value)}
  function sampleLocal(current){
    const img=current.img;const shown=img?safeCover(img.currentSrc||img.src,true,img.complete===true&&img.naturalWidth>=24&&img.naturalHeight>=24):'';if(!shown||identity(shown)!==identity(current.url)||!img?.complete||!img.naturalWidth||!img.naturalHeight||localTried.get(img)===current.url)return false;
    localTried.set(img,current.url);const accent=sample(img);if(!accent)return false;
    generation++;cancelSample();cache(current.key,accent);setAccent(accent);return true
  }
  function inspect(){
    if(!enabled||suspended||document.hidden)return;
    const panel=findFullscreen(),wave=panel?null:findWave();updateFullscreen(panel);updateWave(wave);if(!ensureHost(panel||wave))return;
    const current=readCover(panel,wave);currentTrack=current;if(current.url){if(root.getAttribute(COVER_ATTR)!=='on')root.setAttribute(COVER_ATTR,'on')}else root.removeAttribute(COVER_ATTR);const fallbackCss=current.fallbackUrl?'url('+JSON.stringify(current.fallbackUrl)+')':'none';if(root.style.getPropertyValue('--fc-cover-fallback')!==fallbackCss)root.style.setProperty('--fc-cover-fallback',fallbackCss);if(current.key===key){if(current.url)sampleLocal(current);return}
    key=current.key;generation++;cancelSample();const gen=generation;
    root.style.setProperty(VARS[2],current.url?'url('+JSON.stringify(current.url)+')':'none');
    const base=fallback(key);setAccent(paletteCache.get(key)||base);
    if(!current.url||sampleLocal(current)||paletteCache.has(key))return;
    // Try CORS once per cover using a small bounded independent image request.
    // This needs no extension host permissions and sends no extra token/header.
    try{
      const image=new Image();image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';
      const finish=(loaded)=>{
        if(!enabled||suspended||document.hidden||gen!==generation||pending?.image!==image)return;
        const accent=loaded?sample(image):'';cancelSample();
        if(readCover().key!==current.key){key=null;inspect();return}
        cache(current.key,accent||base);if(accent)setAccent(accent)
      };
      pending={image,timer:setTimeout(()=>finish(false),4500)};image.onload=()=>finish(true);image.onerror=()=>finish(false);image.src=current.fallbackUrl||current.url;
    }catch{cancelSample();cache(key,base)}
  }
  function stopPolling(){if(interval!==null){clearInterval(interval);interval=null}if(pending){generation++;cancelSample();key=null}}
  function resume(){
    if(!enabled||suspended||document.hidden)return;
    inspect();if(interval===null)interval=setInterval(inspect,1500)
  }
  function visibility(){if(document.hidden)stopPolling();else resume()}
  function pagehide(){suspended=true;stopPolling()}
  function pageshow(){suspended=false;resume()}
  function setEnabled(on){
    on=on===true;if(on===enabled)return;enabled=on;
    if(on){
      suspended=false;key=null;document.addEventListener('visibilitychange',visibility);
      window.addEventListener('pagehide',pagehide);window.addEventListener('pageshow',pageshow);resume();return
    }
    generation++;stopPolling();key=null;currentTrack=null;updateFullscreen(null);updateWave(null);paletteCache.clear();localTried=new WeakMap();host?.remove();host=null;clearRoot(root);root=null;
    document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pagehide);window.removeEventListener('pageshow',pageshow)
  }
  function updatePreset(values){
    const has=(k)=>Object.prototype.hasOwnProperty.call(values,k);
    if(has('stageMode'))stageMode=['cover','pulse','orbit'].includes(values.stageMode)?values.stageMode:'cover';
    if(has('stageIntensity'))stageIntensity=typeof values.stageIntensity==='number'&&Number.isFinite(values.stageIntensity)?Math.max(0,Math.min(100,values.stageIntensity)):65;
    // Keep mode changes independent of cover selection and rendering lifecycle.
    // In particular, changing presets does not recreate the host or resample artwork.
    if(has('themeEnabled'))setEnabled(values.themeEnabled===undefined||values.themeEnabled===true);
    applyPreset();
  }
  // Shared within this content script's isolated world only; external pages cannot call it.
  globalThis.FKThemeState=Object.freeze({getCurrentTrack:()=>enabled&&currentTrack?{...currentTrack}:null,getFullscreenRoot:()=>enabled?fullscreenRoot:null,getWaveRoot:()=>enabled?waveRoot:null,getWaveShell:()=>enabled?waveShell:null});
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local')return;
    const values={};
    for(const k of SETTINGS)if(Object.prototype.hasOwnProperty.call(changes,k)){changedKeys.add(k);values[k]=changes[k].newValue}
    updatePreset(values);
  });
  chrome.storage.local.get(SETTINGS).then(value=>{
    // A settings change may arrive before storage.get resolves. Merge untouched
    // keys only: a quick mode change must not accidentally discard themeEnabled.
    const values={};
    for(const k of SETTINGS)if(!changedKeys.has(k))values[k]=value?.[k];
    updatePreset(values);
  }).catch(()=>{});
})();

;
});
runRendererComponent(rendererComponents,"wave-decoration",()=>{
;
/* Native My Wave background cleanup. Suppress only verified native decoration;
   never replace artwork, add DOM, alter hit targets or touch the audio player. */
(()=>{
 'use strict';
 const WAVE='[data-fc-wave="on"]',SHELL='[data-fc-wave-shell="on"]',ATTR='data-fc-wave-decoration';
 const EXACT='[class*="VibePage_vibeAnimation"], [class*="VibePage_bigCardPanelBackground__"], [class*="VibePage_bigCardPanelBackground_visible__"], [class*="VibeWidgetAnimation_root"], [class*="VibeCanvas"], [class*="VibeAnimation_root__"], [class*="VibeAnimation_root_visible__"]';
 const FALLBACK='canvas, svg, [class*="Background"], [class*="background"], [class*="Backdrop"], [class*="backdrop"], [class*="Animation"], [class*="Gradient"], [class*="gradient"], [class*="Shader"], [class*="shader"], [aria-hidden="true"], [style*="pointer-events"]';
 const PROTECTED='button, a, input, select, textarea, video, audio, [role="button"], [role="link"], [role="slider"], [role="menuitem"], [role="switch"], [role="checkbox"], [contenteditable="true"], [tabindex]:not([tabindex="-1"]), [data-fc-owned], [class*="VibeArtistCover_root"], [class*="VibePage_artistCover__"], [class*="VibePage_albumCover__"], [class*="VibePlayerBar_root"], [class*="VibePlayerControls_root"], [class*="VibePage_wheel__"], [class*="PlayerBarDesktop_root"], [class*="PlayerBarDesktopWithBackgroundProgressBar_root"], [data-test-id="VIBE_PLAYERBAR"], [data-test-id="PLAYERBAR_DESKTOP"], [class*="FullscreenPlayerDesktop_root"], [data-test-id="FULLSCREEN_PLAYER_MODAL"]';
 const PLAYER_BLOCK='[class*="VibePage_playerBlock__"]';
 let marked=new Set(),timer=null,suspended=false,observer=null;
 let forced;try{forced=globalThis.matchMedia?.('(forced-colors: active)')}catch{}
 const active=()=>!suspended&&!document.hidden&&forced?.matches!==true&&document.documentElement?.getAttribute('data-fc-theme')==='on';
 function find(selector,scope=document,limit=180){try{return Array.from(scope.querySelectorAll(selector)).slice(0,limit)}catch{return []}}
 function rect(el){
  try{if(!el||el.hidden||el.isConnected===false||el.getClientRects&&!el.getClientRects().length)return null;
   const st=globalThis.getComputedStyle?.(el);if(!st||st.display==='none'||st.visibility==='hidden')return null;
   const {left,top,width,height}=el.getBoundingClientRect();if(![left,top,width,height].every(Number.isFinite)||width<1||height<1)return null;
   return {left,top,right:left+width,bottom:top+height,width,height};
  }catch{return null}
 }
 function coverage(a,b){if(!a||!b)return 0;return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))/(b.width*b.height)}
 function inPositionedLayer(node,scope){for(let el=node,i=0;el&&el!==scope&&i<5;el=el.parentElement||el.parentNode,i++){const pos=globalThis.getComputedStyle?.(el)?.position;if(pos==='absolute'||pos==='fixed')return true}return false}
 function canDecorate(node,scope,waveBox,scopeBox,known){
  if(node===scope||node===document.body||node===document.documentElement)return false;
  try{
   if(node.matches?.(WAVE)||node.matches?.(SHELL)||node.closest?.(PROTECTED)||find(PROTECTED,node,1).length)return false;
   // A confirmed background may sit inside the broad playerBlock layout,
   // but the wrapper itself and unknown children are never hidden.
   if(node.matches?.(PLAYER_BLOCK)||find(PLAYER_BLOCK,node,1).length||!known&&node.closest?.(PLAYER_BLOCK))return false;
   const tag=String(node.tagName||'').toUpperCase(),box=rect(node),st=globalThis.getComputedStyle?.(node);
   if(!box||!st||box.width<48||box.height<48)return false;
   // Meaningful copy cannot be a purely decorative background. A canvas has
   // no visible DOM text; a decorative SVG may have only title/desc metadata.
   if(tag!=='CANVAS'&&String(node.textContent||'').trim()!=='')return false;
   const positioned=inPositionedLayer(node,scope),inert=st.pointerEvents==='none';
   const large=box.width>=220&&box.height>=180&&(coverage(box,waveBox)>=.64||coverage(box,scopeBox)>=.58);
   // Exact VibePage background/animation slots are confirmed native CSS
   // decoration (including pseudo-elements). Their class never licenses
   // hiding controls, text or a clickable artist portrait.
   if(known){
    const name=String(node.className?.baseVal||node.className||'');
    if(/VibePage_(?:vibeAnimation|bigCardPanelBackground(?:_visible)?__)/.test(name))return positioned||inert;
    return (positioned||inert)&&large;
   }
   // Conservative fallback for class-hash churn: full-sized, positioned,
   // already pointer-transparent art only. Never infer from an arbitrary IMG,
   // interactive wrapper, controls or a small canvas (e.g. our spectrum).
   if(!large||!inert||!positioned)return false;
   if(tag==='CANVAS'||tag==='SVG')return true;
   return tag==='DIV'&&typeof st.backgroundImage==='string'&&st.backgroundImage!=='none'&&st.backgroundImage.trim()!=='';
  }catch{return false}
 }
 function clear(){for(const node of marked){if(node.getAttribute(ATTR)==='hidden')node.removeAttribute(ATTR)}marked.clear()}
 function scopes(){
  const roots=find(WAVE,document,8),result=[];
  for(const wave of roots){const box=rect(wave);if(!box||box.width<200||box.height<180)continue;
   const shell=wave.closest?.(SHELL)||wave;const shellBox=rect(shell)||box;
   result.push({scope:wave,waveBox:box,scopeBox:box});if(shell!==wave)result.push({scope:shell,waveBox:box,scopeBox:shellBox})
  }return result
 }
 function inspect(){
  if(!active()){stop();return}
  const next=new Set(),areas=scopes();if(!areas.length){stop();return}
  for(const {scope,waveBox,scopeBox} of areas){
   const known=find(EXACT,scope,80),candidates=find(FALLBACK,scope,220);
   for(const node of known)if(canDecorate(node,scope,waveBox,scopeBox,true))next.add(node);
   for(const node of candidates)if(!next.has(node)&&canDecorate(node,scope,waveBox,scopeBox,false))next.add(node);
  }
  for(const node of marked)if(!next.has(node)&&node.getAttribute(ATTR)==='hidden')node.removeAttribute(ATTR);
  for(const node of next)if(node.getAttribute(ATTR)!=='hidden')node.setAttribute(ATTR,'hidden');
  marked=next;
 }
 function stop(){if(timer!==null){clearInterval(timer);timer=null}clear()}
 function sync(){if(!active()||!scopes().length){stop();return}inspect();if(timer===null)timer=setInterval(inspect,800)}
 function visibility(){if(document.hidden)stop();else sync()}
 function pagehide(){suspended=true;stop()}
 function pageshow(){suspended=false;sync()}
 // Listen only to our theme/surface markers, not the site's per-frame DOM
 // updates. Bounded polling exists only on a visible themed My Wave surface.
 try{observer=new MutationObserver(sync);observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-fc-theme','data-fc-wave','data-fc-wave-shell']})}catch{}
 document.addEventListener('DOMContentLoaded',sync,{once:true});document.addEventListener('visibilitychange',visibility);
 window.addEventListener('pagehide',pagehide);window.addEventListener('pageshow',pageshow);window.addEventListener('resize',sync);forced?.addEventListener?.('change',sync);sync();
})();

;
});
runRendererComponent(rendererComponents,"stage-visual",()=>{
;
/* Atmosphere Stage: original local-only canvas renderer.
   Spectrum values are supplied by the tab-audio analyser. This module owns no
   audio, network, DOM mutation except canvas size, timers, or animation loop. */
(()=>{
 'use strict';
 const TAU=Math.PI*2, N=120, MAX_BINS=48, MAX_PIXELS=3200000;
 const clamp=(n,min=0,max=1)=>typeof n==='number'&&Number.isFinite(n)?Math.min(max,Math.max(min,n)):min;
 const lerp=(a,b,t)=>a+(b-a)*t;
 const circle=Array.from({length:N},(_,i)=>{const a=i/N*TAU-Math.PI/2;return [Math.cos(a),Math.sin(a)]});
 const getColor=value=>typeof value==='string'&&/^#[a-f\d]{6}$/i.test(value)?value:'#c5efa1';
 const rgba=(hex,alpha)=>`rgba(${parseInt(hex.slice(1,3),16)},${parseInt(hex.slice(3,5),16)},${parseInt(hex.slice(5,7),16)},${clamp(alpha)})`;
 const white=(alpha)=>`rgba(255,255,255,${clamp(alpha)})`;
 const sample=(values,t)=>{
  const count=values.length;if(!count)return 0;
  const x=clamp(t)*(count-1),index=Math.floor(x);
  return lerp(values[index],values[Math.min(count-1,index+1)],x-index);
 };
 // Decorative dust placement uses a fixed seed; it never simulates a beat.
 const dust=Array.from({length:42},(_,i)=>{
  const fract=n=>n-Math.floor(n);
  return {a:TAU*fract(Math.sin((i+1)*127.1)*43758.5453),
   r:.335+.146*fract(Math.sin((i+7)*311.7)*19487.123),
   d:.65+1.25*fract(Math.sin((i+9)*61.7)*35812.736),
   alpha:.13+.29*fract(Math.sin((i+13)*91.9)*15894.31)};
 });
 function create(canvas){
  let ctx;try{ctx=canvas?.getContext?.('2d',{alpha:true})}catch{}
  let destroyed=false,prevTime=null,phase=0,smoothEnergy=0,previousMode='',lastWidth=0,lastHeight=0;
  const smooth=new Float32Array(MAX_BINS);
  let motion;try{motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')}catch{}
  function resetResponse(){smooth.fill(0);smoothEnergy=0;phase=0;prevTime=null}
  function ring(x,y,r,width,color){
   if(!(r>0))return;
   ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  function bloom(x,y,innerR,r,color,a){
   if(!(r>innerR&&r>0))return;
   const g=ctx.createRadialGradient(x,y,innerR,x,y,r);
   g.addColorStop(0,rgba(color,a*.26));g.addColorStop(.48,rgba(color,a));g.addColorStop(1,rgba(color,0));
   ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function particles(cx,cy,s,color,amount,live){
   for(let i=0;i<dust.length;i++){
    const p=dust[i],band=sample(smooth,i/(dust.length-1));
    const radius=s*(p.r+(live?band*.013*amount:0));
    const angle=p.a+(live?phase*(i%2===0?1:-1)*.025:0);
    const x=cx+Math.cos(angle)*radius,y=cy+Math.sin(angle)*radius;
    ctx.beginPath();ctx.arc(x,y,p.d*(s/600)*(1+(live?band*.55*amount:0)),0,TAU);
    ctx.fillStyle=rgba(color,p.alpha*(.55+amount*.36)+(live?band*.24:0));ctx.fill();
   }
  }
  // Curved closed paths from a mirrored FFT profile. Mirroring keeps both
  // sides balanced while actual input frequencies still determine each peak.
  function spectrumPath(cx,cy,base,range){
   const points=new Array(N);
   for(let i=0;i<N;i++){
    const folded=i<N/2?i/(N/2):(N-i)/(N/2);
    const power=sample(smooth,folded);
    // Slight adjacent-bin smoothing removes needle spikes without inventing motion.
    const p=(power*.68+sample(smooth,folded-.013)*.16+sample(smooth,folded+.013)*.16);
    const r=base+range*p;
    points[i]=[cx+circle[i][0]*r,cy+circle[i][1]*r];
   }
   const last=points[N-1];ctx.beginPath();ctx.moveTo((last[0]+points[0][0])*.5,(last[1]+points[0][1])*.5);
   for(let i=0;i<N;i++){
    const a=points[i],b=points[(i+1)%N];ctx.quadraticCurveTo(a[0],a[1],(a[0]+b[0])*.5,(a[1]+b[1])*.5);
   }
   ctx.closePath();
  }
  function orbit(cx,cy,s,color,amount,live){
   const base=s*.32,e=live?smoothEnergy*amount:0,amp=live?amount:0;
   const unit=Math.max(.7,s/620);
   bloom(cx,cy,s*.25,s*.495,color,.12+.17*e);
   ring(cx,cy,s*.304,.8*unit,rgba(color,.20));
   ring(cx,cy,s*.332,.8*unit,rgba(color,.17));
   ring(cx,cy,s*.407,.6*unit,white(.10));
   // Luminous, softly tapering spectral band. It stays circular without audio.
   const range=s*.075*amp;
   spectrumPath(cx,cy,base+.008*s,range);
   ctx.fillStyle=rgba(color,.08+e*.07);ctx.fill();
   ctx.lineWidth=(5.5+e*5)*unit;ctx.strokeStyle=rgba(color,.09+e*.08);ctx.stroke();
   ctx.lineWidth=(1.9+e*.8)*unit;ctx.strokeStyle=rgba(color,.68+e*.25);ctx.stroke();
   spectrumPath(cx,cy,base-.007*s,range*.62);ctx.lineWidth=.85*unit;ctx.strokeStyle=white(.30+e*.20);ctx.stroke();
   // Sparse spectral rays are linked to bins and only emerge with a real signal.
   if(live){
    for(let i=0;i<48;i++){
     const t=i<=24?i/24:(48-i)/24,p=sample(smooth,t)*amount;
     if(p<.08)continue;
     const a=i/48*TAU-Math.PI/2,r1=s*(.356+.066*p),r2=r1+s*.022*p;
     ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1);ctx.lineTo(cx+Math.cos(a)*r2,cy+Math.sin(a)*r2);
     ctx.lineWidth=unit;ctx.strokeStyle=rgba(color,.12+.43*p);ctx.stroke();
    }
   }
  }
  // Native artwork has little or no surrounding gutter. This compact variant
  // draws the true spectral contour within the existing circular edge, with
  // no filled center or extra artwork; it fits a canvas the size of the cover.
  function nativeOrbit(cx,cy,s,color,amount,live){
   const e=live?smoothEnergy*amount:0,amp=live?amount:0,unit=Math.max(.7,s/450);
   const base=s*.421,range=s*.048*amp;
   ring(cx,cy,s*.489,.85*unit,rgba(color,.36));
   spectrumPath(cx,cy,base,range);
   ctx.lineWidth=(5.4+e*3.1)*unit;ctx.strokeStyle='rgba(0,0,0,.42)';ctx.stroke();
   ctx.lineWidth=(4.2+e*2.7)*unit;ctx.strokeStyle=rgba(color,.22+e*.25);ctx.stroke();
   ctx.lineWidth=(1.65+e*.8)*unit;ctx.strokeStyle=rgba(color,.88+e*.1);ctx.stroke();
   spectrumPath(cx,cy,base+.009*s,range*.90);ctx.lineWidth=.65*unit;ctx.strokeStyle=white(.55+e*.23);ctx.stroke();
  }
  function edgeDust(cx,cy,s,color,amount,live,mode){
   for(let i=0;i<24;i++){
    const p=dust[i],band=sample(smooth,i/23),a=p.a+(live?phase*.018*(i%2?1:-1):0);
    const dx=Math.cos(a),dy=Math.sin(a),edge=mode==='pulse'?1/Math.max(Math.abs(dx),Math.abs(dy)):1;
    const r=s*(.466+(p.r-.335)*.10+(live?band*.009*amount:0))*edge;
    ctx.beginPath();ctx.arc(cx+dx*r,cy+dy*r,Math.max(.5,s/450)*p.d*(live?1+band*.4:1),0,TAU);
    ctx.fillStyle=rgba(color,p.alpha*.6+(live?band*.35:0));ctx.fill();
   }
  }
  function pulse(cx,cy,s,color,amount,live){
   const e=live?smoothEnergy*amount:0;
   bloom(cx,cy,s*.19,s*.495,color,.13+.24*e);
   // Four delicate corner brackets avoid the central square artwork, gently
   // opening and intensifying with the measured signal (not wall-clock time).
   const half=s*(.35+.027*e),len=s*(.055+.013*e),round=s*.018,unit=Math.max(.7,s/620);
   for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const x=cx+sx*half,y=cy+sy*half;
    ctx.beginPath();ctx.moveTo(x-sx*len,y);ctx.lineTo(x-sx*round,y);ctx.quadraticCurveTo(x,y,x,y-sy*round);ctx.lineTo(x,y-sy*len);
    ctx.lineWidth=3.5*unit;ctx.strokeStyle=rgba(color,.07+.11*e);ctx.stroke();
    ctx.lineWidth=1.1*unit;ctx.strokeStyle=rgba(color,.42+.43*e);ctx.stroke();
   }
  }
  function clear(){if(!ctx)return;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width||0,canvas.height||0)}
  function render(frame={}){
   if(destroyed||!ctx||!canvas)return false;
   const rect=canvas.getBoundingClientRect?.(),w=rect?.width,h=rect?.height;
   if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return false;
   const dpr=clamp(globalThis.devicePixelRatio||1,1,2);
   const ratio=Math.min(dpr,Math.sqrt(MAX_PIXELS/(w*h)),4096/w,4096/h);
   const width=Math.max(1,Math.floor(w*ratio)),height=Math.max(1,Math.floor(h*ratio));
   if(width!==lastWidth||height!==lastHeight){canvas.width=width;canvas.height=height;lastWidth=width;lastHeight=height}
   frame=frame&&typeof frame==='object'?frame:{};
   const mode=frame.mode==='pulse'||frame.mode==='orbit'?frame.mode:'cover';
   const color=getColor(frame.accent),amount=clamp(frame.intensity??65,0,100)/100;
   const supplied=frame.bins;
   const bins=Array.isArray(supplied)||(ArrayBuffer.isView(supplied)&&typeof supplied.slice==='function')
    ?Array.from(supplied.slice(0,MAX_BINS),v=>clamp(v)):[];
   const energy=clamp(frame.energy),reduced=motion?.matches===true;
   const live=frame.active===true&&!reduced&&amount>0&&(energy>.002||bins.some(v=>v>.002));
   if(previousMode!==mode){resetResponse();previousMode=mode}
   if(live){
    const t=globalThis.performance?.now?.()??Date.now(),dt=prevTime===null?16:clamp(t-prevTime,0,100);
    for(let i=0;i<smooth.length;i++){
     const target=sample(bins,i/(smooth.length-1)),current=smooth[i];
     smooth[i]=prevTime===null?target:lerp(current,target,1-Math.exp(-dt/(target>current?40:140)));
    }
    smoothEnergy=prevTime===null?energy:lerp(smoothEnergy,energy,1-Math.exp(-dt/(energy>smoothEnergy?48:155)));
    phase=(phase+Math.max(energy,0)*amount*dt/1000)%1000;prevTime=t;
   }else resetResponse();
   clear();ctx.setTransform(width/w,0,0,height/h,0,0);ctx.lineJoin='round';ctx.lineCap='round';
   const cx=w/2,cy=h/2,s=Math.min(w,h);
   if(mode==='orbit'){if(frame.nativeEdge===true)nativeOrbit(cx,cy,s,color,amount,live);else orbit(cx,cy,s,color,amount,live)}
   else if(mode==='pulse'&&frame.nativeEdge!==true)pulse(cx,cy,s,color,amount,live);
   // Cover-only remains a calm, unanimated background; particles are optional.
   else if(frame.particles===true&&!reduced)bloom(cx,cy,s*.26,s*.495,color,.065);
   if(frame.particles===true&&!reduced){if(frame.nativeEdge===true&&mode!=='cover')edgeDust(cx,cy,s,color,amount,live,mode);else if(frame.nativeEdge!==true)particles(cx,cy,s,color,amount,mode==='cover'?false:live)}
   return true;
  }
  function destroy(){if(destroyed)return;clear();resetResponse();destroyed=true;ctx=null;}
  return Object.freeze({render,destroy});
 }
 globalThis.FKStageVisual=Object.freeze({create});
})();

;
});
runRendererComponent(rendererComponents,"native-visual",()=>{
;
/* Native Atmosphere • in-place enhancement of existing player artwork only.
   No panel, duplicate image, body overlay, audio ownership or page API hooks. */
(()=>{
 'use strict';
 const FULL='[class*="FullscreenPlayerDesktop_root__"], [data-test-id="FULLSCREEN_PLAYER_MODAL"], [data-testid="FULLSCREEN_PLAYER_MODAL"]';
 const FULL_ART='[class*="FullscreenPlayerDesktopPoster_cover__"]';
 const VIBE='[class*="VibePage_root__"], [class*="VibeBlock_root__"]';
 const VIBE_ART='[class*="VibePage_albumCover__"]:not([class*="VibePage_albumCover_hidden__"]), [data-test-id="VIBE_ALBUM_COVER"], [data-testid="VIBE_ALBUM_COVER"]';
 const BAR='[data-test-id="PLAYERBAR_DESKTOP_COVER_CONTAINER"], [data-testid="PLAYERBAR_DESKTOP_COVER_CONTAINER"], [class*="PlayerBarDesktop_coverContainer__"], [class*="PlayerBarDesktopWithBackgroundProgressBar_coverContainer__"], [class*="VibePlayerBar_root__"], [data-test-id="VIBE_PLAYERBAR"]';
 const FULL_WRAPPER='[class*="FullscreenPlayerDesktopPoster_root__"]';
 const CONTROL='button,a[href],input,select,textarea,[role="button"],[role="link"],[role="slider"],[contenteditable="true"],h1,h2,h3,[role="heading"],[class*="FullscreenPlayerDesktopContent_title__"],[class*="FullscreenPlayerDesktopContent_artists__"],[class*="FullscreenPlayerDesktopContent_syncLyricsContent__"],[class*="FullscreenPlayerDesktopControls_root__"],[class*="FullscreenPlayerDesktopContent_slider__"],[class*="VibePage_entityMetaBody__"],[class*="VibePlayerbarTimecodeContent_trackName__"],[class*="VibePlayerbarTrackName_trackNameText__"],[class*="VibePlayerbarMeta_trackNameText__"],[class*="VibePlayerControls_root__"]';
 const CDN=new Set(['music-avatars.music.yandex.net','avatars.yandex.net','avatars.mds.yandex.net','avatars.mdst.yandex.net','avatars.mds.yandex.com','avatars.mdst.yandex.com']);
 const unit=v=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
 let timer=null,stale=null,last=null,enabled=false,suspended=false,particles=false,changed=new Set(),observer=null,scrollTimer=null,lastPath=null,lastPreset=null;
 let decorated=new Map(),ring=null,blurSurface=null,blurClass=null;
 let motion,forced;try{motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');forced=globalThis.matchMedia?.('(forced-colors: active)')}catch{}
 const html=()=>document.documentElement;
 const visible=()=>!document.hidden&&!suspended;
 const desktop=()=>Number(globalThis.innerWidth)>=800&&Number(globalThis.innerHeight)>=460;
 const active=()=>enabled&&visible()&&desktop()&&forced?.matches!==true&&html()?.getAttribute('data-fc-theme')==='on';
 function approvedCover(value){
  if(typeof value!=='string'||value.length>2048||/[\u0000-\u001f\u007f\\]/.test(value))return '';
  try{const u=new URL(value,location.href||location.origin);if(u.protocol!=='https:'||u.port||u.username||u.password||(!CDN.has(u.hostname)&&u.origin!==location.origin))return '';
   if(!/^\/get-music-(?:content|user|misc)\//i.test(u.pathname)&&!(u.origin===location.origin&&/^\/(?:cover|covers|images\/covers)\//i.test(u.pathname)))return '';
   u.hash='';return u.href;
  }catch{return ''}
 }
 const assetKey=url=>url.replace(/\/\d{1,5}x\d{1,5}(?=\?|$)/,'').split('?')[0];
 function current(){
  let track=null;try{track=globalThis.FKThemeState?.getCurrentTrack?.()||null}catch{}
  const raw=html()?.style.getPropertyValue('--fc-cover')||'',m=/^url\((?:"([^"\n]+)"|'([^'\n]+)'|([^\s()]+))\)$/.exec(raw.trim());
  const url=approvedCover(track?.url)||approvedCover(m&&(m[1]||m[2]||m[3]));return {url,trusted:typeof track?.url==='string'&&track.url.length>0,img:track?.img||null,node:track?.node||track?.img||null,kind:track?.kind||'',source:track?.source||''};
 }
 function rect(el,allowDecorative=false){
  try{if(!el||el.hidden||el.isConnected===false||(!allowDecorative&&el.getAttribute('aria-hidden')==='true')||(el.getClientRects&&!el.getClientRects().length))return null;
   const style=globalThis.getComputedStyle?.(el);if(style&&(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0))return null;
   const {left,top,width,height}=el.getBoundingClientRect();if(![left,top,width,height].every(Number.isFinite)||width<1||height<1)return null;
   return {left,top,width,height,right:left+width,bottom:top+height};
  }catch{return null}
 }
 const viewport=()=>({left:0,top:0,right:innerWidth,bottom:innerHeight});
 const fits=(a,b,pad=0)=>a.left>=b.left+pad&&a.right<=b.right-pad&&a.top>=b.top+pad&&a.bottom<=b.bottom-pad;
 const intersects=(a,b,pad=0)=>a.left<b.right+pad&&a.right>b.left-pad&&a.top<b.bottom+pad&&a.bottom>b.top-pad;
 const square=(x,y,n)=>({left:x-n/2,top:y-n/2,right:x+n/2,bottom:y+n/2,width:n,height:n});
 function find(selector,scope=document,limit=120){try{return Array.from(scope.querySelectorAll(selector)).slice(0,limit)}catch{return []}}
 function exactArtwork(scope,selector,track,kind){
  const choices=[];
  for(const slot of find(selector,scope,18)){
   if(!rect(slot,selector!==BAR)||String(slot.className||'').includes('albumCover_hidden__'))continue;
   const isImage=String(slot.tagName).toUpperCase()==='IMG';const images=isImage?[slot]:find('img',slot,8);
   // Explicit poster/album-cover slots can be background images. They are
   // styled in place only; their own URL is never copied, replaced, or loaded.
   if(!images.length&&selector!==BAR){const st=globalThis.getComputedStyle?.(slot);if(st?.backgroundImage&&st.backgroundImage!=='none'&&!slot.matches?.(CONTROL)&&!find(CONTROL,slot,1).length)images.push(slot)}
   for(const node of images){
    let r=rect(node,selector!==BAR);if(r&&node.getAttribute('data-fc-native-scale')==='on'&&mode()==='pulse'&&node.offsetWidth>0&&node.offsetHeight>0){const w=node.offsetWidth,h=node.offsetHeight,left=r.left+(r.width-w)/2,top=r.top+(r.height-h)/2;r={left,top,width:w,height:h,right:left+w,bottom:top+h}}if(!r||r.width<28||r.height<28||r.width/r.height<.8||r.width/r.height>1.25||!fits(r,viewport()))continue;
    if(node.closest?.('[class*="VibePage_artistCover__"],[class*="VibeArtistCover_root__"],[class*="VibePage_wheel__"]'))continue;
    const src=approvedCover(node.currentSrc||node.src),match=node===track.img||!!(src&&track.url&&assetKey(src)===assetKey(track.url));
    // Generic bar may include recommendation art. Only decorate its matching
    // current artwork unless we have the exact native desktop cover container.
    if(selector===BAR&&!match&&slot.getAttribute('data-test-id')!=='PLAYERBAR_DESKTOP_COVER_CONTAINER')continue;
    const score=(match?1000000:0)+r.width*r.height;
    choices.push({node,slot,scope,r,kind:r.width>=140&&r.height>=140&&kind!=='compact'?'large':'compact',score})
   }
  }
  choices.sort((a,b)=>b.score-a.score);return choices[0]||null
 }
 function snapshotArtwork(track){
  const node=track.node;if(!node||!track.trusted||node.isConnected===false)return null;
  try{
   if(node.closest?.('[class*="VibePage_artistCover__"],[class*="VibeArtistCover_root__"],[class*="VibePage_wheel__"],[data-test-id="VIBE_ARTIST_COVER"],[data-testid="VIBE_ARTIST_COVER"],[data-fc-owned]'))return null;
   const tag=String(node.tagName||'').toUpperCase();if(!['IMG','DIV','SPAN'].includes(tag)||tag!=='IMG'&&(node.matches?.(CONTROL)||find(CONTROL,node,1).length||String(node.textContent||'').trim()))return null;
   let r=rect(node,true);if(r&&node.getAttribute('data-fc-native-scale')==='on'&&mode()==='pulse'&&node.offsetWidth>0&&node.offsetHeight>0){const w=node.offsetWidth,h=node.offsetHeight,left=r.left+(r.width-w)/2,top=r.top+(r.height-h)/2;r={left,top,width:w,height:h,right:left+w,bottom:top+h}}
   if(!r||r.width<28||r.height<28||r.width/r.height<.8||r.width/r.height>1.25||!fits(r,viewport()))return null;
   let scope=null;const api=globalThis.FKThemeState;
   for(const surface of [api?.getFullscreenRoot?.(),api?.getWaveRoot?.(),api?.getWaveShell?.()])if(surface&&surface.contains?.(node)){scope=surface;break}
   if(!scope){scope=node.closest?.(FULL)||node.closest?.(VIBE)||node.closest?.(BAR);}
   if(!scope||!rect(scope))return null;
   // Theme's selected native node (incl. background/lazy variants) is preferred
   // to guessing from classes. No URL is assigned to it, and no DOM is added.
   return {node,slot:node,scope,r,kind:r.width>=140&&r.height>=140&&track.kind!=='player'?'large':'compact',score:2000000}
  }catch{return null}
 }
 function nativeArtwork(){
  const track=current(),chosen=snapshotArtwork(track);if(chosen)return [chosen];const full=find(FULL,document,10).filter(n=>!!rect(n));
  if(full.length){for(const scope of full){const selected=exactArtwork(scope,FULL_ART,track,'large')||exactArtwork(scope,FULL_WRAPPER,track,'large');if(selected)return [selected]}return []}
  for(const scope of find(VIBE,document,12)){if(!rect(scope))continue;const selected=exactArtwork(scope,VIBE_ART,track,'large');if(selected)return [selected]}
  const compact=exactArtwork(document,BAR,track,'compact');return compact?[compact]:[]
 }
 // Apply blur only on the existing native surface with an unused pseudo and
 // a verified local containing block. No native position/size/overflow is edited.
 function clearBlur(){if(blurSurface?.getAttribute('data-fc-art-blur')==='on'){blurSurface.removeAttribute('data-fc-art-blur');blurSurface.removeAttribute('data-fc-art-blur-position')}blurSurface=null;blurClass=null}
 function sameArea(a,b){return !!a&&!!b&&Math.abs(a.left-b.left)<=4&&Math.abs(a.top-b.top)<=4&&Math.abs(a.right-b.right)<=4&&Math.abs(a.bottom-b.bottom)<=4}
 function canBlur(el){
  try{
   const r=rect(el),st=globalThis.getComputedStyle?.(el);if(!r||!st||r.width<300||r.height<240||r.width>innerWidth*1.35||r.height>innerHeight*1.35||r.width*r.height>innerWidth*innerHeight*1.5)return false;
   // Existing native pseudo content is never replaced. Once our own marker is
   // active its generated pseudo is expected; class changes force revalidation.
   if(el!==blurSurface){const pseudo=globalThis.getComputedStyle?.(el,'::before');const value=pseudo?.content;if(value&&value!=='none'&&value!=='normal')return false;}
   const transformed=ps=>!!(ps.transform&&ps.transform!=='none'||ps.filter&&ps.filter!=='none'||ps.perspective&&ps.perspective!=='none'||/(?:layout|paint|strict|content)/.test(ps.contain||''));
   if(['relative','absolute','fixed','sticky'].includes(st.position)||transformed(st))return 'absolute';
   if(st.position!=='static')return false;
   // A static native shell can use a fixed pseudo only for a viewport-sized
   // surface with a matching fixed containing block; do not make it relative.
   let absBlock=null,fixedBlock=null;
   for(let p=el.parentElement||el.parentNode,pn=0;p&&pn<12;p=p.parentElement||p.parentNode,pn++){
    const ps=globalThis.getComputedStyle?.(p);if(!ps)break;
    if(!fixedBlock&&transformed(ps))fixedBlock=p;
    if(!absBlock&&(ps.position&&ps.position!=='static'||transformed(ps)))absBlock=p;
   }
   if(sameArea(r,viewport())&&(!fixedBlock||sameArea(r,rect(fixedBlock))))return 'fixed';
   return absBlock&&sameArea(r,rect(absBlock))?'absolute':false;
  }catch{return false}
 }
 function syncBlur(){
  if(!active()||html()?.getAttribute('data-fc-has-cover')!=='on'){clearBlur();return}
  const api=globalThis.FKThemeState;let desired=null;try{desired=api?.getFullscreenRoot?.()||api?.getWaveShell?.()||find('[data-fc-fullscreen="on"], [data-fc-wave-shell="on"]',document,2)[0]||null}catch{}
  if(blurSurface&&(blurSurface!==desired||blurClass!==String(blurSurface.className||'')))clearBlur();
  const placement=desired&&canBlur(desired);if(!placement){clearBlur();return}
  if(blurSurface!==desired){clearBlur();desired.setAttribute('data-fc-art-blur','on');blurSurface=desired;blurClass=String(desired.className||'')}
  if(desired.getAttribute('data-fc-art-blur-position')!==placement)desired.setAttribute('data-fc-art-blur-position',placement)
 }
 function removeRing(){if(!ring)return;try{ring.visual?.destroy()}catch{}ring.canvas?.remove();if(ring.promoted&&ring.host?.getAttribute('data-fc-native-ring-host')==='on')ring.host.removeAttribute('data-fc-native-ring-host');ring=null}
 function removeMarks(){for(const [node,kind] of decorated){if(node.getAttribute('data-fc-native-cover')===kind)node.removeAttribute('data-fc-native-cover');if(node.getAttribute('data-fc-native-scale')==='on')node.removeAttribute('data-fc-native-scale')}decorated.clear()}
 function drop(){removeRing();removeMarks()}
 function neutral(){last=null;if(stale!==null){clearTimeout(stale);stale=null}html()?.style.removeProperty('--fc-native-energy')}
 function mode(){const m=html()?.getAttribute('data-fc-stage-mode');return m==='orbit'||m==='pulse'?m:'cover'}
 function safeRingHost(candidate){
  if(candidate.kind!=='large')return null;
  // Compact spectral contour follows the existing image's inside edge. No
  // gutter is required, so tight native lyrics/title layouts remain intact.
  const {node,slot,scope,r}=candidate;let parent=node.parentElement||node.parentNode;
  const size=Math.round(Math.min(r.width,r.height)),area=square(r.left+r.width/2,r.top+r.height/2,size);
  if(size>980||!fits(area,viewport(),0))return null;
  for(let i=0;parent&&parent!==scope&&i<4;i++,parent=parent.parentElement||parent.parentNode){
   if(parent===document.body||parent===html()||String(parent.tagName).toUpperCase()==='PICTURE')continue;
   const structural=String(parent.className||'').includes('FullscreenPlayerDesktopPoster_root__')||String(parent.className||'').includes('VibePage_albumCover__');
   if(parent!==slot&&!structural)continue;
   const b=rect(parent),st=globalThis.getComputedStyle?.(parent);if(!b||!st||parent.matches?.(CONTROL))continue;
   if(Math.abs(b.width-r.width)>6||Math.abs(b.height-r.height)>6||Math.abs(b.left-r.left)>3||Math.abs(b.top-r.top)>3)continue;
   if(find(CONTROL,parent,16).length)continue;
   let promoted=ring?.host===parent&&ring.promoted===true;
   if(st.position==='static'){
    // An exact structural wrapper may be made relative in-place, but only
    // when it is a simple artwork slot with no prepositioned descendants.
    if(!structural||find('*',parent,48).some(el=>el!==ring?.canvas&&globalThis.getComputedStyle?.(el)?.position!=='static'))continue;
    promoted=true;
   }else if(!['relative','absolute','fixed','sticky'].includes(st.position))continue;
   const blocks=find(CONTROL,scope,180).filter(el=>el!==node&&el!==parent&&!(el.contains?.(node)&&rect(el)?.width<=r.width+10&&rect(el)?.height<=r.height+10));
   if(blocks.some(el=>{const box=rect(el);return box&&intersects(area,box,1)}))return null;
   return {host:parent,size,node,promoted}
  }return null
 }
 function render(){
  if(!active()){neutral();drop();clearBlur();return}
  const root=html(),preset=mode(),raw=root.style.getPropertyValue('--fc-stage-intensity'),intensity=raw===''?.65:unit(Number(raw)),accent=root.style.getPropertyValue('--fc-accent').trim();
  const live=last&&Date.now()-last.time<=850&&motion?.matches!==true&&preset!=='cover';
  const energy=live?last.energy*intensity:0;
  if(energy>.002)root.style.setProperty('--fc-native-energy',energy.toFixed(3));else root.style.removeProperty('--fc-native-energy');
  if(!ring?.visual)return;
  try{ring.visual.render({mode:preset,bins:live?last.bins:[],energy:live?last.energy:0,accent:/^#[a-f\d]{6}$/i.test(accent)?accent:'#c5efa1',intensity:intensity*100,particles:particles&&motion?.matches!==true,nativeEdge:true,active:!!live})}catch{}
 }
 function mountRing(candidate){
  const target=safeRingHost(candidate);if(!target||!globalThis.FKStageVisual?.create){removeRing();return}
  if(ring&&ring.canvas?.isConnected&&ring.host===target.host&&ring.node===target.node&&ring.size===target.size)return;
  removeRing();if(target.promoted){target.host.setAttribute('data-fc-native-ring-host','on');if(globalThis.getComputedStyle?.(target.host)?.position!=='relative'){target.host.removeAttribute('data-fc-native-ring-host');return}}const canvas=document.createElement('canvas');canvas.setAttribute('data-fc-owned','native-spectrum');canvas.setAttribute('aria-hidden','true');canvas.setAttribute('inert','');canvas.style.setProperty('width',target.size+'px');canvas.style.setProperty('height',target.size+'px');
  target.host.append(canvas);const cleanup=()=>{canvas.remove();if(target.promoted&&target.host.getAttribute('data-fc-native-ring-host')==='on')target.host.removeAttribute('data-fc-native-ring-host')};try{const visual=globalThis.FKStageVisual.create(canvas);if(!visual){cleanup();return}ring={...target,canvas,visual}}catch{cleanup()}
 }
 function inspect(){
  if(!active()){neutral();drop();clearBlur();return}
  syncBlur();const preset=mode();if(lastPath!==location.pathname||lastPreset!==preset){if(lastPath!==location.pathname)neutral();lastPath=location.pathname;lastPreset=preset}
  if(preset==='cover'){drop();render();return}
  const selected=nativeArtwork(),next=selected[0];
  for(const [node,kind] of decorated)if(!next||node!==next.node||kind!==next.kind){if(node.getAttribute('data-fc-native-cover')===kind)node.removeAttribute('data-fc-native-cover');if(node.getAttribute('data-fc-native-scale')==='on')node.removeAttribute('data-fc-native-scale');decorated.delete(node)}
  if(next){if(!decorated.has(next.node)){next.node.setAttribute('data-fc-native-cover',next.kind);decorated.set(next.node,next.kind);
   // Individual scale property does not overwrite native transform. Preserve
   // existing scale effects and do not scale a native interactive wrapper.
   const st=globalThis.getComputedStyle?.(next.node),isImg=String(next.node.tagName).toUpperCase()==='IMG';
   if(isImg&&(!st?.scale||st.scale==='none'||st.scale==='1'))next.node.setAttribute('data-fc-native-scale','on')
   }if(preset==='orbit'||preset==='pulse'&&particles)mountRing(next);else removeRing()
  }else removeRing();
  render()
 }
 function pause(){if(timer!==null){clearInterval(timer);timer=null}if(scrollTimer!==null){clearTimeout(scrollTimer);scrollTimer=null}lastPath=null;lastPreset=null;neutral();drop();clearBlur()}
 function resume(){if(!enabled||!visible()){pause();return}inspect();if(timer===null)timer=setInterval(inspect,400)}
 function handleVisibility(){if(visible())resume();else pause()}
 function onPageHide(){suspended=true;pause()}
 function onPageShow(){suspended=false;resume()}
 function onFrame(message){
  if(!active()){neutral();drop();clearBlur();return}
  if(message?.active!==true||!Array.isArray(message.bins)||!message.bins.length){neutral();render();return}
  last={bins:message.bins.slice(0,48).map(unit),energy:unit(message.energy),time:Date.now()};
  if(stale!==null)clearTimeout(stale);stale=setTimeout(()=>{stale=null;neutral();render()},850);render()
 }
 function apply(values){
  if(Object.prototype.hasOwnProperty.call(values,'themeEnabled'))enabled=values.themeEnabled===undefined||values.themeEnabled===true;
  if(Object.prototype.hasOwnProperty.call(values,'stageParticles'))particles=values.stageParticles===true;
  if(enabled)resume();else pause()
 }
 globalThis.FKNativeAtmosphere=Object.freeze({active,onFrame});
 document.addEventListener('visibilitychange',handleVisibility);window.addEventListener('pagehide',onPageHide);window.addEventListener('pageshow',onPageShow);
 window.addEventListener('resize',()=>{if(enabled)inspect()});window.addEventListener('scroll',()=>{if(decorated.size&&scrollTimer===null)scrollTimer=setTimeout(()=>{scrollTimer=null;inspect()},100)},{passive:true,capture:true});
 motion?.addEventListener?.('change',()=>render());forced?.addEventListener?.('change',()=>inspect());
 function attach(){if(observer||!html())return;try{observer=new MutationObserver(()=>{if(enabled)resume();else pause()});observer.observe(html(),{attributes:true,attributeFilter:['data-fc-theme','data-fc-stage-mode','data-fc-has-cover']})}catch{}}
 attach();document.addEventListener('DOMContentLoaded',()=>{attach();if(enabled)resume()},{once:true});
 chrome.storage.onChanged.addListener((changes,area)=>{if(area!=='local')return;const patch={};for(const k of ['themeEnabled','stageParticles'])if(Object.prototype.hasOwnProperty.call(changes,k)){changed.add(k);patch[k]=changes[k].newValue}if(Object.keys(patch).length)apply(patch)});
 chrome.storage.local.get(['themeEnabled','stageParticles']).then(values=>{const patch={};for(const k of ['themeEnabled','stageParticles'])if(!changed.has(k))patch[k]=values?.[k];apply(patch)}).catch(()=>{});
})();

;
});
runRendererComponent(rendererComponents,"audio-router",()=>{
;
/* Native atmosphere spectrum bridge only: no UI, modal, DOM injection or media access. */
(()=>{
  'use strict';
  let enabled=false,revision=0,suspended=false;
  const unit=value=>typeof value==='number'&&Number.isFinite(value)?Math.min(1,Math.max(0,value)):0;
  const inactive=()=>({type:'stage-spectrum',active:false,bins:[],energy:0});
  function trusted(sender){
    return sender?.id===chrome.runtime.id&&!sender.tab&&(!sender.url||sender.url===chrome.runtime.getURL('worker.js'))
  }
  function stopCapture(){
    try{globalThis.FKNativeAtmosphere?.onFrame(inactive())}catch{}
    try{chrome.runtime.sendMessage({type:'stage-capture-stop'}).catch(()=>{})}catch{}
  }
  function apply(value,changed=false){
    const next=value===undefined||value===true;
    if(!next&&(enabled||changed))stopCapture();enabled=next
  }
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local'||!Object.prototype.hasOwnProperty.call(changes,'themeEnabled'))return;
    revision++;apply(changes.themeEnabled.newValue,true)
  });
  const initial=revision;
  chrome.storage.local.get(['themeEnabled']).then(value=>{if(initial===revision)apply(value.themeEnabled)}).catch(()=>{});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCapture()});
  window.addEventListener('pagehide',()=>{suspended=true;stopCapture()});
  window.addEventListener('pageshow',()=>{suspended=false});
  // Requested by our popup only. Structural diagnostic output never includes page text,
  // resource URLs, account attributes, CSS values, full class strings or markup.
  const DIAG_LIMIT=3500;
  const popupSender=s=>s?.id===chrome.runtime.id&&!s.tab&&s.url===chrome.runtime.getURL('popup.html');
  function attr(node,name){try{return node?.getAttribute(name)==='on'}catch{return false}}
  function styleOf(node,pseudo){try{return globalThis.getComputedStyle?.(node,pseudo)||null}catch{return null}}
  function markerNodes(name){
    const selector='['+name+'="on"]',nodes=[];
    if(attr(document.documentElement,name))nodes.push(document.documentElement);
    try{if(document.querySelectorAll){let n=0;for(const node of document.querySelectorAll(selector)){if(n++>=12)break;if(!nodes.includes(node))nodes.push(node)}}else{const node=document.querySelector(selector);if(node&&!nodes.includes(node))nodes.push(node)}}catch{}
    return nodes
  }
  function visibleNode(node,style=styleOf(node)){
    try{return !!node&&!node.hidden&&node.isConnected!==false&&(!node.getClientRects||node.getClientRects().length>0)&&style?.display!=='none'&&style?.visibility!=='hidden'&&style?.visibility!=='collapse'&&!(style?.opacity!==undefined&&Number(style.opacity)===0)}catch{return false}
  }
  function routeKind(){
    // Classify only the known home/wave routes; never return a pathname or URL.
    try{const p=globalThis.location?.pathname;return ['/','/home','/vibe','/my-wave'].includes(p)?'wave-home':'other'}catch{return 'other'}
  }
  function knownWave(){
    if(routeKind()==='wave-home')return true;
    try{let count=0;for(const node of document.querySelectorAll('[class*="VibePage_root__"], [class*="VibePage_rootNewVibe"], [class*="VibePage_rootNewWave"], [class*="VibeBlock_root__"]')){if(count++>=12)break;if(visibleNode(node))return true}}catch{}return false
  }
  function shellPainted(node){
    const style=styleOf(node);if(!visibleNode(node,style))return false;
    // Enabled shell CSS always uses an image or a neutral gradient. A marker
    // with an unstyled/default solid background is not sufficient evidence.
    const bg=bgType(style);return bg==='image'||bg==='gradient'
  }
  function nativeStatus(){
    const visible=!suspended&&!document.hidden,live=enabled&&visible,theme=attr(document.documentElement,'data-fc-theme'),fullscreen=!!visible&&markerNodes('data-fc-fullscreen').some(n=>visibleNode(n));
    return {ok:true,fullscreen:!!live&&fullscreen,wave:!!visible&&!fullscreen&&(markerNodes('data-fc-wave').some(n=>visibleNode(n))||knownWave()),cover:attr(document.documentElement,'data-fc-has-cover'),theme,backdrop:!!live&&theme&&markerNodes('data-fc-wave-shell').some(shellPainted)}
  }
  function dim(value){return typeof value==='number'&&Number.isFinite(value)?Math.min(99999,Math.max(0,Math.round(value))):0}
  function size(node){try{const box=node?.getBoundingClientRect?.();return [dim(box?.width),dim(box?.height)]}catch{return [0,0]}}
  const fixedClasses=new Set(['ym-dark-theme','ym-light-theme','theme-dark','theme-light','dark','light','dark-theme','light-theme']);
  const knownComponent=/^(VibePage|VibeBlock|VibePlayerBar|VibePlayerbarMeta|VibePlayerbarTrackName|VibePlayerControls|VibeArtistCover|VibeWidget(?:Animation)?|Cover(?:Image|Picture|Container)?|Artwork|AlbumCover|TrackCover|Poster|VibeAnimation|VibeCanvas|DefaultLayout|CommonLayout|MainPage|Content|FullscreenPlayerDesktop(?:Poster|Content|Controls)?|PlayerBarDesktop(?:WithBackgroundProgressBar)?|AnimatedBackground|DynamicBackground|GradientBackground|Background|Backdrop|Layout|App|Root)(?:_([A-Za-z][A-Za-z0-9]{0,40}(?:_(?:withBarBelow|visible))?)(?:__[A-Za-z0-9_-]+)?)?$/i;
  const knownField=/^(?:root|rootNewVibe(?:_withBarBelow)?|rootNewWave|vibeAnimation|bigCardPanelBackground(?:_visible)?|artistCover|background(?:Image|Video|Gradient|Color|Canvas|Wrapper|Container)?|backdrop|canvas|gradient|wrapper|container|content|albumCover|cover|poster|player|color|overlay|artwork|wave|wheel|gradientOverlay|shell)$/i;
  function classes(node){
    try{
      const raw=typeof node?.className==='string'?node.className:typeof node?.className?.baseVal==='string'?node.className.baseVal:'';
      const tokens=raw.slice(0,2048).trim().split(/\s+/).filter(Boolean).slice(0,30),labels=[];
      for(const token of tokens){
        if(fixedClasses.has(token)){if(!labels.includes(token))labels.push(token);continue}
        const m=knownComponent.exec(token);if(!m)continue;const label=m[1]+(m[2]&&knownField.test(m[2])?'_'+m[2]:'');if(!labels.includes(label))labels.push(label)
      }
      return (labels.slice(0,4).join(',')||'-')+(tokens.length>labels.length?' (other classes)':'')
    }catch{return '-'}
  }
  function bgType(style){
    if(!style)return 'none';const image=String(style.backgroundImage||'').trim();
    if(/(?:url\(|image-set\(|cross-fade\(|image\()/i.test(image))return 'image';
    if(/gradient\(/i.test(image))return 'gradient';
    if(image&&image!=='none')return 'image';
    const color=String(style.backgroundColor||'').trim();
    if(color&&color!=='transparent'&&!/^rgba\(.*?,\s*0(?:\.0+)?\s*\)$/i.test(color)&&!/^rgb\(.*?\/\s*0(?:\.0+)?%?\s*\)$/i.test(color))return 'color';
    return 'none'
  }
  const knownIds=new Set(['VIBE_ALBUM_COVER','VIBE_ARTIST_COVER','VIBE_PLAYERBAR_TRACK_NAME','PLAYERBAR_DESKTOP','PLAYERBAR_DESKTOP_COVER_CONTAINER']);
  const knownCDN=new Set(['avatars.yandex.net','avatars.mds.yandex.net','avatars.mdst.yandex.net','avatars.mds.yandex.com','avatars.mdst.yandex.com','music-avatars.music.yandex.net']);
  const selectionKinds=new Set(['vibe-cover','vibe-player','vibe-geometry','metadata','player','fullscreen','none']);
  const selectionSources=new Set(['img','lazy','srcset','background','pseudo','metadata','none']);
  function knownId(node){try{for(const key of ['data-test-id','data-testid']){const value=node?.getAttribute?.(key);if(knownIds.has(value))return value}}catch{}return ''}
  // Classification only: neither origin hostname, path fragments, query, hash,
  // URL itself, data URI, nor artwork identity are ever returned to the popup.
  function sourceKind(raw){
    if(typeof raw!=='string'||!raw.trim())return 'none/none';
    const v=raw.trim(),prefix=v.slice(0,5).toLowerCase();if(prefix==='data:')return 'data/inline';if(prefix==='blob:')return 'blob/opaque';
    if(v.length>4096)return 'none/none';
    try{
      const u=new URL(v,globalThis.location?.origin);if(u.protocol!=='https:')return 'none/none';
      const kind=u.origin===globalThis.location?.origin?'same-origin':knownCDN.has(u.hostname)?'yandex-cdn':'https-other';
      const path=/^\/get-music-content\//i.test(u.pathname)?'music-content':/^\/get-music-user\//i.test(u.pathname)?'music-user':/^\/get-music-misc\//i.test(u.pathname)?'music-misc':/^\/(?:covers?|images\/covers)\//i.test(u.pathname)?'cover':/^\/get-yapic\//i.test(u.pathname)?'avatar':'other';
      return kind+'/'+path
    }catch{return 'none/none'}
  }
  function ariaHidden(node){try{return node?.getAttribute?.('aria-hidden')==='true'?'1':'0'}catch{return '0'}}
  function loaded(node){return node?.tagName==='IMG'?(node.complete===true&&Number(node.naturalWidth)>0&&Number(node.naturalHeight)>0?'1':'0'):'-'}
  function cssSource(style){
    try{const m=/url\(\s*(?:"([^"\r\n]*)"|'([^'\r\n]*)'|([^)]*))\s*\)/i.exec(String(style?.backgroundImage||''));return m?.[1]||m?.[2]||m?.[3]||''}catch{return ''}
  }
  function nodeSource(node){
    try{
      if(node?.tagName==='IMG'){
        const raw=node.currentSrc||node.getAttribute?.('src')||node.src;if(raw)return {kind:sourceKind(raw),via:'img'};
        for(const key of ['data-src','data-lazy-src','data-original']){const lazy=node.getAttribute?.(key);if(lazy)return {kind:sourceKind(lazy),via:'lazy'}}
        const srcset=node.getAttribute?.('srcset')||node.getAttribute?.('data-srcset');if(srcset){const first=srcset.trim().split(/\s+/)[0];return {kind:sourceKind(first),via:'srcset'}}
      }
      const direct=cssSource(styleOf(node));if(direct)return {kind:sourceKind(direct),via:'background'};
      for(const pseudo of ['::before','::after']){const raw=cssSource(styleOf(node,pseudo));if(raw)return {kind:sourceKind(raw),via:'pseudo'}}
    }catch{}return {kind:'none/none',via:'none'}
  }
  function selectionLine(){
    try{
      const track=globalThis.FKThemeState?.getCurrentTrack?.(),kind=selectionKinds.has(track?.kind)?track.kind:'none';
      const via=selectionSources.has(track?.source)?track.source:track?.img?'img':kind==='metadata'?'metadata':'none';
      const selected=track?.node||track?.img,known=knownId(selected);
      return 'selected kind='+kind+' via='+via+' source='+sourceKind(track?.url)+' fallback='+sourceKind(track?.fallbackUrl)+' loaded='+loaded(track?.img||selected)+' ariaHidden='+ariaHidden(track?.img||selected)+(known?' slot='+known:'')
    }catch{return 'selected kind=none via=none source=none/none fallback=none/none loaded=- ariaHidden=0'}
  }
  function rightSquares(width,height){
    const selector='img,canvas,svg,[data-test-id="VIBE_ALBUM_COVER"],[data-test-id="VIBE_ARTIST_COVER"],[data-test-id="VIBE_PLAYERBAR_TRACK_NAME"],[data-test-id="PLAYERBAR_DESKTOP_COVER_CONTAINER"],[class*="Cover"],[class*="cover"],[class*="Artwork"],[class*="artwork"],[class*="Poster"],[class*="poster"],[style*="background-image"]';
    const selected=[],seen=new Set();let scanned=0;
    function inspect(node){
      if(seen.has(node)||scanned++>=1000)return;seen.add(node);
      try{
        const rect=node.getBoundingClientRect?.(),{left,top,width:w,height:h}=rect||{};
        if(![left,top,w,h].every(Number.isFinite)||w<24||h<24||w>420||h>420||w/h<.68||w/h>1.47)return;
        if(left+w<=0||left>=width||top+h<=0||top>=height||left+w/2<width*.55)return;
        const style=styleOf(node);if(!visibleNode(node,style))return;
        const src=nodeSource(node),id=knownId(node),tag=node.tagName,bg=bgType(style);
        if(!['IMG','CANVAS','SVG'].includes(tag)&&src.via==='none'&&bg==='none'&&!id)return;
        const x=left+w/2,y=top+h/2,place=(x>=width*2/3?'right':'center')+'-'+(y<height/3?'top':y>=height*2/3?'bottom':'middle');
        const score=(id==='VIBE_ALBUM_COVER'?80:0)+(id==='VIBE_ARTIST_COVER'?20:0)+(src.via!=='none'?16:0)+(tag==='IMG'?8:0)+Math.max(0,8-Math.abs(w-96)/16)+(x>width*.66?2:0);
        selected.push({node,src,place,score});
      }catch{}
    }
    let root=null;try{root=globalThis.FKThemeState?.getWaveRoot?.()||null}catch{}
    for(const scope of [root,document]){if(!scope)continue;try{for(const node of scope.querySelectorAll(selector)){if(scanned>=1000)break;inspect(node)}}catch{}}
    selected.sort((a,b)=>b.score-a.score);return {total:selected.length,items:selected.slice(0,9)}
  }
  function describe(label,node){
    const [w,h]=size(node),style=styleOf(node),op=style?.opacity!==undefined?Number(style.opacity):NaN;
    const opacity=Number.isFinite(op)?String(Math.round(unit(op)*100)/100):'?';
    const before=bgType(styleOf(node,'::before')),after=bgType(styleOf(node,'::after'));
    const tag=['HTML','BODY','DIV','SECTION','MAIN','CANVAS','SVG','VIDEO','IMG','ARTICLE','ASIDE'].includes(node?.tagName)?node.tagName.toLowerCase():'element';
    return label+' '+tag+' '+classes(node)+(knownId(node)?' slot='+knownId(node):'')+' '+w+'x'+h+' visible='+(visibleNode(node,style)?'1':'0')+' opacity='+opacity+' bg='+bgType(style)+(before!=='none'?' before='+before:'')+(after!=='none'?' after='+after:'')
  }
  function diagnosticReport(){
    const status=nativeStatus(),width=dim(globalThis.innerWidth),height=dim(globalThis.innerHeight),lines=[];
    let length=0,truncated=false;const append=line=>{if(length+line.length+1>DIAG_LIMIT-30){truncated=true;return false}lines.push(line);length+=line.length+1;return true};
    const bit=v=>v?'1':'0';
    append('Native atmosphere diagnostics v2');append('viewport '+width+'x'+height+' hidden='+bit(document.hidden)+' enabled='+bit(enabled)+' route='+routeKind());
    append('markers theme='+bit(status.theme)+' cover='+bit(status.cover)+' fullscreen='+bit(status.fullscreen)+' wave='+bit(status.wave)+' backdrop='+bit(status.backdrop));
    let decorations=0;try{decorations=Math.min(9999,Number(document.querySelectorAll('[data-fc-wave-decoration="hidden"]').length)||0)}catch{}
    append('marker presence fullscreen='+bit(markerNodes('data-fc-fullscreen').length)+' wave='+bit(markerNodes('data-fc-wave').length)+' shell='+bit(markerNodes('data-fc-wave-shell').length)+' decoration-hidden='+decorations+' artBlur='+bit(markerNodes('data-fc-art-blur').length));
    append(selectionLine());
    const squares=rightSquares(width,height);append('right square candidates='+squares.total+' shown='+squares.items.length);
    for(const c of squares.items)append(describe('square',c.node)+' place='+c.place+' loaded='+loaded(c.node)+' source='+c.src.kind+' via='+c.src.via+' ariaHidden='+ariaHidden(c.node));
    if(document.documentElement)append(describe('html',document.documentElement));if(document.body)append(describe('body',document.body));
    const groups=[
      ['wave-root','[data-fc-wave="on"], [class*="VibePage_root__"], [class*="VibePage_rootNewVibe"], [class*="VibePage_rootNewWave"], [class*="VibeBlock_root__"]',6,false],
      ['wave-bar','[data-test-id="VIBE_PLAYERBAR_TRACK_NAME"], [class*="VibePlayerBar_root"], [class*="VibePlayerbarMeta_root"]',4,false],
      ['shell','[data-fc-wave-shell="on"], [class*="DefaultLayout_root"], [class*="CommonLayout_root"], [class*="MainPage_root"], [class*="VibePage_background"], [class*="VibeBlock_background"], [class*="VibePage_gradient"], [class*="VibeBlock_gradient"]',8,false],
      ['cover-slot','[data-test-id="VIBE_ALBUM_COVER"], [data-test-id="VIBE_ARTIST_COVER"], [data-test-id="PLAYERBAR_DESKTOP_COVER_CONTAINER"], [class*="VibePage_albumCover"], [class*="VibePage_artistCover"], [class*="VibeArtistCover_root"], [class*="FullscreenPlayerDesktopPoster_cover"]',5,false],
      ['wave-animation','[class*="VibeWidgetAnimation"], [class*="VibeAnimation"], [class*="VibeCanvas"], [class*="vibeAnimation"], [class*="bigCardPanelBackground"]',6,false],
      ['fullscreen','[data-fc-fullscreen="on"], [class*="FullscreenPlayerDesktop_root__"], [class*="FullscreenPlayerDesktopPoster_root__"]',4,false],
      ['large-layer','canvas, [class*="Background"], [class*="background"], [class*="Backdrop"], [class*="backdrop"], [class*="Gradient"], [class*="gradient"], [class*="Canvas"], [class*="canvas"]',10,true]
    ];
    const seen=new Set();
    for(const [label,selector,limit,large] of groups){
      try{
        const nodes=document.querySelectorAll(selector);let scanned=0,shown=0;
        for(const node of nodes){
          if(scanned++>=100||shown>=limit||truncated)break;if(seen.has(node))continue;
          const [w,h]=size(node);if(large&&(w<Math.max(120,width*.35)||h<Math.max(120,height*.35)))continue;
          seen.add(node);if(append(describe(label,node)))shown++
        }
        append(label+' candidates='+Math.min(9999,Number(nodes.length)||0)+' shown='+shown)
      }catch{append(label+' unavailable')}
    }
    if(truncated)lines.push('[report truncated]');return lines.join('\n')
  }
  chrome.runtime.onMessage.addListener((message,sender,respond)=>{
    if(message?.type==='native-theme-status'||message?.type==='native-wave-diagnostics'){
      if(!popupSender(sender))return false;
      if(message.type==='native-theme-status')respond?.(nativeStatus());
      else{let report;try{report=diagnosticReport()}catch{report='Native atmosphere diagnostics unavailable'}respond?.({ok:true,report})}
      return false
    }
    if(message?.type!=='stage-spectrum'||!trusted(sender))return false;
    let ok=false;
    try{
      const native=globalThis.FKNativeAtmosphere;
      if(enabled&&!suspended&&!document.hidden&&native?.active()===true&&typeof native.onFrame==='function'){
        if(message.active===false){native.onFrame(inactive());ok=true}
        else if(message.active===true&&Array.isArray(message.bins)&&message.bins.length){
          native.onFrame({type:'stage-spectrum',active:true,bins:Array.from(message.bins.slice(0,48),unit),energy:unit(message.energy)});ok=true
        }
      }
    }catch{} // A failed native consumer must not keep an audible capture alive.
    respond?.({ok});return false
  });
})();

;
});

    function mountSettings(){
      if(document.getElementById('ymuc-desktop-settings-root')||!document.documentElement)return;
      const host=document.createElement('div');
      // Geometry fallback also works if a particular Electron version cannot
      // adopt a constructed shadow stylesheet.
      for(const [name,value] of Object.entries({position:'fixed',top:'62px',right:'16px','z-index':'2147483647',display:'flex','flex-direction':'column','align-items':'flex-end','pointer-events':'none'}))host.style.setProperty(name,value);
      host.style.setProperty('-webkit-app-region','no-drag','important');
      host.style.setProperty('app-region','no-drag','important');
      host.id='ymuc-desktop-settings-root';
      host.setAttribute('data-fc-owned','desktop-settings');
      const settingsRoot=host.attachShadow({mode:'closed'});
      const keyboardShield=installEditableKeyShield(settingsRoot);
      attachPrivateStyles(settingsRoot,":host {\n  color-scheme: dark;\n  --bg: #0c0d0f;\n  --surface: #17191c;\n  --stroke: #2b2d31;\n  --text: #f3f2ef;\n  --muted: #a4a7ad;\n  --accent: #d9ff65;\n  font: 13px/1.35 \"Segoe UI\", system-ui, sans-serif;\n  background: var(--bg);\n  color: var(--text);\n  -webkit-font-smoothing: antialiased;\n}\n/* Chrome sizes a popup from its intrinsic document. Do not constrain by viewport units. */\n\n\n*, *::before, *::after { box-sizing: border-box; }\n[hidden] { display: none !important; }\nmain { width: 348px; padding: 12px; }\nh1, h2, p { margin: 0; }\nheader { display: flex; align-items: center; gap: 10px; height: 34px; margin-bottom: 10px; }\n.mark { width: 34px; height: 34px; border-radius: 8px; flex: none; }\nh1 { flex: 1; min-width: 0; font-size: 18px; font-weight: 720; line-height: 1.08; letter-spacing: -.45px; }\nh1 .brand-prefix { display: block; color: var(--muted); font-size: 11px; font-weight: 650; letter-spacing: .2px; line-height: 1.2; }\nh1 .brand-main { display: block; color: var(--text); white-space: nowrap; }\n.version { flex: none; margin-left: auto; font-size: 11px; color: var(--muted); font-variant-numeric: tabular-nums; }\n.control { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 9px 12px; border: 1px solid var(--stroke); border-radius: 11px; background: var(--surface); }\n.theme-control { margin-top: 8px; padding-top: 8px; padding-bottom: 8px; }\n.theme-caption { color: var(--muted); font-size: 11px; margin-top: 2px; }\n.status.theme-status { margin-top: 2px; font-size: 10px; line-height: 13px; }\n.control h2 { font-size: 15px; line-height: 1.25; font-weight: 650; letter-spacing: -.15px; }\n.status { display: flex; align-items: center; gap: 6px; margin-top: 5px; color: var(--muted); font-size: 11px; line-height: 15px; }\n.dot { height: 6px; width: 6px; flex: none; border-radius: 50%; background: #777c82; }\n.status[data-state=\"active\"] { color: var(--accent); }\n.status[data-state=\"active\"] .dot { background: var(--accent); }\n.status[data-state=\"warning\"] { color: #f5ba88; }\n.status[data-state=\"warning\"] .dot { background: #f5ba88; }\n.status[data-state=\"loading\"] .dot { width: 8px; height: 8px; border: 1px solid #63676c; border-top-color: var(--accent); background: transparent; animation: spin .8s linear infinite; }\n.switch { display: block; position: relative; width: 46px; height: 26px; flex: 0 0 46px; }\n.switch input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }\n.track { position: absolute; inset: 0; border-radius: 99px; background: #373a40; pointer-events: none; transition: background .15s ease; }\n.track::after { content: \"\"; position: absolute; width: 18px; height: 18px; border-radius: 50%; top: 4px; left: 4px; background: #e4e6e8; transition: transform .15s ease; }\n.switch input:checked + .track { background: var(--accent); }\n.switch input:checked + .track::after { transform: translateX(20px); background: #1b2014; }\n.switch input:disabled { cursor: not-allowed; }\n.switch input:disabled + .track { opacity: .5; }\n.switch input:focus-visible + .track { outline: 2px solid var(--accent); outline-offset: 3px; }\n.catalog { margin-top: 8px; border: 1px solid var(--stroke); border-radius: 11px; background: var(--surface); }\n.numbers { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 8px 0 7px; }\n.metric { min-width: 0; padding: 0 13px; }\n.metric + .metric { border-left: 1px solid var(--stroke); }\n.metric strong { display: block; font-size: 24px; letter-spacing: -.8px; font-weight: 660; line-height: 1.1; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.metric span { display: block; margin-top: 5px; font-size: 11px; color: var(--muted); white-space: nowrap; }\n.updated { display: flex; justify-content: space-between; align-items: center; padding: 5px 13px; border-top: 1px solid var(--stroke); color: var(--muted); font-size: 10px; }\n.updated time { color: #d5d6d7; text-align: right; white-space: nowrap; }\n.own-data { padding: 5px 13px 6px; border-top: 1px solid var(--stroke); color: var(--muted); font-size: 10px; line-height: 1.3; }\n.own-data-row { display: flex; align-items: baseline; justify-content: space-between; gap: 7px; }\n.own-data-row a { color: var(--accent); font-weight: 650; }\n.own-data-counts { margin-top: 2px; font-variant-numeric: tabular-nums; }\n.own-data-counts strong { color: var(--text); font-weight: 620; }\n.own-data-status { margin-top: 2px; overflow-wrap: anywhere; }\n\n.actions { display: grid; grid-template-columns: minmax(0, 1fr) 92px; gap: 7px; margin-top: 9px; }\nbutton { min-width: 0; height: 37px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 0 8px; border: 1px solid var(--stroke); border-radius: 8px; background: var(--surface); color: var(--text); font: inherit; font-size: 11.5px; font-weight: 650; white-space: nowrap; cursor: pointer; }\nbutton svg { width: 16px; height: 16px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; }\nbutton:disabled { cursor: not-allowed; opacity: .5; }\n.primary { background: var(--text); color: var(--bg); border-color: var(--text); }\n.primary:hover:not(:disabled) { background: var(--accent); border-color: var(--accent); }\n.secondary { color: #d5d6d7; }\n.secondary:hover:not(:disabled) { background: #25272c; }\nbutton:focus-visible, a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }\nbutton[aria-busy=\"true\"] .refresh-icon { animation: spin 1s linear infinite; }\n.error { margin-top: 8px; padding: 7px 9px; background: #281e18; border-radius: 7px; color: #f5ba88; font-size: 11px; max-height: 60px; overflow-y: auto; overflow-wrap: anywhere; }\n.notice { color: #989ca1; font-size: 10px; line-height: 1.35; margin: 8px 0; }\nfooter { display: flex; justify-content: space-between; border-top: 1px solid #232529; padding-top: 6px; }\na { color: var(--muted); text-decoration: none; font-size: 10px; }\na:hover { color: var(--accent); }\n@keyframes spin { to { transform: rotate(360deg); } }\n@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }\n/* Stage controls stay within the same intrinsic popup width and can be tuned before opening it. */\n.theme-panel { margin-top: 8px; border: 1px solid var(--stroke); border-radius: 11px; background: var(--surface); }\n.theme-panel .theme-control { margin: 0; border: 0; background: none; }\n.stage-controls { padding: 0 10px 8px; }\n.mode-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 6px; }\n.mode { height: 49px; flex-direction: column; gap: 3px; padding: 4px; background: #101113; color: var(--muted); font-size: 11px; line-height: 1.15; font-weight: 650; }\n.mode[aria-pressed=\"true\"] { border-color: #9ab84a; color: var(--accent); background: #24281b; }\n.mode:hover:not(:disabled) { border-color: var(--accent); }\n.mode-art { position: relative; display: flex; align-items: center; justify-content: center; width: 43px; height: 23px; color: currentColor; }\n.mode-art-cover { border-radius: 5px; background: radial-gradient(ellipse at 30% 20%, #82914255, transparent 65%); }\n.mode-art-cover i { width: 20px; height: 20px; border: 1px solid currentColor; border-radius: 4px; transform: rotate(-8deg); box-shadow: 3px 4px 0 #44483c90; background: linear-gradient(130deg,#a4bb5650,#17191c80 75%); }\n.mode-art-pulse { gap: 3px; align-items: center; }\n.mode-art-pulse i { width: 3px; height: 10px; border-radius: 3px; background: currentColor; opacity: .8; }\n.mode-art-pulse i:nth-child(2), .mode-art-pulse i:nth-child(4) { height: 18px; }\n.mode-art-pulse i:nth-child(3) { height: 23px; }\n.mode-art-orbit { width: 32px; border: 1px solid currentColor; border-radius: 50%; transform: rotate(-28deg); }\n.mode-art-orbit i { width: 8px; height: 8px; border-radius: 50%; background: currentColor; }\n.mode-art-orbit::after { content: \"\"; position: absolute; top: -2px; left: 7px; width: 5px; height: 5px; background: currentColor; border-radius: 50%; box-shadow: 0 0 6px currentColor; }\n.stage-tuning { margin-top: 5px; font-size: 11px; color: var(--muted); }\n.stage-tuning summary { cursor: pointer; padding: 3px 1px; }\n.stage-tuning[open] { background: #101113; padding: 3px 8px 8px; border-radius: 6px; }\n.stage-tuning[open] summary { margin-bottom: 5px; }\n.stage-tuning summary:focus-visible, .stage-tuning input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }\n.slider-label { display: flex; align-items: center; justify-content: space-between; }\n.slider-label output { font-variant-numeric: tabular-nums; color: var(--text); }\n#stageIntensity { display: block; width: 100%; margin: 3px 0 5px; height: 18px; accent-color: var(--accent); cursor: pointer; }\n.particles-label { display: flex; gap: 6px; align-items: center; cursor: pointer; }\n.particles-label input { accent-color: var(--accent); margin: 0; width: 15px; height: 15px; }\n.stage-actions { margin-top: 5px; }\n.stage-actions button { width: 100%; padding: 0 6px; font-size: 10.5px; height: 34px; }\n.stage-capture { color: var(--accent); background: #24281b; border-color: #525d33; }\n.stage-capture:hover:not(:disabled) { border-color: var(--accent); }\n.stage-capture[aria-pressed=\"true\"] { color: var(--accent); border-color: #9ab84a; }\n.capture-notice, .stage-hint { color: var(--muted); font-size: 10px; line-height: 1.3; margin-top: 5px; }\n.stage-hint { margin-top: 3px; color: #b7c88e; }\n.stage-error { margin-top: 5px; }\n\n/* Diagnostics share the compact effects row; only a requested local report expands the popup. */\n.stage-tools { display: grid; grid-template-columns: minmax(0,1fr) max-content; align-items: start; gap: 5px 7px; margin-top: 5px; }\n.stage-tools .stage-tuning { margin-top: 0; align-self: center; }\n.stage-tools .stage-tuning[open] { grid-column: 1 / -1; }\n.diagnostics-button { height: 24px; padding: 0 7px; font-size: 10px; font-weight: 500; color: var(--muted); background: transparent; border-color: #3a3d40; }\n.diagnostics-button:hover:not(:disabled) { color: var(--accent); border-color: var(--accent); }\n.diagnostics-state { color: var(--muted); font-size: 10px; line-height: 1.35; margin-top: 5px; }\n.diagnostic-report { display: block; width: 100%; max-height: 100px; resize: vertical; font: 10px/1.35 ui-monospace, monospace; background: #101113; color: var(--text); border: 1px solid var(--stroke); border-radius: 6px; padding: 6px; margin-top: 4px; user-select: text; }\n.diagnostic-report:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }\n\n.diagnostics-button[data-attention=\"true\"]:not(:disabled) { color: var(--accent); border-color: #839a48; background: #24281b; font-weight: 650; }\n\n/* Only the closed shadow tree of the desktop settings companion. */\n:host {\n  all: initial;\n  position: fixed !important;\n  top: 62px !important;\n  right: 16px !important;\n  z-index: 2147483647 !important;\n  color-scheme: dark;\n  color: #f3f2ef;\n  background: transparent !important;\n  font: 13px/1.35 \"Segoe UI\", system-ui, sans-serif;\n  display: flex !important;\n  flex-direction: column;\n  align-items: flex-end;\n  gap: 7px;\n  pointer-events: none !important;\n  max-width: calc(100vw - 32px);\n}\n#ymuc-settings-toggle, #ymuc-settings-content { pointer-events: auto; }\n#ymuc-settings-toggle {\n  border-radius: 9px;\n  height: 34px;\n  background: #101113;\n  border-color: #3a3f32;\n  color: #d9ff65;\n  box-shadow: 0 4px 16px #0007;\n  padding: 0 11px;\n  font-size: 12px;\n}\n#ymuc-settings-toggle:hover, #ymuc-settings-toggle[aria-expanded=true] {\n  border-color: #8ca844;\n  background: #24281b;\n}\n#ymuc-settings-content {\n  width: min(348px, calc(100vw - 32px));\n  max-height: calc(100dvh - 112px);\n  overflow: auto;\n  scrollbar-width: thin;\n  scrollbar-color: #3d4147 transparent;\n  background: var(--bg);\n  border: 1px solid var(--stroke);\n  border-radius: 13px;\n  box-shadow: 0 14px 40px #000b;\n}\n#ymuc-settings-content main { width: 100%; padding: 12px; }\n#ymuc-settings-content .version { font-size: 9px; }\n#ymuc-settings-content .mark { width: 32px; height: 32px; }\n#ymuc-settings-content .consent {\n  margin-top: 8px; padding: 8px 10px; background: var(--surface);\n  color: var(--muted); border: 1px solid var(--stroke); border-radius: 8px; font-size: 11px;\n}\n#ymuc-settings-content .consent label {\n  display:flex; align-items:flex-start; gap:7px; color:var(--text); font-weight:650;\n}\n#ymuc-settings-content .consent input { margin-top: 2px; accent-color: var(--accent); }\n#ymuc-settings-content .consent p { margin: 4px 0 0 22px; line-height: 1.35; }\n@media (max-width: 430px) {\n  :host { right: 8px !important; top: 58px !important; max-width: calc(100vw - 16px); }\n  #ymuc-settings-content { width: min(348px, calc(100vw - 16px)); max-height: calc(100dvh - 106px); }\n}\n/* Native frameless Electron chrome may mark top areas as draggable. */\n:host, #ymuc-settings-toggle, #ymuc-settings-content, #ymuc-settings-content * {\n  -webkit-app-region: no-drag !important;\n  app-region: no-drag !important;\n}\n.startup-diagnostics {\n  margin-top: 8px; padding: 8px 10px; border: 1px solid var(--stroke);\n  border-radius: 8px; background: var(--surface); color: var(--muted);\n  font-size: 11px; line-height: 1.4;\n}\n.startup-diagnostics summary { cursor:pointer; font-weight:650; color:var(--text); }\n.startup-row { display:flex; flex-direction:column; gap:1px; padding-top:6px; overflow-wrap:anywhere; }\n.startup-row strong { color:var(--text); font-weight:600; }\n.startup-diagnostics button { width:100%; margin-top:8px; height:30px; }\n");
      const toggle=document.createElement('button');
      toggle.id='ymuc-settings-toggle';toggle.type='button';
      toggle.style.setProperty('pointer-events','auto');
      toggle.textContent='⚙ UnCensored';toggle.title='Настройки Yandex-Music-UnCensored (Ctrl+Shift+U)';
      toggle.setAttribute('aria-label','Настройки UnCensored');
      toggle.setAttribute('aria-expanded','false');
      toggle.setAttribute('aria-controls','ymuc-settings-content');
      const content=document.createElement('section');
      content.id='ymuc-settings-content';content.hidden=true;
      content.style.setProperty('pointer-events','auto');
      content.setAttribute('role','region');content.setAttribute('aria-label','Настройки UnCensored');
      content.append(makePopupNode({"tag":"main","attrs":{},"children":["\n    ",{"tag":"header","attrs":{},"children":["\n      ",{"tag":"img","attrs":{"class":"mark","src":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAACXBIWXMAAAWJAAAFiQFtaJ36AAAAGXRFWHRTb2Z0d2FyZQB3d3cuaW5rc2NhcGUub3Jnm+48GgAACCxJREFUaIHVmmtsHNUVx//3zuzY68faG6d+rO3YrkzSVDHUdkgaUIscXBTshJeoIoKUD4CgaoP6EbVRH0iBr5FaqUhVEFILUpWkgpTEAdlOJFIIdpyksktJm4aQYDt+rr27fu3szD39sDu789rdWUAhHWm8c+/ce87vf+/cc8+OlxERch1dj7dX+jTWqQuEGEM1AXLODl/xYIBGhBmJY5LW+Eh//0gkZ/tsAnbuae+BhoNcYtsTmojrCU0kdGLMrTm5XmatyXoQQAzwyZxkn8x9Pl4kdBpijB0a7Lt02pOAXbu21iW4/lcCdczPLiuxyCpTVd3CQlmIycFLLnUA2dqk4W1wiiKjIuin6tpyFYyNKEL68XvvjdzKKmDnno57mMBALLIamJ6MKroQLn5uD3ymjiBJHPUbgomKYEmEyezBgRMXRx0CHnq0I6QnMBqeWwrOzcS4u5/bD2/+qAlViOq6QFhAbjt7angKALjRR0/Q8VhstfxOhQeAqckIjyysBDi0o0YdB4Du3s7dBOqYnogqdyq8cTn++YJCQmzr7u3clRYghPhFeGb5jnnms8GDAF0XmL4VVYQQBwGAdXd3VghFzF+/OiN9U9HGK7xx4SuS8d27Q7ruo/WcFYutmi7i/y/wBEBd06BpIi4lqF0moF5P6CIffE1dBd449pPUXZE6CQBh4OQ/cfjV/oLgDxy8D109LUDKTsaewM+eOI3pW8uu8EY5EdeELBfVywQKahrxfCMvSRwNG4I2eAEigcoqf0HwAFBZVYxQU5nVVupksrW72ywnNMH9TFRxIp5OD/I9NuZRN+DNfQp5bDIjb4anjL0c8Gm7xBm3NcsBD6szsjkv8JlPnsIhBBB54c113At85sg4Mzt3Me9hwYqUZ3IR4g0+LaAweAGQ3TlZDXiJNjAeSautZNnNv3sdt97N1tB48gVAdmeUvusZnmDqY7WVPnPCZ25aZyAHfPLS6cwyAx7hM3at4Tht2yO8Q0BW+LRv86hbnRcGn3lo7FHIFg1ywlsE5IPP1GQ2ncxe4FzKueGNv7bFS4aQ3PBmja5rwD0C2EbK5FzY8fPCw7SW3KOQF3irgJzwyY7uG4+AndBAaNkUQMvGgAs8LOAApWbRFJo9wLsIyJ2YZd14TCNtHvk9+5qx5+lmB7zDFtkimkd4mwBvWaXblBtODfhDR7ZjS2dVuteWrVV45ch2WwQiF/jMPpAT3qRRhrl5XvhsG09SfNu9QTS0lGPz94LofqwBG1rLAADdjzVgc3sQPXubcPOzGMYuzCf7kDUcm/cGL/AWAV5G3urMtPEwgEsML77cBkniqFynYEd3DUrKkubrm0tRuU7Bk89+G7oQeL7nA8egmNdWfvjMDde3bG6JGemAPfZTKiP1l8oQusDvfzOGhuZyPPfSZpwfmE7PwM3/LuEHD9fi2OvX8MW1JQhdwF/KbaOesS2IPMG7CsiWVUaja05nlCxX15UABIwNhzE2HMb9D9Vi4J1x7HykHgBw5sQ4qmqL0PeXG2nL1fUlllE3B4bYYsITvENArpR4OaYioSYgKyy1+DLON7VVoSygYCmqggAcfG4IIKQEEEZH5jH6zHzacmnAh9Yt5XCLaGpcx0pMyw3vtpF5yednp5dcoxCXgUf2bTIHGQDAu29ex9/e/NwxcLufboIkM1dbs1OreeHN5rhXeAD4x/AEYMtIjX1g/8/vQW1jmSVUXvt3FJ9diVpsrA/5se/FjVkj2tjQgmf4tAAv8CBg6NzN9I5pd15WIePwW90INZUh255S11SCw0fvR3lQRraIdvncnDf4VEF21GSBJwB/H7iOlRUV/hLJ1Xljazn+dHY3jr9+BWdP3sCNq8nRb7qrHD/srccTz7ZA8XOYv8CbI9rqSgLDA2HP8DYBueEBQiS8hrf//AmeemGLw7lRLvJz7DvwHTx1YKNloTvfPjjzqnffGMfivOoZHrBlo7ngjY+3XruMSGQ1LwzIVrbfty3e2EIcR/9wowB4sgrwAg8A8zOr+NULZ6DrelaYTF7vlr3aywJC6Hj1p//CwqzqCZ5MBc6YIDBv8Mbl8AcT+N1vh5B8Gez+psKt7BAKASEEXvv1VVwYnCsMngGMCeIkWFiWmXB2doc3Lo4d+RQv7R9ELBpPgwLWvB55hK0sa3j5mVG8/ccvCoMnwKdIAsAclzgmZZ/MC4E3Lj4anMD+rpM4fuQKVFV35PXZYr2W0NF/7Bae7xrCh32zBcMDgE+ROIgm06/X//PJlBSPa57h7XG+pqEEO35Uh3sfqMbmjkoE1sngEkAQ0HUdi+E4Pr20iAtnZ3H+/VnMTKw5nHiFLyr2oa2zQSsipYoREXY+3P7hzFR0x8xUlH0Z+HTR1IYxoKJKAQhYnFczu30Bm5QbPADUNVZQqDF47kzf5Qc4ADDGDtXUBRKSxL8WeCAZRRdmVSzMfb3wXOYINVSqnOEQkAqjg32XThNwoX5DUHXY+RLwhgB7w68KTwCaW9erYOzjgVOX+9MCAICY78mKYEm0JlQh7lT4+qagqAz6I9yn7TXqLf/o7n60827SaDASXg2M3wwrupb5vvtNwnOZo7l1vVoZ9EdkLj/Yf2pkzFUAAHT1bqvl0I6SENtmpqJKeH6FqWuapc3tgi8q9mHdt0op1FiZAHCe+7S9AyfGps3ds/7Yo7u3c5cu9F9yzu/TdRFPxDWhajqzz0T6EFnqnZryHorCyVckc1mWiiDwEZfYK/0nL77v1jarAOPo6fl+QOVrnYBUD1AN3Yaf2wBsGtAnFFF8sa/v42iu9v8DlxebfO8CYKcAAAAASUVORK5CYII=","alt":""},"children":[]},"\n      ",{"tag":"h1","attrs":{"aria-label":"Yandex-Music-UnCensored"},"children":[{"tag":"span","attrs":{"class":"brand-prefix"},"children":["Yandex-Music-"]},{"tag":"span","attrs":{"class":"brand-main"},"children":["UnCensored"]}]},"\n      ",{"tag":"span","attrs":{"class":"version","aria-label":"Версия Desktop 0.4.2 beta","title":"Desktop 0.4.2 beta · основа расширения 0.4.8"},"children":["0.4.2 β"]},"\n    "]},"\n\n    ",{"tag":"section","attrs":{"class":"control","aria-labelledby":"control-title"},"children":["\n      ",{"tag":"div","attrs":{},"children":["\n        ",{"tag":"h2","attrs":{"id":"control-title"},"children":["Антицензура"]},"\n        ",{"tag":"div","attrs":{"id":"statusIndicator","class":"status","data-state":"loading"},"children":["\n          ",{"tag":"span","attrs":{"class":"dot","aria-hidden":"true"},"children":[]},"\n          ",{"tag":"span","attrs":{"id":"state","role":"status","aria-live":"polite"},"children":["Загрузка…"]},"\n        "]},"\n      "]},"\n      ",{"tag":"label","attrs":{"class":"switch","title":"Включить или выключить антицензуру"},"children":["\n        ",{"tag":"input","attrs":{"id":"enabled","type":"checkbox","role":"switch","aria-label":"Антицензура","disabled":null},"children":[]},"\n        ",{"tag":"span","attrs":{"class":"track","aria-hidden":"true"},"children":[]},"\n      "]},"\n    "]},"\n\n    ",{"tag":"section","attrs":{"class":"consent","aria-label":"Внешние источники"},"children":[{"tag":"label","attrs":{},"children":[{"tag":"input","attrs":{"id":"allowExternalSources","type":"checkbox","aria-describedby":"externalNotice","disabled":null},"children":[]},"Антицензура: внешние источники"]},{"tag":"p","attrs":{"id":"externalNotice"},"children":["Для подмены аудио — только записи, которые вы вправе использовать. Права сторонних источников не проверены."]},{"tag":"p","attrs":{"id":"externalStatus","role":"status"},"children":["Внешние источники выключены"]},{"tag":"p","attrs":{"id":"externalError","class":"error","role":"status","hidden":null},"children":[]}]},{"tag":"section","attrs":{"class":"theme-panel","aria-labelledby":"theme-title"},"children":["\n      ",{"tag":"div","attrs":{"class":"control theme-control"},"children":["\n        ",{"tag":"div","attrs":{},"children":["\n          ",{"tag":"h2","attrs":{"id":"theme-title"},"children":["Атмосфера"]},"\n          ",{"tag":"p","attrs":{"id":"themeCaption","class":"theme-caption","aria-live":"polite"},"children":["Обложка трека → фон всей страницы"]},"\n          ",{"tag":"div","attrs":{"id":"themeStatusIndicator","class":"status theme-status","data-state":"loading"},"children":["\n            ",{"tag":"span","attrs":{"class":"dot","aria-hidden":"true"},"children":[]},"\n            ",{"tag":"span","attrs":{"id":"themeState","role":"status","aria-live":"polite"},"children":["Загрузка…"]},"\n          "]},"\n        "]},"\n        ",{"tag":"label","attrs":{"class":"switch","title":"Включить или выключить тему из обложки"},"children":["\n          ",{"tag":"input","attrs":{"id":"themeEnabled","type":"checkbox","role":"switch","aria-label":"Атмосфера","aria-describedby":"themeCaption","disabled":null},"children":[]},"\n          ",{"tag":"span","attrs":{"class":"track","aria-hidden":"true"},"children":[]},"\n        "]},"\n      "]},"\n      ",{"tag":"div","attrs":{"class":"stage-controls"},"children":["\n        ",{"tag":"div","attrs":{"class":"mode-grid","role":"group","aria-label":"Режим оформления штатного плеера"},"children":["\n          ",{"tag":"button","attrs":{"id":"modeCover","class":"mode","type":"button","aria-pressed":"true","disabled":null},"children":["\n            ",{"tag":"span","attrs":{"class":"mode-art mode-art-cover","aria-hidden":"true"},"children":[{"tag":"i","attrs":{},"children":[]}]},"\n            ",{"tag":"span","attrs":{},"children":["Обложка"]},"\n          "]},"\n          ",{"tag":"button","attrs":{"id":"modePulse","class":"mode","type":"button","aria-pressed":"false","disabled":null},"children":["\n            ",{"tag":"span","attrs":{"class":"mode-art mode-art-pulse","aria-hidden":"true"},"children":[{"tag":"i","attrs":{},"children":[]},{"tag":"i","attrs":{},"children":[]},{"tag":"i","attrs":{},"children":[]},{"tag":"i","attrs":{},"children":[]},{"tag":"i","attrs":{},"children":[]}]},"\n            ",{"tag":"span","attrs":{},"children":["Пульс"]},"\n          "]},"\n          ",{"tag":"button","attrs":{"id":"modeOrbit","class":"mode","type":"button","aria-pressed":"false","disabled":null},"children":["\n            ",{"tag":"span","attrs":{"class":"mode-art mode-art-orbit","aria-hidden":"true"},"children":[{"tag":"i","attrs":{},"children":[]}]},"\n            ",{"tag":"span","attrs":{},"children":["Орбита"]},"\n          "]},"\n        "]},"\n        ",{"tag":"div","attrs":{"class":"stage-tools"},"children":["\n          ",{"tag":"details","attrs":{"class":"stage-tuning"},"children":["\n          ",{"tag":"summary","attrs":{},"children":["Настроить эффекты"]},"\n          ",{"tag":"label","attrs":{"class":"slider-label","for":"stageIntensity"},"children":["Интенсивность ",{"tag":"output","attrs":{"id":"intensityValue","for":"stageIntensity"},"children":["65%"]}]},"\n          ",{"tag":"input","attrs":{"id":"stageIntensity","type":"range","min":"0","max":"100","step":"1","value":"65","disabled":null},"children":[]},"\n          ",{"tag":"label","attrs":{"class":"particles-label"},"children":[{"tag":"input","attrs":{"id":"stageParticles","type":"checkbox","disabled":null},"children":[]}," Частицы"]},"\n          "]},"\n          ",{"tag":"button","attrs":{"id":"waveDiagnostics","type":"button","class":"diagnostics-button","title":"Проверить определение обложки и фона","aria-describedby":"themeCaption","disabled":null},"children":["Диагностика фона"]},"\n        "]},"\n        ",{"tag":"p","attrs":{"id":"diagnosticsState","class":"diagnostics-state","role":"status","hidden":null},"children":[]},"\n        ",{"tag":"textarea","attrs":{"id":"diagnosticReport","class":"diagnostic-report","readonly":null,"aria-label":"Локальный отчёт диагностики фона","spellcheck":"false","rows":"5","hidden":null},"children":[]},"\n        ",{"tag":"div","attrs":{"class":"stage-actions"},"children":["\n          ",{"tag":"button","attrs":{"id":"stageCapture","type":"button","class":"stage-capture","aria-pressed":"false","aria-describedby":"captureNotice","disabled":null,"title":"Захват звука вкладки недоступен в настольном приложении"},"children":["Спектр звука недоступен"]},"\n        "]},"\n        ",{"tag":"p","attrs":{"id":"captureNotice","class":"capture-notice"},"children":["В настольном приложении режимы используют оформление; спектр и пульсация от звука недоступны."]},"\n        ",{"tag":"p","attrs":{"id":"stageHint","class":"stage-hint","role":"status","aria-live":"polite"},"children":["Проверяем оформление…"]},"\n        ",{"tag":"p","attrs":{"id":"stageError","class":"error stage-error","role":"status","hidden":null},"children":[]},"\n      "]},"\n    "]},"\n\n    ",{"tag":"section","attrs":{"class":"catalog","aria-label":"База треков"},"children":["\n      ",{"tag":"div","attrs":{"class":"numbers"},"children":["\n        ",{"tag":"div","attrs":{"class":"metric"},"children":["\n          ",{"tag":"strong","attrs":{"id":"count"},"children":["—"]},"\n          ",{"tag":"span","attrs":{},"children":["Кандидатов в каталоге"]},"\n        "]},"\n        ",{"tag":"div","attrs":{"class":"metric"},"children":["\n          ",{"tag":"strong","attrs":{"id":"restored"},"children":["—"]},"\n          ",{"tag":"span","attrs":{},"children":["Локальных ID"]},"\n        "]},"\n      "]},"\n      ",{"tag":"div","attrs":{"class":"updated"},"children":["\n        ",{"tag":"span","attrs":{},"children":["Обновлено"]},"\n        ",{"tag":"time","attrs":{"id":"updated"},"children":["—"]},"\n      "]},"\n      ",{"tag":"div","attrs":{"class":"own-data","aria-label":"Собственная база"},"children":["\n        ",{"tag":"div","attrs":{"class":"own-data-row"},"children":["\n          ",{"tag":"a","attrs":{"href":"https://github.com/Mag1c3R/Yandex-Music-UnCensored-Data","target":"_blank","rel":"noopener noreferrer","title":"Yandex-Music-UnCensored-Data"},"children":["Наша база ↗"]},"\n          ",{"tag":"span","attrs":{"id":"ownVersion"},"children":["—"]},"\n        "]},"\n        ",{"tag":"div","attrs":{"class":"own-data-row own-data-counts"},"children":["\n          ",{"tag":"span","attrs":{},"children":["Индекс: ",{"tag":"strong","attrs":{"id":"ownIndex"},"children":["—"]}," ID"]},"\n          ",{"tag":"span","attrs":{},"children":["Свои аудио: ",{"tag":"strong","attrs":{"id":"ownAudio"},"children":["—"]}]},"\n        "]},"\n        ",{"tag":"p","attrs":{"id":"ownStatus","class":"own-data-status","role":"status"},"children":["База ещё не проверена"]},"\n      "]},"\n    "]},"\n\n    ",{"tag":"div","attrs":{"class":"actions"},"children":["\n      ",{"tag":"button","attrs":{"id":"open","class":"primary","type":"button","disabled":null},"children":["\n        ",{"tag":"svg","attrs":{"viewbox":"0 0 20 20","aria-hidden":"true"},"children":[{"tag":"circle","attrs":{"cx":"8.5","cy":"8.5","r":"4.8"},"children":[]},{"tag":"path","attrs":{"d":"m12 12 4 4","stroke-linecap":"round"},"children":[]}]},"\n        ",{"tag":"span","attrs":{},"children":["Восстановленные треки"]},"\n      "]},"\n      ",{"tag":"button","attrs":{"id":"refresh","class":"secondary","type":"button","disabled":null},"children":[{"tag":"svg","attrs":{"class":"refresh-icon","viewbox":"0 0 20 20","aria-hidden":"true"},"children":[{"tag":"path","attrs":{"d":"M15.5 7a6 6 0 0 0-10-2.2L3.5 7m0-4v4h4m-3 6a6 6 0 0 0 10 2.2l2-2.2m0 4v-4h-4","stroke-linecap":"round","stroke-linejoin":"round"},"children":[]}]},{"tag":"span","attrs":{"id":"refreshLabel"},"children":["Обновить"]}]},"\n    "]},"\n    ",{"tag":"p","attrs":{"id":"error","class":"error","role":"status","hidden":null},"children":[]},{"tag":"details","attrs":{"class":"startup-diagnostics"},"children":[{"tag":"summary","attrs":{},"children":["Проверка работы мода"]},{"tag":"div","attrs":{"class":"startup-row"},"children":[{"tag":"strong","attrs":{},"children":["Служба"]},{"tag":"span","attrs":{"id":"startupService"},"children":["Проверяем подключение…"]}]},{"tag":"div","attrs":{"class":"startup-row"},"children":[{"tag":"strong","attrs":{},"children":["Компоненты"]},{"tag":"span","attrs":{"id":"startupComponents"},"children":["Запуск…"]}]},{"tag":"div","attrs":{"class":"startup-row"},"children":[{"tag":"strong","attrs":{},"children":["Плеер"]},{"tag":"span","attrs":{"id":"startupPlayer"},"children":["Проверяем адаптер…"]}]},{"tag":"div","attrs":{"class":"startup-row"},"children":[{"tag":"strong","attrs":{},"children":["Каталог"]},{"tag":"span","attrs":{"id":"startupSources"},"children":["Статусы источников неизвестны"]}]},{"tag":"div","attrs":{"class":"startup-row"},"children":[{"tag":"strong","attrs":{},"children":["Аудио"]},{"tag":"span","attrs":{"id":"startupAudio"},"children":["Статус запросов неизвестен"]}]},{"tag":"div","attrs":{"class":"startup-row"},"children":[{"tag":"strong","attrs":{},"children":["Хранилище"]},{"tag":"span","attrs":{"id":"startupStorage"},"children":["Статус неизвестен"]}]},{"tag":"button","attrs":{"id":"checkStartup","type":"button"},"children":["Проверить ещё раз"]}]},"\n\n    ",{"tag":"p","attrs":{"class":"notice"},"children":["Локальная база не меняет каталог Яндекса и не заменяет Плюс. Используй записи с необходимыми правами."]},"\n    ",{"tag":"footer","attrs":{},"children":["\n      ",{"tag":"a","attrs":{"href":"https://music.yandex.ru/","target":"_blank","rel":"noopener noreferrer"},"children":["Яндекс Музыка ↗"]},"\n      ",{"tag":"a","attrs":{"href":"https://github.com/Hazzz895/FckCensor","target":"_blank","rel":"noopener noreferrer"},"children":["Источник идеи ↗"]},"\n    "]},"\n  "]}
));
      settingsRoot.append(toggle,content);
      document.documentElement.append(host);
      const settingsVisible=()=>!content.hidden;
      function openSettings(){
        if(settingsVisible())return;
        content.hidden=false;toggle.setAttribute('aria-expanded','true');
        settingsRoot.dispatchEvent(new Event('ymuc-settings-open'));
      }
      function closeSettings(restoreFocus=false){
        if(!settingsVisible())return;
        content.hidden=true;toggle.setAttribute('aria-expanded','false');
        settingsRoot.dispatchEvent(new Event('ymuc-settings-close'));
        if(restoreFocus)toggle.focus({preventScroll:true});
      }
      toggle.addEventListener('click',()=>settingsVisible()?closeSettings():openSettings());
      document.addEventListener('keydown',e=>{
        if(e.isTrusted===true&&e.ctrlKey&&e.shiftKey&&!e.altKey&&!e.metaKey&&e.code==='KeyU'){
          e.preventDefault();e.stopPropagation();settingsVisible()?closeSettings(true):openSettings();
          if(settingsVisible())toggle.focus({preventScroll:true});
        }
      },true);
      settingsRoot.addEventListener('keydown',e=>{if(e.key==='Escape'&&!keyboardShield.isComposing(e)){e.preventDefault();e.stopPropagation();closeSettings(true)}});
      document.addEventListener('pointerdown',e=>{if(settingsVisible()&&!e.composedPath().includes(host))closeSettings()},true);
      // The application uses a client-side router; keep one owned companion.
      try{new MutationObserver(()=>{if(!host.isConnected&&document.documentElement)document.documentElement.append(host)})
        .observe(document.documentElement,{childList:true})}catch{}
      
;
'use strict';
const $=id=>settingsRoot.getElementById(id);
let busy=false, opening=false, statusQueued=false, serviceReady=false, serviceChecked=false, last={enabled:false};
const formatCount=value=>new Intl.NumberFormat('ru-RU').format(value);
const metric=value=>Number.isSafeInteger(value)&&value>=0?formatCount(value):'—';
function status(text,state){$('state').textContent=text;$('statusIndicator').dataset.state=state}
function buttons(){
  $('enabled').disabled=busy||opening||!serviceReady;
  // Metadata refresh is permitted even with anti-censorship disabled.
  $('refresh').disabled=busy||opening;
  $('refreshLabel').textContent=serviceReady?'Обновить':'Повторить';
  $('open').disabled=busy||opening||!serviceReady||!last.enabled;
  $('checkStartup').disabled=busy||opening;
  $('open').setAttribute('aria-busy',String(opening));
}
function error(message=''){$('error').hidden=!message;$('error').textContent=message}
function renderOwnData(){
  if(!serviceReady){
    for(const id of ['ownIndex','ownAudio','ownVersion'])$(id).textContent='—';
    $('ownStatus').textContent=serviceChecked?'Служба недоступна':'База ещё не проверена';return;
  }
  $('ownIndex').textContent=metric(last.ownIndexCount);
  $('ownAudio').textContent=metric(last.ownAudioCount);
  $('ownVersion').textContent=typeof last.ownVersion==='string'&&/^\d+\.\d+\.\d+$/.test(last.ownVersion)&&last.ownVersion.length<=30?'v'+last.ownVersion:'—';
  const ownState={ready:'База подключена',partial:'Загружена частично',cached:'Используется кэш',bundled:'Встроенный индекс',unavailable:'База недоступна'}[last.ownState];
  if(!ownState||(!last.enabled&&last.ownState==='unavailable'&&!last.ownUpdated)){
    $('ownStatus').textContent='База ещё не проверена';return;
  }
  $('ownStatus').textContent=ownState+(last.ownAudioCount>0?' · проверенные записи':' · проверенных аудио пока нет');
}
function renderExternal(){
  const active=prefs.allowExternalSources===true;
  $('externalStatus').textContent=active?(serviceReady?'Внешних ID: '+metric(last.externalCount)+' · кандидатов: '+metric(last.externalCandidateCount??last.externalPlayableCount):'Включены · статус каталога неизвестен'):'Внешние источники выключены';
}
function render(s){
  serviceChecked=true;serviceReady=s?.ok===true&&typeof s.enabled==='boolean';
  if(!serviceReady){
    $('enabled').checked=last.enabled;
    for(const id of ['count','restored','updated'])$(id).textContent='—';
    $('updated').removeAttribute('datetime');
    status('Служба недоступна','warning');
    renderOwnData();renderExternal();renderStartupService();
    error(s?.error||'Нет ответа от службы. Нажми «Повторить».');buttons();return;
  }
  last={...s,enabled:s.enabled===true};
  $('enabled').checked=last.enabled;
  $('count').textContent=metric(last.candidateCount??last.count);
  $('restored').textContent=metric(last.restored);
  renderOwnData();
  renderExternal();
  const updated=new Date(last.updated);
  if(last.updated&&Number.isFinite(updated.getTime())){
    $('updated').textContent=updated.toLocaleDateString('ru-RU',{day:'numeric',month:'short'})+', '+updated.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
    $('updated').dateTime=updated.toISOString();
  }else {$('updated').textContent='—';$('updated').removeAttribute('datetime')}
  if(!last.enabled)status('Выключено','inactive');
  else if(last.availabilityCode==='external-disabled'||(!(last.candidateCount??last.count)&&last.ownAudioCount===0&&last.externalAllowed===false))status('Нет доступных аудиозаписей · внешние источники выключены','warning');
  else if(last.availabilityCode==='unavailable')status('Источники недоступны · повторите проверку','warning');
  else if((last.candidateCount??last.count)&&(last.seedUsed===true||Object.values(last.sourceStatus||{}).some(s=>s?.state==='bundled')))status('Резервный индекс · аудио требует сети','warning');
  else if(last.candidateCount??last.count)status('Активно · есть кандидаты','active');
  else status('Нет доступных аудиозаписей','warning');
  error(last.error||'');
  renderStartupService();
  buttons();
}
function drainStatus(){if(statusQueued&&!busy&&!opening){statusQueued=false;void run({type:'status'})}}
async function run(msg){
  if(busy||opening){if(msg.type==='status')statusQueued=true;return;}
  busy=true;
  $('refresh').setAttribute('aria-busy',String(msg.type==='refresh'));
  status(msg.type==='refresh'?'Обновляем каталог…':'Загрузка…','loading');
  error();buttons();
  let r;
  try{
    r=await chrome.runtime.sendMessage(msg);
  }catch(e){r={ok:false,error:e?.message||'Не удалось выполнить запрос'}}
  finally {
    busy=false;
    $('refresh').setAttribute('aria-busy','false');
    render(r);
    void readStartupPlayer();
    drainStatus();
  }
}
$('enabled').addEventListener('change',()=>run({type:'toggle',enabled:$('enabled').checked}));
$('refresh').addEventListener('click',()=>run({type:serviceReady?'refresh':'status'}));
$('checkStartup').addEventListener('click',()=>run({type:'status'}));
$('open').addEventListener('click',async()=>{
  if(opening||busy||!serviceReady||!last.enabled)return;
  opening=true;buttons();error();
  try{
    try{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      if(tab?.id!==undefined){
        const res=await chrome.tabs.sendMessage(tab.id,{kind:'open-restored'});
        if(res?.ok){closeSettings();return}
      }
    }catch{}
    throw Error('Не удалось открыть локальный поиск. Перезапусти приложение.');
  }catch(e){error(e?.message||'Не удалось открыть Яндекс Музыку')}
  finally{opening=false;buttons();drainStatus()}
});

// Atmosphere and stage preferences are independent of the catalog/anti-censor state.
const modes={cover:'modeCover',pulse:'modePulse',orbit:'modeOrbit'};
const prefKeys=['themeEnabled','stageMode','stageIntensity','stageParticles','allowExternalSources'];
const prefs={themeEnabled:true,stageMode:'cover',stageIntensity:65,stageParticles:false,allowExternalSources:false};
const revisions=Object.fromEntries(prefKeys.map(key=>[key,0]));
const pending=new Set();
let prefsLoading=true, stageBusy=false, captureActive=false, activeTabId=null, checkingTab=true;
let nativeState=null, nativeQueried=false, nativeRevision=0, diagnosticsBusy=false, nativePoll=null;
function renderStartupService(){
  const service=$('startupService'), components=$('startupComponents'), sources=$('startupSources'), audio=$('startupAudio'), storage=$('startupStorage');
  service.textContent=!serviceChecked?'Проверяем подключение…':serviceReady?'Подключена'+(last.networkMode==='electron'?' · Electron':last.networkMode==='node'?' · Node':last.networkMode==='browser'?' · браузер (CORS/CSP)':''):'Нет ответа';
  const labels={bridge:'мост плеера',search:'поиск',theme:'оформление','wave-decoration':'фон волны','stage-visual':'визуализация','native-visual':'эффекты','audio-router':'диагностика'};
  const failed=Object.entries(rendererComponents).filter(([,state])=>state==='failed').map(([key])=>labels[key]||'настройки');
  components.textContent=failed.length?'Ошибка запуска: '+failed.join(', '):'Модуль настроек запущен';
  const names={legacy:'Legacy',v2:'V2',legacyNames:'Legacy · имена',v2Names:'V2 · имена',ownIndex:'Наш индекс',ownCatalog:'Наше аудио'};
  const stateNames={fresh:'загружено',cached:'кэш',bundled:'встроенный индекс',failed:'ошибка',idle:'не запрашивалось'};
  const reports=serviceReady&&last.sourceStatus&&typeof last.sourceStatus==='object'?Object.entries(names).flatMap(([key,label])=>{
    const data=last.sourceStatus[key],state=stateNames[data?.state];
    const code=/^[A-Za-z0-9_-]{1,40}$/.test(data?.code||'')?data.code:'';
    const knownCount=['fresh','cached','bundled'].includes(data?.state)&&Number.isSafeInteger(data.count)&&data.count>=0;
    return state?[label+': '+state+(knownCount?' ('+metric(data.count)+')':'')+(['failed','bundled'].includes(data?.state)&&code?' ['+code+']':'')]:[];
  }):[];
  sources.textContent=reports.length?reports.join(' · '):'Статусы источников неизвестны';
  const info=serviceReady?last.lastAudio:null;
  const audioReasons={'catalog-loading':'Каталог загружается · повторите попытку','not-listed':'У трека нет доступной альтернативной записи','external-disabled':'Внешние источники выключены','timeout':'Источник не успел ответить','not-mp3':'Источник не вернул MP3','revoked':'Разрешение или каталог изменились','busy':'Дождитесь предыдущего запроса','network':'Ошибка сети','proxy':'Ошибка прокси','dns':'Ошибка DNS','tls':'Ошибка защищённого соединения'};
  audio.textContent=!info?'Статус запросов неизвестен':info.state==='ok'?'MP3 получен · воспроизведение не подтверждено':info.state==='failed'?(audioReasons[info.code]||('Последний запрос: ошибка'+(/^[A-Za-z0-9_-]{1,40}$/.test(info.code||'')?' ('+info.code+')':''))):'Аудио ещё не запрашивалось';
  const storageNames={idle:'Ещё не проверено',ok:'Сохранение работает',failed:'Ошибка сохранения','cache-too-large':'Кэш слишком большой'};
  storage.textContent=serviceReady?storageNames[last.storageState]||'Статус неизвестен':'Статус неизвестен';
}
async function readStartupPlayer(){
  const label=$('startupPlayer');
  try{
    const state=await playerMonitor.read();
    if(state?.state==='origin')label.textContent='Безопасный обмен с плеером недоступен · локальный поиск отдельно';
    else if(state?.state!=='ready')label.textContent='Нет ответа от адаптера плеера';
    else if(!state.enabled)label.textContent=serviceReady&&last.enabled?'Адаптер жив · каталог ещё не получен':'Мост подключён · проверка после включения';
    else if(state.hooked>0)label.textContent='Штатный адаптер распознан: '+metric(state.hooked);
    else label.textContent=state.runtime?'Штатный ресурс пока не распознан · локальный поиск отдельно':'Среда штатного плеера пока не распознана';
  }catch{label.textContent='Нет ответа от адаптера плеера'}
}
function normalizePref(key,value){
  if(key==='themeEnabled')return value===true||value===undefined;
  if(key==='stageMode')return Object.prototype.hasOwnProperty.call(modes,value)?value:'cover';
  if(key==='stageIntensity'){
    const number=typeof value==='number'||typeof value==='string'&&value.trim()!==''?Number(value):NaN;
    return Number.isFinite(number)?Math.max(0,Math.min(100,Math.round(number))):65;
  }
  return value===true;
}
function themeStatus(text,state){
  $('themeState').textContent=text;
  $('themeStatusIndicator').dataset.state=state;
}
function stageError(message=''){$('stageError').hidden=!message;$('stageError').textContent=message}
function renderTheme(message){
  $('themeEnabled').checked=prefs.themeEnabled;
  $('themeEnabled').disabled=prefsLoading||pending.has('themeEnabled')||stageBusy;
  themeStatus(message||(prefs.themeEnabled?'Включено':'Выключено'),message?'warning':prefs.themeEnabled?'active':'inactive');
  renderNativeCaption();
}
function renderSettings(){
  for(const [mode,id] of Object.entries(modes)){
    $(id).disabled=prefsLoading||stageBusy||pending.has('themeEnabled')||pending.has('stageMode');
    $(id).setAttribute('aria-pressed',String(mode===prefs.stageMode));
  }
  if(!pending.has('stageIntensity')){
    $('stageIntensity').value=String(prefs.stageIntensity);
    $('intensityValue').textContent=prefs.stageIntensity+'%';
  }
  $('stageIntensity').disabled=prefsLoading||pending.has('stageIntensity');
  $('stageParticles').checked=prefs.stageParticles;
  $('stageParticles').disabled=prefsLoading||pending.has('stageParticles');
  $('allowExternalSources').checked=prefs.allowExternalSources;
  $('allowExternalSources').disabled=prefsLoading||pending.has('allowExternalSources');
  renderExternal();
}
function renderStage(){
  $('stageCapture').disabled=true;
  $('waveDiagnostics').disabled=checkingTab||activeTabId===null||diagnosticsBusy;
  $('waveDiagnostics').setAttribute('aria-busy',String(diagnosticsBusy));
  $('stageCapture').textContent='Спектр звука недоступен';
  $('stageCapture').setAttribute('aria-pressed','false');
  $('stageCapture').setAttribute('aria-busy',String(stageBusy));
  $('stageHint').hidden=!checkingTab;
  $('stageHint').textContent='Проверяем оформление…';
}
chrome.storage?.onChanged?.addListener((changes,area)=>{
  if(area!=='local')return;
  if((changes.catalogState||changes.catalog)&&settingsVisible())void run({type:'status'});
  let changed=false, themeChanged=false, modeChanged=false;
  for(const key of prefKeys){
    if(!Object.prototype.hasOwnProperty.call(changes,key))continue;
    revisions[key]++;
    prefs[key]=normalizePref(key,changes[key].newValue);
    changed=true;
    if(key==='themeEnabled')themeChanged=true;
    if(key==='stageMode')modeChanged=true;
  }
  if(themeChanged&&!prefs.themeEnabled)captureActive=false;
  if(changed&&!prefsLoading){
    if(themeChanged&&!pending.has('themeEnabled'))renderTheme();
    renderSettings();renderStage();
    if((themeChanged&&!pending.has('themeEnabled')||modeChanged&&!pending.has('stageMode'))&&activeTabId!==null)void readNativeStatus(activeTabId);
  }
});
async function loadTheme(){
  const initialRevisions={...revisions};
  let warning='';
  try {
    const saved=await chrome.storage.local.get(prefKeys);
    for(const key of prefKeys){
      if(initialRevisions[key]===revisions[key])prefs[key]=normalizePref(key,saved?.[key]);
    }
  }catch{warning='Не удалось прочитать'}
  finally{prefsLoading=false;renderTheme(warning);renderSettings();renderStage()}
}
async function savePrefs(values){
  const keys=Object.keys(values);
  if(prefsLoading||keys.some(key=>pending.has(key)))return false;
  const desired=Object.fromEntries(keys.map(key=>[key,normalizePref(key,values[key])]));
  const initialRevisions={...revisions};
  const changesTheme=keys.includes('themeEnabled');
  const changesExternal=keys.includes('allowExternalSources');
  const changesStage=keys.some(key=>key!=='themeEnabled'&&key!=='allowExternalSources');
  if(changesExternal){$('externalError').hidden=true;$('externalError').textContent=''}
  for(const key of keys)pending.add(key);
  if(changesTheme){
    $('themeEnabled').disabled=true;
    themeStatus('Сохранение…','loading');
  }
  if(changesStage)stageError();
  renderSettings();renderStage();
  let saved=false;
  try{
    await chrome.storage.local.set(desired);
    for(const key of keys){
      if(initialRevisions[key]===revisions[key])prefs[key]=desired[key];
    }
    saved=true;
  }catch{
    if(changesStage)stageError('Не удалось сохранить настройку');
    if(changesExternal){$('externalError').hidden=false;$('externalError').textContent='Не удалось сохранить настройку'}
  }finally{
    for(const key of keys)pending.delete(key);
    if(changesTheme){
      if(saved&&!prefs.themeEnabled)captureActive=false;
      renderTheme(saved?'':'Не удалось сохранить');
    }
    renderSettings();renderStage();
  }
  if(saved&&(changesTheme||keys.includes('stageMode'))&&activeTabId!==null)void readNativeStatus(activeTabId);
  if(saved&&changesExternal)void run({type:'status'});
  return saved;
}
const savePref=(key,value)=>savePrefs({[key]:value});
$('themeEnabled').addEventListener('change',()=>{if(!stageBusy)return savePref('themeEnabled',$('themeEnabled').checked)});
for(const [mode,id] of Object.entries(modes)){
  $(id).addEventListener('click',()=>{if(!stageBusy)return savePrefs({stageMode:mode,themeEnabled:true})});
}
$('stageIntensity').addEventListener('input',()=>{$('intensityValue').textContent=normalizePref('stageIntensity',$('stageIntensity').value)+'%'});
$('stageIntensity').addEventListener('change',()=>savePref('stageIntensity',$('stageIntensity').value));
$('stageParticles').addEventListener('change',()=>savePref('stageParticles',$('stageParticles').checked));
$('allowExternalSources').addEventListener('change',event=>{
  const value=$('allowExternalSources').checked;
  // The host document cannot opt the listener into external downloads by
  // synthesizing a click or change event. A false value always revokes consent.
  if(value&&event?.isTrusted!==true){$('allowExternalSources').checked=prefs.allowExternalSources;return false}
  return savePref('allowExternalSources',value)
});

function validMusicTab(tab){
  if(!Number.isInteger(tab?.id)||tab.id<0||typeof tab?.url!=='string')return false;
  try {
    return isMusicLocation({href:tab.url});
  }catch{return false}
}
async function currentMusicTab(){
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  return validMusicTab(tab)?tab:null;
}
function renderNativeCaption(){
  let caption='Обложка трека → фон всей страницы', attention=false;
  if(nativeQueried&&!nativeState){
    caption='Перезапусти Яндекс Музыку';attention=prefs.themeEnabled;
  }
  if(nativeState){
    const s=nativeState;
    if(!prefs.themeEnabled)caption='Тема выключена';
    else if(!s.theme){caption='Тема пока не применена';attention=true}
    else if(s.wave&&!s.backdrop&&s.cover){caption='Моя волна: фон не распознан';attention=true}
    else if(s.cover)caption='Обложка на фоне';
    else{
      caption=s.backdrop?'Нейтральный фон · обложка не найдена':'Обложку не удалось определить';
      attention=true;
    }
  }
  if($('themeCaption').textContent!==caption)$('themeCaption').textContent=caption;
  $('waveDiagnostics').dataset.attention=String(attention);
}
async function sendNative(tabId,type){
  let timer;
  try{
    return await Promise.race([
      chrome.tabs.sendMessage(tabId,{type}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Нет ответа от окна')),2500)})
    ]);
  }finally{clearTimeout(timer)}
}
async function readNativeStatus(tabId){
  const revision=++nativeRevision;
  let state=null;
  try{
    const response=await sendNative(tabId,'native-theme-status');
    if(response?.ok&&['fullscreen','wave','cover','theme','backdrop'].every(key=>typeof response[key]==='boolean'))state=response;
  }catch{}
  if(activeTabId===tabId&&revision===nativeRevision){
    nativeState=state;nativeQueried=true;renderNativeCaption();
  }
}
// A visible popup can stay open across automatic track changes. Read only the
// existing local status booleans, and serialize against storage/capture work.
function queueNativeRefresh(){
  clearTimeout(nativePoll);nativePoll=null;
  if(!settingsVisible()||document.visibilityState!=='visible'||activeTabId===null)return;
  nativePoll=setTimeout(async()=>{
    nativePoll=null;
    try{
      if(!settingsVisible()||document.visibilityState!=='visible'||checkingTab||stageBusy||pending.has('themeEnabled')||pending.has('stageMode'))return;
      const tab=await currentMusicTab();
      if(tab?.id!==activeTabId)await checkStageTab();
      else {await readNativeStatus(tab.id);await readStartupPlayer()}
    }catch{}
    finally{queueNativeRefresh()}
  },1800);
}
document.addEventListener?.('visibilitychange',queueNativeRefresh);
window.addEventListener?.('pagehide',()=>{clearTimeout(nativePoll);nativePoll=null});
function diagnosticsStatus(message=''){
  $('diagnosticsState').textContent=message;
  $('diagnosticsState').hidden=!message;
}
async function diagnoseWave(){
  if(checkingTab||diagnosticsBusy||activeTabId===null)return;
  diagnosticsBusy=true;renderStage();
  const reportBox=$('diagnosticReport');
  reportBox.hidden=true;reportBox.value='';
  diagnosticsStatus('Проверяем фон…');
  try{
    const tab=await currentMusicTab();
    if(tab?.id!==activeTabId)throw Error('Окно изменилось');
    const result=await sendNative(tab.id,'native-wave-diagnostics');
    const report=result?.report;
    if(!result?.ok||typeof report!=='string'||!report.trim()||report.length>3500)throw Error('Отчёт недоступен. Перезапусти приложение');
    try{
      await navigator.clipboard.writeText(report);
      diagnosticsStatus('Скопировано');
    }catch{
      reportBox.value=report;reportBox.hidden=false;
      reportBox.focus();reportBox.select();
      diagnosticsStatus('Нажми Ctrl+C');
    }
  }catch(e){diagnosticsStatus(e?.message||'Не удалось проверить фон')}
  finally{diagnosticsBusy=false;renderStage()}
}
async function checkStageTab(){
  checkingTab=true;activeTabId=null;captureActive=false;renderStage();
  nativeRevision++;nativeState=null;nativeQueried=false;renderNativeCaption();
  try{
    const tab=await currentMusicTab();
    activeTabId=tab?.id??null;
    captureActive=false;
    if(tab)await readNativeStatus(tab.id);
  }catch(e){stageError(e?.message||'Не удалось проверить окно')}
  finally{checkingTab=false;renderStage();queueNativeRefresh()}
}
// Chrome tab capture has no desktop equivalent in this release. The disabled
// control documents this and never starts microphone/system-audio capture.
$('waveDiagnostics').addEventListener('click',diagnoseWave);
run({type:'status'});
loadTheme();
checkStageTab();

settingsRoot.addEventListener('ymuc-settings-open',()=>{run({type:'status'});checkStageTab()});
settingsRoot.addEventListener('ymuc-settings-close',()=>{clearTimeout(nativePoll);nativePoll=null});

;

    }
    if(document.documentElement)runRendererComponent(rendererComponents,'settings',mountSettings);else document.addEventListener('DOMContentLoaded',()=>runRendererComponent(rendererComponents,'settings',mountSettings),{once:true});
  
})();
;
})();
