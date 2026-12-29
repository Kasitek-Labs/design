// Focused unit & CSS-isolation checks for Phase 1 chat seam primitives.
// Run after `npm run build -w @kasitek/design`.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { DesignProvider } from "../packages/design/dist/index.js";
import {
  ConversationComposer,
  ConversationDivider,
  ConversationLayout,
  ExecutionActivity,
  ExecutionTrace,
  MessageBubble,
  ModelPicker,
  ToolApproval,
} from "../packages/design/dist/chat.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkgDir = join(root, "packages/design");
const checks = [];

function check(label, fn) {
  fn();
  checks.push(label);
  console.log("  ok", label);
}

function inProvider(child, props = {}) {
  return render(
    h(DesignProvider, { mode: "light", accent: "nexus", floatingMode: "fixed", ...props }, child),
  );
}

check("dist/styles.css selectors are strictly scoped to .kt-*", () => {
  let css = readFileSync(join(pkgDir, "dist/styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  css = css.replace(/@font-face\s*\{[^}]*\}/g, "");
  css = css.replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^}]*\})*[^{}]*\}/g, "");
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
  assert(selectors.length > 40, `expected >40 selectors, found ${selectors.length}`);
  const leaks = selectors.filter((selector) => !selector.split(/\s+/)[0].includes(".kt-"));
  assert.deepEqual(leaks, [], "every library selector must be scoped to .kt-*");
});

