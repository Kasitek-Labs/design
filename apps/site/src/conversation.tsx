import { Markdown } from "@kasitek/design/editor";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  advance,
  retry,
  startTurn,
  type Scenario,
  type Turn,
} from "./chat-replay";
import { Badge, Button, Switch, Modal, NativeSelect } from "@kasitek/design";
import {
  ExecutionActivity,
  ConversationLayout,
  AttachmentList,
  ContextPicker,
  Conversation,
  ConversationComposer,
  MessageBubble,
  ModelPicker,
  PERMISSION_LABELS,
  PERMISSION_NOTES,
  ProviderIcon,
  ToolApproval,
  ToolCall,
  VoiceInput,
  type ApprovalStatus,
  type ChatAttachment,
  type ContextOption,
  type ConversationBranch,
  type ConversationMessage,
  type MessageFeedback,
  type ModelOption,
  type PermissionMode,
  type ToolGroup,
} from "@kasitek/design/chat";
import {
  CodeXml,
  FileText,
  FolderKanban,
  Layers,
  MessageSquare,
  Search,
  ShieldCheck,
  Table2,
  Terminal,
  UserPlus,
} from "@kasitek/design/icons";
import type { ComponentSpec } from "./components/DocParts";

const models: readonly ModelOption[] = [
  {
    id: "sonnet",
    name: "Claude Sonnet 4",
    provider: "anthropic",
    providerName: "Anthropic",
    meta: "Balanced · 200k",
    keywords: "claude sonnet anthropic",
  },
  {
    id: "opus",
    name: "Claude Opus 4.1",
    provider: "anthropic",
    providerName: "Anthropic",
    meta: "Deep · 200k",
    keywords: "claude opus anthropic",
  },
  {
    id: "gpt5",
    name: "GPT-5.1",
    provider: "openai",
    providerName: "OpenAI",
    meta: "Reasoning · 256k",
    keywords: "gpt openai reasoning",
  },
  {
    id: "gpt5mini",
    name: "GPT-5 mini",
    provider: "openai",
    providerName: "OpenAI",
    meta: "Fast · 128k",
    keywords: "gpt mini openai fast",
  },
  {
    id: "gemini",
    name: "Gemini 2.5 Pro",
    provider: "google",
    providerName: "Google",
    meta: "Multimodal · 1M",
    keywords: "gemini google multimodal",
  },
  {
    id: "llama",
    name: "Llama 4 Scout",
    provider: "meta",
    providerName: "Meta",
    meta: "Open weights · 128k",
    keywords: "llama meta open",
  },
  {
    id: "mistral",
    name: "Mistral Large",
    provider: "mistral",
    providerName: "Mistral",
    meta: "Fast · 128k",
    keywords: "mistral fast",
  },
  {
    id: "local",
    name: "Nexus Local 8B",
    provider: "local",
    providerName: "Local",
    meta: "On-device · 32k",
    keywords: "nexus local on-device offline",
  },
];

const providerLabels: Record<string, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
  meta: "Meta",
  mistral: "Mistral",
  local: "Local",
};

const contexts: readonly ContextOption[] = [
  {
    id: "brief",
    label: "Project brief",
    meta: "Nexus · Project",
    icon: <FileText aria-hidden />,
    keywords: "project brief overview",
  },
  {
    id: "tokens",
    label: "Design tokens",
    meta: "Foundations",
    icon: <Layers aria-hidden />,
    keywords: "tokens foundations colors",
  },
  {
    id: "release",
    label: "Release notes.md",
    meta: "File · 2.4 KB",
    icon: <FileText aria-hidden />,
    keywords: "release notes file markdown",
  },
  {
    id: "feedback",
    label: "Customer feedback",
    meta: "Research",
    icon: <MessageSquare aria-hidden />,
    keywords: "customer feedback research",
  },
  {
    id: "blockers",
    label: "Open blockers",
    meta: "Data table",
    icon: <Table2 aria-hidden />,
    keywords: "blockers table issues",
  },
  {
    id: "roster",
    label: "Team roster",
    meta: "6 people",
    icon: <UserPlus aria-hidden />,
    keywords: "team roster people members",
  },
];

const toolGroups: readonly ToolGroup[] = [
  {
    group: "Tools",
    items: [
      { key: "web", label: "Web search", icon: <Search aria-hidden /> },
      {
        key: "files",
        label: "File browser",
        icon: <FolderKanban aria-hidden />,
      },
      {
        key: "code",
        label: "Code interpreter",
        icon: <Terminal aria-hidden />,
      },
    ],
  },
  {
    group: "Integrations",
    items: [
      { key: "github", label: "GitHub", icon: <CodeXml aria-hidden /> },
      { key: "linear", label: "Linear", icon: <ShieldCheck aria-hidden /> },
      { key: "slack", label: "Slack", icon: <MessageSquare aria-hidden /> },
    ],
  },
];

function toolLabel(key: string) {
  for (const group of toolGroups) {
    for (const item of group.items) {
      if (item.key === key) return item.label;
    }
  }
  return key;
}

function previewImage() {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="100" viewBox="0 0 160 100"><rect width="160" height="100" fill="#eef7f4"/><rect x="18" y="18" width="124" height="64" rx="10" fill="#ffffff" stroke="#b9d9d1"/><circle cx="44" cy="50" r="12" fill="#47d5b2" opacity=".7"/><rect x="68" y="38" width="52" height="8" rx="4" fill="#c7d7d3"/><rect x="68" y="54" width="36" height="8" rx="4" fill="#dbe7e4"/></svg>';
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

const preloadAttachments: readonly ChatAttachment[] = [
  {
    id: "mock-image",
    name: "preview.png",
    size: 24800,
    kind: "image",
    previewUrl: previewImage(),
  },
  { id: "mock-doc", name: "release-notes.md", size: 2480, kind: "file" },
];

const assistantPlainText =
  "Two blockers remain before Nexus 1.4 ships: deploy/preview retried twice after the cache step. Billing flag is still off in staging. Check the preview project for a missing script tag.";

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/* Composer demos                                                             */
/* -------------------------------------------------------------------------- */

interface LogEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
  streaming?: boolean;
  stopped?: boolean;
}

