#!/usr/bin/env node
// Local and CI design-system compliance checks for consumer code.
// Rules: raw colours, unsupported overrides, deprecated imports and duplicate primitives.
// Run with --help for options. See docs/quality/compliance.md for the policy.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import {
  colors,
  extFrom,
  matchesGlob,
  parseIsoDate,
  sha256,
  todayIso,
  toPosix,
  walkFiles,
} from "./lib.mjs";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const defaultConfigPath = resolve(scriptDir, "compliance.config.json");

const RULES = {
  "no-raw-colour":
    "Raw colour literals bypass the design tokens and theme accents.",
  "no-unsupported-override":
    "Consumer styles must not restyle library-owned .kt-* selectors or redefine --kt-* tokens.",
  "no-deprecated-import":
    "Deprecated import paths must be replaced with supported public exports.",
  "no-duplicate-primitive":
    "Local duplicates of shared primitives must be replaced by @kasitek-labs/design.",
};

const DEFAULT_CONFIG = {
  roots: ["apps/site/src"],
  exclude: [
    "**/.git/**",
    "**/node_modules/**",
    "**/dist/**",
    "**/*.png",
    "**/*.jpg",
    "**/*.jpeg",
    "**/*.svg",
    "**/*.woff",
    "**/*.woff2",
    "**/generated-marks.ts",
  ],
  extensions: [".css", ".tsx", ".ts", ".jsx", ".js", ".mjs", ".cjs"],
  baseline: "docs/quality/compliance-baseline.json",
  exceptions: "docs/quality/exceptions.json",
  docs: "docs/quality/compliance.md",
  rules: {
    "no-raw-colour": {},
    "no-unsupported-override": {},
    "no-deprecated-import": {
      patterns: [
        {
          module: "@kasitek-labs/design/dist",
          replacement: "@kasitek-labs/design",
          reason: "Deep imports bypass the package export map.",
        },
        {
          module: "@kasitek-labs/design/dist/**",
          replacement: "@kasitek-labs/design",
          reason: "Deep imports bypass the package export map.",
        },
        {
          module: "@kasitek-labs/design/src",
          replacement: "@kasitek-labs/design",
          reason: "Import published subpath exports, not workspace source.",
        },
        {
          module: "@kasitek-labs/design/src/**",
          replacement: "@kasitek-labs/design",
          reason: "Import published subpath exports, not workspace source.",
        },
        {
          module: "kasitek-design",
          replacement: "@kasitek-labs/design",
          reason: "The unscoped name was a prototype and is not published.",
        },
        {
          module: "kasitek-design/**",
          replacement: "@kasitek-labs/design",
          reason: "The unscoped name was a prototype and is not published.",
        },
      ],
    },
    "no-duplicate-primitive": {
      primitives: {
        Button: "@kasitek-labs/design",
        IconButton: "@kasitek-labs/design",
        Input: "@kasitek-labs/design",
        NativeSelect: "@kasitek-labs/design",
        Textarea: "@kasitek-labs/design",
        TextField: "@kasitek-labs/design",
        PasswordField: "@kasitek-labs/design",
        Switch: "@kasitek-labs/design",
        Badge: "@kasitek-labs/design",
        Card: "@kasitek-labs/design",
        Callout: "@kasitek-labs/design",
        Text: "@kasitek-labs/design",
        Modal: "@kasitek-labs/design",
        AppearanceSettings: "@kasitek-labs/design",
        DesignProvider: "@kasitek-labs/design",
        Avatar: "@kasitek-labs/design",
        AvatarGroup: "@kasitek-labs/design",
        Presence: "@kasitek-labs/design",
        Status: "@kasitek-labs/design",
        Count: "@kasitek-labs/design",
        Checkbox: "@kasitek-labs/design",
        Radio: "@kasitek-labs/design",
        RadioGroup: "@kasitek-labs/design",
        Combobox: "@kasitek-labs/design",
        Select: "@kasitek-labs/design",
        Toast: "@kasitek-labs/design",
        ToastRegion: "@kasitek-labs/design",
        Skeleton: "@kasitek-labs/design",
        Spinner: "@kasitek-labs/design",
        Progress: "@kasitek-labs/design",
        EmptyState: "@kasitek-labs/design",
        ErrorState: "@kasitek-labs/design",
        PermissionDenied: "@kasitek-labs/design",
        Tabs: "@kasitek-labs/design",
        Breadcrumbs: "@kasitek-labs/design",
        Pagination: "@kasitek-labs/design",
        Popover: "@kasitek-labs/design",
        DropdownMenu: "@kasitek-labs/design",
        Tooltip: "@kasitek-labs/design",
        Drawer: "@kasitek-labs/design",
        ConfirmationDialog: "@kasitek-labs/design",
        CommandPalette: "@kasitek-labs/design",
        Calendar: "@kasitek-labs/design",
        DatePicker: "@kasitek-labs/design",
        DateRangePicker: "@kasitek-labs/design",
        DataTable: "@kasitek-labs/design/table",
        ChatComposer: "@kasitek-labs/design/chat",
        ConversationComposer: "@kasitek-labs/design/chat",
        ModelPicker: "@kasitek-labs/design/chat",
        ContextPicker: "@kasitek-labs/design/chat",
        AttachmentChip: "@kasitek-labs/design/chat",
        AttachmentList: "@kasitek-labs/design/chat",
        VoiceInput: "@kasitek-labs/design/chat",
        MessageBubble: "@kasitek-labs/design/chat",
        ToolCall: "@kasitek-labs/design/chat",
        ToolApproval: "@kasitek-labs/design/chat",
        Conversation: "@kasitek-labs/design/chat",
        Markdown: "@kasitek-labs/design/editor",
        CodeBlock: "@kasitek-labs/design/editor",
        Editor: "@kasitek-labs/design/editor",
        SplitPane: "@kasitek-labs/design/editor",
        FileUpload: "@kasitek-labs/design/editor",
        AppShell: "@kasitek-labs/design/shell",
        Sidebar: "@kasitek-labs/design/shell",
        WorkspaceSwitcher: "@kasitek-labs/design/shell",
        ProductSwitcher: "@kasitek-labs/design/shell",
        ServerSwitcher: "@kasitek-labs/design/shell",
        AccountMenu: "@kasitek-labs/design/shell",
        SettingsLayout: "@kasitek-labs/design/shell",
        LineChart: "@kasitek-labs/design/charts",
        BarChart: "@kasitek-labs/design/charts",
        Sparkline: "@kasitek-labs/design/charts",
        Metric: "@kasitek-labs/design/charts",
        Timeline: "@kasitek-labs/design/charts",
        ActivityFeed: "@kasitek-labs/design/charts",
        ProductMark: "@kasitek-labs/design/brand",
        ProviderIcon: "@kasitek-labs/design/integrations",
        ToolIcon: "@kasitek-labs/design/integrations",
        Page: "@kasitek-labs/design",
        Container: "@kasitek-labs/design",
        Heading: "@kasitek-labs/design",
        PageHeader: "@kasitek-labs/design",
        Stack: "@kasitek-labs/design",
        Grid: "@kasitek-labs/design",
        Panel: "@kasitek-labs/design",
        Divider: "@kasitek-labs/design",
        ButtonGroup: "@kasitek-labs/design",
        SplitButton: "@kasitek-labs/design",
        Accordion: "@kasitek-labs/design",
        SegmentedControl: "@kasitek-labs/design",
        KeyboardShortcut: "@kasitek-labs/design",
      },
    },
  },
};

