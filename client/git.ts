import type { PluginClientContext } from "@getpaseo/plugin/client";
import { ignoredRpc } from "../shared/ignored";

export type Lookup = (host: string, workspaceId: string, paths: string[]) => Promise<string[] | null>;

export function gitLookup(client: PluginClientContext): Lookup {
  let self: string | undefined;
  return async (host, workspaceId, paths) => {
    // A window may show workspaces from several daemons. Never forward paths
    // to an installation that doesn't own this tree.
    self ??= (await client.paseo.hosts.list()).self.serverId;
    if (host !== self) return null;
    const result: string[] = [];
    for (let i = 0; i < paths.length; i += 256) {
      result.push(...await client.rpc(ignoredRpc, {workspaceId, paths: paths.slice(i, i + 256)}));
    }
    return result;
  };
}
