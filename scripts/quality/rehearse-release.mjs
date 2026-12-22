#!/usr/bin/env node
// Safe offline release rehearsal (#34 preparation). Exports a clean git ref into
// a temporary workspace, installs with a frozen lockfile, builds the package,
// packs a candidate tarball, verifies it in a clean consumer and writes checksums,
// compatibility notes, changelog and install/rollback instructions.
// It never publishes and never modifies the shared checkout or dist directories.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { packConsumer, run } from "./package-harness.mjs";
import { verifyPack } from "./verify-package.mjs";
import { formatBytes } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(here, "../..");

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--network-install") options.networkInstall = true;
    else if (arg === "--json") options.json = true;
    else if (arg.startsWith("--")) {
      const value = argv[++index];
      if (value === undefined) throw new Error(`${arg} requires a value`);
      if (arg === "--ref") options.ref = value;
      else if (arg === "--out") options.out = resolve(process.cwd(), value);
      else if (arg === "--format") options.format = value;
      else throw new Error(`Unknown option ${arg}`);
    } else throw new Error(`Unexpected argument ${arg}`);
  }
  return options;
}

function sha256File(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function listFiles(dir) {
  const files = [];
  for (const entry of readdirSync(dir).sort()) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) files.push(...listFiles(path));
    else files.push(path);
  }
  return files;
}

function archiveRefBinary(ref, dest) {
  const archive = execFileSync(
    "git",
    ["-C", repositoryRoot, "archive", "--format=tar", ref],
    {
      cwd: repositoryRoot,
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 100 * 1024 * 1024,
    },
  );
  mkdirSync(dest, { recursive: true });
  execFileSync("tar", ["-xf", "-", "-C", dest], { input: archive });
}