const RAW_COLOUR =
  /(?<![\w-])#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![\w-])|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\s*\(/i;
const CSS_COLOUR_PROP =
  /(?:^|[;{\s])(?:color|background(?:-color)?|border(?:-[a-z]+)?|outline(?:-color)?|fill|stroke|box-shadow|text-shadow|caret-color|accent-color|column-rule-color)\s*:\s*([^;{}]+)/gi;
const NAMED_COLOUR =
  /(?<![\w./-])(white|black|red|blue|green|yellow|orange|purple|pink|gray|grey|silver|maroon|navy|teal|olive|lime|aqua|fuchsia|brown|gold|coral|crimson|indigo|violet|magenta|cyan|beige|ivory|khaki|lavender|salmon|tan|turquoise|wheat)(?![\w./-])/i;
const CUSTOM_PROP = /(^|[;{\s])(--kt-[a-z0-9-]+)\s*:/i;
const DESIGN_SCOPE = /^@kasitek-labs\/design(?:\/|$)/;
const JS_COLOUR_CONTEXT =
  /\b(?:style|styles?|color|colour|background(?:Color)?|border[A-Za-z]*|border-[a-z-]+|outline(?:Color)?|fill|stroke|boxShadow|box-shadow|textShadow|text-shadow|shadow|accent|lightHex|darkHex|lightAccent|accentColor|gradient)\b|light-dark\(/i;
const JS_ASSIGNED_COLOUR =
  /(?:=|:)\s*["'`]\s*(?:#|rgba?\(|hsla?\(|hwb\(|oklch\(|oklab\(|lab\(|lch\(|color\()/i;

export function loadConfig(root, configPath) {
  const path = resolve(root, configPath ?? defaultConfigPath);
  let user = {};
  if (existsSync(path)) {
    try {
      user = JSON.parse(readFileSync(path, "utf8"));
    } catch (error) {
      throw new Error(`Invalid compliance config ${path}: ${error.message}`);
    }
  } else if (configPath) {
    throw new Error(`Compliance config not found: ${path}`);
  } else {
    throw new Error(
      `Compliance config not found: ${path}. Pass --config or run from the repository root.`,
    );
  }
  const rules = { ...DEFAULT_CONFIG.rules };
  for (const [rule, option] of Object.entries(user.rules ?? {})) {
    if (!RULES[rule]) {
      throw new Error(
        `Unknown rule "${rule}" in ${path}. Known rules: ${Object.keys(RULES).join(", ")}`,
      );
    }
    rules[rule] = {
      ...rules[rule],
      ...option,
      ...(option.patterns
        ? { patterns: [...(rules[rule].patterns ?? []), ...option.patterns] }
        : {}),
      ...(option.primitives
        ? {
            primitives: {
              ...(rules[rule].primitives ?? {}),
              ...option.primitives,
            },
          }
        : {}),
    };
  }
  return {
    ...DEFAULT_CONFIG,
    ...user,
    rules,
    configPath: path,
  };
}

function normalizeSnippet(line) {
  return line.trim().replace(/\s+/g, " ").slice(0, 220);
}

function makeViolation({ rule, file, line, column, snippet, message, hint }) {
  const normalized = normalizeSnippet(snippet);
  return {
    rule,
    file,
    line,
    column,
    snippet: normalized,
    message,
    hint,
    fingerprint: sha256(`${rule}\0${file}\0${normalized}`).slice(0, 16),
  };
}

function stripCssComments(text) {
  let out = "";
  let i = 0;
  let inComment = false;
  while (i < text.length) {
    const char = text[i];
    const next = text[i + 1];
    if (inComment) {
      if (char === "*" && next === "/") {
        inComment = false;
        out += "  ";
        i += 2;
      } else {
        out += char === "\n" ? "\n" : " ";
        i++;
      }
    } else if (char === "/" && next === "*") {
      inComment = true;
      out += "  ";
      i += 2;
    } else {
      out += char;
      i++;
    }
  }
  return out;
}

function cssPreludes(text) {
  const result = [];
  let i = 0;
  let line = 1;
  let prelude = "";
  let preludeLine = 1;
  let started = false;
  let quote = null;
  let inComment = false;
  while (i < text.length) {
    const char = text[i];
    const next = text[i + 1];
    if (inComment) {
      if (char === "*" && next === "/") {
        inComment = false;
        i += 2;
      } else {
        if (char === "\n") line++;
        i++;
      }
      continue;
    }
    if (quote) {
      if (char === "\\") {
        i += 2;
        continue;
      }
      if (char === quote) quote = null;
      if (char === "\n") line++;
      i++;
      continue;
    }
    if (char === "/" && next === "*") {
      inComment = true;
      i += 2;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      if (!started) {
        started = true;
        preludeLine = line;
      }
      prelude += char;
      i++;
      continue;
    }
    if (char === "{") {
      const value = prelude.trim();
      if (value && !value.startsWith("@")) {
        result.push({
          selector: value.replace(/\s+/g, " "),
          line: preludeLine,
          column: Math.max(1, prelude.indexOf(value) + 1),
        });
      }
      prelude = "";
      started = false;
      i++;
      continue;
    }
    if (char === "}" || char === ";") {
      prelude = "";
      started = false;
      if (char === "\n") line++;
      i++;
      continue;
    }
    if (!/\s/.test(char) && !started) {
      started = true;
      preludeLine = line;
    }
    if (started) prelude += char;
    if (char === "\n") line++;
    i++;
  }
  return result;
}

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text[i] === "\n") line++;
  }
  return line;
}

function checkColours(file, content, isCss) {
  const violations = [];
  const lines = (isCss ? stripCssComments(content) : content).split("\n");
  const originalLines = content.split("\n");
  for (let index = 0; index < lines.length; index++) {
    const sourceLine = lines[index];
    if (!sourceLine.trim()) continue;
    const trimmed = sourceLine.trim();
    if (!isCss && (trimmed.startsWith("//") || trimmed.startsWith("*"))) {
      continue;
    }
    if (
      !isCss &&
      !JS_COLOUR_CONTEXT.test(sourceLine) &&
      !JS_ASSIGNED_COLOUR.test(sourceLine)
    ) {
      continue;
    }
    let match = RAW_COLOUR.exec(sourceLine);
    if (!match && isCss) {
      CSS_COLOUR_PROP.lastIndex = 0;
      let prop;
      while ((prop = CSS_COLOUR_PROP.exec(sourceLine))) {
        const value = prop[1];
        const named = NAMED_COLOUR.exec(value);
        if (named) {
          match = {
            0: named[0],
            index: prop.index + prop[0].length - value.length + named.index,
          };
          break;
        }
      }
    }
    if (!match) continue;
    const original = originalLines[index] ?? sourceLine;
    violations.push(
      makeViolation({
        rule: "no-raw-colour",
        file,
        line: index + 1,
        column: (match.index ?? 0) + 1,
        snippet: original,
        message: `Raw colour "${match[0]}" bypasses design tokens.`,
        hint: "Use a --kt-* token (for example var(--kt-surface)) or an accent from DesignProvider. Token definitions live in packages/design and are excluded from this check.",
      }),
    );
  }
  return violations;
}

function checkOverrides(file, content, isCss) {
  const violations = [];
  const originalLines = content.split("\n");
  if (isCss) {
    const stripped = stripCssComments(content);
    for (const rule of cssPreludes(stripped)) {
      const match = /\.kt-[A-Za-z0-9_-]+/.exec(rule.selector);
      if (!match) continue;
      const original = originalLines[rule.line - 1] ?? rule.selector;
      violations.push(
        makeViolation({
          rule: "no-unsupported-override",
          file,
          line: rule.line,
          column: rule.column + rule.selector.indexOf(match[0]),
          snippet: original,
          message: `Overrides library-owned selector "${match[0]}" in "${rule.selector}".`,
          hint: "Use public component props instead of targeting .kt-* internals. Wrap the component in your own class for layout. Required tokens (focus ring, status tones, text floor) cannot be overridden.",
        }),
      );
    }
  }
  const scan = (isCss ? stripCssComments(content) : content).split("\n");
  for (let index = 0; index < scan.length; index++) {
    const line = scan[index];
    if (!isCss && line.trim().startsWith("//")) continue;
    const match = CUSTOM_PROP.exec(line);
    if (!match) continue;
    violations.push(
      makeViolation({
        rule: "no-unsupported-override",
        file,
        line: index + 1,
        column: line.indexOf(match[2]) + 1,
        snippet: originalLines[index] ?? line,
        message: `Redefines library token "${match[2]}" from consumer code.`,
        hint: "Choose mode, accent, density and sizes through DesignProvider (or a documented tenantBrand accent). Do not assign --kt-* tokens in consumer CSS or inline styles.",
      }),
    );
  }
  return violations;
}

function bindingNames(node) {
  const clause = node.importClause;
  if (!clause) return [];
  const names = [];
  if (clause.name) names.push(clause.name.text);
  if (clause.namedBindings) {
    if (ts.isNamedImports(clause.namedBindings)) {
      for (const element of clause.namedBindings.elements) {
        names.push((element.propertyName ?? element.name).text);
      }
    } else if (ts.isNamespaceImport(clause.namedBindings)) {
      names.push(clause.namedBindings.name.text);
    }
  }
  return names;
}

function checkImportsAndPrimitives(file, content, config) {
  if (![".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"].includes(extFrom(file))) {
    return [];
  }
  const kind = file.endsWith(".tsx")
    ? ts.ScriptKind.TSX
    : file.endsWith(".jsx")
      ? ts.ScriptKind.JSX
      : file.endsWith(".ts")
        ? ts.ScriptKind.TS
        : ts.ScriptKind.JS;
  let sourceFile;
  try {
    sourceFile = ts.createSourceFile(
      file,
      content,
      ts.ScriptTarget.Latest,
      true,
      kind,
    );
  } catch {
    return [];
  }
  const violations = [];
  const deprecated = config.rules["no-deprecated-import"];
  const duplicate = config.rules["no-duplicate-primitive"];
  const primitives = duplicate?.primitives ?? {};
  const lines = content.split("\n");

  function location(node) {
    const pos = sourceFile.getLineAndCharacterOfPosition(
      node.getStart(sourceFile),
    );
    return { line: pos.line + 1, column: pos.character + 1 };
  }

  function checkSpecifier(spec, node) {
    const { line, column } = location(node);
    const snippet = lines[line - 1] ?? spec;
    for (const pattern of deprecated?.patterns ?? []) {
      if (matchesGlob(spec, pattern.module)) {
        violations.push(
          makeViolation({
            rule: "no-deprecated-import",
            file,
            line,
            column,
            snippet,
            message: `Deprecated import "${spec}".`,
            hint: `Use ${pattern.replacement}.${pattern.reason ? ` ${pattern.reason}` : ""}`,
          }),
        );
        break;
      }
    }
  }

  function checkLocalName(name, node, kindOfName) {
    if (!Object.hasOwn(primitives, name)) return;
    const { line, column } = location(node);
    violations.push(
      makeViolation({
        rule: "no-duplicate-primitive",
        file,
        line,
        column,
        snippet: lines[line - 1] ?? name,
        message: `Duplicate primitive "${name}" (${kindOfName}).`,
        hint: `Use ${primitives[name]} instead. If a capability is missing, propose it in Kasitek-Labs/design rather than maintaining a local copy.`,
      }),
    );
  }

  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement)) {
      const specifier = statement.moduleSpecifier;
      if (!ts.isStringLiteral(specifier)) continue;
      checkSpecifier(specifier.text, statement);
      if (DESIGN_SCOPE.test(specifier.text)) continue;
      for (const name of bindingNames(statement)) {
        checkLocalName(name, statement, `import from "${specifier.text}"`);
      }
    } else if (ts.isExportDeclaration(statement) && statement.moduleSpecifier) {
      if (ts.isStringLiteral(statement.moduleSpecifier)) {
        checkSpecifier(statement.moduleSpecifier.text, statement);
      }
    } else if (ts.isFunctionDeclaration(statement) && statement.name) {
      checkLocalName(statement.name.text, statement, "local declaration");
    } else if (ts.isClassDeclaration(statement) && statement.name) {
      checkLocalName(statement.name.text, statement, "local declaration");
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) {
          checkLocalName(
            declaration.name.text,
            declaration,
            "local declaration",
          );
        }
      }
    }
  }
  return violations;
}

