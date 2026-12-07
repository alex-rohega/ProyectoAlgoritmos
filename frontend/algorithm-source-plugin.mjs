import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../backend/src/traveler/algorithms",
);
export const sourceFiles = Object.freeze({
  held_karp: ["held_karp.cpp", "held_karp.hpp", "common.hpp"],
  brute_force: ["brute_force.cpp", "brute_force.hpp", "common.hpp"],
  nearest_neighbor: [
    "nearest_neighbor.cpp",
    "nearest_neighbor.hpp",
    "common.hpp",
  ],
  two_opt: [
    "two_opt.cpp",
    "two_opt.hpp",
    "nearest_neighbor.cpp",
    "nearest_neighbor.hpp",
    "common.hpp",
  ],
  kenny_recursive: ["kenny_recursive.cpp", "kenny_recursive.hpp", "common.hpp"],
});
export async function readAlgorithmSources() {
  const result = {};
  for (const [id, files] of Object.entries(sourceFiles)) {
    result[id] = await Promise.all(
      files.map(async (name) => ({
        name,
        content: await readFile(resolve(root, name), "utf8"),
      })),
    );
  }
  return result;
}
export default function algorithmSourcePlugin() {
  const virtual = "virtual:traveler-algorithm-sources",
    resolved = "\0" + virtual,
    paths = [...new Set(Object.values(sourceFiles).flat())].map((name) =>
      resolve(root, name),
    );
  return {
    name: "traveler-algorithm-sources",
    resolveId(id) {
      if (id === virtual) return resolved;
    },
    async load(id) {
      if (id !== resolved) return;
      for (const path of paths) this.addWatchFile(path);
      return (
        "export default " + JSON.stringify(await readAlgorithmSources()) + ";"
      );
    },
    configureServer(server) {
      server.watcher.add(paths);
    },
    handleHotUpdate(context) {
      if (!paths.includes(resolve(context.file))) return;
      const module = context.server.moduleGraph.getModuleById(resolved);
      if (module) context.server.moduleGraph.invalidateModule(module);
      context.server.ws.send({ type: "full-reload" });
      return [];
    },
  };
}
