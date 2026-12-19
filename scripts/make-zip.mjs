import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { zipSync } from "fflate";

const outputDirectory = new URL("../dist/", import.meta.url);
const outputPath = new URL("../dist/timber-bridge-gale-run-crazygames.zip", import.meta.url);
const root = outputDirectory.pathname;
const archiveFiles = {};

async function addRuntimeFiles(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolutePath = join(directory, entry.name);
    if (entry.isDirectory()) {
      await addRuntimeFiles(absolutePath);
      continue;
    }
    if (entry.name.endsWith(".map") || entry.name.endsWith(".zip")) continue;
    const archivePath = relative(root, absolutePath).split(sep).join("/");
    if (archivePath !== "index.html" && !archivePath.startsWith("assets/")) continue;
    archiveFiles[archivePath] = new Uint8Array(await readFile(absolutePath));
  }
}

await addRuntimeFiles(root);
if (!archiveFiles["index.html"] || !Object.keys(archiveFiles).some((path) => path.startsWith("assets/"))) {
  throw new Error("The production build is missing index.html or its runtime assets.");
}

await writeFile(outputPath, zipSync(archiveFiles, { level: 9 }));
console.log(`Created ${outputPath.pathname} with ${Object.keys(archiveFiles).length} runtime files.`);