export function collectViolations({ root, config }) {
  const files = walkFiles({
    root,
    roots: config.roots,
    exclude: config.exclude,
    extensions: config.extensions,
  });
  const violations = [];
  for (const file of files) {
    const content = readFileSync(resolve(root, file), "utf8");
    const isCss = extFrom(file) === ".css";
    violations.push(...checkColours(file, content, isCss));
    violations.push(...checkOverrides(file, content, isCss));
    violations.push(...checkImportsAndPrimitives(file, content, config));
  }
  violations.sort(
    (a, b) =>
      a.file.localeCompare(b.file) ||
      a.line - b.line ||
      a.column - b.column ||
      a.rule.localeCompare(b.rule),
  );
  return { files, violations };
}

function resolveFromRoot(root, value, fallback) {
  const chosen = value ?? fallback;
  if (!chosen) return null;
  return resolve(root, chosen);
}

function validateExceptionEntry(entry, index, today) {
  const errors = [];
  const label = entry?.id
    ? `exception "${entry.id}"`
    : `exception #${index + 1}`;
  if (!entry || typeof entry !== "object") {
    return [`${label} must be an object.`];
  }
  if (!entry.id || typeof entry.id !== "string") {
    errors.push(`${label} is missing a string "id".`);
  }
  if (!entry.rule || typeof entry.rule !== "string") {
    errors.push(`${label} is missing a "rule".`);
  } else if (!RULES[entry.rule]) {
    errors.push(
      `${label} references unknown rule "${entry.rule}". Known rules: ${Object.keys(RULES).join(", ")}`,
    );
  }
  if (!Array.isArray(entry.paths) || entry.paths.length === 0) {
    errors.push(`${label} must list at least one glob in "paths".`);
  } else if (
    entry.paths.some((path) => typeof path !== "string" || !path.trim())
  ) {
    errors.push(`${label} has an empty or non-string path glob.`);
  }
  if (!entry.owner || typeof entry.owner !== "string" || !entry.owner.trim()) {
    errors.push(`${label} must name an "owner".`);
  }
  if (
    !entry.reason ||
    typeof entry.reason !== "string" ||
    !entry.reason.trim()
  ) {
    errors.push(`${label} must include a "reason".`);
  }
  if (!entry.expires || typeof entry.expires !== "string") {
    errors.push(`${label} must include an "expires" date (YYYY-MM-DD).`);
  } else if (!parseIsoDate(entry.expires)) {
    errors.push(
      `${label} has an invalid expires date "${entry.expires}" (expected YYYY-MM-DD).`,
    );
  } else if (entry.expires < today) {
    errors.push(
      `${label} expired on ${entry.expires} (today ${today}); owner: ${entry.owner || "unknown"}. Remove, renew after review, or fix the violation.`,
    );
  }
  return errors;
}