check("DesignProvider accepts floatingMode='fixed' without leaking DOM attributes", () => {
  const html = inProvider(h("span", null, "ok"));
  assert.match(html, /class="kt-design /);
  assert.doesNotMatch(html, /floatingMode=|portalContainer=/);
});

check("ConversationLayout supports header, leading, loading, and ConversationDivider", () => {
  const loadingHtml = inProvider(
    h(ConversationLayout, {
      label: "Chat",
      header: h("div", { className: "hdr" }, "Header bar"),
      loading: true,
      loadingContent: h("span", null, "Fetching history…"),
    }),
  );
  assert.match(loadingHtml, /kt-conv-layout-header/);
  assert.match(loadingHtml, /Header bar/);
  assert.match(loadingHtml, /data-loading="true"/);
  assert.match(loadingHtml, /Fetching history…/);

  const activeHtml = inProvider(
    h(
      ConversationLayout,
      {
        label: "Chat",
        resetKey: "thread-2",
        leading: h("button", { type: "button" }, "Load older"),
      },
      h(ConversationDivider, null, "Updated to Live v2"),
    ),
  );
  assert.match(activeHtml, /kt-conv-layout-leading/);
  assert.match(activeHtml, /Load older/);
  assert.match(activeHtml, /role="separator"/);
  assert.match(activeHtml, /Updated to Live v2/);
});

check("ConversationComposer renders maxLength, readOnlyModelLabel, leadingTools, and trailingTools", () => {
  const html = inProvider(
    h(ConversationComposer, {
      value: "hi",
      onChange: () => {},
      onSend: () => {},
      maxLength: 500,
      readOnlyModelLabel: "Pinned model",
      leadingTools: h("button", { type: "button" }, "Lead"),
      trailingTools: h("button", { type: "button" }, "Trail"),
    }),
  );
  assert.match(html, /maxLength="500"/);
  assert.match(html, /data-readonly="true"/);
  assert.match(html, /Pinned model/);
  assert.match(html, /kt-chat-tools-leading/);
  assert.match(html, /kt-chat-tools-trailing/);
});

check("ModelPicker preserves the actual model label when its page is not loaded", () => {
  const html = render(
    h(DesignProvider, {}, h(ModelPicker, {
      models: [{ id: "other", name: "Other model", provider: "openai" }],
      value: "selected-on-another-page",
      triggerLabel: "Selected model",
      onChange() {},
    })),
  );
  assert.match(html, /Selected model/);
  assert.doesNotMatch(html, /Other model/);
});

check("ModelPicker uses the supplied connection provider before model pages load", () => {
  const props = {
    models: [], value: "unloaded", triggerLabel: "deepseek/model",
    triggerProvider: "openrouter", triggerProviderName: "OpenRouter",
    onChange() {},
  };
  for (const readOnly of [false, true]) {
    const html = inProvider(h(ModelPicker, { ...props, readOnly }));
    const loaded = inProvider(h(ModelPicker, {
      ...props, readOnly, value: "loaded",
      models: [{ id: "loaded", name: "deepseek/model", provider: "openrouter" }],
    }));
    const icon = (markup) => markup.match(/<span class="kt-provider-ic"[\s\S]*?<\/span>/)?.[0];
    assert.ok(icon(html));
    assert.equal(icon(html), icon(loaded), "unloaded selections keep the real provider icon");
  }
  const unknown = inProvider(h(ModelPicker, {
    models: [], value: "unloaded", triggerLabel: "Unknown model", onChange() {},
  }));
  assert.doesNotMatch(unknown, /kt-provider-ic/);
});

check("ModelPicker supports triggerLabel, readOnly, readOnlyLabel, and saving", () => {
  const lazy = inProvider(
    h(ModelPicker, {
      models: [],
      value: "",
      onChange: () => {},
      triggerLabel: "gpt-4.1-mini",
    }),
  );
  assert.match(lazy, /gpt-4\.1-mini/);
  assert.match(lazy, /aria-label="Model: gpt-4\.1-mini"/);

  const readOnly = inProvider(
    h(ModelPicker, {
      models: [],
      value: "",
      onChange: () => {},
      readOnly: true,
      readOnlyLabel: "Locked Live model",
    }),
  );
  assert.match(readOnly, /data-readonly="true"/);
  assert.match(readOnly, /Locked Live model/);
  assert.doesNotMatch(readOnly, /<button/);

  const saving = inProvider(
    h(ModelPicker, {
      models: [{ id: "m1", name: "Model One", provider: "openai" }],
      value: "m1",
      onChange: () => {},
      saving: true,
    }),
  );
  assert.match(saving, /data-saving="true"/);
  assert.match(saving, /aria-busy="true"/);
  assert.match(saving, /disabled=""/);
});

check("ToolApproval supports expired status, meta, and readOnlyReason", () => {
  const pendingReadOnly = inProvider(
    h(ToolApproval, {
      title: "Delete record",
      meta: "Expires in 42s",
      readOnlyReason: "Only the run owner can decide this request.",
      onApprove: () => {},
      onDeny: () => {},
    }),
  );
  assert.match(pendingReadOnly, /Expires in 42s/);
  assert.match(pendingReadOnly, /Only the run owner can decide this request\./);
  assert.doesNotMatch(pendingReadOnly, /<button/);

  const expired = inProvider(
    h(ToolApproval, {
      title: "Delete record",
      status: "expired",
      expiredText: "Expired",
    }),
  );
  assert.match(expired, /data-status="expired"/);
  assert.match(expired, /Expired/);
  assert.doesNotMatch(expired, /<button/);
});

check("ExecutionActivity controls summary group, shows denied errors, and never leaks payloads", () => {
  const closed = inProvider(
    h(ExecutionActivity, {
      steps: [],
      open: false,
      onOpenChange: () => {},
      completedSummary: () => "Completed · 4 steps",
      summaryContent: h("div", null, "SHOULD_NOT_SHOW_CLOSED"),
    }),
  );
  assert.match(closed, /aria-expanded="false"/);
  assert.match(closed, /Completed · 4 steps/);
  assert.doesNotMatch(closed, /SHOULD_NOT_SHOW_CLOSED/);

  const loading = inProvider(
    h(ExecutionActivity, {
      steps: [],
      open: true,
      loading: true,
      loadingText: "Loading run details…",
      completedSummary: () => "Activity",
    }),
  );
  assert.match(loading, /aria-expanded="true"/);
  assert.match(loading, /Loading run details…/);

  const withPayloads = inProvider(
    h(ExecutionActivity, {
      open: true,
      steps: [
        {
          id: "s1",
          name: "Denied delete",
          status: "denied",
          error: "Policy denied",
          input: "SECRET_INPUT",
          output: "SECRET_OUTPUT",
          details: "SECRET_DETAILS",
        },
      ],
      summaryContent: h("button", { type: "button" }, "Show earlier steps"),
      completedSummary: () => "Completed · 1 step",
    }),
  );
  assert.match(withPayloads, /Policy denied/);
  assert.match(withPayloads, /Show earlier steps/);
  assert.doesNotMatch(withPayloads, /SECRET_INPUT|SECRET_OUTPUT|SECRET_DETAILS/);
});

check("ExecutionTrace renders step.details inside expanded step", () => {
  const html = inProvider(
    h(ExecutionTrace, {
      steps: [
        {
          id: "step-1",
          name: "Step 1 · agent",
          status: "success",
          defaultOpen: true,
          details: h("div", { className: "custom-details" }, "Reasoning body"),
        },
      ],
    }),
  );
  assert.match(html, /kt-exec-step-details/);
  assert.match(html, /Reasoning body/);
});

check("ConversationLayout styles default MessageBubble chrome via .kt-conv-layout-messages", () => {
  const css = readFileSync(join(pkgDir, "dist/styles.css"), "utf8");
  assert(
    css.includes(".kt-conv-layout-messages .kt-msg.user .kt-msg-main"),
    "dist/styles.css must include .kt-conv-layout-messages .kt-msg.user .kt-msg-main",
  );
  const html = inProvider(
    h(
      ConversationLayout,
      { label: "Chat" },
      h(MessageBubble, { role: "user" }, "Hello"),
    ),
  );
  assert.match(html, /class="kt-conv-layout-messages"/);
  assert.match(html, /<span class="kt-msg-avatar" data-default="true"/);
  assert.match(html, /<div class="kt-msg-top"><b data-default="true">/);
});

check("ExecutionActivity renders thinking without heading and supports pinErrors", () => {
  const liveThinking = inProvider(
    h(ExecutionActivity, {
      steps: [],
      live: true,
      thinking: "Checking the schema first.",
    }),
  );
  assert.match(liveThinking, /class="kt-activity-thinking kt-activity-thinking-live">Checking the schema first\.<\/div>/);
  assert.doesNotMatch(liveThinking, /No activity yet\.|Thought:|Thinking:|<details/);

  const doneThinking = inProvider(
    h(ExecutionActivity, {
      steps: [],
      open: true,
      thinking: "Reviewed the schema.",
    }),
  );
  assert.match(doneThinking, /<details[^>]*>[\s\S]*class="kt-activity-thinking">Reviewed the schema\.<\/div>[\s\S]*<\/details>/);
  assert.doesNotMatch(doneThinking, /kt-activity-thinking-live|Thought:|Thinking:|No activity yet\./);

  const stepList = [
    { id: "ok", name: "Read file", status: "success" },
    { id: "err", name: "Run query", status: "error", error: "Timeout" },
    { id: "run", name: "Retry query", status: "running" },
  ];
  const pinned = inProvider(h(ExecutionActivity, { steps: stepList, open: true }));
  const pinnedParts = pinned.split("<details");
  assert.match(pinnedParts[0], /data-step-id="err"/);
  assert.match(pinnedParts[0], /data-step-id="run"/);
  assert.doesNotMatch(pinnedParts[1], /data-step-id="err"/);

  const unpinned = inProvider(
    h(ExecutionActivity, { steps: stepList, open: true, pinErrors: false }),
  );
  const unpinnedParts = unpinned.split("<details");
  assert.doesNotMatch(unpinnedParts[0], /data-step-id="err"/);
  assert.match(unpinnedParts[0], /data-step-id="run"/);
  assert.match(unpinnedParts[1], /class="kt-exec-steps kt-activity-completed"[\s\S]*data-step-id="err"/);
});

check("ExecutionActivity renders ordered groups inline while live and collapses them when finished", () => {
  const groups = [
    {
      id: "g1",
      text: "Inspecting the schema.",
      steps: [
        { id: "a1", name: "Read schema", status: "success", durationMs: 1200 },
        { id: "a2", name: "List tables", status: "success" },
      ],
    },
    {
      id: "g2",
      text: "Checking logs.",
      steps: [{ id: "a3", name: "Read schema", status: "running" }],
    },
    {
      id: "g3",
      steps: [
        { id: "a4", name: "Run query", status: "error", error: "Timeout" },
        { id: "a5", name: "Wait", status: "pending" },
      ],
    },
  ];
  const live = inProvider(
    h(ExecutionActivity, { steps: [], groups, live: true }),
  );
  assert.doesNotMatch(live, /<details|Thought:/);
  assert.match(live, /data-steps="5"/);
  assert.match(
    live,
    /<ol class="kt-exec-steps kt-activity-groups" aria-label="Activity groups"/,
  );
  assert.match(
    live,
    /class="kt-exec-steps kt-activity-group-steps" aria-label="Activity group 1 steps"/,
  );
  assert.equal((live.match(/class="kt-activity-group-text"/g) ?? []).length, 2);
  assert.equal((live.match(/>Read schema</g) ?? []).length, 2);
  assert.match(live, /data-status="running"/);
  assert.match(live, /class="kt-spinner"/);
  assert.match(live, /1\.2s/);
  const liveOrder = [
    "Inspecting the schema.",
    'data-step-id="a1"',
    'data-step-id="a2"',
    "Checking logs.",
    'data-step-id="a3"',
    'data-step-id="a4"',
    'data-step-id="a5"',
  ].map((token) => {
    const index = live.indexOf(token);
    assert.notEqual(index, -1, `missing ${token}`);
    return index;
  });
  assert.deepEqual(liveOrder, [...liveOrder].sort((a, b) => a - b));

  const finishedProps = {
    steps: [],
    groups,
    open: false,
    onOpenChange: () => {},
    approval: h("button", { type: "button" }, "Approve deploy"),
    completedSummary: (info) => `Completed · ${info.count} steps`,
  };
  const closed = inProvider(h(ExecutionActivity, finishedProps));
  assert.match(closed, /aria-expanded="false"/);
  assert.match(closed, /Completed · 2 steps/);
  assert.match(closed, /Approve deploy/);
  assert.doesNotMatch(closed, /Inspecting the schema\.|data-step-id="a1"/);

  const opened = inProvider(
    h(ExecutionActivity, { ...finishedProps, open: true }),
  );
  assert.match(opened, /aria-expanded="true"/);
  assert.match(opened, /Approve deploy/);
  const openOrder = [
    "Completed · 2 steps",
    "Inspecting the schema.",
    'data-step-id="a1"',
    'data-step-id="a2"',
    "Checking logs.",
    'data-step-id="a3"',
    'data-step-id="a4"',
    'data-step-id="a5"',
  ].map((token) => {
    const index = opened.indexOf(token);
    assert.notEqual(index, -1, `missing ${token}`);
    return index;
  });
  assert.deepEqual(openOrder, [...openOrder].sort((a, b) => a - b));
  assert.doesNotMatch(opened, /Thought:/);
});

console.log(`\n[chat-seam] ${checks.length} checks passed`);
