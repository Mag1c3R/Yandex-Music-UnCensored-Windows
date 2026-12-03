'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createBrowserService}=require('./browser-service.cjs');
const {isAddonLocation}=require('./runtime.cjs');
const {buildAddon}=require('./build.cjs');
const renderer=require('../payload/renderer/bundle.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../payload/service',name),'utf8');
function buildCatalogAddon(){
  const marker='globalThis.__YMUC_DESKTOP_API__';
  const original=renderer.buildRendererIsolatedBundle();
  if(original.split(marker).length!==2)throw Error('Desktop adapter interface changed');
  const localRenderer=original.replace(marker,'addonService');
  return '/* UnCensored 0.4.8 desktop: experimental browser-only catalogue addon for an existing ymusic_mod host. */\n'+
    '(()=>{\n"use strict";\n'+isAddonLocation.toString()+'\n'+
    'if(!isAddonLocation(location)||window.top!==window||globalThis.__YMUC_VISUAL_ADDON__||globalThis.__YMUC_CATALOG_ADDON__||globalThis.__fkBrowserInstalled||document.getElementById("ymuc-desktop-settings-root")||document.getElementById("ymuc-addon-settings-root"))return;\n'+
    'if(location.origin!=="music-application://desktop"){\n'+buildAddon().js+'\n;return;}\n'+
    'Object.defineProperty(globalThis,"__YMUC_CATALOG_ADDON__",{value:true});\n'+
    'const core=(()=>{const module={exports:{}};\n'+read('core.js')+'\nreturn module.exports;})();\n'+
    'const supplemental=(()=>{const module={exports:{}};\n'+read('supplemental.js')+'\nreturn module.exports;})();\n'+
    createBrowserService.toString()+'\nconst addonService=createBrowserService(core,supplemental);\n'+
    renderer.buildRendererMainBundle()+'\n;\n'+localRenderer+'\n;\n})();\n';
}
if(require.main===module)fs.writeFileSync(path.join(__dirname,'ymuc-desktop.js'),buildCatalogAddon());
module.exports={buildCatalogAddon};
