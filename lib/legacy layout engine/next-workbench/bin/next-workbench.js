#!/usr/bin/env node

import { cpSync, copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const argv = process.argv.slice(2);
const command = argv[0];
const force = argv.includes("--force");

function printUsage() {
  console.log("Usage:");
  console.log("  npx next-workbench@latest init [--force]");
}

if (!command || command === "-h" || command === "--help") {
  printUsage();
  process.exit(0);
}

if (command !== "init") {
  console.error(`Unknown command: ${command}`);
  printUsage();
  process.exit(1);
}

const cwd = process.cwd();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const packageRoot = path.resolve(__dirname, "..");

const sourceLibDir = path.join(packageRoot, "src");
const sourceTemplateDir = path.join(packageRoot, "template");
const ignoredNames = new Set([".DS_Store"]);

const targetLibDir = path.join(cwd, "lib", "next-workbench", "src");
const targetSrcDir = path.join(cwd, "src");
const templateFiles = ["RegisterRendererClient.tsx", "generateLayout.tsx"];

const collisions = [];

if (existsSync(targetLibDir) && !force) {
  collisions.push(targetLibDir);
}

for (const fileName of templateFiles) {
  const targetFile = path.join(targetSrcDir, fileName);
  if (existsSync(targetFile) && !force) {
    collisions.push(targetFile);
  }
}

if (collisions.length > 0) {
  console.error("Initialization stopped because some files/folders already exist:");
  for (const entry of collisions) {
    console.error(`  - ${entry}`);
  }
  console.error("Re-run with --force to overwrite.");
  process.exit(1);
}

mkdirSync(path.dirname(targetLibDir), { recursive: true });
cpSync(sourceLibDir, targetLibDir, {
  recursive: true,
  force,
  errorOnExist: !force,
  filter: (sourcePath) => !ignoredNames.has(path.basename(sourcePath)),
});

mkdirSync(targetSrcDir, { recursive: true });
for (const fileName of templateFiles) {
  copyFileSync(
    path.join(sourceTemplateDir, fileName),
    path.join(targetSrcDir, fileName)
  );
}

console.log("next-workbench initialized successfully.");
console.log(`- Copied core files to: ${targetLibDir}`);
for (const fileName of templateFiles) {
  console.log(`- Copied template: ${path.join(targetSrcDir, fileName)}`);
}