function ChatLog({ entries }: { entries: readonly LogEntry[] }) {
  return (
    <div className="kt-chat-log" role="log" aria-label="Simulated replies">
      {entries.map((entry) => (
        <div className="kt-chat-log-row" data-role={entry.role} key={entry.id}>
          <span className="kt-chat-log-who">
            {entry.role === "assistant" ? "Nexus" : "You"}
          </span>
          <div className="kt-chat-log-bubble">
            <span>{entry.text}</span>
            {entry.role === "assistant" && entry.streaming ? (
              <span className="kt-chat-log-state">Streaming</span>
            ) : null}
            {entry.role === "assistant" && entry.stopped ? (
              <span className="kt-chat-log-state">Stopped</span>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

type ComposerMode = "standard" | "agent" | "minimal" | "inline";

function useComposerDemo(mode: ComposerMode) {
  const agent = mode === "agent";
  const [draft, setDraft] = useState("");
  const [log, setLog] = useState<LogEntry[]>([]);
  const [status, setStatus] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [disabled, setDisabledState] = useState(false);
  const [failNext, setFailNextState] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [model, setModel] = useState(agent ? "gpt5" : "sonnet");
  const [tools, setTools] = useState<string[]>(agent ? ["web", "files"] : []);
  const [permission, setPermission] = useState<PermissionMode>("ask");
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [attachments, setAttachments] = useState<ChatAttachment[]>(
    mode === "standard" ? [...preloadAttachments] : [],
  );
  const timer = useRef<number | null>(null);
  const voiceTimer = useRef<number | null>(null);
  const streamRef = useRef<{ id: string; reply: string; index: number } | null>(
    null,
  );
  const pending = useRef<string | null>(null);
  const seq = useRef(0);
  const attachSeq = useRef(0);

  useEffect(
    () => () => {
      if (timer.current) window.clearInterval(timer.current);
      if (voiceTimer.current) window.clearInterval(voiceTimer.current);
    },
    [],
  );

  function finishStream(stopped: boolean) {
    const current = streamRef.current;
    if (timer.current) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
    if (current) {
      setLog((prev) =>
        prev.map((entry) =>
          entry.id === current.id
            ? {
                ...entry,
                streaming: false,
                stopped,
                text: stopped && !entry.text ? "Stopped." : entry.text,
              }
            : entry,
        ),
      );
    }
    streamRef.current = null;
    setStreaming(false);
    setStatus(stopped ? "Reply stopped" : "Reply complete");
  }

  function dispatch(text: string) {
    setDraft("");
    const clean = text.replace(/\s+/g, " ").trim();
    const quote =
      clean.length > 42 ? clean.slice(0, 42).trimEnd() + "…" : clean;
    const reply = agent
      ? `Agent step complete (local mock) for “${quote}”. I can plan tools, but nothing ran on a server.`
      : `Local mock reply for “${quote}”. Nothing left this browser.`;
    const userId = `u-${++seq.current}`;
    const assistantId = `a-${++seq.current}`;
    setLog((prev) =>
      [
        ...prev,
        { id: userId, role: "user" as const, text },
        {
          id: assistantId,
          role: "assistant" as const,
          text: "",
          streaming: true,
        },
      ].slice(-8),
    );
    setStreaming(true);
    streamRef.current = { id: assistantId, reply, index: 0 };
    if (timer.current) window.clearInterval(timer.current);
    timer.current = window.setInterval(() => {
      const current = streamRef.current;
      if (!current) return;
      current.index = Math.min(current.reply.length, current.index + 4);
      const slice = current.reply.slice(0, current.index);
      setLog((prev) =>
        prev.map((entry) =>
          entry.id === current.id ? { ...entry, text: slice } : entry,
        ),
      );
      if (current.index >= current.reply.length) finishStream(false);
    }, 30);
    setStatus("Message sent");
  }

  function stop() {
    if (streamRef.current) finishStream(true);
  }

  function send(text: string) {
    if (disabled) return;
    setError(null);
    if (failNext) {
      pending.current = text;
      setError("Model request failed in preview.");
      setStatus("Message not sent. Retry available.");
      return;
    }
    dispatch(text);
  }

  function retry() {
    const text = draft.trim() || pending.current;
    if (!text || disabled) return;
    pending.current = null;
    setFailNextState(false);
    setError(null);
    dispatch(text);
  }

  function dismissError() {
    setError(null);
    pending.current = null;
    setStatus("Error dismissed");
  }

  function setFailNext(next: boolean) {
    setFailNextState(next);
    setStatus(next ? "Next send will fail" : "Next send will succeed");
  }

  function setDisabled(next: boolean) {
    setDisabledState(next);
    if (next) {
      if (streamRef.current) finishStream(true);
      if (voiceRecording) cancelVoice();
    }
    setStatus(next ? "Composer disabled" : "Composer enabled");
  }

  function startVoice() {
    if (disabled || voiceRecording) return;
    setVoiceRecording(true);
    setVoiceSeconds(0);
    if (voiceTimer.current) window.clearInterval(voiceTimer.current);
    voiceTimer.current = window.setInterval(
      () => setVoiceSeconds((seconds) => seconds + 1),
      1000,
    );
    setStatus("Simulated recording started. No microphone in use.");
  }

  function cancelVoice() {
    if (!voiceRecording) return;
    if (voiceTimer.current) {
      window.clearInterval(voiceTimer.current);
      voiceTimer.current = null;
    }
    setVoiceRecording(false);
    setVoiceSeconds(0);
    setStatus("Recording cancelled");
  }

  function insertVoice() {
    if (!voiceRecording) return;
    if (voiceTimer.current) {
      window.clearInterval(voiceTimer.current);
      voiceTimer.current = null;
    }
    setVoiceRecording(false);
    setVoiceSeconds(0);
    const transcript = "Summarize the open blockers for the Ripple release.";
    setDraft((prev) =>
      prev && !/\s$/.test(prev)
        ? `${prev} ${transcript}`
        : `${prev}${transcript}`,
    );
    setStatus("Transcript inserted");
  }

  function addFiles(files: File[]) {
    if (!files.length || disabled) return;
    const added: ChatAttachment[] = [];
    files.forEach((file) => {
      const id = `f-${++attachSeq.current}`;
      const isImage = (file.type || "").startsWith("image/");
      added.push({
        id,
        name: file.name || "Untitled",
        size: file.size || 0,
        kind: isImage ? "image" : "file",
        previewUrl: "",
      });
      if (isImage && typeof FileReader !== "undefined") {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result;
          if (typeof result !== "string") return;
          setAttachments((prev) =>
            prev.map((item) =>
              item.id === id ? { ...item, previewUrl: result } : item,
            ),
          );
        };
        reader.readAsDataURL(file);
      }
    });
    setAttachments((prev) => [...prev, ...added]);
    setStatus(
      `${added.length} attachment${added.length === 1 ? "" : "s"} added`,
    );
  }

  function removeAttachment(id: string) {
    const file = attachments.find((item) => item.id === id);
    setAttachments((prev) => prev.filter((item) => item.id !== id));
    if (file) setStatus(`${file.name} removed`);
  }

  function togglePermission(next: PermissionMode) {
    setPermission(next);
    setStatus(`Permissions: ${PERMISSION_LABELS[next]}`);
  }

  return {
    draft,
    setDraft,
    log,
    status,
    setStatus,
    streaming,
    disabled,
    setDisabled,
    failNext,
    setFailNext,
    error,
    model,
    setModel,
    tools,
    setTools,
    permission,
    togglePermission,
    voiceRecording,
    voiceSeconds,
    startVoice,
    cancelVoice,
    insertVoice,
    attachments,
    setAttachments,
    addFiles,
    removeAttachment,
    send,
    stop,
    retry,
    dismissError,
  };
}

function StandardComposerDemo() {
  const demo = useComposerDemo("standard");
  return (
    <div className="kt-chat-demo" data-demo="standard">
      <div className="kt-chat-demo-head">
        <span className="kt-chat-variant-label">Standard</span>
      </div>
      <ConversationComposer
        variant="standard"
        label="Standard message"
        placeholder="Message Nexus…"
        value={demo.draft}
        onChange={demo.setDraft}
        onSend={demo.send}
        onStop={demo.stop}
        streaming={demo.streaming}
        disabled={demo.disabled}
        models={models}
        model={demo.model}
        onModelChange={(id) => {
          demo.setModel(id);
          const name = models.find((item) => item.id === id)?.name ?? id;
          demo.setStatus(`${name} selected`);
        }}
        contexts={contexts}
        onContextSelect={(item) =>
          demo.setStatus(`${item.label} added as context`)
        }
        attachments={demo.attachments}
        onAttach={demo.addFiles}
        onRemoveAttachment={demo.removeAttachment}
        voice={{
          recording: demo.voiceRecording,
          seconds: demo.voiceSeconds,
          onStart: demo.startVoice,
          onCancel: demo.cancelVoice,
          onInsert: demo.insertVoice,
        }}
        error={demo.error ? { message: demo.error } : null}
        onRetry={demo.retry}
        onDismissError={demo.dismissError}
      />
      <ChatLog entries={demo.log} />
      <span className="kt-visually-hidden" role="status" aria-live="polite">
        {demo.status}
      </span>
      <div className="kt-chat-demo-foot">
        <Switch
          label="Disabled"
          checked={demo.disabled}
          onChange={(event) => demo.setDisabled(event.target.checked)}
        />
        <Switch
          label="Fail next"
          checked={demo.failNext}
          onChange={(event) => demo.setFailNext(event.target.checked)}
        />
      </div>
    </div>
  );
}

function AgentComposerDemo() {
  const demo = useComposerDemo("agent");
  return (
    <div className="kt-chat-demo" data-demo="agent">
      <div className="kt-chat-demo-head">
        <span className="kt-chat-variant-label">Agent</span>
      </div>
      <ConversationComposer
        variant="agent"
        label="Agent message"
        placeholder="Describe a task for the agent…"
        value={demo.draft}
        onChange={demo.setDraft}
        onSend={demo.send}
        onStop={demo.stop}
        streaming={demo.streaming}
        disabled={demo.disabled}
        models={models}
        model={demo.model}
        onModelChange={(id) => {
          demo.setModel(id);
          const name = models.find((item) => item.id === id)?.name ?? id;
          demo.setStatus(`${name} selected`);
        }}
        contexts={contexts}
        onContextSelect={(item) =>
          demo.setStatus(`${item.label} added as context`)
        }
        attachments={demo.attachments}
        onAttach={demo.addFiles}
        onRemoveAttachment={demo.removeAttachment}
        toolGroups={toolGroups}
        tools={demo.tools}
        onToolsChange={(next) => {
          const added = next.find((key) => !demo.tools.includes(key));
          const removed = demo.tools.find((key) => !next.includes(key));
          const key = added ?? removed;
          demo.setTools(next);
          demo.setStatus(
            `${key ? toolLabel(key) : "Tools"} ${added ? "enabled" : "disabled"}`,
          );
        }}
        toolsNote="Local mock · no integrations connect"
        permission={demo.permission}
        onPermissionChange={demo.togglePermission}
        voice={{
          recording: demo.voiceRecording,
          seconds: demo.voiceSeconds,
          onStart: demo.startVoice,
          onCancel: demo.cancelVoice,
          onInsert: demo.insertVoice,
        }}
      />
      <ChatLog entries={demo.log} />
      <span className="kt-visually-hidden" role="status" aria-live="polite">
        {demo.status}
      </span>
      <div className="kt-chat-demo-foot">
        <span className="kt-chat-perm-note">
          {PERMISSION_NOTES[demo.permission]}
        </span>
      </div>
    </div>
  );
}

function MinimalComposerDemo() {
  const demo = useComposerDemo("minimal");
  return (
    <div className="kt-chat-demo" data-demo="minimal">
      <div className="kt-chat-demo-head">
        <span className="kt-chat-variant-label">Minimal</span>
      </div>
      <ConversationComposer
        variant="minimal"
        label="Minimal message"
        placeholder="Message Nexus…"
        value={demo.draft}
        onChange={demo.setDraft}
        onSend={demo.send}
        onStop={demo.stop}
        streaming={demo.streaming}
        disabled={demo.disabled}
        maxHeight={120}
      />
      <ChatLog entries={demo.log} />
      <span className="kt-visually-hidden" role="status" aria-live="polite">
        {demo.status}
      </span>
    </div>
  );
}

function InlineComposerDemo() {
  const demo = useComposerDemo("inline");
  return (
    <div className="kt-chat-demo" data-demo="inline">
      <div className="kt-chat-demo-head">
        <span className="kt-chat-variant-label">Compact inline</span>
      </div>
      <ConversationComposer
        variant="inline"
        label="Compact inline message"
        placeholder="Reply in thread…"
        value={demo.draft}
        onChange={demo.setDraft}
        onSend={demo.send}
        onStop={demo.stop}
        streaming={demo.streaming}
        disabled={demo.disabled}
        maxHeight={84}
      />
      <ChatLog entries={demo.log} />
      <span className="kt-visually-hidden" role="status" aria-live="polite">
        {demo.status}
      </span>
    </div>
  );
}

function ComposerSuiteDemo() {
  return (
    <div className="kt-chat-grid">
      <StandardComposerDemo />
      <AgentComposerDemo />
      <MinimalComposerDemo />
      <InlineComposerDemo />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Picker, voice and message demos                                            */
/* -------------------------------------------------------------------------- */

function ModelPickerDemo() {
  const [model, setModel] = useState("sonnet");
  const [status, setStatus] = useState("");
  const selected = models.find((item) => item.id === model) ?? models[0];
  return (
    <div className="kt-chat-demo" data-demo="model-picker">
      <div className="kt-chat-demo-head">
        <span className="kt-chat-variant-label">Searchable model picker</span>
      </div>
      <div className="kt-chat-demo-row">
        <ModelPicker
          models={models}
          value={model}
          onChange={(id) => {
            setModel(id);
            const next = models.find((item) => item.id === id);
            setStatus(`${next?.name ?? id} selected`);
          }}
        />
        <span className="kt-chat-note" data-selected-model>
          {selected.name} · {selected.providerName}
        </span>
      </div>
      <div className="kt-chat-demo-row" aria-hidden="true" style={{ gap: 10 }}>
        {models.map((item) => (
          <ProviderIcon key={item.id} provider={item.provider} />
        ))}
      </div>
      <p className="kt-chat-note">
        Search, arrow keys, Home, End, Enter and Escape.
      </p>
      <span className="kt-visually-hidden" role="status" aria-live="polite">
        {status}
      </span>
    </div>
  );
}

function ContextPickerDemo() {
  const [picked, setPicked] = useState<ContextOption[]>([]);
  const [status, setStatus] = useState("");
  return (
    <div className="kt-chat-demo" data-demo="context-picker">
      <div className="kt-chat-demo-head">
        <span className="kt-chat-variant-label">Context and knowledge</span>
      </div>
      <div className="kt-chat-demo-row">
        <ContextPicker
          contexts={contexts}
          onSelect={(item) => {
            setPicked((prev) =>
              prev.some((entry) => entry.id === item.id)
                ? prev
                : [...prev, item],
            );
            setStatus(`${item.label} added as context`);
          }}
        />
        {picked.map((item) => (
          <Badge key={item.id}>@{item.label}</Badge>
        ))}
      </div>
      <p className="kt-chat-note">
        Type @ in a rich composer to open the same picker inline.
      </p>
      <span className="kt-visually-hidden" role="status" aria-live="polite">
        {status}
      </span>
    </div>
  );
}

function VoiceInputDemo() {
  const [draft, setDraft] = useState("");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [status, setStatus] = useState("");
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearInterval(timer.current);
    },
    [],
  );

  function clearTimer() {
    if (timer.current) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
  }

  function start() {
    if (recording) return;
    setRecording(true);
    setSeconds(0);
    if (timer.current) window.clearInterval(timer.current);
    timer.current = window.setInterval(
      () => setSeconds((value) => value + 1),
      1000,
    );
    setStatus("Simulated recording started. No microphone in use.");
  }

  function cancel() {
    if (!recording) return;
    clearTimer();
    setRecording(false);
    setSeconds(0);
    setStatus("Recording cancelled");
  }

  function insert() {
    if (!recording) return;
    clearTimer();
    setRecording(false);
    setSeconds(0);
    const transcript = "Summarize the open blockers for the Ripple release.";
    setDraft((prev) =>
      prev && !/\s$/.test(prev)
        ? `${prev} ${transcript}`
        : `${prev}${transcript}`,
    );
    setStatus("Transcript inserted");
  }

  return (
    <div className="kt-chat-demo" data-demo="voice-input">
      <div className="kt-chat-demo-head">
        <span className="kt-chat-variant-label">Voice input</span>
      </div>
      <ConversationComposer
        variant="standard"
        label="Voice demo message"
        placeholder="Message Nexus…"
        value={draft}
        onChange={setDraft}
        onSend={() => {
          setDraft("");
          setStatus("Message sent");
        }}
        voice={{
          recording,
          seconds,
          onStart: start,
          onCancel: cancel,
          onInsert: insert,
        }}
      />
      <p className="kt-chat-note">
        Simulated only — no microphone is used and nothing is recorded.
      </p>
      <span className="kt-visually-hidden" role="status" aria-live="polite">
        {status}
      </span>
    </div>
  );
}

function MarkdownSample() {
  return (
    <Markdown
      source={[
        "Two blockers remain before **Nexus 1.4** ships:",
        "",
        "- `deploy/preview` retried twice after the cache step",
        "- Billing flag is still off in staging",
        "",
        "```sh",
        "npm run preview -- --project nexus",
        "```",
        "",
        "Check the preview [project](#/components/table) for a missing `<script>` tag.",
      ].join("\n")}
    />
  );
}

function MessageBubbleDemo() {
  const [userText, setUserText] = useState(
    "Summarize the release blockers for Nexus 1.4.",
  );
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<MessageFeedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [regenerated, setRegenerated] = useState(0);
  const [branches, setBranches] = useState(0);
  const [status, setStatus] = useState("");
  const retryTimer = useRef<number | null>(null);
  const copyTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (retryTimer.current) window.clearTimeout(retryTimer.current);
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    },
    [],
  );

  async function copy(id: string, text: string) {
    const ok = await writeClipboard(text);
    setCopiedId(id);
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopiedId(null), 1800);
    setStatus(ok ? "Message copied" : "Copy unavailable");
  }

  function startEdit() {
    setEditDraft(userText);
    setEditing(true);
  }

  function saveEdit() {
    const next = editDraft.trim();
    if (!next) return;
    setUserText(next);
    setEditing(false);
    setStatus("Message updated");
  }

  function cancelEdit() {
    setEditing(false);
    setEditDraft("");
    setStatus("Edit cancelled");
  }

  function retry() {
    if (busy) return;
    setBusy(true);
    setStatus("Regenerating reply");
    if (retryTimer.current) window.clearTimeout(retryTimer.current);
    retryTimer.current = window.setTimeout(() => {
      setBusy(false);
      setRegenerated((value) => value + 1);
      setStatus("Reply regenerated");
    }, 850);
  }

  function toggleFeedback(value: MessageFeedback) {
    const next = feedback === value ? null : value;
    setFeedback(next);
    setStatus(next ? "Feedback saved" : "Feedback cleared");
  }

  function branch() {
    setBranches((value) => value + 1);
    setStatus("Branched from this reply");
  }

  return (
    <div className="kt-chat-demo" data-demo="message-bubble">
      <div className="kt-chat-demo-head">
        <span className="kt-chat-variant-label">Message actions</span>
      </div>
      <MessageBubble
        role="user"
        author="You"
        time="now"
        avatar="EC"
        copied={copiedId === "user"}
        onCopy={() => copy("user", userText)}
        onEdit={startEdit}
        editing={editing}
        editValue={editDraft}
        onEditChange={setEditDraft}
        onEditSave={saveEdit}
        onEditCancel={cancelEdit}
      >
        {userText}
      </MessageBubble>
      <MessageBubble
        role="assistant"
        author="Nexus"
        time="now"
        badge={<Badge>Preview</Badge>}
        regenerated={regenerated}
        busy={busy}
        feedback={feedback}
        copied={copiedId === "assistant"}
        onCopy={() => copy("assistant", assistantPlainText)}
        onRetry={retry}
        onFeedback={toggleFeedback}
        onBranch={branch}
      >
        <MarkdownSample />
      </MessageBubble>
      <div className="kt-chat-demo-foot">
        <span className="kt-chat-note" data-branch-count>
          Branches: {branches}
        </span>
      </div>
      <span className="kt-visually-hidden" role="status" aria-live="polite">
        {status}
      </span>
    </div>
  );
}

function ToolCallDemo() {
  const [approval, setApproval] = useState<ApprovalStatus>("pending");
  const [status, setStatus] = useState("");
  return (
    <div className="kt-chat-demo" data-demo="tool-call">
      <div className="kt-chat-demo-head">
        <span className="kt-chat-variant-label">Tool calls</span>
      </div>
      <ToolCall
        icon={<Search aria-hidden />}
        name="search_workspace"
        summary="Search workspace for “release blockers”"
        input={'{"query":"Nexus 1.4 blockers","scope":"projects"}'}
        result="2 open items · deploy/preview cache retry, staging billing flag"
        defaultOpen
      />
      <ToolCall
        icon={<FileText aria-hidden />}
        name="read_file"
        summary="Read docs/release-notes.md"
        input={'{"path":"docs/release-notes.md"}'}
        result="Nexus 1.4 · 14 lines read"
      />
      <div className="kt-chat-demo-head">
        <span className="kt-chat-variant-label">Tool approval</span>
      </div>
      <ToolApproval
        title="Run deploy to staging?"
        detail="npm run deploy -- --env staging"
        status={approval}
        onApprove={() => {
          setApproval("approved");
          setStatus("Tool approved");
        }}
        onDeny={() => {
          setApproval("denied");
          setStatus("Tool denied");
        }}
        approvedText="Approved · deployment queued"
        deniedText="Denied · tool skipped"
      />
      <div className="kt-chat-demo-foot">
        <Button
          size="sm"
          variant="ghost"
          disabled={approval === "pending"}
          onClick={() => {
            setApproval("pending");
            setStatus("Approval reset");
          }}
        >
          Reset approval
        </Button>
        <span className="kt-chat-note">
          Outcomes are local state; nothing is executed.
        </span>
      </div>
      <span className="kt-visually-hidden" role="status" aria-live="polite">
        {status}
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Interactive conversation demo                                              */
/* -------------------------------------------------------------------------- */

interface DemoApproval {
  id: string;
  label: string;
  meta: string;
  status: ApprovalStatus;
}

interface DemoMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  feedback?: MessageFeedback | null;
  regenerated?: number;
  approval?: DemoApproval;
}

interface DemoBranch {
  id: string;
  label: string;
  messages: DemoMessage[];
}

function initialBranches(): DemoBranch[] {
  return [
    {
      id: "main",
      label: "main",
      messages: [
        {
          id: "u1",
          role: "user",
          text: "Summarize the release blockers for Nexus 1.4.",
          feedback: null,
        },
        {
          id: "a1",
          role: "assistant",
          text: assistantPlainText,
          feedback: null,
          regenerated: 0,
          approval: {
            id: "ap1",
            label: "Run deploy to staging?",
            meta: "npm run deploy -- --env staging",
            status: "pending",
          },
        },
      ],
    },
  ];
}

const replayModels: readonly ModelOption[] = models.map((model) =>
  model.id === "gpt5"
    ? {
        ...model,
        efforts: ["Low", "Medium", "High"].map((label) => ({
          id: label.toLowerCase(),
          label,
        })),
      }
    : model,
);

function ChatReplay() {
  const demo = useComposerDemo("agent");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [scenario, setScenario] = useState<Scenario>("auto");
  const [layout, setLayout] = useState<"full" | "narrow" | "modal">("full");
  const [effort, setEffort] = useState("medium");
  const [voice, setVoice] = useState<
    "idle" | "permission-pending" | "recording" | "processing"
  >("idle");
  const [attachmentError, setAttachmentError] = useState("");
  const { attachments, setAttachments } = demo;
  const uploading = attachments.some((file) => file.status === "uploading");
  useEffect(() => {
    if (!uploading) return;
    const timer = window.setInterval(
      () =>
        setAttachments((items) =>
          items.map((file) => {
            if (file.status !== "uploading") return file;
            const progress = (file.progress ?? 0) + 20;
            return {
              ...file,
              progress,
              status: progress === 100 ? "ready" : "uploading",
            };
          }),
        ),
      200,
    );
    return () => window.clearInterval(timer);
  }, [uploading, setAttachments]);
  useEffect(() => {
    if (voice !== "permission-pending" && voice !== "processing") return;
    const timer = window.setTimeout(() => {
      if (voice === "permission-pending") {
        demo.startVoice();
        setVoice("recording");
      } else {
        demo.insertVoice();
        setVoice("idle");
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [voice]);
  const current = turns.at(-1);
  const running =
    current?.phase === "searching" || current?.phase === "writing";
  const waiting = current?.phase === "approval";

  function update(id: string, change: (turn: Turn) => Turn) {
    setTurns((items) =>
      items.map((item) => (item.id === id ? change(item) : item)),
    );
  }
  useEffect(() => {
    if (!running || !current) return;
    const timer = window.setTimeout(
      () => update(current.id, advance),
      current.phase === "searching" ? 900 : 75,
    );
    return () => window.clearTimeout(timer);
  }, [current, running]);

  const messages = turns.flatMap((turn): ConversationMessage[] => {
    const { id, phase, text } = turn;
    const last = id === current?.id;
    const pending = phase === "approval";
    const stopped = phase === "stopped";
    const failed = phase === "failed";
    const denied = phase === "denied";
    const searching = phase === "searching";
    const decide = (allowed: boolean) =>
      update(id, (item) =>
        item.phase === "approval"
          ? { ...item, phase: allowed ? "writing" : "denied" }
          : item,
      );
    return [
      {
        id: id + "-request",
        role: "user",
        content: turn.prompt,
        attachments: turn.attachments,
      },
      {
        id,
        role: "assistant",
        content: (
          <>
            {turn.path !== "chat" && !failed && !(stopped && !text) && (
              <ExecutionActivity
                steps={[
                  ...(turn.path !== "calendar"
                    ? [
                        {
                          id: "reports",
                          name: searching
                            ? "Reading three reports…"
                            : "Read three reports",
                          status: searching
                            ? ("running" as const)
                            : ("success" as const),
                          output: searching
                            ? undefined
                            : "Engineering, QA and operations each proposed Friday.",
                        },
                      ]
                    : []),
                  ...(turn.path !== "reports"
                    ? [
                        {
                          id: "calendar",
                          name: searching
                            ? "Checking availability…"
                            : "Checked release calendar",
                          status: searching
                            ? ("running" as const)
                            : ("success" as const),
                          output: searching
                            ? undefined
                            : "Friday is available.",
                        },
                      ]
                    : []),
                ]}
                completedSummary={() =>
                  turn.path === "calendar"
                    ? "Checked release calendar"
                    : turn.path === "reports"
                      ? "Reviewed 3 reports"
                      : "Reviewed 3 reports and checked the calendar"
                }
              />
            )}
            {pending && (
              <ToolApproval
                title="Create a release handoff?"
                detail="Save a private note with the three reports and Friday’s release checklist."
                onApprove={() => decide(true)}
                onDeny={() => decide(false)}
              />
            )}
            {text && <Markdown source={text} />}
            {denied && <p>Skipped the handoff. No note was created.</p>}
            {(failed || stopped) && (
              <div role="status">
                {failed
                  ? "Couldn’t read the reports."
                  : "Response interrupted."}
                {last && (
                  <Button onClick={() => update(id, retry)}>
                    {failed ? "Retry" : "Resume"}
                  </Button>
                )}
              </div>
            )}
          </>
        ),
      },
    ];
  });

  const composer = (
    <ConversationComposer
      label="Message assistant"
      placeholder="Ask anything…"
      value={demo.draft}
      onChange={demo.setDraft}
      models={replayModels}
      effort={effort}
      onEffortChange={setEffort}
      model={demo.model}
      onModelChange={demo.setModel}
      attachments={demo.attachments}
      allowAttachmentOnly
      onAttach={(files) => {
        const accepted = files.filter((file) => file.size <= 5 * 1024 * 1024);
        setAttachmentError(
          accepted.length === files.length
            ? ""
            : "Choose files under 5 MB for this demo.",
        );
        demo.addFiles(accepted);
        setAttachments((items) =>
          items.map((file) =>
            file.status ? file : { ...file, status: "uploading", progress: 0 },
          ),
        );
      }}
      attachmentError={attachmentError}
      onDismissAttachmentError={() => setAttachmentError("")}
      onCancelAttachment={demo.removeAttachment}
      onRemoveAttachment={demo.removeAttachment}
      voice={{
        state: voice,
        recording: voice === "recording",
        seconds: demo.voiceSeconds,
        onStart: () => setVoice("permission-pending"),
        onStop: () => setVoice("processing"),
        onCancel: () => {
          setVoice("idle");
          demo.cancelVoice();
        },
        onInsert: () => setVoice("processing"),
      }}
      disabled={waiting}
      streaming={running}
      onStop={() =>
        current &&
        update(current.id, (item) =>
          item.phase === "searching" || item.phase === "writing"
            ? { ...item, resumeFrom: item.phase, phase: "stopped" }
            : item,
        )
      }
      onSend={(message) => {
        if (running || waiting) return;
        setTurns((items) => [
          ...items,
          startTurn(String(items.length + 1), message, attachments, scenario),
        ]);
        demo.setDraft("");
        demo.attachments.forEach((file) => demo.removeAttachment(file.id));
      }}
    />
  );
  const chat = (
    <Conversation
      variant="plain"
      header={false}
      branches={[{ id: "main", label: "Main", messages }]}
      activeBranch="main"
    />
  );
  const surface = (
    <div
      style={{
        maxWidth: layout === "narrow" ? 340 : undefined,
        marginInline: "auto",
        width: "100%",
        minWidth: 0,
      }}
    >
      <ConversationLayout
        label="Release assistant"
        heading="What can I help with?"
        suggestions={
          scenario === "auto"
            ? [
                "Summarize the reports",
                "Check the calendar",
                "Prepare a handoff",
              ].map((label) => ({
                label,
                onSelect: () => demo.setDraft(label),
              }))
            : undefined
        }
        active={turns.length > 0}
        embedded={layout !== "full"}
        status={waiting ? "Approval required" : running ? "Working" : undefined}
        composer={composer}
      >
        {turns.length > 0 && chat}
      </ConversationLayout>
    </div>
  );
  return (
    <section
      data-demo="chat-replay"
      className="stack"
      aria-label="Interactive chat"
    >
      <div className="kt-chat-demo-head">
        <Badge>Simulation</Badge>
        <div style={{ maxWidth: "100%" }}>
          <NativeSelect
            aria-label="Scenario"
            value={scenario}
            onChange={(event) => setScenario(event.target.value as Scenario)}
          >
            <option value="auto">Automatic</option>
            <option value="approval">Approval</option>
            <option value="failure">Tool failure</option>
            <option value="interrupted">Interruption</option>
          </NativeSelect>
        </div>
        <Button
          onClick={() => setLayout(layout === "narrow" ? "full" : "narrow")}
        >
          {layout === "narrow" ? "Full width" : "Narrow"}
        </Button>
        <Button onClick={() => setLayout("modal")}>In dialog</Button>
        <Button
          onClick={() => {
            setTurns([]);
            setEffort("medium");
            demo.setModel("gpt5");
            setVoice("idle");
            setAttachmentError("");
            demo.cancelVoice();
            demo.setDraft("");
            demo.attachments.forEach((file) => demo.removeAttachment(file.id));
            setScenario("auto");
          }}
        >
          Reset
        </Button>
      </div>
      {layout === "modal" ? (
        <Modal open title="Assistant" onClose={() => setLayout("full")}>
          {surface}
        </Modal>
      ) : (
        surface
      )}
    </section>
  );
}

function ConversationExamples() {
  return (
    <div className="stack">
      <ChatReplay />
      <ConversationDemo />
    </div>
  );
}

function ConversationDemo() {
  const [branches, setBranches] = useState<DemoBranch[]>(initialBranches);
  const [active, setActive] = useState("main");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [regenerating, setRegenerating] = useState<{
    branchId: string;
    id: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const nextBranch = useRef(1);
  const retryTimer = useRef<number | null>(null);
  const copyTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (retryTimer.current) window.clearTimeout(retryTimer.current);
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    },
    [],
  );

  const activeBranch =
    branches.find((branch) => branch.id === active) ?? branches[0];

  function findMessage(branchId: string, id: string) {
    return branches
      .find((branch) => branch.id === branchId)
      ?.messages.find((message) => message.id === id);
  }

  function updateBranch(
    branchId: string,
    update: (messages: DemoMessage[]) => DemoMessage[],
  ) {
    setBranches((prev) =>
      prev.map((branch) =>
        branch.id === branchId
          ? { ...branch, messages: update(branch.messages) }
          : branch,
      ),
    );
  }

  function switchBranch(id: string) {
    setActive(id);
    setEditingId(null);
    setEditDraft("");
    const label = branches.find((branch) => branch.id === id)?.label ?? id;
    setStatus(`Switched to ${label}`);
  }

  function copyMessage(message: ConversationMessage, branchId: string) {
    void (async () => {
      const raw = findMessage(branchId, message.id)?.text ?? "";
      const ok = await writeClipboard(raw);
      const key = `${branchId}:${message.id}`;
      setCopiedKey(key);
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopiedKey(null), 1800);
      setStatus(ok ? "Message copied" : "Copy unavailable");
    })();
  }

  function setFeedback(
    message: ConversationMessage,
    value: MessageFeedback,
    branchId: string,
  ) {
    const target = findMessage(branchId, message.id);
    const next = target?.feedback === value ? null : value;
    updateBranch(branchId, (messages) =>
      messages.map((item) =>
        item.id === message.id ? { ...item, feedback: next } : item,
      ),
    );
    setStatus(next ? "Feedback saved" : "Feedback cleared");
  }

  function startEdit(message: ConversationMessage) {
    const raw = findMessage(activeBranch.id, message.id)?.text ?? "";
    setEditingId(message.id);
    setEditDraft(raw);
  }

  function changeEdit(_message: ConversationMessage, value: string) {
    setEditDraft(value);
  }

  function saveEdit(message: ConversationMessage, branchId: string) {
    const value = editDraft.trim();
    if (!value) return;
    updateBranch(branchId, (messages) =>
      messages.map((item) =>
        item.id === message.id ? { ...item, text: value } : item,
      ),
    );
    setEditingId(null);
    setEditDraft("");
    setStatus("Message updated");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditDraft("");
    setStatus("Edit cancelled");
  }

  function retryMessage(message: ConversationMessage, branchId: string) {
    if (regenerating) return;
    setRegenerating({ branchId, id: message.id });
    setStatus("Regenerating reply");
    if (retryTimer.current) window.clearTimeout(retryTimer.current);
    retryTimer.current = window.setTimeout(() => {
      setRegenerating(null);
      updateBranch(branchId, (messages) =>
        messages.map((item) =>
          item.id === message.id
            ? { ...item, regenerated: (item.regenerated ?? 0) + 1 }
            : item,
        ),
      );
      setStatus("Reply regenerated");
    }, 850);
  }

  function branchFrom(message: ConversationMessage, branchId: string) {
    const source = branches.find((branch) => branch.id === branchId);
    if (!source) return;
    const index = source.messages.findIndex((item) => item.id === message.id);
    if (index < 0) return;
    const n = nextBranch.current++;
    const id = `branch-${n}`;
    const cloned: DemoMessage[] = source.messages
      .slice(0, index + 1)
      .map((item) => ({
        ...item,
        approval: item.approval ? { ...item.approval } : undefined,
      }));
    setBranches((prev) => [
      ...prev,
      { id, label: `Branch ${n}`, messages: cloned },
    ]);
    setActive(id);
    setEditingId(null);
    setEditDraft("");
    setStatus(`Branched to Branch ${n}`);
  }

  function setApproval(
    messageId: string,
    branchId: string,
    next: ApprovalStatus,
  ) {
    updateBranch(branchId, (messages) =>
      messages.map((item) =>
        item.id === messageId && item.approval
          ? { ...item, approval: { ...item.approval, status: next } }
          : item,
      ),
    );
    setStatus(next === "approved" ? "Tool approved" : "Tool denied");
  }

  const viewMessages: ConversationMessage[] = activeBranch.messages.map(
    (message) => {
      const view: ConversationMessage = {
        id: message.id,
        role: message.role,
        author: message.role === "user" ? "You" : "Nexus",
        time: message.role === "user" ? "now" : undefined,
        avatar: message.role === "user" ? "EC" : undefined,
        content: message.role === "user" ? message.text : <MarkdownSample />,
        feedback: message.feedback ?? null,
        regenerated: message.regenerated ?? 0,
        busy:
          regenerating?.branchId === activeBranch.id &&
          regenerating.id === message.id,
        busyLabel: "Regenerating…",
        copied: copiedKey === `${activeBranch.id}:${message.id}`,
        editing: message.role === "user" && editingId === message.id,
        editValue: editingId === message.id ? editDraft : undefined,
      };
      if (message.role === "assistant") {
        view.tools = (
          <>
            <ToolCall
              icon={<Search aria-hidden />}
              name="search_workspace"
              summary="Search workspace for “release blockers”"
              input={'{"query":"Nexus 1.4 blockers","scope":"projects"}'}
              result="2 open items · deploy/preview cache retry, staging billing flag"
            />
            <ToolCall
              icon={<FileText aria-hidden />}
              name="read_file"
              summary="Read docs/release-notes.md"
              input={'{"path":"docs/release-notes.md"}'}
              result="Nexus 1.4 · 14 lines read"
            />
          </>
        );
        if (message.approval) {
          const approval = message.approval;
          view.approval = (
            <ToolApproval
              title={approval.label}
              detail={approval.meta}
              status={approval.status}
              onApprove={() =>
                setApproval(message.id, activeBranch.id, "approved")
              }
              onDeny={() => setApproval(message.id, activeBranch.id, "denied")}
              approvedText="Approved · deployment queued"
              deniedText="Denied · tool skipped"
            />
          );
        }
      }
      return view;
    },
  );

  const viewBranches: ConversationBranch[] = branches.map((branch) => ({
    id: branch.id,
    label: branch.label,
    messages: branch.id === activeBranch.id ? viewMessages : [],
  }));

  return (
    <div className="stack" data-demo="conversation">
      <Conversation
        title="Release blockers"
        badge={<Badge>Local mock</Badge>}
        branches={viewBranches}
        activeBranch={activeBranch.id}
        onBranchChange={switchBranch}
        onCopy={copyMessage}
        onRetry={retryMessage}
        onFeedback={setFeedback}
        onBranch={branchFrom}
        onEdit={startEdit}
        onEditChange={changeEdit}
        onEditSave={saveEdit}
        onEditCancel={cancelEdit}
        status={status}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Gallery previews                                                           */
/* -------------------------------------------------------------------------- */

function Preview({
  children,
  center = false,
}: {
  children: ReactNode;
  center?: boolean;
}) {
  return (
    <div
      style={{
        width: "100%",
        minWidth: 0,
        ...(center ? { display: "flex", justifyContent: "center" } : null),
      }}
    >
      {children}
    </div>
  );
}

const previewBranches: readonly ConversationBranch[] = [
  {
    id: "main",
    label: "main",
    messages: [
      {
        id: "u1",
        role: "user",
        author: "You",
        avatar: "EC",
        time: "now",
        content: "Summarize the release blockers for Nexus 1.4.",
      },
      {
        id: "a1",
        role: "assistant",
        author: "Nexus",
        content: (
          <p>
            Two blockers remain before <strong>Nexus 1.4</strong> ships.
          </p>
        ),
        feedback: "up",
      },
    ],
  },
];

const noop = () => {};

export const conversationSpecs: ComponentSpec[] = [
  {
    id: "conversation-composer",
    title: "Conversation composer",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/chat",
    summary:
      "Standard, agent, minimal and compact inline composers with pickers, attachments, voice and retry.",
    previews: [
      {
        name: "Standard composer",
        group: "Chat",
        keywords:
          "ConversationComposer standard rich model context attachments voice auto-grow",
        example: (
          <Preview>
            <ConversationComposer
              variant="standard"
              label="Standard composer preview"
              placeholder="Message Nexus…"
              value="Summarise the latest run"
              onChange={noop}
              onSend={noop}
              models={models}
              model="sonnet"
              onModelChange={noop}
              contexts={contexts}
              onContextSelect={noop}
              onAttach={noop}
              onRemoveAttachment={noop}
            />
          </Preview>
        ),
      },
      {
        name: "Agent composer",
        group: "Chat",
        keywords:
          "ConversationComposer agent tools integrations permission approval",
        example: (
          <Preview>
            <ConversationComposer
              variant="agent"
              label="Agent composer preview"
              placeholder="Describe a task for the agent…"
              value=""
              onChange={noop}
              onSend={noop}
              models={models}
              model="gpt5"
              onModelChange={noop}
              contexts={contexts}
              onContextSelect={noop}
              toolGroups={toolGroups}
              tools={["web", "files"]}
              onToolsChange={noop}
              permission="ask"
              onPermissionChange={noop}
            />
          </Preview>
        ),
      },
      {
        name: "Minimal composer",
        group: "Chat",
        keywords: "ConversationComposer minimal single row send",
        example: (
          <Preview>
            <ConversationComposer
              variant="minimal"
              label="Minimal composer preview"
              value="Summarise the latest run"
              onChange={noop}
              onSend={noop}
            />
          </Preview>
        ),
      },
      {
        name: "Compact inline",
        group: "Chat",
        keywords: "ConversationComposer inline compact thread reply",
        example: (
          <Preview>
            <ConversationComposer
              variant="inline"
              label="Compact inline composer preview"
              placeholder="Reply in thread…"
              value=""
              onChange={noop}
              onSend={noop}
            />
          </Preview>
        ),
      },
      {
        name: "Disabled composer",
        group: "Chat",
        keywords: "disabled unavailable",
        example: (
          <Preview>
            <ConversationComposer
              variant="minimal"
              label="Disabled composer preview"
              value="Message Nexus…"
              onChange={noop}
              onSend={noop}
              disabled
            />
          </Preview>
        ),
      },
      {
        name: "Error and retry",
        group: "Chat",
        keywords: "error alert retry dismiss failed",
        example: (
          <Preview>
            <ConversationComposer
              variant="standard"
              label="Error composer preview"
              placeholder="Message Nexus…"
              value="Ping"
              onChange={noop}
              onSend={noop}
              error={{ message: "Model request failed in preview." }}
              onRetry={noop}
              onDismissError={noop}
            />
          </Preview>
        ),
      },
      {
        name: "Attachments",
        group: "Chat",
        keywords:
          "AttachmentChip AttachmentList files image preview remove chip paperclip",
        example: (
          <Preview>
            <ConversationComposer
              variant="standard"
              label="Attachment composer preview"
              placeholder="Message Nexus…"
              value=""
              onChange={noop}
              onSend={noop}
              attachments={preloadAttachments}
              onAttach={noop}
              onRemoveAttachment={noop}
            />
          </Preview>
        ),
      },
    ],
    demo: ComposerSuiteDemo,
    props: [
      {
        name: "variant",
        type: "'standard' | 'agent' | 'minimal' | 'inline'",
        defaultValue: "'standard'",
        notes: "Rich shell or single-row minimal / inline composer",
      },
      {
        name: "value / onChange",
        type: "string / (value: string) => void",
        defaultValue: "—",
        notes: "Controlled draft text",
      },
      {
        name: "onSend / onStop / streaming",
        type: "(message: string) => void / () => void / boolean",
        defaultValue: "false",
        notes: "Enter sends; streaming swaps Send for Stop",
      },
      {
        name: "disabled",
        type: "boolean",
        defaultValue: "false",
        notes: "Disables input and every bar control",
      },
      {
        name: "models / model / onModelChange",
        type: "ModelOption[] / string / (id) => void",
        defaultValue: "—",
        notes: "Shows the searchable ModelPicker",
      },
      {
        name: "contexts / onContextSelect",
        type: "ContextOption[] / (item, nextValue) => void",
        defaultValue: "—",
        notes: "Enables the @ button, typing detection and token insertion",
      },
      {
        name: "attachments / onAttach / onRemoveAttachment",
        type: "ChatAttachment[] / (files: File[]) => void / (id) => void",
        defaultValue: "—",
        notes: "File and image chips with preview and removal",
      },
      {
        name: "toolGroups / tools / onToolsChange",
        type: "ToolGroup[] / string[] / (keys: string[]) => void",
        defaultValue: "—",
        notes: "Agent tools menu and enabled count",
      },
      {
        name: "permission / onPermissionChange",
        type: "'ask' | 'auto' | 'readonly' / (mode) => void",
        defaultValue: "—",
        notes: "Tool permission select; pair with PERMISSION_NOTES",
      },
      {
        name: "voice",
        type: "ComposerVoice",
        defaultValue: "—",
        notes: "Controlled simulated recording row and mic toggle",
      },
      {
        name: "error / onRetry / onDismissError",
        type: "ComposerError / () => void / () => void",
        defaultValue: "—",
        notes: "Inline alert with retry and dismiss actions",
      },
      {
        name: "expandable / expanded / onExpandedChange",
        type: "boolean / boolean / (open: boolean) => void",
        notes: "Allow expanded editing, optionally controlled by the host.",
      },
      {
        name: "effort / onEffortChange",
        type: "string / (id: string) => void",
        notes: "Use the selected model’s supported reasoning levels.",
      },
      {
        name: "label / placeholder / maxHeight",
        type: "string / string / number",
        defaultValue: "'Message' / — / 132",
        notes: "Accessible name, placeholder and auto-grow cap in px",
      },
    ],
    accessibility: [
      "A hidden label and hint wire Enter to send and Shift+Enter to a new line; IME composition is respected.",
      "Pickers use combobox and listbox semantics with aria-activedescendant, arrow keys, Enter and Escape focus return.",
      "Disabled disables every control; errors use role='alert' with a keyboard-reachable Retry.",
      "VoiceInput is a labelled group stating it is simulated; no microphone or network API is called.",
      "Bar controls wrap, model names truncate and pickers clamp to the viewport down to 320px.",
    ],
    code: `import { ConversationComposer } from '@kasitek/design/chat'

<ConversationComposer
  variant="agent"
  label="Agent message"
  value={draft}
  onChange={setDraft}
  onSend={send}
  streaming={streaming}
  onStop={stop}
  attachments={files}
  onAttach={addFiles}
  onRemoveAttachment={removeFile}
  voice={voice}
  effort={effort}
  onEffortChange={setEffort}
  models={models}
  model={model}
  onModelChange={setModel}
  contexts={contexts}
  onContextSelect={insertContext}
  toolGroups={toolGroups}
  tools={tools}
  onToolsChange={setTools}
  permission={permission}
  onPermissionChange={setPermission}
  error={error}
  onRetry={retry}
/>`,
  },
  {
    id: "model-picker",
    title: "ModelPicker",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/chat",
    summary:
      "Searchable model menu with provider glyphs and full keyboard control.",
    previews: [
      {
        name: "Model trigger",
        group: "Chat",
        keywords: "model picker provider search select",
        example: (
          <Preview center>
            <ModelPicker models={models} value="sonnet" onChange={noop} />
          </Preview>
        ),
      },
      {
        name: "Provider glyphs",
        group: "Chat",
        keywords: "anthropic openai google meta mistral local icons",
        example: (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 6,
              width: "100%",
            }}
          >
            {Object.keys(providerLabels).map((provider) => (
              <span
                key={provider}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: "var(--kt-caption)",
                  color: "var(--kt-muted)",
                }}
              >
                <ProviderIcon provider={provider} />
                {providerLabels[provider]}
              </span>
            ))}
          </div>
        ),
      },
    ],
    demo: ModelPickerDemo,
    props: [
      {
        name: "models",
        type: "readonly ModelOption[]",
        defaultValue: "—",
        notes: "id, name, provider, optional providerName, meta and keywords",
      },
      {
        name: "value / onChange",
        type: "string / (id: string) => void",
        defaultValue: "—",
        notes: "Controlled selected model",
      },
      {
        name: "disabled",
        type: "boolean",
        defaultValue: "false",
        notes: "Disables trigger and closes an open panel",
      },
      {
        name: "label",
        type: "string",
        defaultValue: "'Model'",
        notes: "Prefix for the trigger, panel and search labels",
      },
      {
        name: "searchPlaceholder / emptyText",
        type: "string / (query: string) => ReactNode",
        defaultValue: "'Search models…' / —",
        notes: "Search hint and no-match message",
      },
    ],
    accessibility: [
      "The trigger exposes aria-haspopup='listbox', aria-expanded and the selected model name.",
      "Search uses combobox/listbox wiring with aria-activedescendant; arrows, Home, End and Enter select.",
      "Escape closes the panel and returns focus to the trigger; outside clicks close without stealing focus.",
    ],
    code: `import { ModelPicker } from '@kasitek/design/chat'

<ModelPicker
  models={models}
  value={model}
  onChange={setModel}
  effort={effort}
  onEffortChange={setEffort}
  label="Model"
  searchPlaceholder="Search models…"
/>`,
  },
  {
    id: "context-picker",
    title: "ContextPicker",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/chat",
    summary:
      "Searchable @ context and knowledge picker with inline mention support.",
    previews: [
      {
        name: "Context trigger",
        group: "Chat",
        keywords: "ContextPicker at context mention knowledge add",
        example: (
          <Preview center>
            <ContextPicker contexts={contexts} onSelect={noop} />
          </Preview>
        ),
      },
      {
        name: "Context tokens",
        group: "Chat",
        keywords: "token mention badge selected",
        example: (
          <div
            style={{
              display: "flex",
              gap: 6,
              flexWrap: "wrap",
              justifyContent: "center",
              width: "100%",
            }}
          >
            {contexts.slice(0, 3).map((item) => (
              <Badge key={item.id}>@{item.label}</Badge>
            ))}
          </div>
        ),
      },
    ],
    demo: ContextPickerDemo,
    props: [
      {
        name: "contexts",
        type: "readonly ContextOption[]",
        defaultValue: "—",
        notes: "id, label, optional meta, icon and keywords",
      },
      {
        name: "onSelect",
        type: "(item: ContextOption) => void",
        defaultValue: "—",
        notes: "Fired when an option is chosen",
      },
      {
        name: "disabled",
        type: "boolean",
        defaultValue: "false",
        notes: "Disables the trigger and closes the panel",
      },
      {
        name: "label",
        type: "string",
        defaultValue: "'Add context'",
        notes: "Accessible name for trigger and panel",
      },
      {
        name: "searchPlaceholder / emptyText",
        type: "string / (query: string) => ReactNode",
        defaultValue: "'Search context…' / —",
        notes: "Search hint and no-match message",
      },
    ],
    accessibility: [
      "The trigger is a labelled icon button with aria-expanded and aria-controls.",
      "Search exposes combobox and listbox roles, aria-activedescendant and Escape focus return.",
      "Inside ConversationComposer, typing @ opens the same picker, inserts a readable @Label token and returns focus to the textarea.",
    ],
    code: `import { ContextPicker } from '@kasitek/design/chat'

<ContextPicker
  contexts={contexts}
  onSelect={(item) => insertContext(item)}
  label="Add context"
/>`,
  },
  {
    id: "voice-input",
    title: "VoiceInput",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/chat",
    summary:
      "Controlled simulated recording row with timer, levels and insert/cancel.",
    previews: [
      {
        name: "Voice recording in composer",
        group: "Chat",
        keywords: "VoiceInput voice mic recording simulated composer",
        example: (
          <Preview>
            <ConversationComposer
              variant="standard"
              label="Voice recording composer preview"
              placeholder="Message Nexus…"
              value=""
              onChange={noop}
              onSend={noop}
              voice={{
                recording: true,
                seconds: 12,
                onStart: noop,
                onCancel: noop,
                onInsert: noop,
              }}
            />
          </Preview>
        ),
      },
      {
        name: "Voice bar",
        group: "Chat",
        keywords: "waveform cancel insert transcript",
        example: (
          <Preview>
            <VoiceInput
              recording
              seconds={12}
              onCancel={noop}
              onInsert={noop}
            />
          </Preview>
        ),
      },
    ],
    demo: VoiceInputDemo,
    props: [
      {
        name: "recording / seconds",
        type: "boolean / number",
        defaultValue: "true / 0",
        notes:
          "Controlled visibility and elapsed time; returns null when false",
      },
      {
        name: "onCancel / onInsert",
        type: "() => void / () => void",
        defaultValue: "—",
        notes: "Cancel discards; Insert appends the consumer transcript",
      },
      {
        name: "label",
        type: "string",
        defaultValue: "'Recording'",
        notes: "Visible label next to the timer",
      },
      {
        name: "cancelLabel / insertLabel",
        type: "string",
        defaultValue: "'Cancel recording' / 'Insert transcript'",
        notes: "Accessible names for the two buttons",
      },
    ],
    accessibility: [
      "The recording row is a group labelled 'Simulated voice recording' and states no microphone is in use.",
      "Cancel and Insert are real buttons with explicit aria-labels; the timer stays consumer-driven.",
      "Animations stop under prefers-reduced-motion and the level bars hide at 480px and below.",
    ],
    code: `import { ConversationComposer } from '@kasitek/design/chat'

<ConversationComposer
  value={draft}
  onChange={setDraft}
  onSend={send}
  voice={{ recording, seconds, onStart: start, onCancel: cancel, onInsert: insert }}
/>`,
  },
  {
    id: "message-bubble",
    title: "MessageBubble",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/chat",
    summary:
      "Markdown-ready message with copy, retry, edit, feedback and branch actions.",
    previews: [
      {
        name: "User message",
        group: "Chat",
        keywords: "MessageBubble user bubble copy edit avatar",
        example: (
          <Preview>
            <MessageBubble
              role="user"
              author="You"
              time="now"
              avatar="EC"
              onCopy={noop}
              onEdit={noop}
            >
              Summarize the release blockers for Nexus 1.4.
            </MessageBubble>
          </Preview>
        ),
      },
      {
        name: "Assistant message",
        group: "Chat",
        keywords:
          "MessageBubble assistant markdown code copy retry feedback branch",
        example: (
          <Preview>
            <MessageBubble
              role="assistant"
              author="Nexus"
              badge={<Badge>Preview</Badge>}
              feedback="up"
              onCopy={noop}
              onRetry={noop}
              onFeedback={noop}
              onBranch={noop}
            >
              <MarkdownSample />
            </MessageBubble>
          </Preview>
        ),
      },
      {
        name: "Editing message",
        group: "Chat",
        keywords: "edit textarea save cancel validation",
        example: (
          <Preview>
            <MessageBubble
              role="user"
              author="You"
              avatar="EC"
              editing
              editValue="Summarize the release blockers for Nexus 1.4."
              onEditChange={noop}
              onEditSave={noop}
              onEditCancel={noop}
            />
          </Preview>
        ),
      },
    ],
    demo: MessageBubbleDemo,
    props: [
      {
        name: "role / author / time / avatar / badge",
        type: "'user' | 'assistant' / ReactNode",
        defaultValue: "'assistant'",
        notes: "Header identity; avatars default to a user or bot glyph",
      },
      {
        name: "children",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Message body; pass rendered Markdown for assistant content",
      },
      {
        name: "tools / approval / busy / busyLabel",
        type: "ReactNode / ReactNode / boolean / string",
        defaultValue: "false / 'Regenerating…'",
        notes: "Slots for ToolCall / ToolApproval and the regenerating note",
      },
      {
        name: "feedback / copied / regenerated",
        type: "'up' | 'down' | null / boolean / number",
        defaultValue: "null / false / 0",
        notes: "Controlled visual state for actions and regenerated badge",
      },
      {
        name: "onCopy / onRetry / onFeedback / onBranch / onEdit",
        type: "callbacks",
        defaultValue: "—",
        notes: "Each supplied callback renders its action button",
      },
      {
        name: "editing / editValue / onEditChange / onEditSave / onEditCancel",
        type: "boolean / string / callbacks",
        defaultValue: "false / —",
        notes: "Controlled inline editing with local empty validation",
      },
      {
        name: "editError / actions",
        type: "ReactNode / MessageAction[]",
        defaultValue: "—",
        notes: "Consumer error override and optional action allow-list",
      },
    ],
    accessibility: [
      "Author, time, badge and actions are grouped semantically; every icon action has a label and title.",
      "Feedback buttons expose aria-pressed; copied swaps the icon and label to Copied.",
      "Editing autofocuses the textarea, rejects empty saves with role='alert' and restores focus to Edit on exit.",
      "Code blocks scroll locally inside the bubble so long commands never widen the page at 320px.",
    ],
    code: `import { MessageBubble } from '@kasitek/design/chat'
import { Markdown } from '@kasitek/design/editor'

<MessageBubble
  role="assistant"
  author="Nexus"
  busy={regenerating}
  feedback={feedback}
  onCopy={copy}
  onRetry={retry}
  onFeedback={setFeedback}
  onBranch={branch}
>
  <Markdown source={text}/>
</MessageBubble>`,
  },
  {
    id: "tool-call",
    title: "ToolCall & approval",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/chat",
    summary:
      "Collapsible tool input/result and focused approve or deny approval card.",
    previews: [
      {
        name: "Tool call",
        group: "Chat",
        keywords: "tool call collapsible input result args done",
        example: (
          <Preview>
            <ToolCall
              icon={<Search aria-hidden />}
              name="search_workspace"
              summary="Search workspace for “release blockers”"
              input={'{"query":"Nexus 1.4 blockers"}'}
              result="2 open items · deploy/preview cache retry"
              defaultOpen
            />
          </Preview>
        ),
      },
      {
        name: "Tool approval",
        group: "Chat",
        keywords: "approval permission approve deny deploy",
        example: (
          <Preview>
            <ToolApproval
              title="Run deploy to staging?"
              detail="npm run deploy -- --env staging"
              status="pending"
              onApprove={noop}
              onDeny={noop}
            />
          </Preview>
        ),
      },
    ],
    demo: ToolCallDemo,
    props: [
      {
        name: "ToolCall: name / summary / icon",
        type: "string / string / ReactNode",
        defaultValue: "—",
        notes: "Mono tool name, muted description and leading glyph",
      },
      {
        name: "ToolCall: input / result",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Strings render in <pre> and <p>; nodes render as supplied",
      },
      {
        name: "ToolCall: status / statusLabel / defaultOpen",
        type: "'done' | 'running' | 'error' | 'pending' | 'denied' / string / boolean",
        defaultValue: "'done' / — / false",
        notes: "Badge state and initial disclosure state",
      },
      {
        name: "ToolApproval: title / detail / status",
        type: "ReactNode / ReactNode / 'pending' | 'approved' | 'denied'",
        defaultValue: "'pending'",
        notes: "Request copy and controlled decision state",
      },
      {
        name: "ToolApproval: onApprove / onDeny",
        type: "() => void",
        defaultValue: "—",
        notes: "Required for enabled Approve and Deny buttons",
      },
      {
        name: "ToolApproval: approveLabel / denyLabel / approvedText / deniedText",
        type: "string / ReactNode",
        defaultValue: "'Approve' / 'Deny' / 'Approved' / 'Denied'",
        notes: "Custom button and result copy",
      },
    ],
    accessibility: [
      "ToolCall uses native details and summary, so Enter and Space expand the panel.",
      "Status badges pair tone with text and icons; the running state uses a spinner.",
      "After Approve or Deny, focus moves to the role='status' result so the outcome is announced.",
    ],
    code: `import { ToolCall, ToolApproval } from '@kasitek/design/chat'

<ToolCall name="search_workspace" input={args} result={result} />
<ToolApproval
  title="Run deploy to staging?"
  detail="npm run deploy -- --env staging"
  status={approval}
  onApprove={() => setApproval('approved')}
  onDeny={() => setApproval('denied')}
/>`,
  },
  {
    id: "conversation",
    title: "Conversation",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/chat",
    summary:
      "Controlled threaded conversation with branches, approvals and message actions.",
    previews: [
      {
        name: "Conversation thread",
        group: "Chat",
        keywords: "thread log branches messages history",
        example: (
          <Preview>
            <Conversation
              title="Release blockers"
              badge={<Badge>Local mock</Badge>}
              branches={previewBranches}
              activeBranch="main"
              onBranchChange={noop}
              onCopy={noop}
              onRetry={noop}
              onFeedback={noop}
              onBranch={noop}
              onEdit={noop}
            />
          </Preview>
        ),
      },
    ],
    demo: ConversationExamples,
    props: [
      {
        name: "title / icon / badge",
        type: "ReactNode / ReactNode / ReactNode",
        defaultValue: "—",
        notes: "Thread header; a message glyph is the default icon",
      },
      {
        name: "branches / activeBranch / onBranchChange",
        type: "ConversationBranch[] / string / (id) => void",
        defaultValue: "—",
        notes: "Controlled branch list and selection",
      },
      {
        name: "onCopy / onRetry / onFeedback / onBranch / onEdit",
        type: "(message, branchId) => void",
        defaultValue: "—",
        notes: "Message actions; supplying one renders its button",
      },
      {
        name: "onEditChange / onEditSave / onEditCancel",
        type: "(message, value?) => void",
        defaultValue: "—",
        notes: "Controlled editing of user messages",
      },
      {
        name: "status / empty / messagesLabel",
        type: "ReactNode / ReactNode / string",
        defaultValue: "'No messages yet.' / 'Conversation'",
        notes: "Live region announcement, empty state and log label",
      },
    ],
    accessibility: [
      "Messages render in a labelled role='log' region and status updates use a separate polite live region.",
      "Branch selection uses the shared Select listbox; each branch owns independent messages and approvals.",
      "Every message action is a controlled callback, so copy, retry, edit, feedback and branching stay with the product.",
    ],
    code: `import { Conversation, ConversationLayout } from '@kasitek/design/chat'

<ConversationLayout
  heading="What can I help with?"
  active={messages.length > 0}
  composer={composer}
  status={status}
>
<Conversation
  variant="plain"
  header={false}
  title="Release blockers"
  branches={branches}
  activeBranch={active}
  onBranchChange={setActive}
  onCopy={copy}
  onRetry={retry}
  onFeedback={setFeedback}
  onBranch={branchFrom}
  onEdit={startEdit}
  onEditChange={changeEdit}
  onEditSave={saveEdit}
  onEditCancel={cancelEdit}
/>
</ConversationLayout>`,
  },
];
