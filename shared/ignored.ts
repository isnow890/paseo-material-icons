import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const ignoredRpc = defineRpc({
  name: "tree.ignored",
  input: z.object({
    workspaceId: z.string().min(1).max(2048),
    paths: z.array(z.string().min(1).max(4096)).min(1).max(256),
  }),
  output: z.array(z.string()),
});
