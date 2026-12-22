// Installs the packed library into an empty project outside the workspace,
// then builds and exercises it in Chromium. Run after `npm run build`.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkgDir = join(root, "packages/design");
const tmp = mkdtempSync(join(tmpdir(), "kt-design-consumer-"));
const checks = [];

function check(label) {
  checks.push(label);
  console.log("  ok", label);
}

function run(command, args, cwd) {
  return execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function version(name) {
  return JSON.parse(
    readFileSync(join(root, "node_modules", name, "package.json"), "utf8"),
  ).version;
}

// Library CSS may style its own .kt-* classes and declare fonts, but never host elements.
function assertCssIsolation() {
  let css = readFileSync(join(pkgDir, "dist/styles.css"), "utf8").replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );
  css = css.replace(/@font-face\s*\{[^}]*\}/g, "");
  css = css.replace(
    /@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^}]*\})*[^{}]*\}/g,
    "",
  );
  css = css.replace(/@(?:media|supports|container)[^{]*\{/g, "");
  const selectors = [...css.matchAll(/([^{}]+)\{/g)]
    .flatMap((match) => {
      const parts = [];
      let depth = 0;
      let start = 0;
      for (let i = 0; i < match[1].length; i++) {
        if (match[1][i] === "(") depth++;
        else if (match[1][i] === ")") depth--;
        else if (match[1][i] === "," && depth === 0) {
          parts.push(match[1].slice(start, i));
          start = i + 1;
        }
      }
      parts.push(match[1].slice(start));
      return parts;
    })
    .map((selector) => selector.trim())
    .filter(Boolean);
  assert(
    selectors.length > 40,
    `expected to parse the stylesheet, found ${selectors.length} selectors`,
  );
  // Every rule must start from a class-owned compound, so host elements are never styled bare.
  const leaks = selectors.filter(
    (selector) => !selector.split(/\s+/)[0].includes(".kt-"),
  );
  assert.deepEqual(leaks, [], "every library selector must be scoped to .kt-*");
  check(
    `CSS is scoped (${selectors.length} selectors, no global element or :root rules)`,
  );
}

function writeConsumer(tarball) {
  const src = join(tmp, "src");
  mkdirSync(src, { recursive: true });

  const manifest = {
    name: "kasitek-design-consumer-check",
    private: true,
    type: "module",
    scripts: { check: "tsc --noEmit", build: "vite build" },
    dependencies: {
      "@kasitek-labs/design": `file:./${tarball}`,
      react: version("react"),
      "react-dom": version("react-dom"),
    },
    devDependencies: {
      "@types/react": version("@types/react"),
      "@types/react-dom": version("@types/react-dom"),
      typescript: version("typescript"),
      vite: version("vite"),
    },
  };
  writeFileSync(
    join(tmp, "package.json"),
    JSON.stringify(manifest, null, 2) + "\n",
  );
  writeFileSync(
    join(tmp, "vite.config.ts"),
    "import {defineConfig} from 'vite'\nexport default defineConfig({esbuild:{jsx:'automatic'},build:{target:'es2022'}})\n",
  );
  writeFileSync(
    join(tmp, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "ES2022",
        lib: ["ES2022", "DOM", "DOM.Iterable"],
        module: "ESNext",
        moduleResolution: "Bundler",
        jsx: "react-jsx",
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        types: ["vite/client"],
      },
      include: ["src"],
    }),
  );
  writeFileSync(
    join(tmp, "index.html"),
    '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Consumer check</title></head>\n<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>\n',
  );
  writeFileSync(
    join(src, "host.css"),
    "body{margin:0;font-family:serif}\n#outside{letter-spacing:3px;color:rgb(1, 2, 3)}\n",
  );
  writeFileSync(
    join(src, "main.tsx"),
    `import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {AppearanceSettings, Badge, Button, Callout, Card, DatePicker, DesignProvider, IconButton, Modal, PasswordField, Select, Switch, Text, Textarea, TextField, defaults, type Appearance} from '@kasitek-labs/design'
import {DataTable, type Sort} from '@kasitek-labs/design/table'
import {ChatComposer} from '@kasitek-labs/design/chat'
import {ProductMark} from '@kasitek-labs/design/brand'
import {Plus, Menu} from '@kasitek-labs/design/icons'
import '@kasitek-labs/design/styles.css'
import './host.css'

const rows = [
  {id: 'nexus', name: 'Nexus', runs: 1284},
  {id: 'spectra', name: 'Spectra', runs: 842},
  {id: 'ripple', name: 'Ripple', runs: 36},
]
type SortKey = 'name' | 'runs'
const starting: Appearance = {...defaults, mode: 'light', accent: 'nexus', density: 'compact', uiSize: 16, contentSize: 18, codeSize: 14}

function App() {
  const [prefs, setPrefs] = useState<Appearance>(starting)
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [views, setViews] = useState(rows)
  const [draft, setDraft] = useState('')
  const [sent, setSent] = useState<string[]>([])
  const [sort, setSort] = useState<Sort<SortKey>>()
  function sortBy(next: Sort<SortKey>) {
    setSort(next)
    setViews([...rows].sort((a, b) => String(a[next.key]).localeCompare(String(b[next.key]), 'en', {numeric: true}) * (next.direction === 'asc' ? 1 : -1)))
  }
  return (
    <>
      <h1 id="outside">Host page</h1>
      <button id="host" type="button">Host button</button>
      <DesignProvider {...prefs}>
        <Card>
          <div id="actions">
            <Button variant="primary" id="open" onClick={() => setOpen(true)}><Plus />New project</Button>
            <IconButton label="Menu" id="icon"><Menu /></IconButton>
            <Badge tone="success" id="badge">Live</Badge>
            <Callout tone="info" id="callout">Preview</Callout>
          </div>
          <TextField label="Project" id="project" value={note} onChange={(event) => setNote(event.target.value)} hint="Shown in the sidebar" />
          <PasswordField label="Secret" defaultValue="s3cret" />
          <Select label="Role" name="role" defaultValue="viewer" options={[{value: 'viewer', label: 'Viewer'}, {value: 'admin', label: 'Admin'}]} />
          <label>Notes<Textarea rows={2} /></label>
          <Switch label="Notifications" defaultChecked />
          <div style={{maxWidth: '20em'}}><DatePicker label="Launch date" name="launch" defaultValue={new Date(2026, 11, 21)} /></div>
          <Text variant="content" id="content">Reading text</Text>
          <pre><Text variant="code" id="code">npm run build</Text></pre>
          <AppearanceSettings value={prefs} onChange={setPrefs} resetTo={starting} />
          <div id="marks"><ProductMark product="nexus" size={18} /><ProductMark product="spectra" size={18} /></div>
          <DataTable
            label="Products"
            rows={views}
            rowKey={(row) => row.id}
            sort={sort}
            onSort={sortBy}
            columns={[
              {key: 'name', label: 'Product', sortable: true, cell: (row) => <span>{row.name}</span>},
              {key: 'runs', label: 'Runs', sortable: true, cell: (row) => String(row.runs)},
            ]}
          />
          <ChatComposer value={draft} onChange={setDraft} onSend={(message) => {setSent((list) => [...list, message]); setDraft('')}} />
          <div id="log">{sent.join('|')}</div>
        </Card>
        <Modal open={open} title="New project" onClose={() => setOpen(false)}>
          <Button onClick={() => setOpen(false)}>Done</Button>
        </Modal>
      </DesignProvider>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
`,
  );
}