function installDependencies(workDir, { networkInstall }) {
  const baseArgs = ["ci", "--ignore-scripts", "--no-audit", "--no-fund"];
  try {
    run("npm", [...baseArgs, "--offline"], workDir, {
      describe: "offline npm ci",
    });
    return "offline";
  } catch (offlineError) {
    if (!networkInstall) {
      throw new Error(
        `Offline frozen install failed. Warm the npm cache (for example run npm ci once in a connected workspace, or pass --network-install for a controlled rehearsal).\n${offlineError.message}`,
      );
    }
    run("npm", baseArgs, workDir, { describe: "network npm ci" });
    return "network";
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(`Usage: node scripts/quality/rehearse-release.mjs [--ref <git-ref>] [--out <dir>] [--network-install] [--json]

Exports <git-ref> (default HEAD) to a clean temporary workspace, runs npm ci
(offline by default), builds @kasitek-labs/design, packs and verifies a candidate
tarball in a clean consumer, then writes checksums/report to --out.
Default output: artifacts/release-rehearsal/<version>. Nothing is published.`);
    return;
  }
  const ref = options.ref ?? "HEAD";
  const head = run(
    "git",
    ["-C", repositoryRoot, "rev-parse", ref],
    repositoryRoot,
    {
      describe: "git rev-parse",
    },
  ).trim();
  const workRoot = mkdtempSync(join(tmpdir(), "kt-release-rehearsal-"));
  const sourceDir = join(workRoot, "source");
  let pack;
  try {
    archiveRefBinary(ref, sourceDir);
    const manifestPath = join(sourceDir, "packages/design/package.json");
    if (!existsSync(manifestPath)) {
      throw new Error(
        `Selected ref ${ref} does not contain packages/design/package.json.`,
      );
    }
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    const version = manifest.version;
    const outDir =
      options.out ??
      join(repositoryRoot, "artifacts/release-rehearsal", version);
    mkdirSync(outDir, { recursive: true });

    const installMode = installDependencies(sourceDir, {
      networkInstall: options.networkInstall,
    });
    run("npm", ["run", "build", "-w", "@kasitek-labs/design"], sourceDir, {
      describe: "build @kasitek-labs/design in clean workspace",
    });
    pack = packConsumer({
      packageDir: join(sourceDir, "packages/design"),
      workspaceRoot: sourceDir,
    });
    const verification = verifyPack(pack, { workspaceRoot: sourceDir });
    if (verification.errors.length) {
      for (const error of verification.errors) {
        console.error(`  error: ${error.message}`);
        if (error.fix) console.error(`  Fix: ${error.fix}`);
      }
      throw new Error(
        `Candidate failed package verification (${verification.errors.length} error(s)).`,
      );
    }
    const tarballName = pack.tarballName;
    const candidatePath = join(outDir, tarballName);
    copyFileSync(pack.tarballPath, candidatePath);
    const tarballSha = sha256File(candidatePath);
    const members = listFiles(pack.installedDir).map((file) => ({
      name: `package/${relative(pack.installedDir, file).split("\\").join("/")}`,
      sha256: sha256File(file),
      bytes: statSync(file).size,
    }));
    const checksums =
      [
        `${tarballSha}  ${tarballName}`,
        ...members.map((member) => `${member.sha256}  ${member.name}`),
      ].join("\n") + "\n";
    writeFileSync(join(outDir, "checksums.sha256"), checksums);

    let changelog = "";
    try {
      const tag = run(
        "git",
        ["-C", repositoryRoot, "describe", "--tags", "--abbrev=0", ref],
        repositoryRoot,
        {
          describe: "latest tag",
        },
      ).trim();
      changelog = run(
        "git",
        [
          "-C",
          repositoryRoot,
          "log",
          "--oneline",
          "--no-merges",
          `${tag}..${ref}`,
        ],
        repositoryRoot,
        { describe: "git log" },
      ).trim();
      changelog = `Changes since ${tag}:\n\n${changelog || "(no commits)"}`;
    } catch {
      changelog = run(
        "git",
        [
          "-C",
          repositoryRoot,
          "log",
          "--pretty=format:- %h %s (%ad)",
          "--date=short",
          "-20",
          ref,
        ],
        repositoryRoot,
        { describe: "git log" },
      ).trim();
      changelog = `No earlier release tag found; recent commits on ${ref}:\n\n${changelog}`;
    }

    const exportMap = manifest.exports ?? {};
    const compatibility = [
      `- Package: \`${manifest.name}@${version}\` (private: ${manifest.private === true ? "true" : "false"})`,
      `- Peer dependencies: react ${manifest.peerDependencies?.react ?? "unspecified"}, react-dom ${manifest.peerDependencies?.["react-dom"] ?? "unspecified"}`,
      `- Runtime: Node 20.19+ (Vite 7 / build tooling), npm lockfile v3; ES2022 build target`,
      `- Public entrypoints: ${Object.keys(exportMap).join(", ")}`,
      `- Styles: import \`@kasitek-labs/design/styles.css\` once; selectors are scoped to .kt-* and never style host elements`,
      `- Install offline: \`npm install --offline ${tarballName}\` (or the unpacked path)`,
      `- Registry publication: NOT performed — requires release-owner approval, license decision and pilot sign-off`,
    ].join("\n");

    const tarballBytes = statSync(candidatePath).size;
    const report = {
      schemaVersion: 1,
      published: false,
      offlineRehearsal: true,
      installMode,
      ref,
      commit: head,
      package: manifest.name,
      version,
      tarball: tarballName,
      tarballBytes,
      tarballSha256: tarballSha,
      packedFiles: members.length,
      checks: verification.checks,
      limitations: [
        "Registry publication was not attempted and credentials were not used.",
        "Stable release remains on hold until #28 pilot/API review and the license decision in docs/quality/versioning-and-distribution.md are recorded.",
        "Upgrade/rollback across Nexus and Spectra pilots requires a prior released tarball; this rehearsal proves candidate build and clean install only.",
      ],
    };
    writeFileSync(
      join(outDir, "REHEARSAL.json"),
      JSON.stringify(report, null, 2) + "\n",
    );

    const releaseNotes = `# Release rehearsal — ${manifest.name}@${version}

Candidate built from \`${ref}\` at \`${head}\` in a clean temporary workspace using
\`npm ci\` (${installMode}) and \`npm run build -w @kasitek-labs/design\`. Nothing was published.

## Tarball

- File: \`${tarballName}\` (${formatBytes(tarballBytes)})
- SHA-256: \`${tarballSha}\`
- Packed files: ${members.length}
- Checksums: see \`checksums.sha256\`

## Compatibility

${compatibility}

## Install / verify

\`\`\`bash
npm install --offline ./${tarballName}
# In the consumer app, import from public entries only:
# import { DesignProvider, Button } from "@kasitek-labs/design";
# import "@kasitek-labs/design/styles.css";
\`\`\`

## Upgrade and rollback preparation

1. Pin the candidate in the consumer lockfile; keep the previous lockfile in the upgrade PR.
2. Run the consumer typecheck/build and the manual accessibility/visual review before merge.
3. Rollback: restore the previous \`package.json\` + lockfile (or install the previous tarball version) and re-run the consumer build. A prior released tarball is required to execute the rollback leg; no candidate has been published yet.
4. Record the release or hold decision, outstanding risks and approver roles in the issue.

## Verification

${verification.checks.map((check) => `- [x] ${check}`).join("\n")}

## Changelog draft

${changelog}

## Approval status

Hold — publication requires explicit approval from the brand, compatibility, accessibility and release owners. See \`docs/quality/versioning-and-distribution.md\` and \`docs/quality/release-rehearsal.md\`.
`;
    writeFileSync(join(outDir, "RELEASE_NOTES.md"), releaseNotes);

    if (options.json) {
      console.log(
        JSON.stringify(
          {
            ...report,
            outDir,
            checksumsPath: join(outDir, "checksums.sha256"),
          },
          null,
          2,
        ),
      );
    } else {
      console.log(
        `KasiTek release rehearsal — ${manifest.name}@${version} (${ref} ${head.slice(0, 7)})`,
      );
      console.log(
        `  install mode: ${installMode} (frozen lockfile, clean temporary workspace)`,
      );
      for (const check of verification.checks) console.log(`  ok  ${check}`);
      console.log(
        `  candidate: ${candidatePath} (${formatBytes(tarballBytes)})`,
      );
      console.log(`  sha256: ${tarballSha}`);
      console.log(`  report: ${join(outDir, "RELEASE_NOTES.md")}`);
      console.log(`  checksums: ${join(outDir, "checksums.sha256")}`);
      console.log(
        "\nPASS  offline rehearsal complete; nothing published. Stable release remains on hold pending pilots and approvals.",
      );
    }
  } finally {
    pack?.cleanup();
    rmSync(workRoot, { recursive: true, force: true });
  }
}

main();