function loadExceptions({ root, path, today, explicit }) {
  const configErrors = [];
  const warnings = [];
  const exceptions = [];
  if (!path || !existsSync(path)) {
    if (explicit) configErrors.push(`Exceptions file not found: ${path}`);
    return { exceptions, configErrors, warnings };
  }
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    configErrors.push(`Invalid exceptions JSON (${path}): ${error.message}`);
    return { exceptions, configErrors, warnings };
  }
  if (!parsed || !Array.isArray(parsed.exceptions)) {
    configErrors.push(
      `Exceptions file ${path} must contain an "exceptions" array.`,
    );
    return { exceptions, configErrors, warnings };
  }
  const seen = new Set();
  parsed.exceptions.forEach((entry, index) => {
    const errors = validateExceptionEntry(entry, index, today);
    if (entry?.id && seen.has(entry.id)) {
      errors.push(`Duplicate exception id "${entry.id}".`);
    }
    if (entry?.id) seen.add(entry.id);
    configErrors.push(...errors);
    if (errors.length === 0) exceptions.push({ ...entry, _index: index });
  });
  return { exceptions, configErrors, warnings };
}

function loadBaseline({ root, path, today, explicit, noBaseline }) {
  const configErrors = [];
  if (noBaseline || !path) return { baseline: null, configErrors };
  if (!existsSync(path)) {
    if (explicit) configErrors.push(`Baseline file not found: ${path}`);
    return { baseline: null, configErrors };
  }
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    configErrors.push(`Invalid baseline JSON (${path}): ${error.message}`);
    return { baseline: null, configErrors };
  }
  if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.entries)) {
    configErrors.push(
      `Baseline file ${path} must have "schemaVersion": 1 and an "entries" array.`,
    );
    return { baseline: null, configErrors };
  }
  if (parsed.reviewBy && !parseIsoDate(parsed.reviewBy)) {
    configErrors.push(
      `Baseline ${path} has invalid reviewBy "${parsed.reviewBy}".`,
    );
    return { baseline: null, configErrors };
  }
  if (parsed.reviewBy && parsed.reviewBy < today) {
    configErrors.push(
      `Baseline review expired on ${parsed.reviewBy} (today ${today}). Review the tracked debt and refresh the baseline or move items to expiring exceptions. Owner: ${parsed.owner || "unassigned"}.`,
    );
    return { baseline: null, configErrors };
  }
  return {
    baseline: {
      path,
      owner: parsed.owner ?? "unassigned",
      reviewBy: parsed.reviewBy ?? null,
      entries: parsed.entries,
    },
    configErrors,
  };
}

