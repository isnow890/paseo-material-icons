import type { Lookup } from "./git";
import { preferences, type Preferences } from "./preferences";
import { Platform } from "react-native";
import { fileIcon } from "./resolve";
import { images, pairs } from "./icons";

// The Paseo plugin template has no DOM lib. Keep this small web-only surface local.
interface Element {
  nodeType: number;
  parentElement: Element | null;
  previousElementSibling: Element | null;
  firstElementChild: Element | null;
  textContent: string | null;
  isConnected: boolean;
  getAttribute(key: string): string | null;
  setAttribute(key: string, value: string): void;
  removeAttribute(key: string): void;
  style: { getPropertyValue(k: string): string; setProperty(k: string, v: string): void; removeProperty(k: string): void };
  matches(selector: string): boolean;
  closest(selector: string): Element | null;
  querySelector(selector: string): Element | null;
  querySelectorAll(selector: string): Iterable<Element>;
  appendChild(el: Element): void;
  remove(): void;
}
interface Change { type: string; attributeName?: string; target: Element; addedNodes: Iterable<Element>; removedNodes: ArrayLike<Element> }
declare const document: Element & { createElement(tag: string): Element; head: Element };
declare const window: {
  localStorage: { getItem(key: string): string | null; setItem(key: string, value: string): void };
  addEventListener(type: "storage", fn: (event: { key: string | null }) => void): void;
  removeEventListener(type: "storage", fn: (event: { key: string | null }) => void): void;
  getComputedStyle(el: Element): { transform: string; rotate: string };
  MutationObserver: new (fn: (changes: Change[]) => void) => {
    observe(el: Element, opts: object): void; disconnect(): void;
  };
};

const tree = ':is([data-testid="file-explorer-tree-scroll"],[data-testid="changes-file-tree"])';
const row = [
  '[data-testid^="file-explorer-row-"]:not([data-testid$="-name"])',
  '[data-testid^="diff-folder-"][data-testid$="-toggle"]',
  '[data-testid^="diff-tree-file-"][data-testid$="-header-content"]',
].join(",");
const label = ["file-explorer-row-", "diff-folder-", "diff-tree-file-"]
  .map(prefix => `[data-testid^="${prefix}"][data-testid$="-name"]`).join(",");
const folder = 'data-paseo-material-folder';
const file = 'data-paseo-material-file';
const hidden = 'data-paseo-material-ignored';
const marked = '[' + folder + '],[' + file + ']';
const prop = '--paseo-material-icon';

const storageKey = "paseo-material-icons.settings.v1";

// Change one stylesheet for all current and future rows, without remounting either tree.
function rules(p: Preferences) {
  const scope = p.changes ? tree : '[data-testid="file-explorer-tree-scroll"]';
  const f = `${scope} [${file}]`;
  const dir = `${scope} [${folder}]`;
  const base = `
    content: ""; position: absolute; top: 50%; transform: translateY(-50%);
    background: var(${prop}) center / contain no-repeat;
    filter: saturate(${p.saturation}%); pointer-events: none;`;
  // Apply the same dimming to the icon and the label only. Leave the native
  // hover opacity, disclosure chevron and change counts intact.
  function dim(selector: string) {
    const ignored = selector + "[" + hidden + "]";
    return `
      ${ignored}::after { opacity: .5; }
      ${ignored} + :is(${label}) { filter: opacity(.5); }
    `;
  }
  const size = p.size;
  // Preserve the original optical compensation at the default size.
  const folderSize = size === 16 ? 17 : size;
  const width = Math.max(size, 16);
  const left = (width - size) / 2;
  return [
    p.files ? `
      ${dim(f)}
      ${f} { width: ${width}px !important; overflow: visible !important; }
      ${f} > svg { visibility: hidden !important; }
      ${f}::after { ${base} left: ${left}px; width: ${size}px; height: ${size}px; }
    ` : "",
    p.folders ? `
      ${dim(dir)}
      ${dir} { margin-right: ${width - (p.arrows ? 0 : 16)}px !important; overflow: visible !important; }
      ${p.arrows ? "" : dir + " > * { visibility: hidden !important; }"}
      ${dir}::after { ${base} left: ${left + (p.arrows ? 16 : 0)}px; width: ${folderSize}px; height: ${folderSize}px; }
    ` : "",
  ].join("\n");
}

