import React from 'react';
import * as jsx from 'react/jsx-runtime';
import { create, act } from 'react-test-renderer';
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import ts from "typescript";
import assert from "node:assert/strict";
import { createContext, runInContext } from "node:vm";
import { setImmediate as tick } from "node:timers/promises";

const { window } = new JSDOM('<!doctype html><body></body>', {url:'https://paseo.test'});
const { document } = window;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const mockComponents = keys => Object.fromEntries(keys.split(' ').map(k=>[k,k]));
let locale = 'ko';
const modules = {
  '../shared/ignored': { ignoredRpc: {} },
  react: React, 'react/jsx-runtime': jsx,
  'react-native': { Platform: { OS: 'web' }, ...mockComponents('Text View Pressable Image') },
  '@getpaseo/plugin/client/ui': mockComponents('SettingsCard SettingsRow SettingsAction SettingsSwitch SettingsSection'),
  '@getpaseo/plugin/client': {
    defineTranslations: def => def,
    useTranslation: def => ({t: k => def.resources[locale][k]}),
  }
};
for (const name of ['icons', 'resolve', 'preferences', 'git', 'web', 'settings', 'entry']) {
  const exports = {};
  const path = name === 'entry' ? 'index.client.tsx' : 'client/' + name + (name === 'settings' ? '.tsx' : '.ts');
  const js = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: {jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS}
  }).outputText;
  runInContext(js, createContext({window, document, exports, setTimeout, clearTimeout, setInterval, clearInterval, require: id => modules[id.replace('./client/', './')]}));
  modules['./' + name] = exports;
}
const theme = JSON.parse(readFileSync('node_modules/material-icon-theme/dist/material-icons.json','utf8'));
const expected = id => 'data:image/svg+xml;base64,' + readFileSync('node_modules/material-icon-theme/dist/' + theme.iconDefinitions[id].iconPath).toString('base64');
const { images } = modules['./icons'];
const { fileIcon } = modules['./resolve'];
for (const [name, id] of Object.entries(theme.fileNames))
  assert.equal(images[fileIcon(name.toLowerCase())], expected(id), name);
for (const [ext, id] of Object.entries(theme.fileExtensions))
  assert.equal(images[fileIcon('example-527.'+ext.toLowerCase())], expected(id), ext);
