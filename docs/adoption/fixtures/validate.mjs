#!/usr/bin/env node
// Validates the synthetic acceptance fixtures in this directory.
// Local-only, no network access, no product changes.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const expectedFiles = {
  "nexus-agent-workflows.json": { product: "Nexus", pilotIssue: 26 },
  "spectra-regression.json": { product: "Spectra", pilotIssue: 27 },
  "ripple-campaigns.json": { product: "Ripple", pilotIssue: 29 },
  "vessel-whitelabel.json": { product: "Vessel", pilotIssue: 30 },
  "console-admin.json": {
    product: "Console, Admin, Labs, Docs and remaining consumers",
    pilotIssue: 31,
  },
};
const requiredDataKeys = {
  "nexus-agent-workflows.json": [
    "account",
    "workspaces",
    "hosts",
    "agents",
    "modelCatalog",
    "connections",
    "chats",
    "approvals",
    "runs",
    "productLinks",
  ],
  "spectra-regression.json": [
    "account",
    "workspaces",
    "suite",
    "targets",
    "runs",
    "baselines",
    "baselineEvents",
    "regressions",
    "captures",
    "datasets",
    "denseFixture",
  ],
  "ripple-campaigns.json": [
    "workspace",
    "user",
    "contacts",
    "templates",
    "campaigns",
    "campaignAnalytics",
    "contentPosts",
    "inbox",
  ],
  "vessel-whitelabel.json": [
    "tenants",
    "users",
    "clients",
    "leads",
    "conversations",
    "agents",
    "appearancePreferences",
  ],
  "console-admin.json": ["console", "admin", "agents", "brandSurfaces"],
};

const problems = [];
const checks = [];
function check(label) {
  checks.push(label);
  console.log("  ok", label);
}
function fail(message) {
  problems.push(message);
}
function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function walk(value, path, visit) {
  if (typeof value === "string") visit(value, path);
  else if (Array.isArray(value)) value.forEach((item, index) => walk(item, `${path}[${index}]`, visit));
  else if (isObject(value)) for (const [key, item] of Object.entries(value)) walk(item, `${path}.${key}`, visit);
}