// The virtualized tree does not put relative paths in its DOM. Read only the
// matching explorer row's props. If Paseo changes that contract, keep full color.
type RowProps = {
  serverId?: string; workspaceId?: string;
  entry?: { name: string; kind: string; path: string };
};
type Fiber = {
  return?: Fiber; alternate?: Fiber; memoizedProps?: RowProps;
  stateNode?: { current?: Fiber };
};
function identity(row: Element) {
  const key = Object.keys(row).find(k => k.startsWith("__reactFiber$"));
  if (!key) return;
  let fiber = (row as unknown as Record<string, Fiber>)[key];
  if (fiber.alternate) {
    let top = fiber;
    while (top.return) top = top.return;
    if (top.stateNode?.current === top.alternate && top.alternate) fiber = fiber.alternate;
  }
  const name = row.querySelector(label)?.textContent;
  for (let i = 0; fiber && i < 40; i++) {
    const { serverId, workspaceId, entry } = fiber.memoizedProps ?? {};
    if (serverId && workspaceId && entry && entry.name === name && typeof entry.path === "string") {
      const path = entry.path.replace(/^\.\//, "").replace(/\/$/, "");
      if (path.split("/").pop() !== name) return;
      return { serverId, workspaceId, path: path + (entry.kind === "directory" ? "/" : "") };
    }
    if (!fiber.return) break;
    fiber = fiber.return;
  }
}

function watchIgnored(root: Element, lookup: Lookup) {
  let disposed = false;
  let busy = false;
  let pending = false;
  let last = "";
  let hits = new Set<string>();
  let group = "";
  let timer: ReturnType<typeof setTimeout>;
  const collect = () => {
    const items = new Map<Element, string>();
    let host = "", workspace = "";
    for (const el of root.querySelectorAll(row)) {
      const slot = el.querySelector(label)?.previousElementSibling;
      if (!slot) continue;
      const item = identity(el);
      if (!item || (host && (host !== item.serverId || workspace !== item.workspaceId))) {
        slot.removeAttribute(hidden);
        continue;
      }
      host = item.serverId;
      workspace = item.workspaceId;
      items.set(slot, item.path);
    }
    return {host, workspace, items};
  };
  function apply(items: Map<Element, string>) {
    for (const [slot,path] of items) {
      if (hits.has(path)) slot.setAttribute(hidden, "");
      else slot.removeAttribute(hidden);
    }
  }
  async function check() {
    if (disposed || !root.isConnected) return;
    if (busy) { pending = true; return; }
    const {host, workspace, items} = collect();
    const next = JSON.stringify([host, workspace]);
    if (group !== next) { group = next; hits.clear(); last = ""; }
    apply(items);
    const paths = Array.from(items.values());
    const signature = JSON.stringify(paths);
    if (!paths.length || last === signature) return;
    last = signature;
    busy = true;
    try {
      hits = new Set(await lookup(host, workspace, paths) ?? []);
    } catch { hits.clear(); }
    busy = false;
    if (disposed || !root.isConnected) return;
    const current = collect();
    if (host === current.host && workspace === current.workspace) apply(current.items);
    if (pending) { pending = false; schedule(); }
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => void check(), 75);
  }
  schedule();
  const interval = setInterval(() => { last = ""; schedule(); }, 30_000);
  return { schedule, invalidate() { last = ""; hits.clear(); schedule(); }, stop() { disposed = true; clearInterval(interval); clearTimeout(timer); } };
}

