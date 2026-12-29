import { execFile } from "node:child_process";
import { access, lstat, realpath } from "node:fs/promises";
import { constants } from "node:fs";
import { delimiter, isAbsolute, join, relative, sep } from "node:path";
import { tmpdir } from "node:os";

// Never search the workspace or a relative PATH entry for an executable.
async function locateGit() {
  const binary = process.platform === "win32" ? "git.exe" : "git";
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (!isAbsolute(dir)) continue;
    const path = join(dir, binary);
    try { await access(path, constants.X_OK); return path; } catch { continue; }
  }
  return null;
}
let git: Promise<string | null> | undefined;

function run(gitPath: string, folder: string, names: string[]): Promise<string[]> {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
  // Keep stdin literal, including spaces, leading colons and newlines. A trailing
  // slash is significant for directory-only ignore rules. Respect the Git index.
  const input = names.map(name => "./" + name + "\0").join("");
  return new Promise(resolve => {
    const child = execFile(gitPath, [
      "-C", folder, "-c", "core.fsmonitor=false", "check-ignore", "-z", "--stdin",
    ], {
      cwd: tmpdir(), shell: false, timeout: 3000, maxBuffer: 2_000_000, windowsHide: true,
      env: { ...env, GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0" },
    }, (err, stdout) => {
      const hits = new Set(err ? [] : stdout.split("\0").map(s => s.replace(/^\.\//, "")));
      resolve(names.filter(name => hits.has(name)));
    });
    child.stdin?.on("error", () => {}); // Git may exit before reading outside a repo.
    child.stdin?.end(input);
  });
}

export async function ignoredPaths(directory: string, paths: string[]): Promise<string[]> {
  if (!isAbsolute(directory)) return [];
  const gitPath = await (git ??= locateGit());
  if (!gitPath) return [];
  const root = await realpath(directory);
  const groups = new Map<string, string[]>();
  for (const path of new Set(paths)) {
    if (!path || /^[a-z]:/i.test(path) || /[\\\0]/.test(path)) continue;
    const parts = path.replace(/\/$/, "").split("/");
    if (parts.some(s => !s || s === "." || s === ".." || s.toLowerCase() === ".git")) continue;
    const parent = parts.slice(0,-1).join("/");
    const name = path.slice(parent ? parent.length + 1 : 0);
    const group = groups.get(parent) ?? [];
    group.push(name);
    groups.set(parent, group);
  }

  // Run in each displayed folder so nested repositories select their own index.
  const queue = [...groups.entries()];
  const ignored: string[] = [];
  async function worker() {
    while (queue.length) {
      const [parent, names] = queue.pop()!;
      const folder = await realpath(join(root, parent)).catch(() => null);
      if (!folder) continue;
      const rel = relative(root, folder);
      if (isAbsolute(rel) || rel === ".." || rel.startsWith(".." + sep)) continue;
      // Git rejects a trailing slash on a symbolic link and aborts the entire batch.
      // Inspect only directory entries, without following their final path component.
      const query = await Promise.all(names.map(async name => {
        if (!name.endsWith("/")) return name;
        const bare = name.slice(0, -1);
        const info = await lstat(join(folder, bare)).catch(() => null);
        return info?.isDirectory() ? name : bare;
      }));
      const matches = new Set(await run(gitPath!, folder, query));
      names.forEach((name, i) => {
        if (matches.has(query[i])) ignored.push(parent ? parent + "/" + name : name);
      });
    }
  }
  await Promise.all([worker(), worker()]);
  return ignored;
}
