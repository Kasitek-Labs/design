import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  Avatar,
  Badge,
  Button,
  Callout,
  IconButton,
  Input,
  SegmentedControl,
} from "@kasitek-labs/design";
import {
  AttachmentList,
  ConversationComposer,
  MessageBubble,
  ToolApproval,
  ToolCall,
  type ChatAttachment,
  type MessageFeedback,
  type ModelOption,
} from "@kasitek-labs/design/chat";
import { Markdown } from "@kasitek-labs/design/editor";
import {
  ProductMark,
  productBrands,
  type Product,
} from "@kasitek-labs/design/brand";
import {
  ArrowUpRight,
  Bell,
  Check,
  CircleAlert,
  Compass,
  Ellipsis,
  FileText,
  Globe,
  House,
  Layers,
  Lock,
  PanelLeft,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  UserRound,
  X,
} from "@kasitek-labs/design/icons";
import "../experience-templates.css";

export interface ExperienceTemplateProps {
  product: Product;
  workspaceName: string;
}

function productNameFor(product: Product) {
  return productBrands.find((brand) => brand.id === product)?.name ?? product;
}

/* -------------------------------------------------------------------------- */
/* Full-screen chat                                                           */
/* -------------------------------------------------------------------------- */

type ConversationGroup = "Today" | "Yesterday" | "Earlier";
type StoredRole = "user" | "assistant";
type ApprovalState = "pending" | "approved" | "denied";

interface StoredMessage {
  id: string;
  role: StoredRole;
  author: string;
  time: string;
  text: string;
  attachments?: ChatAttachment[];
  tool?: boolean;
  approval?: ApprovalState;
  feedback?: MessageFeedback | null;
  pending?: boolean;
  stopped?: boolean;
}

interface StoredConversation {
  id: string;
  title: string;
  preview: string;
  time: string;
  group: ConversationGroup;
  messages: StoredMessage[];
}

interface StreamState {
  conversationId: string;
  messageId: string;
  chunks: string[];
  index: number;
  full: string;
}

const GROUP_ORDER: readonly ConversationGroup[] = [
  "Today",
  "Yesterday",
  "Earlier",
];

const chatModels: readonly ModelOption[] = [
  {
    id: "nexus-local",
    name: "Nexus Local",
    provider: "local",
    providerName: "On device",
    meta: "Private",
  },
  {
    id: "nexus-workspace",
    name: "Nexus Workspace",
    provider: "local",
    providerName: "Shared",
    meta: "Team context",
  },
];

const contextFiles = [
  { name: "config/runner.yaml", meta: "Runner settings" },
  { name: "run-4812.log", meta: "Failed step · 18 KB" },
  { name: "release-notes.md", meta: "Draft · 14 Nov" },
] as const;

const chatSuggestions = [
  "Why did run 4812 fail?",
  "Summarize the latest checks",
  "Draft release notes",
] as const;

function makeInitialConversations(
  productName: string,
  workspaceName: string,
): StoredConversation[] {
  return [
    {
      id: "runner-fix",
      title: "Runner timeout fix",
      preview: "Raise runner timeout to 4000 ms.",
      time: "09:42",
      group: "Today",
      messages: [
        {
          id: "runner-u1",
          role: "user",
          author: "Alex Mokoena",
          time: "09:41",
          text: "Why did the nightly run fail, and what is the smallest safe fix?",
          attachments: [
            { id: "att-log", name: "run-4812.log", size: 18432, kind: "file" },
          ],
        },
        {
          id: "runner-a1",
          role: "assistant",
          author: productName,
          time: "09:42",
          tool: true,
          approval: "pending",
          text: "The nightly run stalled in `fetch_invoices`: the step timed out after **1200 ms**, while the rest of the job finished in under two seconds.\n\nThe smallest safe fix is one line in `config/runner.yaml`:\n\n```yaml\nrunner:\n  timeout_ms: 4000\n```\n\nThat keeps retries and limits unchanged. I can apply it for you.",
        },
      ],
    },
    {
      id: "release-notes",
      title: "Release notes draft",
      preview: "November reliability update in three bullets.",
      time: "08:15",
      group: "Today",
      messages: [
        {
          id: "notes-u1",
          role: "user",
          author: "Alex Mokoena",
          time: "08:12",
          text: "Draft release notes for the November reliability update.",
        },
        {
          id: "notes-a1",
          role: "assistant",
          author: productName,
          time: "08:15",
          text: "Here is a quiet first draft:\n\n- **Faster retries** — failed steps resume without rerunning the whole job.\n- **Clearer run logs** — each tool call shows its duration and exit reason.\n- **Pinned models** — workspaces can lock a model version for repeatable runs.\n\nWant me to shorten it for the changelog?",
        },
      ],
    },
    {
      id: "regression-triage",
      title: "Regression triage",
      preview: "checkout-refunds dropped 4.2 points.",
      time: "16:20",
      group: "Yesterday",
      messages: [
        {
          id: "triage-u1",
          role: "user",
          author: "Alex Mokoena",
          time: "16:18",
          text: "Which suite regressed after the eval refresh?",
        },
        {
          id: "triage-a1",
          role: "assistant",
          author: productName,
          time: "16:20",
          text: "`checkout-refunds` regressed by **4.2 points** after the dataset refresh. The other six suites are flat. I suggest rerunning it against the pinned dataset before changing prompts.",
        },
      ],
    },
    {
      id: "weekly-summary",
      title: "Weekly workspace summary",
      preview: "128 runs, 96% first-attempt success.",
      time: "Mon",
      group: "Earlier",
      messages: [
        {
          id: "weekly-u1",
          role: "user",
          author: "Alex Mokoena",
          time: "09:05",
          text: `Summarize last week across ${workspaceName}.`,
        },
        {
          id: "weekly-a1",
          role: "assistant",
          author: productName,
          time: "09:06",
          text: `Last week across ${workspaceName}:\n\n- **128 runs** completed, **96%** on the first attempt.\n- **3 approvals** waited, none longer than 15 minutes.\n- Median run time fell to **1.8 s**.\n\nNo action is needed today.`,
        },
      ],
    },
    {
      id: "onboarding",
      title: "Onboarding checklist",
      preview: "Three steps for new teammates.",
      time: "18 Dec",
      group: "Earlier",
      messages: [
        {
          id: "onboard-u1",
          role: "user",
          author: "Alex Mokoena",
          time: "11:30",
          text: "Turn our setup notes into a checklist for new teammates.",
        },
        {
          id: "onboard-a1",
          role: "assistant",
          author: productName,
          time: "11:31",
          text: "A short checklist for new teammates:\n\n1. Join the workspace and pick a role.\n2. Connect one repository in **Resources**.\n3. Run the sample agent once, then review its tool log.\n\nI can turn this into a welcome note next.",
        },
      ],
    },
  ];
}

