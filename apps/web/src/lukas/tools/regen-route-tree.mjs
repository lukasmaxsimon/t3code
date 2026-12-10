// Regenerates apps/web/src/routeTree.gen.ts the way the Vite plugin does, without a full build.
// Run from apps/web: node src/lukas/tools/regen-route-tree.mjs
import * as NodeFS from "node:fs";
import * as NodeModule from "node:module";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";

const root = process.cwd();
const require = NodeModule.createRequire(NodePath.join(root, "package.json"));
const pluginDir = NodePath.dirname(
  NodeFS.realpathSync(require.resolve("@tanstack/router-plugin/package.json")),
);
const generatorEntry = NodePath.join(
  pluginDir,
  "..",
  "router-generator",
  "dist",
  "esm",
  "index.js",
);
const { Generator, getConfig } = await import(NodeURL.pathToFileURL(generatorEntry).href);

// Same options as vite.config.ts: tanstackRouter({ autoCodeSplitting: true })
const config = getConfig({ autoCodeSplitting: true, target: "react" }, root);
const generator = new Generator({ config, root });
await generator.run();
console.log(`route tree written: ${config.generatedRouteTree}`);
