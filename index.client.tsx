import { gitLookup } from "./client/git";
import type { PluginClientContext } from "@getpaseo/plugin/client";
import { IconSettings } from "./client/settings";
import { installMaterialIcons } from "./client/web";

export default function contribute(client: PluginClientContext) {
  const runtime = installMaterialIcons(gitLookup(client));
  if (!runtime) return () => {};
  try {
    const unregister = client.addSettingsScreen({
      id: "icons",
      title: "Material Icon Theme for Paseo",
      icon: "FolderOpen",
      Component: props => <IconSettings {...props} store={runtime.store} />,
    });
    return () => {
      runtime.dispose();
      return unregister();
    };
  } catch (error) {
    runtime.dispose();
    throw error;
  }
}
