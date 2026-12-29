import type { PluginServerContext } from "@getpaseo/plugin/server";
import { ignoredRpc } from "./shared/ignored";
import { ignoredPaths } from "./server/ignored";

export default function contribute(server: PluginServerContext) {
  server.handle(ignoredRpc, async ({ workspaceId, paths }, { paseo }) => {
    try {
      const workspace = paseo.workspaces.ref(workspaceId);
      if (!workspace.directory) await workspace.refresh();
      if (!workspace.directory) return [];
      return await ignoredPaths(workspace.directory, paths);
    } catch {
      // A removed workspace or an unavailable Git executable should not break icons.
      return [];
    }
  });
  return () => {};
}