function serve() {
  const dist = join(tmp, "dist");
  const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript",
    ".css": "text/css",
    ".woff2": "font/woff2",
    ".svg": "image/svg+xml",
  };
  return createServer((request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");
    const file = join(
      dist,
      decodeURIComponent(pathname) === "/"
        ? "index.html"
        : decodeURIComponent(pathname),
    );
    if (
      !file.startsWith(dist + sep) ||
      !existsSync(file) ||
      !statSync(file).isFile()
    ) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }
    response.writeHead(200, {
      "content-type": types[extname(file)] ?? "application/octet-stream",
    });
    createReadStream(file).pipe(response);
  });
}

async function exercise(browser, origin) {
  const context = await browser.newContext({
    viewport: { width: 1100, height: 900 },
  });
  const page = await context.newPage();
  const problems = [];
  const fonts = [];
  const requests = [];
  page.on("pageerror", (error) =>
    problems.push("page error: " + error.message),
  );
  page.on("console", (message) => {
    if (message.type() === "error")
      problems.push("console error: " + message.text());
  });
  page.on("request", (request) => {
    const url = request.url();
    if (!/^(data|blob):/.test(url) && !url.startsWith(origin))
      problems.push("external request: " + url);
    requests.push(url);
  });
  page.on("response", (response) => {
    if (response.status() >= 400)
      problems.push(`HTTP ${response.status()} for ${response.url()}`);
    if (response.url().endsWith(".woff2")) fonts.push(response.status());
  });

  await page.goto(origin, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);

  const styled = await page.evaluate(() => {
    const style = (selector) =>
      getComputedStyle(document.querySelector(selector));
    const root = document.querySelector(".kt-design");
    const toggle = document.querySelector(".kt-switch input");
    return {
      outsideSpacing: style("#outside").letterSpacing,
      outsideColour: style("#outside").color,
      hostButtonClass: document.getElementById("host").className,
      hostButtonFont: style("#host").fontFamily,
      bodyFont: style("body").fontFamily,
      designFont: style(".kt-design").fontFamily,
      codeFont: style("#code").fontFamily,
      tokens: ["--kt-ui", "--kt-content", "--kt-code", "--kt-pad"].map((name) =>
        style(".kt-design").getPropertyValue(name).trim(),
      ),
      data: { ...root.dataset },
      primary: style("#open").backgroundColor,
      toggle: toggle ? getComputedStyle(toggle).backgroundColor : null,
      content: style("#content").fontSize,
      code: style("#code").fontSize,
      fonts: [...document.fonts].map((font) => [
        font.family.replace(/['"]/g, ""),
        font.status,
      ]),
      icon:
        document.querySelector("#icon svg")?.getBoundingClientRect().width ?? 0,
      marks: [...document.querySelectorAll("#marks svg")].map((svg) =>
        svg.getAttribute("aria-label"),
      ),
      currentRows: [
        ...document.querySelectorAll(".kt-table tbody tr td:first-child"),
      ].map((cell) => cell.textContent),
    };
  });

  assert.equal(
    styled.outsideSpacing,
    "3px",
    "host CSS keeps working next to the library",
  );
  assert.equal(styled.outsideColour, "rgb(1, 2, 3)");
  assert.equal(
    styled.hostButtonClass,
    "",
    "host buttons are not styled as library buttons",
  );
  assert.doesNotMatch(
    styled.hostButtonFont,
    /KTGeist/,
    "library font must not leak outside the provider",
  );
  assert.match(styled.bodyFont, /serif/);
  assert.match(styled.designFont, /KTGeist/);
  assert.match(styled.codeFont, /KTMono/);
  check(
    "host CSS and elements are untouched; design styles stay inside .kt-design",
  );

  assert.deepEqual(styled.data, {
    mode: "light",
    accent: "nexus",
    density: "compact",
  });
  assert.deepEqual(styled.tokens, ["1rem", "1.125rem", "0.875rem", "12px"]);
  assert.equal(styled.content, "18px");
  assert.equal(styled.code, "14px");
  assert.equal(
    styled.primary,
    "rgb(32, 34, 40)",
    "light primary button uses ink",
  );
  assert.equal(
    styled.toggle,
    "rgb(107, 63, 209)",
    "light nexus accent is applied",
  );
  check(
    "provider preferences, typography tokens and brand accent reach the DOM",
  );

  for (const family of ["KTGeist", "KTMono"]) {
    assert(
      styled.fonts.some(
        ([name, status]) => name.includes(family) && status === "loaded",
      ),
      `${family} should load from the package`,
    );
  }
  assert(
    fonts.length >= 2 && fonts.every((status) => status === 200),
    "bundled fonts are served with the app",
  );
  check("library fonts are bundled and loaded by the consumer build");

  assert(styled.icon > 0, "icon component renders an svg");
  assert.deepEqual(styled.marks, ["Nexus", "Spectra"]);
  assert.deepEqual(styled.currentRows, ["Nexus", "Spectra", "Ripple"]);
  check("subpath exports render: icons, brand marks and table");

  // Custom Select: open the listbox, choose with the keyboard, and post the value through a hidden input.
  const role = page.getByRole("combobox", { name: "Role" });
  assert.equal(await role.getAttribute("aria-expanded"), "false");
  await role.focus();
  await page.keyboard.press("ArrowDown");
  await page.waitForSelector('[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.equal(await role.innerText(), "Admin");
  assert.equal(await page.locator('input[name="role"]').inputValue(), "admin");
  assert.equal(await page.locator('[role="listbox"]').count(), 0);
  check("custom select listbox works through keyboard and hidden input");

  // Dark mode through the exported settings component; other prefs stay put.
  await page.getByRole("combobox", { name: "Colour mode" }).click();
  await page.getByRole("option", { name: "Dark", exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('[role="listbox"]'));
  const dark = await page.evaluate(() => ({
    data: { ...document.querySelector(".kt-design").dataset },
    primary: getComputedStyle(document.querySelector("#open")).backgroundColor,
    toggle: getComputedStyle(document.querySelector(".kt-switch input"))
      .backgroundColor,
  }));
  assert.equal(dark.data.mode, "dark");
  assert.equal(dark.data.accent, "nexus");
  assert.equal(dark.data.density, "compact");
  assert.equal(
    dark.primary,
    "rgb(242, 242, 244)",
    "dark primary button uses light ink",
  );
  assert.equal(
    dark.toggle,
    "rgb(190, 160, 255)",
    "dark nexus accent is applied",
  );
  check("mode switch updates light-dark() colours and keeps other preferences");

  // Date picker dialog from the installed package.
  const launchField = page
    .locator(".kt-datepicker")
    .filter({ hasText: "Launch date" });
  assert.equal(
    await page.getByLabel("Launch date").inputValue(),
    "Dec 21, 2026",
  );
  assert.equal(
    await page.locator('input[name="launch"]').inputValue(),
    "2026-12-21",
  );
  await launchField.locator('button[aria-haspopup="dialog"]').click();
  const dateDialog = page.locator(".kt-datepicker-popover");
  await dateDialog.waitFor();
  assert.equal(
    await dateDialog.evaluate((el) => el.matches(":popover-open")),
    true,
  );
  await dateDialog.locator('[data-date="2026-12-24"]').click();
  await page.waitForFunction(
    () => !document.querySelector(".kt-datepicker-popover"),
  );
  assert.equal(
    await page.getByLabel("Launch date").inputValue(),
    "Dec 24, 2026",
  );
  assert.equal(
    await page.locator('input[name="launch"]').inputValue(),
    "2026-12-24",
  );
  check("date picker dialog works through the installed package");

  await page.getByRole("button", { name: /Runs/ }).click();
  const sorted = await page
    .locator(".kt-table tbody tr td:first-child")
    .allTextContents();
  assert.deepEqual(sorted, ["Ripple", "Spectra", "Nexus"]);
  check("table sorting works through the consumer wrapper");

  await page.locator("#project").fill("Atlas");
  assert.equal(await page.locator("#project").inputValue(), "Atlas");
  await page.getByRole("button", { name: "Show password" }).click();
  assert.equal(await page.getByLabel("Secret").getAttribute("type"), "text");

  await page.locator("#open").click();
  await page.waitForSelector("dialog[open]");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("dialog[open]"));

  const composer = page.locator(".kt-composer textarea");
  await composer.fill("Hello from the consumer");
  await composer.press("Enter");
  assert.equal(
    await page.locator("#log").textContent(),
    "Hello from the consumer",
  );
  assert.equal(await composer.inputValue(), "");
  check("form fields, password toggle, modal and chat composer work");

  assert.deepEqual(problems, []);
  assert(
    requests.some((url) => url.endsWith(".js")) &&
      requests.some((url) => url.endsWith(".css")),
  );
  check("no console errors, failed requests or external network calls");
  await context.close();
}

const browser = await chromium.launch();
let server;
let failed = false;
try {
  run("npm", ["run", "build", "-w", "@kasitek-labs/design"], root);
  const packed = JSON.parse(
    run(
      "npm",
      ["pack", "--ignore-scripts", "--json", "--pack-destination", tmp],
      pkgDir,
    ),
  );
  const tarball = packed[0].filename;
  const files = run("tar", ["-tzf", join(tmp, tarball)], tmp)
    .trim()
    .split("\n")
    .map((file) => file.replace(/^package\//, ""));
  for (const file of [
    "package.json",
    "dist/index.js",
    "dist/index.d.ts",
    "dist/styles.css",
    "dist/geist.woff2",
    "dist/geist-mono.woff2",
    "dist/geist-LICENSE.txt",
    "dist/geist-mono-LICENSE.txt",
    "dist/icons.js",
    "dist/brand.js",
    "dist/chat.js",
    "dist/table.js",
    "dist/integrations.js",
    "dist/marks-NOTICE.txt",
  ]) {
    assert(files.includes(file), `tarball is missing ${file}`);
  }
  assert(
    !files.some(
      (file) => file.startsWith("src/") || file.includes("node_modules"),
    ),
    "tarball must contain only the built package",
  );
  check(
    `npm pack produces a ${packed[0].size} byte tarball with ${files.length} files (${tarball})`,
  );

  assertCssIsolation();

  writeConsumer(tarball);
  run("npm", ["install", "--no-audit", "--no-fund", "--prefer-offline"], tmp);
  check("tarball installs into an empty project outside the workspace");
  const entries = JSON.parse(
    readFileSync(join(pkgDir, "package.json"), "utf8"),
  ).exports;
  for (const [path, entry] of Object.entries(entries)) {
    if (typeof entry === "string") continue;
    for (const file of [entry.import, entry.types])
      assert(files.includes(file.slice(2)), "Missing packaged entry " + file);
    const id = "@kasitek-labs/design" + path.slice(1);
    run(
      "node",
      [
        "--input-type=module",
        "-e",
        `import * as library from "${id}"; if(!Object.keys(library).length) throw Error("Empty entry ${id}");`,
      ],
      tmp,
    );
  }
  check(
    "every public JS entry imports from the installed package and ships type declarations",
  );

  run("npm", ["run", "check"], tmp);
  check("consumer type-checks against the published .d.ts files");
  run("npm", ["run", "build"], tmp);
  check("consumer builds with Vite from the installed package");

  server = serve();
  await new Promise((resolveListen) =>
    server.listen(0, "127.0.0.1", resolveListen),
  );
  const origin = `http://127.0.0.1:${server.address().port}`;
  await exercise(browser, origin);
} catch (error) {
  failed = true;
  console.error("\nFAILED:", error.message);
} finally {
  await browser.close();
  server?.close();
  rmSync(tmp, { recursive: true, force: true });
}
if (failed) process.exit(1);
console.log(`\n[consumer] ${checks.length} checks passed`);