function titleFrom(text: string) {
  const words = text.trim().split(/\s+/);
  const short = words.slice(0, 5).join(" ");
  return words.length > 5 ? `${short}…` : short;
}

function excerpt(text: string) {
  const clean = text
    .replace(/[#*`_>\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > 74 ? `${clean.slice(0, 72)}…` : clean;
}

function replyFor(prompt: string, _productName: string, workspaceName: string) {
  const query = prompt.toLowerCase();
  if (query.includes("test") || query.includes("check"))
    return "All **18 preview checks** pass. The runner suite finished in **1.2 s** and no regressions appeared.";
  if (query.includes("release") || query.includes("deploy"))
    return "The release checks look healthy in this synthetic workspace. I queued a preview build for `nexus-preview-07`; nothing is published.";
  if (
    query.includes("fail") ||
    query.includes("4812") ||
    query.includes("timeout")
  )
    return "Run 4812 stalled in `fetch_invoices` after **1200 ms**. The step retries three times, but each attempt uses the same 1200 ms limit, so it gives up before the invoice service warms up. Raising `runner.timeout_ms` to **4000 ms** in `config/runner.yaml` is the smallest safe fix; retries, concurrency and limits stay unchanged.";
  if (query.includes("summar"))
    return `Across ${workspaceName}, 24 runs completed today with a **98.4%** success rate. One approval is waiting.`;
  return `I checked the workspace context for ${workspaceName}. Nothing is blocked in this preview; tell me which run or file to look at next.`;
}

function splitChunks(text: string) {
  const tokens = text.match(/\S+\s*/g) ?? [text];
  const chunks: string[] = [];
  for (let index = 0; index < tokens.length; index += 2)
    chunks.push(tokens.slice(index, index + 2).join(""));
  return chunks;
}

function useWideLayout(
  ref: RefObject<HTMLDivElement | null>,
  threshold: number,
) {
  const [wide, setWide] = useState<boolean | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () =>
      setWide(element.getBoundingClientRect().width >= threshold);
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, threshold]);
  return wide;
}

