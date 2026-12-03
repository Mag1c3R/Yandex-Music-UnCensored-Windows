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