// All daemon installations in one window share a single tree observer and stylesheet.
// Each lookup verifies the host before using its own RPC connection.
function createRuntime() {
  const providers = new Map<symbol, Lookup>();
  const invalidators = new Set<() => void>();
  let generation = 0;
  function invalidate() {
    generation++;
    for (const invalidateTree of invalidators) invalidateTree();
  }
  const lookup: Lookup = async (host, workspace, paths) => {
    const current = generation;
    for (const provider of providers.values()) {
      if (current !== generation) return [];
      const result = await provider(host, workspace, paths).catch(() => null);
      if (result !== null && current === generation) return result;
    }
    return [];
  };
  const store = preferences(
    () => JSON.parse(window.localStorage.getItem(storageKey) ?? "{}"),
    value => window.localStorage.setItem(storageKey, JSON.stringify(value)),
  );
  const sync = (event: { key: string | null }) => {
    if (event.key === storageKey || event.key === null) store.load();
  };
  window.addEventListener("storage", sync);
  const icons = new Map(pairs.map(pair => [pair[0], pair]));
  const sheet = document.createElement("style");
  const apply = () => { sheet.textContent = rules(store.snapshot().value); };
  const unsubscribe = store.subscribe(apply);
  apply();
  document.head.appendChild(sheet);

  function clear(el: Element) {
    el.removeAttribute(hidden);
    el.removeAttribute(folder);
    el.removeAttribute(file);
    el.style.removeProperty(prop);
  }

  function paint(slot: Element, kind: string, id: number) {
    if (slot.getAttribute(kind) === String(id) && slot.style.getPropertyValue(prop)) return;
    slot.removeAttribute(kind === folder ? file : folder);
    slot.setAttribute(kind, String(id));
    slot.style.setProperty(prop, 'url("' + images[id] + '")');
  }

  function refresh(entry: Element) {
    const name = entry.querySelector(label);
    const slot = name?.previousElementSibling;
    const glyph = slot?.firstElementChild;
    const key = name?.textContent?.toLowerCase() ?? "";
    // Direct SVG = file. Rotating wrapper = directory. Leave load spinners alone.
    if (slot && glyph?.matches("svg")) {
      return paint(slot, file, fileIcon(key));
    } else if (slot && glyph?.querySelector('path[d="m9 18 6-6-6-6"]')) {
      const style = window.getComputedStyle(glyph);
      const expanded = entry.getAttribute("aria-expanded");
      const open = expanded !== null ? expanded === "true"
        : style.rotate === "90deg" || /rotate\(90deg\)|matrix\(0, 1, -1, 0,/.test(style.transform);
      // Changes compresses single-child chains, e.g. ".agents/skills".
      const pair = icons.get(key.slice(key.lastIndexOf("/") + 1)) ?? pairs[0];
      return paint(slot, folder, pair[open ? 2 : 1]);
    }
    for (const old of entry.querySelectorAll(marked)) clear(old);
  }

  const watchers = new Map<Element, () => void>();
  function attach(root: Element) {
    if (watchers.has(root) || !root.isConnected) return;
    const git = root.getAttribute("data-testid") === "file-explorer-tree-scroll"
      ? watchIgnored(root, lookup) : null;
    if (git) invalidators.add(git.invalidate);
    const observer = new window.MutationObserver(changes => {
      if (changes.some(c => c.type !== "attributes" || c.attributeName === "data-testid")) git?.schedule();
      const dirty = new Set<Element>();
      for (const change of changes) {
        const target = change.target.nodeType === 1 ? change.target : change.target.parentElement;
        const parent = target?.closest(row);
        if (parent) dirty.add(parent);
        for (const el of change.addedNodes) {
          if (el.nodeType !== 1) continue;
          if (el.matches(row)) dirty.add(el);
          for (const nested of el.querySelectorAll(row)) dirty.add(nested);
        }
      }
      for (const el of dirty) if (el.isConnected) refresh(el);
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ["class", "style", "data-testid", "aria-expanded", "d"] });
    watchers.set(root, () => {
      if (git) invalidators.delete(git.invalidate);
      git?.stop();
      observer.disconnect();
      for (const old of root.querySelectorAll(marked)) clear(old);
    });
    for (const el of root.querySelectorAll(row)) refresh(el);
  }

  // Only watch tree mounts outside of the explorer, never chat text or style changes.
  const mounts = new window.MutationObserver(changes => {
    for (const [root, dispose] of watchers) {
      if (!root.isConnected) { dispose(); watchers.delete(root); }
    }
    for (const change of changes) {
      for (const el of change.addedNodes) {
        if (el.nodeType !== 1) continue;
        if (el.matches(tree)) attach(el);
        for (const root of el.querySelectorAll(tree)) attach(root);
      }
    }
  });
  mounts.observe(document, { childList: true, subtree: true });
  for (const root of document.querySelectorAll(tree)) attach(root);
  function dispose() {
    window.removeEventListener("storage", sync);
    unsubscribe();
    mounts.disconnect();
    for (const dispose of watchers.values()) dispose();
    watchers.clear();
    sheet.remove();
  }
  return { store, dispose, invalidate, providers };
}

const runtimeKey = Symbol.for("paseo-material-icons.runtime.v1");
export function installMaterialIcons(lookup?: Lookup) {
  if (Platform.OS !== "web" || typeof document === "undefined" || !document.head) return null;
  const shared = document as Element & { [runtimeKey]?: ReturnType<typeof createRuntime> };
  const runtime = shared[runtimeKey] ??= createRuntime();
  const id = Symbol();
  runtime.providers.set(id, lookup ?? (async () => null));
  runtime.invalidate();
  return {
    store: runtime.store,
    dispose() {
      if (!runtime.providers.delete(id)) return;
      if (runtime.providers.size) return runtime.invalidate();
      runtime.dispose();
      delete shared[runtimeKey];
    },
  };
}