function applyExceptions(violations, exceptions) {
  const suppressed = new Set();
  const useCount = new Map();
  const matched = new Map(exceptions.map((entry) => [entry.id, 0]));
  for (let index = 0; index < violations.length; index++) {
    const violation = violations[index];
    for (const entry of exceptions) {
      if (entry.rule !== violation.rule) continue;
      if (!entry.paths.some((glob) => matchesGlob(violation.file, glob)))
        continue;
      suppressed.add(index);
      useCount.set(entry.id, (useCount.get(entry.id) ?? 0) + 1);
      matched.set(entry.id, matched.get(entry.id) + 1);
      break;
    }
  }
  return {
    suppressed,
    useCount,
    stale: exceptions.filter((entry) => matched.get(entry.id) === 0),
  };
}

function applyBaseline(violations, exceptionSuppressed, baseline) {
  const suppressed = new Set();
  if (!baseline) return suppressed;
  const allowance = new Map();
  for (const entry of baseline.entries) {
    if (
      !entry ||
      typeof entry.rule !== "string" ||
      typeof entry.file !== "string" ||
      typeof entry.fingerprint !== "string"
    ) {
      continue;
    }
    const count =
      Number.isInteger(entry.count) && entry.count > 0 ? entry.count : 1;
    allowance.set(
      `${entry.rule}\0${entry.file}\0${entry.fingerprint}`,
      (allowance.get(`${entry.rule}\0${entry.file}\0${entry.fingerprint}`) ??
        0) + count,
    );
  }
  const used = new Map();
  for (let index = 0; index < violations.length; index++) {
    if (exceptionSuppressed.has(index)) continue;
    const violation = violations[index];
    const key = `${violation.rule}\0${violation.file}\0${violation.fingerprint}`;
    const limit = allowance.get(key) ?? 0;
    const taken = used.get(key) ?? 0;
    if (taken < limit) {
      used.set(key, taken + 1);
      suppressed.add(index);
    }
  }
  return suppressed;
}

