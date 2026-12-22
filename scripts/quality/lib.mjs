// Shared helpers for the local quality scripts. No external dependencies.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

export function toPosix(path) {
  return path.split(sep).join("/");
}

export function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

export function readJson(path, label = path) {
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    throw new Error(`Cannot read ${label} (${path}): ${error.message}`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`Invalid JSON in ${label} (${path}): ${error.message}`);
  }
}

export function globToRegExp(glob) {
  const pattern = glob.replace(/\\/g, "/").replace(/^\.\//, "");
  let source = "^";
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];
    if (char === "*") {
      if (pattern[i + 1] === "*") {
        i++;
        if (pattern[i + 1] === "/") {
          i++;
          source += "(?:.*/)?";
        } else {
          source += ".*";
        }
      } else {
        source += "[^/]*";
      }
    } else if (char === "?") {
      source += "[^/]";
    } else {
      source += char.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    }
  }
  return new RegExp(source + "$");
}

export function matchesGlob(path, glob) {
  const normal = toPosix(path).replace(/^\.\//, "");
  if (glob.endsWith("/")) {
    return normal === glob.slice(0, -1) || normal.startsWith(glob);
  }
  return globToRegExp(glob).test(normal);
}

export function matchesAny(path, globs = []) {
  return globs.some((glob) => matchesGlob(path, glob));
}

export function walkFiles({
  root,
  roots,
  exclude = [],
  extensions = [".css", ".tsx", ".ts", ".jsx", ".js", ".mjs", ".cjs"],
}) {
  const files = [];
  const skipDirs = new Set([".git", "node_modules"]);

  function visit(absolute, baseRoots) {
    const info = statSync(absolute);
    const rel = toPosix(relative(root, absolute));
    if (info.isDirectory()) {
      if (skipDirs.has(absolute.split(sep).pop())) return;
      if (rel && matchesAny(`${rel}/`, exclude)) return;
      for (const entry of readdirSync(absolute).sort()) {
        visit(join(absolute, entry), baseRoots);
      }
      return;
    }
    if (!info.isFile()) return;
    if (!extensions.includes(extFrom(absolute))) return;
    if (matchesAny(rel, exclude)) return;
    files.push(rel);
  }

  for (const entry of roots) {
    const absolute = resolve(root, entry);
    if (!existsSync(absolute)) continue;
    visit(absolute);
  }
  return [...new Set(files)].sort();
}

export function extFrom(path) {
  const base = path.split("/").pop() ?? "";
  const index = base.lastIndexOf(".");
  return index <= 0 ? "" : base.slice(index);
}

export function parseIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return value;
}

export function todayIso(override) {
  if (override) {
    const parsed = parseIsoDate(override);
    if (!parsed) throw new Error(`--today must be YYYY-MM-DD, got ${override}`);
    return parsed;
  }
  return new Date().toISOString().slice(0, 10);
}

export function lineColumnAt(text, index) {
  const before = text.slice(0, index);
  const lines = before.split("\n");
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}

export function colors(enabled) {
  const wrap = (code) => (text) =>
    enabled ? `\x1b[${code}m${text}\x1b[0m` : text;
  return {
    red: wrap("31"),
    green: wrap("32"),
    yellow: wrap("33"),
    blue: wrap("36"),
    bold: wrap("1"),
    dim: wrap("2"),
  };
}