const mount = modules['./web'].installMaterialIcons;
let serial = 0;
function row(name, folder = false) {
  const el = document.createElement('div');
  el.dataset.testid = 'file-explorer-row-' + (++serial);
  el.innerHTML = '<div><div>' + (folder ? '<div><svg><path d="m9 18 6-6-6-6"></path></svg></div>' : '<svg><path></path></svg>') + '</div><span data-testid="' + el.dataset.testid + '-name"></span></div>';
  el.querySelector('span').textContent = name;
  return el;
}
const slot = el => el.firstElementChild.firstElementChild;
const url = el => slot(el).style.getPropertyValue('--paseo-material-icon');
function check(el, id) { assert.equal(url(el), 'url("' + expected(id) + '")', el.textContent); }
const root = document.createElement('div');
root.dataset.testid = 'file-explorer-tree-scroll';
const src = row('src', true);
const file = row('CLAUDE.md');
const outside = row('README.md');
root.append(src, file);
document.body.append(root, outside);
const calls = [];
const lookup = modules['./git'].gitLookup({
  paseo: { hosts: {list:async()=>({self:{serverId:"local"}})} },
  rpc: async (_,input) => {
    calls.push(input);
    return input.paths.filter(path=>['node_modules/','.env','foo.log'].includes(path));
  }
});
assert.equal(await lookup('other','w',['private.txt']),null);
assert.equal(calls.length,0);
const {dispose:stop, store} = mount(lookup);
check(file,'claude');
check(src,'folder-src');
assert.equal(url(outside),'');
slot(src).firstElementChild.style.transform = 'rotate(90deg)';
await tick();
check(src,'folder-src-open');
for (const [name, id] of Object.entries({'쿼리.SQL':'database','Dockerfile':'docker','package.json':'nodejs','a.test.ts':'test-ts','a.d.ts':'typescript-def','my.md':'markdown','readme.md':'readme','.env':'tune','.gitignore':'git'})) {
  file.querySelector('span').firstChild.data = name;
  await tick();
  check(file,id);
}
file.querySelector('span').textContent = 'other.no-such-format';
await tick();
check(file,'file');
const another = row('hello.vue');
root.append(another);
await tick();
check(another, 'vue');
assert.equal(window.getComputedStyle(slot(another).firstElementChild).visibility, 'hidden');
root.remove();
await tick();
assert.equal(url(another),'');
document.body.append(root);
await tick();
check(another, 'vue');
// 0.22.3 ChangedFilesTree uses a toggle for directories and a header for files.
const changes = document.createElement("div");
changes.dataset.testid = "changes-file-tree";
function diff(name, isFolder, id) {
  const el = row(name, isFolder);
  const base = isFolder ? 'diff-folder-' + name : 'diff-tree-file-' + id;
  el.dataset.testid = base + (isFolder ? '-toggle' : '-header-content');
  el.querySelector('span').dataset.testid = base + '-name';
  if (isFolder) el.setAttribute('aria-expanded','true');
  const stat = document.createElement('div');
  stat.innerHTML = '<span>+135 -5</span><svg></svg>';
  el.append(stat);
  changes.append(el);
  return el;
}
const folder = diff('.agents/skills',true);
const config = diff('settings.json',false,0);
const md = diff('README.md',false,1);
const unknown = diff('emr-code-style',false,2);
const yaml = diff('openai.yaml',false,3);
const stats = config.lastElementChild.outerHTML;
document.body.append(changes);
await tick();
check(folder,'folder-skills-open');
const dimmed = el => slot(el).hasAttribute('data-paseo-material-ignored');
assert.ok(!dimmed(folder));
const pause = () => new Promise(resolve=>setTimeout(resolve,120));
function bind(el,path,kind='file') {
  const name = path.split('/').at(-1);
  el.querySelector('span').textContent=name;
  el.__reactFiber$test = {return:{memoizedProps:{serverId:'local',workspaceId:'ws',entry:{name,path,kind}}}};
}
const dot=row('.gitignore'), dep=row('node_modules',true), env=row('.env');
bind(dep,'node_modules','directory');
bind(dot,'.gitignore');
bind(env,'.env');
root.append(dep,dot,env);
await pause();
assert.ok(!dimmed(dot));
assert.ok(dimmed(dep));
const other = mount(async host => host === 'different-host' ? [] : null);
assert.equal(other.store,store);
assert.equal(document.head.querySelectorAll('style').length,1);
await pause();
assert.ok(dimmed(dep));
other.dispose();
await pause();
assert.ok(dimmed(dep));
assert.equal(document.head.querySelectorAll('style').length,1);
assert.ok(dimmed(env));
assert.equal(calls.at(-1).workspaceId,'ws');
bind(dot,'foo.log');
bind(env,'example.env');
await pause();
assert.ok(dimmed(dot));
assert.ok(!dimmed(env));
assert.ok(!dimmed(src));
check(config, 'json');
check(md,'readme');
check(unknown, 'file');
check(yaml, 'yaml');
assert.equal(config.lastElementChild.outerHTML, stats);
assert.equal(window.getComputedStyle(slot(config).firstElementChild).visibility,'hidden');
folder.setAttribute('aria-expanded','false');
await tick();
check(folder,'folder-skills');
check(src,'folder-src-open');
const { defaults } = modules['./preferences'];
assert.equal(JSON.stringify(store.snapshot().value),JSON.stringify(defaults));
const visible = el => window.getComputedStyle(slot(el).firstElementChild).visibility;
store.update({changes:false});
assert.equal(visible(config),'visible');
assert.equal(visible(another),'hidden');
store.update({arrows:false, saturation:0, size:24});
assert.equal(visible(src),'hidden');
assert.equal(visible(folder),'visible');
assert.match(document.head.textContent,/saturate\(0%\)/);
assert.match(document.head.textContent,/width: 24px/);
store.update({folders:false,files:false});
assert.equal(visible(src),'visible');
assert.equal(visible(another),'visible');
assert.equal(config.lastElementChild.outerHTML,stats);
stop();
assert.equal(url(folder),'');
assert.equal(url(config),'');
assert.equal(config.lastElementChild.outerHTML, stats);
assert.equal(url(another),'');
assert.equal(url(src),'');
assert.equal(document.head.querySelector('style'), null);
assert.equal(window.getComputedStyle(slot(another).firstElementChild).visibility,'visible');
console.log('Material mapping, tree, expand, rename, remount, cleanup passed.');
const next = mount();
assert.equal(next.store.snapshot().value.saturation,0);
assert.equal(next.store.snapshot().value.size,24);
assert.equal(next.store.snapshot().value.changes,false);
assert.equal(visible(another),'visible');
const key = window.localStorage.key(0);
const sync = raw => {
  window.localStorage.setItem(key,raw);
  window.dispatchEvent(new window.StorageEvent('storage',{key}));
};
sync('{"files":true,"size":-8,"saturation":200,"folders":"invalid"}');
assert.equal(next.store.snapshot().value.size,12);
assert.equal(next.store.snapshot().value.saturation,100);
assert.equal(next.store.snapshot().value.folders,true);
assert.equal(visible(another),'hidden');
sync('bad json');
assert.equal(next.store.snapshot().failed,true);
next.store.update(defaults);
assert.equal(next.store.snapshot().failed,false);
next.dispose();
const blocked = modules['./preferences'].preferences(()=>({}),()=>{throw new Error()});
blocked.update({arrows:false});
assert.equal(blocked.snapshot().failed,true);
assert.equal(blocked.snapshot().value.arrows,false);
for(const compact of [true,false]) {
  locale = compact ? "ko" : "en";
  let registered;
  const cleanup = modules['./entry'].default({addSettingsScreen: value => {
    registered = value;
    return () => { registered = null; };
  }});
  assert.equal(registered.id,"icons");
  let view;
  await act(()=> {view=create(React.createElement(registered.Component,{
    layout:{compact,platform:"web"},theme:{colors:{accent:'#ff8800',foreground:'#eee',border:'#444'}}
  }));});
  const switches = () => view.root.findAllByType("SettingsSwitch");
  const ranges = () => view.root.findAllByProps({accessibilityRole:"adjustable"});
  assert.equal(switches().length,4);
  assert.equal(ranges().length,2);
  assert.equal(switches()[0].props.label, compact ? '파일 아이콘' : 'File icons');
  await act(()=>switches()[0].props.onValueChange(false));
  assert.equal(visible(another),'visible');
  await act(()=>switches()[1].props.onValueChange(false));
  assert.equal(switches()[3].props.disabled,true);
  await act(()=>view.root.findByType('SettingsAction').props.onPress());
  await act(()=>switches()[2].props.onValueChange(false));
  assert.equal(visible(config),'visible');
  await act(()=>switches()[3].props.onValueChange(false));
  assert.equal(visible(src),'hidden');
  for(const slider of ranges()){
    slider.props.onLayout({nativeEvent:{layout:{width:100}}});
    await act(()=>slider.props.onResponderGrant({nativeEvent:{pageX:240,locationX:40}}));
    await act(()=>slider.props.onResponderMove({nativeEvent:{pageX:250}}));
  }
  assert.equal(ranges()[0].props.accessibilityValue.now,18);
  assert.equal(ranges()[1].props.accessibilityValue.now,50);
  await act(()=>view.root.findAllByType('Pressable')[1].props.onPress());
  assert.equal(ranges()[0].props.accessibilityValue.now,19);
  await act(()=>view.root.findByType('SettingsAction').props.onPress());
  assert.equal(window.localStorage.getItem(key),JSON.stringify(defaults));
  assert.equal(visible(folder),'visible');
  assert.equal(visible(config),'hidden');
  await act(()=>view.unmount());
  cleanup();
  assert.equal(registered,null);
}
// Real React 19 host nodes: verify row identity across recycled rows and host updates.
globalThis.window = window;
globalThis.document = document;
const { createRoot } = await import("react-dom/client");
const host = document.createElement('div');
document.body.appendChild(host);
const root19 = createRoot(host);
function TreeRow({entry}) {
  const h = React.createElement;
  return h('div', {'data-testid':'file-explorer-row-0'},
    h('div',null,h('svg')), h('span',{'data-testid':'file-explorer-row-0-name'},entry.name));
}
const show = async path => {
  await act(() => root19.render(React.createElement("div",{'data-testid':'file-explorer-tree-scroll'},
    React.createElement(TreeRow,{serverId:"local",workspaceId:"real-react",entry:{kind:"file",name:path.split("/").at(-1),path}}))));
  await pause();
};
const unrelated = mount(async () => null);
const real = mount(lookup);
await show('.env');
const status = () => !!host.querySelector('[data-paseo-material-ignored]');
assert.ok(status());
assert.equal(calls.at(-1).workspaceId,'real-react');
await show('src/index.ts');
assert.ok(!status());
await show('foo.log');
assert.ok(status());
real.dispose();
await pause();
assert.ok(!status());
assert.ok(host.querySelector('[data-paseo-material-file]'));
unrelated.dispose();
await act(()=>root19.unmount());
modules['react-native'].Platform.OS='ios';
assert.equal(mount(),null);
console.log("Settings passed: toggles, slider drag, steps, reset, reload, storage sync, malformed/blocked storage, compact Korean and wide English, native no-op.");
window.close();