export function evaluate({
  root,
  configPath,
  baselinePath,
  exceptionsPath,
  today,
  noBaseline = false,
  noExceptions = false,
  paths,
}) {
  const config = loadConfig(root, configPath);
  if (paths?.length) config.roots = paths;
  const date = todayIso(today);
  const { files, violations } = collectViolations({ root, config });
  const exceptionFile = noExceptions
    ? null
    : resolveFromRoot(root, exceptionsPath, config.exceptions);
  const exceptionResult = loadExceptions({
    root,
    path: exceptionFile,
    today: date,
    explicit: Boolean(exceptionsPath),
  });
  const exceptionResult2 = noExceptions
    ? { exceptions: [], configErrors: [], warnings: [] }
    : exceptionResult;
  const exceptionOutcome = applyExceptions(
    violations,
    exceptionResult2.exceptions,
  );
  const baselineFile = noBaseline
    ? null
    : resolveFromRoot(root, baselinePath, config.baseline);
  const baselineResult = loadBaseline({
    root,
    path: baselineFile,
    today: date,
    explicit: Boolean(baselinePath),
    noBaseline,
  });
  const baselineSuppressed = applyBaseline(
    violations,
    exceptionOutcome.suppressed,
    baselineResult.baseline,
  );
  const remaining = [];
  for (let index = 0; index < violations.length; index++) {
    if (
      exceptionOutcome.suppressed.has(index) ||
      baselineSuppressed.has(index)
    ) {
      continue;
    }
    remaining.push(violations[index]);
  }
  const warnings = [...exceptionResult2.warnings];
  for (const entry of exceptionOutcome.stale) {
    warnings.push(
      `Exception "${entry.id}" (${entry.owner}) matched no violations in scope; remove it or update its paths/rule.`,
    );
  }
  return {
    root,
    config,
    today: date,
    filesScanned: files.length,
    violations,
    exceptions: exceptionResult2.exceptions,
    baseline: baselineResult.baseline,
    remaining,
    exceptionSuppressedCount: exceptionOutcome.suppressed.size,
    baselineSuppressedCount: baselineSuppressed.size,
    configErrors: [
      ...exceptionResult2.configErrors,
      ...baselineResult.configErrors,
    ],
    warnings,
  };
}

