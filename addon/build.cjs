'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {isAddonLocation,createAddonStorage,mountAddonSettings}=require('./runtime.cjs');
const src=path.join(__dirname,'../payload/renderer/source');
const read=name=>fs.readFileSync(path.join(src,name),'utf8');
function buildAddon(){
  const scripts=['theme.js','wave-decoration.js','stage-visual.js','native-visual.js'];
  const styles=['theme.css','wave-decoration.css','native-visual.css'];
  const js='/* UnCensored 0.4.8 desktop: visual-only addon for existing ymusic_mod. */\n(()=>{\n"use strict";\n'+
    isAddonLocation.toString()+'\nif(!isAddonLocation(location)||window.top!==window||globalThis.__YMUC_VISUAL_ADDON__||globalThis.__fkBrowserInstalled||document.getElementById("ymuc-desktop-settings-root"))return;\n'+
    'Object.defineProperty(globalThis,"__YMUC_VISUAL_ADDON__",{value:true});\n'+createAddonStorage.toString()+'\n'+mountAddonSettings.toString()+'\n'+
    'const chrome=createAddonStorage(()=>localStorage,window);\n'+scripts.map(name=>'\n;\n'+read(name).replaceAll('new URL(value,location.origin)','new URL(value,location.href)')+'\n;\n').join('')+'\nmountAddonSettings(chrome);\n})();\n';
  const css=styles.map(read).join('\n')+'\n'+fs.readFileSync(path.join(__dirname,'panel.css'),'utf8');
  return {js,css};
}
if(require.main===module){const {js,css}=buildAddon();const dir=path.join(__dirname,'visual-only');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'ymuc-desktop.js'),js);fs.writeFileSync(path.join(dir,'ymuc-desktop.css'),css);fs.writeFileSync(path.join(__dirname,'ymuc-desktop.css'),css)}
module.exports={buildAddon};