export function FullChatTemplate({
  product,
  workspaceName,
}: ExperienceTemplateProps) {
  const productName = productNameFor(product);
  const rootRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const contextBtnRef = useRef<HTMLButtonElement>(null);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<StreamState | null>(null);
  const idRef = useRef(0);
  const objectUrlsRef = useRef<string[]>([]);
  const followRef = useRef(true);
  const wide = useWideLayout(rootRef, 960);
  const isWide = wide === true;

  const [conversations, setConversations] = useState<StoredConversation[]>(() =>
    makeInitialConversations(productName, workspaceName),
  );
  const [activeId, setActiveId] = useState("runner-fix");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([
    { id: "att-draft", name: "run-4812.log", size: 18432, kind: "file" },
  ]);
  const [model, setModel] = useState("nexus-local");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [streaming, setStreaming] = useState<{
    conversationId: string;
    messageId: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [status, setStatus] = useState("Conversation ready.");
  const [showJump, setShowJump] = useState(false);

  const active =
    conversations.find((conversation) => conversation.id === activeId) ??
    conversations[0];
  const activeStreaming = streaming?.conversationId === activeId;
  const selectedModel =
    chatModels.find((item) => item.id === model) ?? chatModels[0];

  useLayoutEffect(() => {
    if (wide === null) return;
    setSidebarOpen(false);
    setContextOpen(wide);
    followRef.current = true;
    setShowJump(false);
  }, [wide]);

  useEffect(() => {
    if (!followRef.current) return;
    const element = threadRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [conversations, activeId]);

  useEffect(() => {
    const element = threadRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (followRef.current) element.scrollTop = element.scrollHeight;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
    },
    [],
  );

  function stopTimer() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function updateMessage(
    conversationId: string,
    messageId: string,
    updater: (message: StoredMessage) => StoredMessage,
  ) {
    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              messages: conversation.messages.map((message) =>
                message.id === messageId ? updater(message) : message,
              ),
            }
          : conversation,
      ),
    );
  }

  function beginStream(
    conversationId: string,
    messageId: string,
    reply: string,
    withTools = false,
  ) {
    stopTimer();
    const chunks = splitChunks(reply);
    const state: StreamState = {
      conversationId,
      messageId,
      chunks,
      index: 0,
      full: reply,
    };
    streamRef.current = state;
    setStreaming({ conversationId, messageId });
    setStatus(`${productName} is replying…`);
    updateMessage(conversationId, messageId, (message) => ({
      ...message,
      text: "",
      pending: true,
      stopped: false,
      tool: withTools || message.tool,
      time: "Just now",
    }));

    function tick() {
      const current = streamRef.current;
      if (!current) return;
      const chunk = current.chunks[current.index] ?? "";
      current.index += 1;
      updateMessage(current.conversationId, current.messageId, (message) => ({
        ...message,
        text: message.text + chunk,
      }));
      if (current.index >= current.chunks.length) {
        stopTimer();
        streamRef.current = null;
        updateMessage(current.conversationId, current.messageId, (message) => ({
          ...message,
          pending: false,
        }));
        setConversations((previous) =>
          previous.map((conversation) =>
            conversation.id === current.conversationId
              ? {
                  ...conversation,
                  preview: excerpt(current.full),
                  group: "Today",
                  time: "Just now",
                }
              : conversation,
          ),
        );
        setStreaming(null);
        setStatus("Reply ready.");
      }
    }

    tick();
    if (streamRef.current) {
      timerRef.current = window.setInterval(tick, 55);
    }
  }

  function stopStreaming() {
    const state = streamRef.current;
    stopTimer();
    streamRef.current = null;
    if (state) {
      updateMessage(state.conversationId, state.messageId, (message) => ({
        ...message,
        pending: false,
        stopped: true,
        text: message.text || "Reply stopped.",
      }));
    }
    setStreaming(null);
    setStatus("Reply stopped.");
  }

  function send(message: string) {
    const text = message.trim();
    if (!text || streaming || !active) return;
    const conversationId = active.id;
    const userId = `msg-${++idRef.current}`;
    const assistantId = `msg-${++idRef.current}`;
    const sentAttachments = attachments;
    const userMessage: StoredMessage = {
      id: userId,
      role: "user",
      author: "Alex Mokoena",
      time: "Just now",
      text,
      attachments: sentAttachments.length ? sentAttachments : undefined,
      feedback: null,
    };
    const assistantMessage: StoredMessage = {
      id: assistantId,
      role: "assistant",
      author: productName,
      time: "Just now",
      text: "",
      pending: true,
      feedback: null,
    };
    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              title:
                conversation.title === "New chat"
                  ? titleFrom(text)
                  : conversation.title,
              group: "Today",
              time: "Just now",
              preview: excerpt(text),
              messages: [
                ...conversation.messages,
                userMessage,
                assistantMessage,
              ],
            }
          : conversation,
      ),
    );
    setDraft("");
    setAttachments([]);
    followRef.current = true;
    setShowJump(false);
    const lower = text.toLowerCase();
    const wantsTools =
      lower.includes("4812") ||
      lower.includes("fail") ||
      lower.includes("timeout");
    beginStream(
      conversationId,
      assistantId,
      replyFor(text, productName, workspaceName),
      wantsTools,
    );
  }

  function startNewChat() {
    if (streaming) stopStreaming();
    setEditingId(null);
    setDraft("");
    setAttachments([]);
    const empty = conversations.find(
      (conversation) =>
        conversation.title === "New chat" && conversation.messages.length === 0,
    );
    if (empty) {
      setActiveId(empty.id);
    } else {
      const id = `conv-${++idRef.current}`;
      setConversations((previous) => [
        {
          id,
          title: "New chat",
          preview: "Start a new conversation",
          time: "Now",
          group: "Today",
          messages: [],
        },
        ...previous,
      ]);
      setActiveId(id);
    }
    setSidebarOpen(false);
    setQuery("");
    followRef.current = true;
    setShowJump(false);
    setStatus("New chat ready.");
  }

  function openConversation(id: string) {
    setSidebarOpen(false);
    if (id === activeId) return;
    if (streaming) stopStreaming();
    setActiveId(id);
    setDraft("");
    setAttachments([]);
    setEditingId(null);
    setEditValue("");
    followRef.current = true;
    setShowJump(false);
    setStatus("Conversation opened.");
  }

  function onThreadScroll() {
    const element = threadRef.current;
    if (!element) return;
    const near =
      element.scrollHeight - element.scrollTop - element.clientHeight <= 56;
    if (near !== followRef.current) {
      followRef.current = near;
      setShowJump(!near);
    }
  }

  function jumpToLatest() {
    followRef.current = true;
    setShowJump(false);
    const element = threadRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }

  function addAttachments(files: File[]) {
    if (!files.length) return;
    const next = files.map((file) => {
      const isImage = file.type.startsWith("image/");
      const previewUrl = isImage ? URL.createObjectURL(file) : undefined;
      if (previewUrl) objectUrlsRef.current.push(previewUrl);
      return {
        id: `att-${++idRef.current}`,
        name: file.name,
        size: file.size,
        kind: isImage ? ("image" as const) : ("file" as const),
        previewUrl,
      };
    });
    setAttachments((previous) => [...previous, ...next]);
    setStatus(
      next.length === 1
        ? `${next[0].name} attached.`
        : `${next.length} files attached.`,
    );
  }

  function removeAttachment(id: string) {
    setAttachments((previous) => {
      const target = previous.find((file) => file.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return previous.filter((file) => file.id !== id);
    });
  }

  function addContext(name: string) {
    setDraft((previous) => {
      const prefix = previous.trim() ? previous.replace(/\s*$/, " ") : "";
      return `${prefix}@${name} `;
    });
    setStatus(`${name} added to your message.`);
    if (!isWide) setContextOpen(false);
  }

  function copyMessage(message: StoredMessage) {
    try {
      void navigator.clipboard?.writeText(message.text).catch(() => undefined);
    } catch {
      /* Clipboard can be unavailable on file URLs. */
    }
    setCopiedId(message.id);
    window.setTimeout(
      () => setCopiedId((current) => (current === message.id ? null : current)),
      1600,
    );
    setStatus("Message copied.");
  }

  function toggleFeedback(messageId: string, value: MessageFeedback) {
    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === activeId
          ? {
              ...conversation,
              messages: conversation.messages.map((message) =>
                message.id === messageId
                  ? {
                      ...message,
                      feedback: message.feedback === value ? null : value,
                    }
                  : message,
              ),
            }
          : conversation,
      ),
    );
    setStatus(
      value === "up"
        ? "Marked reply as helpful."
        : "Marked reply as not helpful.",
    );
  }

  function retryMessage(message: StoredMessage) {
    if (streaming || !active) return;
    const reply = message.tool
      ? "The smallest safe change is still `runner.timeout_ms: 4000` in `config/runner.yaml`. Retries and limits stay the same."
      : replyFor("retry", productName, workspaceName);
    followRef.current = true;
    setShowJump(false);
    beginStream(active.id, message.id, reply);
  }

  function saveEdit(messageId: string) {
    const value = editValue.trim();
    if (!value) return;
    updateMessage(activeId, messageId, (message) => ({
      ...message,
      text: value,
    }));
    setEditingId(null);
    setEditValue("");
    setStatus("Message updated.");
  }

  function resolveApproval(messageId: string, decision: ApprovalState) {
    if (decision === "pending") return;
    const conversationId = active.id;
    updateMessage(conversationId, messageId, (message) => ({
      ...message,
      approval: decision,
    }));
    if (decision === "denied") {
      setStatus("Change denied. No files were changed.");
      return;
    }
    const replyId = `msg-${++idRef.current}`;
    const followUp =
      "Applied. `runner.timeout_ms` is now **4000 ms** and retries are unchanged. Run 4813 is queued to confirm.";
    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              preview: "Timeout fix applied in preview.",
              group: "Today",
              time: "Just now",
              messages: [
                ...conversation.messages,
                {
                  id: replyId,
                  role: "assistant",
                  author: productName,
                  time: "Just now",
                  text: "",
                  feedback: null,
                },
              ],
            }
          : conversation,
      ),
    );
    setStatus("Fix approved in preview.");
    followRef.current = true;
    setShowJump(false);
    if (streaming) {
      updateMessage(conversationId, replyId, (message) => ({
        ...message,
        text: followUp,
      }));
    } else {
      beginStream(conversationId, replyId, followUp);
    }
  }

  function closePanels() {
    const hadSidebar = sidebarOpen;
    setSidebarOpen(false);
    if (!isWide) setContextOpen(false);
    if (hadSidebar && !isWide) menuRef.current?.focus({ preventScroll: true });
  }

  function onRootKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Escape") return;
    if (sidebarOpen) {
      event.preventDefault();
      event.stopPropagation();
      setSidebarOpen(false);
      menuRef.current?.focus({ preventScroll: true });
    } else if (contextOpen && !isWide) {
      event.preventDefault();
      event.stopPropagation();
      setContextOpen(false);
      contextBtnRef.current?.focus({ preventScroll: true });
    }
  }

  const normalizedQuery = query.trim().toLowerCase();
  const visibleConversations = normalizedQuery
    ? conversations.filter((conversation) =>
        `${conversation.title} ${conversation.preview}`
          .toLowerCase()
          .includes(normalizedQuery),
      )
    : conversations;
  const grouped = GROUP_ORDER.map((group) => ({
    group,
    items: visibleConversations.filter(
      (conversation) => conversation.group === group,
    ),
  })).filter((entry) => entry.items.length > 0);

  return (
    <div
      ref={rootRef}
      className="xpt-root xpt-chat"
      data-template="full-chat"
      data-sidebar={sidebarOpen ? "open" : "closed"}
      data-context={contextOpen ? "open" : "closed"}
      onKeyDown={onRootKeyDown}
    >
      <div
        className="xpt-chat-shell"
        data-sidebar={sidebarOpen ? "open" : "closed"}
        data-context={contextOpen ? "open" : "closed"}
      >
        <aside
          className="xpt-sidebar"
          id="xpt-chat-history"
          aria-label="Chat history"
        >
          <div className="xpt-side-head">
            <span className="xpt-brand">
              <ProductMark product={product} size={22} />
              <span className="xpt-brand-copy">
                <strong>{productName}</strong>
                <small>{workspaceName}</small>
              </span>
            </span>
            <IconButton
              label="Close chat history"
              size="sm"
              className="xpt-side-close"
              onClick={() => {
                setSidebarOpen(false);
                menuRef.current?.focus({ preventScroll: true });
              }}
            >
              <X size={15} aria-hidden />
            </IconButton>
          </div>

          <Button
            variant="primary"
            className="xpt-new-btn"
            onClick={startNewChat}
          >
            <Plus size={15} aria-hidden />
            New chat
          </Button>

          <div className="xpt-search">
            <Search size={14} aria-hidden />
            <Input
              aria-label="Search chats"
              placeholder="Search chats"
              className="xpt-search-input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          <nav className="xpt-history" aria-label="Conversations">
            {grouped.length ? (
              grouped.map(({ group, items }) => (
                <div className="xpt-history-group" key={group}>
                  <h3 className="xpt-history-label">{group}</h3>
                  <ul className="xpt-history-list">
                    {items.map((conversation) => {
                      const selected = conversation.id === activeId;
                      return (
                        <li key={conversation.id}>
                          <Button
                            variant="ghost"
                            className="xpt-history-item"
                            aria-current={selected ? "true" : undefined}
                            onClick={() => openConversation(conversation.id)}
                          >
                            <span className="xpt-history-title">
                              <span>{conversation.title}</span>
                              {conversation.id === activeId &&
                              activeStreaming ? (
                                <Ellipsis size={14} aria-hidden />
                              ) : null}
                              <span className="xpt-history-time">
                                {conversation.time}
                              </span>
                            </span>
                            <span className="xpt-history-preview">
                              {conversation.preview}
                            </span>
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            ) : (
              <p className="xpt-history-empty">
                No chats match “{query.trim()}”.
              </p>
            )}
          </nav>

          <div className="xpt-side-foot">
            <Avatar name="Alex Mokoena" size="sm" tone="neutral" />
            <span className="xpt-side-user">
              <strong>Alex Mokoena</strong>
              <small>{workspaceName}</small>
            </span>
            <Ellipsis size={15} aria-hidden />
          </div>
        </aside>

        <div className="xpt-main">
          <header className="xpt-main-head">
            <IconButton
              ref={menuRef}
              label="Open chat history"
              size="sm"
              className="xpt-menu-btn"
              aria-expanded={sidebarOpen}
              aria-controls="xpt-chat-history"
              onClick={() => setSidebarOpen((previous) => !previous)}
            >
              <PanelLeft size={16} aria-hidden />
            </IconButton>
            <div className="xpt-head-title">
              <h2>{active?.title ?? "New chat"}</h2>
              <span className="xpt-head-meta">
                <span
                  className="xpt-head-dot"
                  data-active={activeStreaming ? "true" : "false"}
                  aria-hidden="true"
                />
                {activeStreaming
                  ? `${productName} is replying…`
                  : `${selectedModel.name} · Synthetic preview`}
              </span>
            </div>
            <div className="xpt-head-actions">
              <Button
                ref={contextBtnRef}
                size="sm"
                variant="ghost"
                className="xpt-context-btn"
                aria-label="Context"
                aria-pressed={contextOpen}
                aria-controls="xpt-chat-context"
                onClick={() => setContextOpen((previous) => !previous)}
              >
                <Layers size={15} aria-hidden />
                <span className="xpt-btn-label">Context</span>
              </Button>
            </div>
          </header>

          <div
            ref={threadRef}
            className="xpt-thread"
            role="log"
            aria-label="Messages"
            tabIndex={0}
            onScroll={onThreadScroll}
          >
            <div className="xpt-thread-inner">
              {active?.messages.length ? (
                <>
                  <div className="xpt-day">
                    <span>Today</span>
                  </div>
                  {active.messages.map((message) => {
                    const isUser = message.role === "user";
                    const editing = editingId === message.id;
                    return (
                      <MessageBubble
                        key={message.id}
                        role={message.role}
                        author={message.author}
                        time={message.time}
                        avatar={
                          isUser ? undefined : (
                            <ProductMark product={product} size={15} />
                          )
                        }
                        busy={message.pending}
                        busyLabel="Replying…"
                        badge={
                          message.stopped ? (
                            <Badge tone="warning">Stopped</Badge>
                          ) : undefined
                        }
                        feedback={message.feedback ?? null}
                        copied={copiedId === message.id}
                        actions={
                          isUser
                            ? ["copy", "edit"]
                            : ["copy", "retry", "feedback"]
                        }
                        onCopy={() => copyMessage(message)}
                        onRetry={() => retryMessage(message)}
                        onFeedback={(value) =>
                          toggleFeedback(message.id, value)
                        }
                        editing={editing}
                        editValue={editing ? editValue : undefined}
                        onEdit={
                          isUser
                            ? () => {
                                setEditingId(message.id);
                                setEditValue(message.text);
                              }
                            : undefined
                        }
                        onEditChange={setEditValue}
                        onEditSave={() => saveEdit(message.id)}
                        onEditCancel={() => {
                          setEditingId(null);
                          setEditValue("");
                        }}
                        tools={
                          message.tool ? (
                            <div className="xpt-tool-stack">
                              <ToolCall
                                name="read_file"
                                summary="config/runner.yaml"
                                status="done"
                                input={'{"path":"config/runner.yaml"}'}
                                result="timeout_ms: 1200"
                              />
                              <ToolCall
                                name="search_logs"
                                summary="run #4812"
                                status="done"
                                input={'{"run":"4812","step":"fetch_invoices"}'}
                                result="fetch_invoices timed out after 1200 ms"
                              />
                            </div>
                          ) : undefined
                        }
                        approval={
                          message.approval ? (
                            <ToolApproval
                              title="Raise runner timeout to 4000 ms?"
                              detail="Edit config/runner.yaml · one line"
                              status={message.approval}
                              onApprove={() =>
                                resolveApproval(message.id, "approved")
                              }
                              onDeny={() =>
                                resolveApproval(message.id, "denied")
                              }
                              approvedText="Approved in preview"
                              deniedText="Denied — no files changed"
                            />
                          ) : undefined
                        }
                      >
                        {isUser ? (
                          message.text
                        ) : (
                          <Markdown source={message.text} />
                        )}
                        {message.attachments?.length ? (
                          <AttachmentList
                            files={message.attachments}
                            label="Sent attachments"
                            className="xpt-msg-files"
                          />
                        ) : null}
                      </MessageBubble>
                    );
                  })}
                </>
              ) : (
                <div className="xpt-welcome">
                  <span className="xpt-welcome-mark">
                    <ProductMark product={product} size={30} />
                  </span>
                  <h3>What should we look at?</h3>
                  <p>
                    Ask about a run, a file or a failing check in{" "}
                    {workspaceName}.
                  </p>
                  <div className="xpt-suggestions">
                    {chatSuggestions.map((suggestion) => (
                      <Button
                        key={suggestion}
                        size="sm"
                        variant="secondary"
                        className="xpt-suggest-btn"
                        disabled={!!streaming}
                        onClick={() => send(suggestion)}
                      >
                        <ArrowUpRight size={14} aria-hidden />
                        {suggestion}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {showJump && active?.messages.length ? (
              <div className="xpt-jump">
                <Button
                  size="sm"
                  variant="secondary"
                  className="xpt-jump-btn"
                  onClick={jumpToLatest}
                >
                  Jump to latest
                </Button>
              </div>
            ) : null}
          </div>

          <div className="xpt-composer-dock">
            <div className="xpt-composer-inner">
              <ConversationComposer
                variant="agent"
                value={draft}
                onChange={setDraft}
                onSend={send}
                onStop={stopStreaming}
                streaming={activeStreaming}
                label="Message"
                placeholder={`Message ${productName}…`}
                maxHeight={132}
                className="xpt-composer"
                models={chatModels}
                model={model}
                onModelChange={setModel}
                attachments={attachments}
                onAttach={addAttachments}
                onRemoveAttachment={removeAttachment}
                accept=".txt,.log,.md,.yaml,.yml,.json,.png,.jpg,.jpeg"
              />
              <div className="xpt-composer-foot">
                <span>Synthetic preview · nothing leaves this page</span>
                <span className="xpt-composer-hint">
                  Enter to send · Shift+Enter for a new line
                </span>
              </div>
            </div>
            <span className="xpt-sr" role="status" aria-live="polite">
              {status}
            </span>
          </div>
        </div>

        <aside
          className="xpt-context"
          id="xpt-chat-context"
          aria-label="Context"
        >
          <div className="xpt-context-head">
            <h3>Context</h3>
            <IconButton
              label="Close context"
              size="sm"
              onClick={() => setContextOpen(false)}
            >
              <X size={15} aria-hidden />
            </IconButton>
          </div>
          <div className="xpt-context-scroll">
            <section
              className="xpt-context-section"
              aria-label="Workspace files"
            >
              <h4>Workspace</h4>
              <div className="xpt-context-list">
                {contextFiles.map((file) => (
                  <Button
                    key={file.name}
                    variant="ghost"
                    size="sm"
                    className="xpt-context-item"
                    onClick={() => addContext(file.name)}
                  >
                    <FileText size={15} aria-hidden />
                    <span className="xpt-context-copy">
                      <strong>{file.name}</strong>
                      <small>{file.meta}</small>
                    </span>
                  </Button>
                ))}
              </div>
            </section>
            <section
              className="xpt-context-section"
              aria-label="Session details"
            >
              <h4>Session</h4>
              <dl className="xpt-context-facts">
                <div>
                  <dt>Model</dt>
                  <dd>{selectedModel.name}</dd>
                </div>
                <div>
                  <dt>Permissions</dt>
                  <dd>Ask first</dd>
                </div>
                <div>
                  <dt>Data</dt>
                  <dd>Synthetic only</dd>
                </div>
              </dl>
            </section>
            <p className="xpt-context-note">
              Pick a file to mention it in your next message.
            </p>
          </div>
        </aside>

        <button
          type="button"
          className="xpt-scrim"
          aria-label="Close panels"
          tabIndex={-1}
          onClick={closePanels}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* System pages                                                               */
/* -------------------------------------------------------------------------- */

type SystemPageId = "404" | "403" | "maintenance" | "offline";
type ResultTone = "info" | "success" | "warning";

interface SystemResult {
  id: string;
  tone: ResultTone;
  text: string;
}

const systemOptions: readonly {
  value: SystemPageId;
  label: string;
  icon: ReactNode;
}[] = [
  {
    value: "404",
    label: "404",
    icon: <Compass size={14} aria-hidden />,
  },
  {
    value: "403",
    label: "403",
    icon: <Lock size={14} aria-hidden />,
  },
  {
    value: "maintenance",
    label: "Maintenance",
    icon: <Server size={14} aria-hidden />,
  },
  {
    value: "offline",
    label: "Offline",
    icon: <Globe size={14} aria-hidden />,
  },
];

const systemIcons: Record<SystemPageId, typeof Compass> = {
  "404": Compass,
  "403": Lock,
  maintenance: Server,
  offline: Globe,
};

export function SystemTemplate({
  product,
  workspaceName,
}: ExperienceTemplateProps) {
  const productName = productNameFor(product);
  const titleId = useId();
  const timerRef = useRef<number | null>(null);
  const [page, setPage] = useState<SystemPageId>("404");
  const [result, setResult] = useState<SystemResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [requested, setRequested] = useState(false);
  const [notified, setNotified] = useState(false);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  function clearTimer() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  function selectPage(next: SystemPageId) {
    clearTimer();
    setPage(next);
    setResult(null);
    setBusy(false);
    setRequested(false);
    setNotified(false);
  }

  function checkLater(kind: "status" | "offline") {
    if (busy) return;
    clearTimer();
    setBusy(true);
    setResult(null);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setBusy(false);
      setResult(
        kind === "status"
          ? {
              id: "status",
              tone: "info",
              text: "Update on track. Expected back at 10:30 SAST.",
            }
          : {
              id: "offline",
              tone: "warning",
              text: "Still offline in this preview. Your draft is saved.",
            },
      );
    }, 650);
  }

  const PageIcon = systemIcons[page];
  const copy: Record<
    SystemPageId,
    { code: string; title: string; body: string }
  > = {
    "404": {
      code: "404",
      title: "Page not found",
      body: "This link may be outdated, or the page has moved.",
    },
    "403": {
      code: "403",
      title: "You need access",
      body: `You need the Viewer role for ${workspaceName}.`,
    },
    maintenance: {
      code: "Maintenance",
      title: "Back after a short update",
      body: `${productName} is applying an update. Your work is saved.`,
    },
    offline: {
      code: "Offline",
      title: "You're offline",
      body: "Changes are saved on this device and sync when you reconnect.",
    },
  };
  const current = copy[page];

  return (
    <div className="xpt-root xpt-sys" data-template="system" data-page={page}>
      <div className="xpt-sys-shell">
        <header className="xpt-sys-bar">
          <div className="xpt-sys-brand">
            <ProductMark product={product} size={20} />
            <strong>{productName}</strong>
            <span className="xpt-sys-sep" aria-hidden="true">
              /
            </span>
            <span className="xpt-sys-workspace">{workspaceName}</span>
          </div>
          <Badge>Synthetic preview</Badge>
        </header>

        <div className="xpt-sys-body">
          <div className="xpt-sys-stage">
            <SegmentedControl<SystemPageId>
              label="System page"
              className="xpt-sys-switch"
              size="sm"
              value={page}
              options={systemOptions}
              onChange={selectPage}
            />

            <section className="xpt-sys-card" aria-labelledby={titleId}>
              <span className="xpt-sys-glyph" aria-hidden="true">
                <PageIcon size={24} />
              </span>
              <p className="xpt-sys-code">{current.code}</p>
              <h2 id={titleId} className="xpt-sys-title">
                {current.title}
              </h2>
              <p className="xpt-sys-copy">{current.body}</p>

              <div className="xpt-sys-actions">
                {page === "404" ? (
                  <>
                    <Button
                      variant="primary"
                      className="xpt-sys-btn"
                      onClick={() =>
                        setResult({
                          id: "overview",
                          tone: "success",
                          text: `Opened the ${workspaceName} overview in this preview.`,
                        })
                      }
                    >
                      <House size={15} aria-hidden />
                      Back to workspace
                    </Button>
                    <Button
                      variant="secondary"
                      className="xpt-sys-btn"
                      onClick={() =>
                        setResult({
                          id: "report",
                          tone: "info",
                          text: "Reported to workspace admins.",
                        })
                      }
                    >
                      <CircleAlert size={15} aria-hidden />
                      Report broken link
                    </Button>
                  </>
                ) : null}

                {page === "403" ? (
                  <>
                    <Button
                      variant="primary"
                      className="xpt-sys-btn"
                      disabled={requested}
                      onClick={() => {
                        setRequested(true);
                        setResult({
                          id: "request",
                          tone: "success",
                          text: "Access request sent to workspace admins.",
                        });
                      }}
                    >
                      {requested ? (
                        <Check size={15} aria-hidden />
                      ) : (
                        <ShieldCheck size={15} aria-hidden />
                      )}
                      {requested ? "Request sent" : "Request access"}
                    </Button>
                    <Button
                      variant="secondary"
                      className="xpt-sys-btn"
                      onClick={() =>
                        setResult({
                          id: "account",
                          tone: "info",
                          text: "Account switcher opened in this preview.",
                        })
                      }
                    >
                      <UserRound size={15} aria-hidden />
                      Use another account
                    </Button>
                  </>
                ) : null}

                {page === "maintenance" ? (
                  <>
                    <Button
                      variant="primary"
                      className="xpt-sys-btn"
                      loading={busy}
                      onClick={() => checkLater("status")}
                    >
                      {busy ? null : <RefreshCw size={15} aria-hidden />}
                      Check status
                    </Button>
                    <Button
                      variant="secondary"
                      className="xpt-sys-btn"
                      disabled={notified}
                      onClick={() => {
                        setNotified(true);
                        setResult({
                          id: "notify",
                          tone: "success",
                          text: "We'll send one email when it's back.",
                        });
                      }}
                    >
                      {notified ? (
                        <Check size={15} aria-hidden />
                      ) : (
                        <Bell size={15} aria-hidden />
                      )}
                      {notified ? "Notification on" : "Notify me when ready"}
                    </Button>
                  </>
                ) : null}

                {page === "offline" ? (
                  <>
                    <Button
                      variant="primary"
                      className="xpt-sys-btn"
                      loading={busy}
                      onClick={() => checkLater("offline")}
                    >
                      {busy ? null : <RefreshCw size={15} aria-hidden />}
                      Try again
                    </Button>
                    <Button
                      variant="secondary"
                      className="xpt-sys-btn"
                      onClick={() =>
                        setResult({
                          id: "draft",
                          tone: "success",
                          text: "Opened “Offline launch notes” from this device.",
                        })
                      }
                    >
                      <FileText size={15} aria-hidden />
                      Open saved draft
                    </Button>
                  </>
                ) : null}
              </div>

              <div className="xpt-sys-feedback">
                {result ? (
                  <Callout
                    tone={result.tone}
                    role="status"
                    className="xpt-sys-callout"
                  >
                    {result.text}
                  </Callout>
                ) : null}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
