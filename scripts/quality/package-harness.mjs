// Packs a library directory and extracts it into a clean temporary consumer
// without workspace aliases or network installs. Dependencies are symlinked
// read-only from the workspace node_modules to keep rehearsals offline.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export function run(command, args, cwd, options = {}) {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 20 * 1024 * 1024,
      ...options,
    });
  } catch (error) {
    const stderr = error.stderr?.toString?.() ?? "";
    const stdout = error.stdout?.toString?.() ?? "";
    throw new Error(
      `Command failed: ${command} ${args.join(" ")}${options.describe ? ` (${options.describe})` : ""}\n${stderr || stdout}`.trim(),
    );
  }
}

export function linkWorkspaceDependencies(workspaceRoot, consumerDir) {
  const source = resolve(workspaceRoot, "node_modules");
  const target = join(consumerDir, "node_modules");
  mkdirSync(target, { recursive: true });
  if (!existsSync(source)) {
    throw new Error(
      `Workspace node_modules not found at ${source}; run npm ci first.`,
    );
  }
  for (const entry of readdirSync(source)) {
    if (entry === "@kasitek" || entry === "@kasitek-labs" || entry === ".bin" || entry === ".cache")
      continue;
    const from = join(source, entry);
    const to = join(target, entry);
    const type = statSync(from).isDirectory() ? "dir" : "file";
    if (!existsSync(to)) symlinkSync(from, to, type);
  }
}

export function packConsumer({ packageDir, workspaceRoot }) {
  const manifestPath = join(packageDir, "package.json");
  if (!existsSync(manifestPath)) {
    throw new Error(`No package.json found in ${packageDir}`);
  }
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const tmp = mkdtempSync(join(tmpdir(), "kt-quality-consumer-"));
  const packDir = join(tmp, "pack");
  mkdirSync(packDir, { recursive: true });
  try {
    const output = run(
      "npm",
      ["pack", "--ignore-scripts", "--json", "--pack-destination", packDir],
      packageDir,
      { describe: "npm pack" },
    );
    let packed;
    try {
      packed = JSON.parse(output);
    } catch {
      throw new Error(`npm pack did not return JSON:\n${output}`);
    }
    if (!Array.isArray(packed) || !packed[0]?.filename) {
      throw new Error("npm pack returned no tarball filename.");
    }
    const tarballPath = join(packDir, packed[0].filename);
    const files = run("tar", ["-tzf", tarballPath], tmp, {
      describe: "tar list",
    })
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((file) => file.replace(/^package\//, ""));
    const unpackDir = join(tmp, "unpack");
    mkdirSync(unpackDir, { recursive: true });
    run("tar", ["-xzf", tarballPath, "-C", unpackDir], tmp, {
      describe: "tar extract",
    });
    const consumer = join(tmp, "consumer");
    mkdirSync(consumer, { recursive: true });
    linkWorkspaceDependencies(workspaceRoot, consumer);
    const scopeDir = join(consumer, "node_modules", "@kasitek");
    mkdirSync(scopeDir, { recursive: true });
    const nameParts = manifest.name?.split("/") ?? [];
    const installName = nameParts[0]?.startsWith("@")
      ? nameParts[1]
      : nameParts[0] || "design";
    const installedDir = join(scopeDir, installName);
    renameSync(join(unpackDir, "package"), installedDir);
    return {
      manifest,
      tmp,
      consumer,
      installedDir,
      tarballPath,
      tarballName: packed[0].filename,
      tarballSize: packed[0].size ?? statSync(tarballPath).size,
      files,
      cleanup() {
        rmSync(tmp, { recursive: true, force: true });
      },
    };
  } catch (error) {
    rmSync(tmp, { recursive: true, force: true });
    throw error;
  }
}