const secretPatterns = [
  /sk-[A-Za-z0-9]{8,}/,
  /ghp_[A-Za-z0-9]{10,}/,
  /github_pat_[A-Za-z0-9_]{10,}/,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  /xox[baprs]-[A-Za-z0-9-]{10,}/,
  /AIza[0-9A-Za-z_-]{20,}/,
];
const urlPattern = /\b(?:https?|ftp):\/\/[^\s)"'<>]+/g;
const emailPattern = /[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;
const allowedHosts = new Set(["127.0.0.1", "localhost"]);
function allowedHost(host) {
  return (
    allowedHosts.has(host) ||
    host.endsWith(".test") ||
    host.endsWith(".example") ||
    host.endsWith(".invalid")
  );
}
function scanString(value, path) {
  for (const pattern of secretPatterns) {
    if (pattern.test(value)) fail(`${path}: matches forbidden secret pattern ${pattern}`);
  }
  for (const match of value.matchAll(emailPattern)) {
    const domain = match[1].toLowerCase();
    if (!domain.endsWith(".test") && !domain.endsWith(".example") && !domain.endsWith(".invalid")) {
      fail(`${path}: email domain is not synthetic: ${match[0]}`);
    }
  }
  for (const match of value.matchAll(urlPattern)) {
    const raw = match[0];
    let parsed;
    try {
      parsed = new URL(raw);
    } catch {
      fail(`${path}: invalid URL ${raw}`);
      continue;
    }
    if (parsed.username || parsed.password) fail(`${path}: URL contains credentials: ${raw}`);
    if (!allowedHost(parsed.hostname.toLowerCase())) {
      fail(`${path}: external URL is not allowed: ${raw}`);
    }
  }
  if (/\b(?:secret|password|token|api[_-]?key)\s*[:=]\s*["'][^"']{6,}/i.test(value)) {
    fail(`${path}: looks like an inline credential assignment`);
  }
}

const files = readdirSync(here)
  .filter((name) => name.endsWith(".json"))
  .sort();
const expectedNames = Object.keys(expectedFiles).sort();
if (JSON.stringify(files) !== JSON.stringify(expectedNames)) {
  fail(`fixture files mismatch: found ${files.join(", ")}, expected ${expectedNames.join(", ")}`);
}

const globalWorkflowIds = new Map();
for (const name of files) {
  const raw = readFileSync(join(here, name), "utf8");
  let doc;
  try {
    doc = JSON.parse(raw);
  } catch (error) {
    fail(`${name}: invalid JSON: ${error.message}`);
    continue;
  }
  const expected = expectedFiles[name];
  if (!expected) continue;
  if (!isObject(doc.meta)) {
    fail(`${name}: missing meta`);
    continue;
  }
  const meta = doc.meta;
  if (meta.fixtureVersion !== 1) fail(`${name}: meta.fixtureVersion must be 1`);
  if (meta.synthetic !== true) fail(`${name}: meta.synthetic must be true`);
  if (meta.containsRealData !== false) fail(`${name}: meta.containsRealData must be false`);
  if (meta.containsSecrets !== false) fail(`${name}: meta.containsSecrets must be false`);
  if (meta.secretsIncluded !== false) fail(`${name}: meta.secretsIncluded must be false`);
  if (meta.externalCallsRequired !== false) fail(`${name}: meta.externalCallsRequired must be false`);
  if (meta.product !== expected.product) fail(`${name}: meta.product must be ${expected.product}`);
  if (meta.pilotIssue !== expected.pilotIssue) fail(`${name}: meta.pilotIssue must be ${expected.pilotIssue}`);
  if (!isObject(meta.requiredMatrices)) fail(`${name}: missing meta.requiredMatrices`);
  else {
    const m = meta.requiredMatrices;
    if (!Array.isArray(m.viewports) || !m.viewports.includes(320)) fail(`${name}: matrices must include 320px`);
    if (!Array.isArray(m.modes) || m.modes.length === 0) fail(`${name}: matrices must include modes`);
    if (!Array.isArray(m.densities) || m.densities.length === 0) fail(`${name}: matrices must include densities`);
    if (!Array.isArray(m.zoom) || !m.zoom.includes(200)) fail(`${name}: matrices must include 200% zoom`);
  }
  if (!isObject(doc.data)) fail(`${name}: missing data`);
  else {
    for (const key of requiredDataKeys[name]) {
      if (!(key in doc.data)) fail(`${name}: data.${key} missing`);
    }
  }
  if (!Array.isArray(doc.workflows) || doc.workflows.length === 0) {
    fail(`${name}: workflows must be a non-empty array`);
  } else {
    const seen = new Set();
    for (const [index, workflow] of doc.workflows.entries()) {
      const label = `${name}: workflows[${index}]`;
      if (!isObject(workflow)) {
        fail(`${label}: must be an object`);
        continue;
      }
      for (const key of ["id", "title", "route", "rollbackTrigger"]) {
        if (typeof workflow[key] !== "string" || !workflow[key].trim()) {
          fail(`${label}: missing ${key}`);
        }
      }
      if (workflow.id) {
        if (seen.has(workflow.id)) fail(`${label}: duplicate workflow id ${workflow.id}`);
        seen.add(workflow.id);
        if (globalWorkflowIds.has(workflow.id)) {
          fail(`${label}: workflow id ${workflow.id} also used in ${globalWorkflowIds.get(workflow.id)}`);
        }
        globalWorkflowIds.set(workflow.id, name);
      }
      if (!Array.isArray(workflow.dependsOn)) fail(`${label}: dependsOn must be an array`);
      if (!Array.isArray(workflow.preconditions) || workflow.preconditions.length === 0) {
        fail(`${label}: preconditions must be non-empty`);
      }
      if (!Array.isArray(workflow.evidence) || workflow.evidence.length === 0) {
        fail(`${label}: evidence must be non-empty`);
      }
      if (!Array.isArray(workflow.steps) || workflow.steps.length < 2) {
        fail(`${label}: at least two steps required`);
      } else {
        workflow.steps.forEach((step, stepIndex) => {
          const stepLabel = `${label}.steps[${stepIndex}]`;
          if (!isObject(step)) {
            fail(`${stepLabel}: must be an object`);
            return;
          }
          for (const key of ["action", "target", "expect"]) {
            if (typeof step[key] !== "string" || !step[key].trim()) {
              fail(`${stepLabel}: missing ${key}`);
            }
          }
        });
      }
    }
  }
  walk(doc, name, scanString);
  check(
    `${name}: ${doc.workflows?.length ?? 0} workflows, ${JSON.stringify(doc.data ?? {}).length} data bytes, synthetic and local-only`,
  );
}

// Cross-reference checks for Spectra.
try {
  const spectra = JSON.parse(readFileSync(join(here, "spectra-regression.json"), "utf8"));
  const suiteId = spectra.data.suite.id;
  const targetIds = new Set(spectra.data.targets.map((target) => target.id));
  const runIds = new Set(spectra.data.runs.map((run) => run.id));
  for (const run of spectra.data.runs) {
    if (run.suiteId !== suiteId) fail(`spectra: run ${run.id} references unknown suite ${run.suiteId}`);
    if (!targetIds.has(run.targetId)) fail(`spectra: run ${run.id} references unknown target ${run.targetId}`);
    if (run.baselineRunId && !runIds.has(run.baselineRunId)) {
      fail(`spectra: run ${run.id} references unknown baseline run ${run.baselineRunId}`);
    }
  }
  for (const regression of spectra.data.regressions) {
    if (!runIds.has(regression.candidateRunId)) {
      fail(`spectra: regression ${regression.id} references unknown candidate run`);
    }
    if (!runIds.has(regression.baselineRunId)) {
      fail(`spectra: regression ${regression.id} references unknown baseline run`);
    }
  }
  const activeBaselines = spectra.data.baselines.filter((baseline) => baseline.active);
  if (activeBaselines.length !== 1) fail("spectra: exactly one active synthetic baseline expected");
  const partial = spectra.data.runs.find((run) => run.id === "run_synth_partial");
  if (!partial || partial.summary.missingTrials !== 1 || partial.summary.inconclusiveTrials !== 1) {
    fail("spectra: partial run must exercise both missing and inconclusive coverage states");
  }
  check("spectra-regression.json: cross-references and coverage edge states valid");
} catch (error) {
  if (!problems.some((problem) => problem.includes("spectra-regression.json"))) {
    fail(`spectra cross-reference check failed: ${error.message}`);
  }
}

// Cross-reference checks for Vessel overlapping IDs.
try {
  const vessel = JSON.parse(readFileSync(join(here, "vessel-whitelabel.json"), "utf8"));
  const tenantIds = new Set(vessel.data.tenants.map((tenant) => tenant.id));
  for (const collection of ["clients", "leads", "conversations", "agents"]) {
    for (const item of vessel.data[collection]) {
      if (!tenantIds.has(item.tenantId)) {
        fail(`vessel: ${collection} ${item.id} references unknown tenant ${item.tenantId}`);
      }
    }
  }
  const clientIds = vessel.data.clients.map((client) => client.id);
  if (new Set(clientIds).size !== clientIds.length) {
    check("vessel-whitelabel.json: overlapping synthetic IDs intentionally present across tenants");
  } else {
    fail("vessel: expected overlapping synthetic IDs across tenants for isolation testing");
  }
  check("vessel-whitelabel.json: tenant references and overlapping-ID isolation fixture valid");
} catch (error) {
  if (!problems.some((problem) => problem.includes("vessel-whitelabel.json"))) {
    fail(`vessel cross-reference check failed: ${error.message}`);
  }
}

// Cross-reference checks for Nexus workspace/host/agent scoping.
try {
  const nexus = JSON.parse(readFileSync(join(here, "nexus-agent-workflows.json"), "utf8"));
  const workspaceIds = new Set(nexus.data.workspaces.map((workspace) => workspace.id));
  for (const host of nexus.data.hosts) {
    if (!workspaceIds.has(host.workspaceId)) fail(`nexus: host ${host.id} references unknown workspace`);
  }
  for (const agent of nexus.data.agents) {
    if (!workspaceIds.has(agent.workspaceId)) fail(`nexus: agent ${agent.id} references unknown workspace`);
  }
  const agentIds = new Set(nexus.data.agents.map((agent) => agent.id));
  for (const chat of nexus.data.chats) {
    if (!agentIds.has(chat.agentId)) fail(`nexus: chat ${chat.id} references unknown agent`);
  }
  check("nexus-agent-workflows.json: workspace/host/agent/chat references valid");
} catch (error) {
  if (!problems.some((problem) => problem.includes("nexus-agent-workflows.json"))) {
    fail(`nexus cross-reference check failed: ${error.message}`);
  }
}

if (problems.length) {
  console.error("\nFixture validation failed:");
  for (const problem of problems) console.error("  -", problem);
  process.exit(1);
}
console.log(`\nValidated ${checks.length} fixture checks; all synthetic, local-only and structurally valid.`);
