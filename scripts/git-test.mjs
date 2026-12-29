import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ignoredPaths } from "../server/ignored.ts";

const base = mkdtempSync(join(tmpdir(), "material-git-"));
const root = join(base,"project");
const git = (...args) => execFileSync("git",["-C",root,...args]);
try {
  mkdirSync(root);
  git("init","-q");
  const put = (file, data = "") => writeFileSync(join(root,file),data);
  const rules = "node_modules/\n.env\n*.log\n!important.log\n";
  put(".gitignore",rules);
  mkdirSync(join(root,"node_modules"));
  mkdirSync(join(root,"nested"));
  put("nested/.gitignore","ignored/\n");
  mkdirSync(join(root,"nested/ignored"));
  const ignored = [".env","debug.log","한 글.log","colon :test.log","line\nbreak.log"];
  for (const name of [...ignored,"important.log","tracked.log",".settings","untracked.ts"]) put(name);
  git("add","-f","tracked.log",".gitignore");
  const before = git("status","--porcelain").toString();
  const paths = [...ignored,"node_modules/","nested/ignored/"];
  const result = await ignoredPaths(root,[...paths,"important.log","tracked.log",".gitignore",".settings","untracked.ts","../.env","/x.log",".git/config","x\0y"]);
  assert.deepEqual(result.sort(),paths.sort());
  assert.equal(before,git("status","--porcelain").toString());
  assert.deepEqual(await ignoredPaths(base,[".env",".gitignore","node_modules/"]),[]);
  assert.deepEqual(await ignoredPaths(base,["project/.env"]),["project/.env"]);
  if (process.platform !== "win32") {
    const other = join(base,"sibling");
    mkdirSync(other);
    execFileSync("git",["-C",other,"init","-q"]);
    writeFileSync(join(other,".gitignore"),"*.log\n");
    symlinkSync(other,join(root,"link"));
    assert.deepEqual(await ignoredPaths(root,["link/x.log"]),[]);
    assert.deepEqual(await ignoredPaths(root,["link/",".env"]),[".env"]);
    put(".gitignore", rules+"link\n");
    assert.deepEqual((await ignoredPaths(root,["link/",".env"])).sort(),[".env","link/"]);
  }
  put(".gitignore","");
  assert.deepEqual(await ignoredPaths(root,[".env","node_modules/"]),[]);
  console.log("Git checks passed: tracked, untracked, ignored, exceptions, nested rules, special names, boundaries, non-repo, updated rules.");
} finally {
  rmSync(base,{recursive:true,force:true});
}
