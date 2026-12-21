import { copyFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
const require = createRequire(import.meta.url);
await copyFile("src/styles.css", "dist/styles.css");
for (const [pkg, file, name] of [
  ["@fontsource-variable/geist", "geist-latin-wght-normal", "geist"],
  ["@fontsource/geist-mono", "geist-mono-latin-400-normal", "geist-mono"],
]) {
  const root = dirname(require.resolve(pkg));
  await copyFile(
    join(root, "files", file + ".woff2"),
    "dist/" + name + ".woff2",
  );
  await copyFile(join(root, "LICENSE"), "dist/" + name + "-LICENSE.txt");
}
