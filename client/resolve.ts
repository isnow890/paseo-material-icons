import { extensions, files, fallback } from "./icons";

const byName = new Map(files);
const bySuffix = new Map(extensions);

// Receives a lower-case basename from the explorer. Prefer e.g. .test.ts over .ts.
export function fileIcon(name: string): number {
  const exact = byName.get(name);
  if (exact !== undefined) return exact;
  for (let dot = name.indexOf("."); dot !== -1; dot = name.indexOf(".", dot + 1)) {
    const match = bySuffix.get(name.slice(dot + 1));
    if (match !== undefined) return match;
  }
  return fallback;
}
