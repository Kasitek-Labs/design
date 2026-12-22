import { readdir, readFile, writeFile } from "node:fs/promises";
const colors = {
  linear: "#5e6ad2",
  stripe: "#635bff",
  hubspot: "#ff7a59",
  box: "#0061d5",
};
let output = "// Generated from marks/ by generate-marks.mjs.\n";
for (const kind of ["provider", "tool"]) {
  const folder = "marks/" + kind + "-icons/";
  const marks = {};
  for (const file of (await readdir(folder)).sort()) {
    if (!/\.(svg|png)$/.test(file)) continue;
    const name = file.split(".")[0];
    let data = await readFile(folder + file);
    if (colors[name])
      data = Buffer.from(
        data.toString().replace("<svg ", '<svg fill="' + colors[name] + '" '),
      );
    marks[name] =
      "data:image/" +
      (file.endsWith(".png") ? "png" : "svg+xml") +
      ";base64," +
      data.toString("base64");
  }
  output +=
    "export const " +
    kind +
    "Marks:Record<" +
    Object.keys(marks)
      .map((k) => JSON.stringify(k))
      .join("|") +
    ",string>=" +
    JSON.stringify(marks) +
    ";\n";
}
await writeFile("src/generated-marks.ts", output);
