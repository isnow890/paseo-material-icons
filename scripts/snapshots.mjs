// Offline visual test. Use only example names and isolated tree fixtures, never a user's workspace.
import { chromium } from "playwright-core";
import ts from "typescript";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const bundle = ['icons','resolve','preferences','web'].map(name => {
  const js = ts.transpileModule(readFileSync('client/'+name+'.ts','utf8'), {
    compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}
  }).outputText;
  return '((exports,require)=>{'+js+'})(lib["./'+name+'"]={}, id=>lib[id]);';
}).join('\n');
const files = [
  [0,'.github',false],[0,'docs',false],[0,'node_modules',false],[0,'src',true],
  [1,'components',true],[2,'SearchBox.tsx'],[2,'Sidebar.vue'],[1,'utils',false],
  [1,'index.ts'],[0,'tests',false],[0,'.gitignore'],[0,'.env'],[0,'package.json'],[0,'README.md']
];
const changes = [
  [0,'.agents/skills',false,17,0],[0,'database',true,28,2],[1,'schema.sql',null,28,2],
  [0,'src',true,56,16],[1,'components',true,42,10],[2,'SearchBox.tsx',null,24,6],
  [2,'Sidebar.vue',null,18,4],[1,'index.ts',null,14,6],[0,'tests',true,31,0],
  [1,'search.test.ts',null,31,0],[0,'CLAUDE.md',null,12,0],[0,'package.json',null,2,1],
  [0,'README.md',null,9,4],[0,'tsconfig.json',null,1,1]
];
function panel(title, entries, diff) {
  const html = entries.map(([depth,name,expanded,add,del],i)=>{
    const dir = typeof expanded === 'boolean';
    const base = diff ? dir ? 'diff-folder-'+name : 'diff-tree-file-'+i : 'file-explorer-row-'+i;
    const id = base+(diff ? dir ? '-toggle' : '-header-content' : '');
    const glyph = dir
      ? `<div style="transform:rotate(${expanded?90:0}deg)"><svg viewBox="0 0 24 24" stroke="#a5adb9" fill="none" stroke-width="1.8"><path d="m9 18 6-6-6-6"/></svg></div>`
      : '<svg viewBox="0 0 16 16"><rect x="3" y="2" width="10" height="12" fill="#aaa"/></svg>';
    return `<div class="row" data-testid="${id}" style="padding-left:${14+depth*16}px">
      ${Array.from({length:depth},(_,d)=>'<i style="left:'+(21+d*16)+'px"></i>').join('')}
      <div class="slot">${glyph}</div><span data-testid="${base}-name">${name}</span>
      ${diff?`<small>+${add} <b>−${del}</b></small>`:''}</div>`;
  }).join('');
  return `<section><h2>${title}</h2><div data-testid="${diff?'changes-file-tree':'file-explorer-tree-scroll'}">${html}</div></section>`;
}
const browser = await chromium.launch({headless:true});
try {
  for(const ko of [false,true]){
    const page = await browser.newPage({viewport:{width:712,height:538},deviceScaleFactor:2,offline:true});
    const errors = [];
    page.on('pageerror',err=>errors.push(err.message));
    const html = `<!doctype html><meta charset="utf-8"><style>
      *{box-sizing:border-box}body{margin:0;background:#20242c;color:#d8dbe1;font:14px -apple-system,BlinkMacSystemFont,sans-serif}
      header{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #373b42;padding:0 18px;height:54px;font-size:17px;font-weight:600;color:#f4f5f7}
      header span{font-size:12px;font-weight:400;color:#a5acbb}main{display:grid;grid-template-columns:1fr 1fr}
      section{height:484px}section+section{border-left:1px solid #383b44}
      h2{font-size:14px;margin:0 0 6px;font-weight:600;border-bottom:1px solid #343942;padding:13px 17px;color:#e5e7ed}
      .row{height:30px;display:flex;align-items:center;gap:8px;position:relative;padding-right:17px}
      .slot,svg{display:block;width:16px;height:16px;position:relative}
      small{margin-left:auto;font-size:12px;font-variant-numeric:tabular-nums;color:#70bf8b}b{color:#f49385;font-weight:400}
      i{position:absolute;top:0;bottom:0;border-left:1px solid #383d46}
    </style><header>Material Icon Theme for Paseo<span>${ko?'예시 프로젝트':'Sample project'}</span></header>
    <main>${panel(ko?'파일':'Files',files,false)}${panel(ko?'모든 변경 사항':'All changes',changes,true)}</main>`;
    await page.setContent(html);
    await page.addScriptTag({content:'const lib={"react-native":{Platform:{OS:"web"}}};'+bundle+'const run = lib["./web"].installMaterialIcons(async (h,w,paths)=>paths.filter(path=>path==="node_modules/"||path===".env"));'});
    await page.evaluate(() => {
      for(const el of document.querySelectorAll('.row[data-testid^="file-explorer-row-"]')) {
        const name = el.querySelector('span').textContent;
        const kind = el.querySelector('.slot > div') ? 'directory' : 'file';
        el.__reactFiber$fixture = {return:{memoizedProps:{serverId:'demo',workspaceId:'demo',entry:{name,path:name,kind}}}};
      }
    });
    await page.waitForFunction(()=>document.querySelectorAll('[data-paseo-material-ignored]').length===2, null, {timeout:3000});
    const metrics = await page.evaluate(async ()=>{
      const slots = [...document.querySelectorAll('.slot')];
      const style = el=>getComputedStyle(el,'::after');
      await Promise.all(slots.map(el=>{
        const img = new Image();
        img.src = style(el).backgroundImage.slice(5,-2);
        return img.decode();
      }));
      const measured = slots.map(el=>parseFloat(style(el).width));
      run.store.update({arrows:false,size:24,saturation:50,changes:false});
      const altered = [getComputedStyle(slots[0].firstElementChild).visibility,style(slots[0]).width,style(slots[0]).filter,style(slots.at(-1)).content];
      run.store.update(lib['./preferences'].defaults);
      return {measured,altered};
    });
    assert.deepEqual(errors,[]);
    assert.deepEqual(metrics.measured,[...files,...changes].map(row=>typeof row[2]==='boolean'?17:16));
    assert.deepEqual(metrics.altered,['hidden','24px','saturate(0.5)','none']);
    await page.screenshot({path:'assets/trees-'+(ko?'ko':'en')+'.png'});
    await page.close();
  }
} finally { await browser.close(); }
