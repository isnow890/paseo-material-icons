export const defaults = {
  files: true, folders: true, changes: true, arrows: true, size: 16, saturation: 100,
};
export type Preferences = typeof defaults;

export function normalize(input: unknown): Preferences {
  const p = input && typeof input === "object" ? input as Partial<Preferences> : {};
  const result = { ...defaults };
  for (const key of ["files", "folders", "changes", "arrows"] as const) {
    if (typeof p[key] === "boolean") result[key] = p[key];
  }
  if (typeof p.size === "number" && Number.isFinite(p.size))
    result.size = Math.max(12, Math.min(24, Math.round(p.size)));
  if (typeof p.saturation === "number" && Number.isFinite(p.saturation))
    result.saturation = Math.max(0, Math.min(100, Math.round(p.saturation / 5) * 5));
  return result;
}

export function preferences(read: () => unknown, write: (p: Preferences) => void) {
  const listeners = new Set<() => void>();
  let state = { value: defaults, failed: false };
  function notify(value: Preferences, failed: boolean) {
    state = { value, failed };
    for (const listen of listeners) listen();
  }
  function load() {
    try { notify(normalize(read()), false); }
    catch { notify(defaults, true); }
  }
  load();
  return {
    load,
    snapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    update(patch: Partial<Preferences>) {
      const value = normalize({ ...state.value, ...patch });
      let failed = false;
      try { write(value); } catch { failed = true; }
      notify(value, failed);
    },
  };
}
export type Store = ReturnType<typeof preferences>;