export function writeBaseline({
  root,
  configPath,
  exceptionsPath,
  baselinePath,
  today,
  owner,
  reviewBy,
}) {
  const result = evaluate({
    root,
    configPath,
    exceptionsPath,
    today,
    noBaseline: true,
    baselinePath,
  });
  const target = resolveFromRoot(root, baselinePath, result.config.baseline);
  if (!target) throw new Error("No baseline output path configured.");
  if (!reviewBy || !parseIsoDate(reviewBy)) {
    throw new Error("--write-baseline requires --review-by YYYY-MM-DD.");
  }
  const counts = new Map();
  for (const violation of result.remaining) {
    const key = `${violation.rule}\0${violation.file}\0${violation.fingerprint}`;
    const current = counts.get(key);
    if (current) current.count++;
    else
      counts.set(key, {
        rule: violation.rule,
        file: violation.file,
        fingerprint: violation.fingerprint,
        count: 1,
        sample: violation.snippet.slice(0, 140),
      });
  }
  const entries = [...counts.values()].sort(
    (a, b) =>
      a.file.localeCompare(b.file) ||
      a.rule.localeCompare(b.rule) ||
      a.fingerprint.localeCompare(b.fingerprint),
  );
  const output = {
    schemaVersion: 1,
    capturedAt: result.today,
    owner: owner || "KasiTek Design maintainers",
    reviewBy,
    note: "Legacy design-system debt tracked separately from expiring exceptions. Update only after review; see docs/quality/compliance.md.",
    entries,
  };
  writeFileSync(target, JSON.stringify(output, null, 2) + "\n");
  return { target, count: entries.length, violations: result.remaining.length };
}

function parseArgs(argv) {
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--json") options.json = true;
    else if (arg === "--no-baseline") options.noBaseline = true;
    else if (arg === "--no-exceptions") options.noExceptions = true;
    else if (arg === "--write-baseline") options.writeBaseline = true;
    else if (arg === "--quiet") options.quiet = true;
    else if (arg.startsWith("--")) {
      const value = argv[++i];
      if (value === undefined) throw new Error(`${arg} requires a value`);
      if (arg === "--root") options.root = value;
      else if (arg === "--config") options.configPath = value;
      else if (arg === "--baseline") options.baselinePath = value;
      else if (arg === "--exceptions") options.exceptionsPath = value;
      else if (arg === "--today") options.today = value;
      else if (arg === "--path") {
        options.paths ??= [];
        options.paths.push(value);
      } else if (arg === "--owner") options.owner = value;
      else if (arg === "--review-by") options.reviewBy = value;
      else throw new Error(`Unknown option ${arg}`);
    } else {
      throw new Error(`Unexpected argument "${arg}"`);
    }
  }
  return options;
}

function printHelp() {
  console.log(`Usage: node scripts/quality/check-design.mjs [options]

Checks consumer code for design-system deviations with actionable file/line diagnostics.

Options:
  --root <dir>            Project root (default: current directory)
  --config <file>         Compliance config (default: scripts/quality/compliance.config.json)
  --path <dir>            Scan a path instead of config roots (repeatable)
  --baseline <file>       Baseline JSON (default from config)
  --exceptions <file>     Exceptions JSON (default from config)
  --today <YYYY-MM-DD>    Date used for exception/baseline expiry (tests/CI fixtures)
  --no-baseline           Report baseline debt as new violations
  --no-exceptions         Ignore exceptions and report their matches
  --json                  Print machine-readable JSON
  --write-baseline        Refresh the baseline after review (requires --owner and --review-by)
  --owner <name>          Owner recorded in a refreshed baseline
  --review-by <date>      Next review date for a refreshed baseline
  --quiet                 Only print the summary and errors
  --help                  Show this help

Rules: ${Object.keys(RULES).join(", ")}
Docs:  docs/quality/compliance.md`);
}

function printDiagnostic(diagnostic, useColour) {
  const paint = colors(useColour);
  const location = `${diagnostic.file}:${diagnostic.line}:${diagnostic.column}`;
  console.log(
    `${paint.bold(location)}  ${paint.red("error")}  ${paint.blue(diagnostic.rule)}`,
  );
  console.log(`  ${diagnostic.message}`);
  console.log(`  ${paint.dim(`> ${diagnostic.snippet}`)}`);
  console.log(`  ${paint.dim("Fix:")} ${diagnostic.hint}`);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }
  const root = resolve(options.root ?? process.cwd());
  if (options.writeBaseline) {
    const written = writeBaseline({
      root,
      configPath: options.configPath,
      exceptionsPath: options.exceptionsPath,
      baselinePath: options.baselinePath,
      today: options.today,
      owner: options.owner,
      reviewBy: options.reviewBy,
    });
    console.log(
      `Wrote baseline ${relative(process.cwd(), written.target) || written.target}: ${written.count} legacy entries (${written.violations} violations).`,
    );
    return;
  }
  let result;
  try {
    result = evaluate({
      root,
      configPath: options.configPath,
      baselinePath: options.baselinePath,
      exceptionsPath: options.exceptionsPath,
      today: options.today,
      noBaseline: options.noBaseline,
      noExceptions: options.noExceptions,
      paths: options.paths,
    });
  } catch (error) {
    console.error(`Design compliance check failed to start: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  const useColour =
    !options.json &&
    !options.quiet &&
    process.stdout.isTTY &&
    !process.env.NO_COLOR;
  const paint = colors(useColour);
  if (options.json) {
    console.log(
      JSON.stringify(
        {
          schemaVersion: 1,
          today: result.today,
          roots: result.config.roots,
          filesScanned: result.filesScanned,
          summary: {
            violations: result.violations.length,
            newViolations: result.remaining.length,
            suppressedByExceptions: result.exceptionSuppressedCount,
            suppressedByBaseline: result.baselineSuppressedCount,
            configErrors: result.configErrors.length,
            warnings: result.warnings.length,
          },
          configErrors: result.configErrors,
          warnings: result.warnings,
          diagnostics: result.remaining,
        },
        null,
        2,
      ),
    );
  } else {
    if (!options.quiet) {
      console.log(
        `KasiTek design compliance — scanned ${result.filesScanned} file(s): ${result.config.roots.join(", ")}`,
      );
    }
    if (result.configErrors.length) {
      console.log(
        `\n${paint.red("Configuration errors")} (${result.configErrors.length})`,
      );
      for (const error of result.configErrors) console.log(`  - ${error}`);
    }
    if (!options.quiet && result.remaining.length) {
      console.log(
        `\n${paint.red("New violations")} (${result.remaining.length}) — fix these or add a scoped, expiring exception:`,
      );
      for (const diagnostic of result.remaining) {
        printDiagnostic(diagnostic, useColour);
        const docs = result.config.docs
          ? `${result.config.docs}#${diagnostic.rule}`
          : `docs/quality/compliance.md#${diagnostic.rule}`;
        console.log(`  ${paint.dim(`See ${docs}`)}`);
        console.log("");
      }
    }
    if (!options.quiet && result.warnings.length) {
      console.log(`${paint.yellow("Warnings")} (${result.warnings.length})`);
      for (const warning of result.warnings) console.log(`  - ${warning}`);
      console.log("");
    }
    const status =
      result.remaining.length === 0 && result.configErrors.length === 0
        ? paint.green("PASS")
        : paint.red("FAIL");
    console.log(
      `${status}  ${result.violations.length} violation(s): ${result.remaining.length} new, ${result.baselineSuppressedCount} baselined, ${result.exceptionSuppressedCount} excepted; ${result.filesScanned} file(s) scanned.`,
    );
    if (result.baseline?.reviewBy) {
      console.log(
        `Baseline ${result.baseline.path ? relative(root, result.baseline.path) : ""} owned by ${result.baseline.owner}; review by ${result.baseline.reviewBy}.`,
      );
    }
  }
  if (result.remaining.length > 0 || result.configErrors.length > 0) {
    process.exitCode = 1;
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error) => {
    console.error(error.stack || error.message);
    process.exit(1);
  });
}
