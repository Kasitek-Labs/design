import { StrictMode, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  DesignProvider,
  AppearanceSettings,
  defaults,
  accents,
  type Appearance,
  Card,
  Modal,
  IconButton,
} from "@kasitek-labs/design";
import {
  Menu,
  Moon,
  Sun,
  Table2,
  SlidersHorizontal,
  MessageSquare,
  Layers,
  Type,
  ChevronRight,
} from "@kasitek-labs/design/icons";
import "@kasitek-labs/design/styles.css";
import "./site.css";
import { Actions, Forms, Chat, Projects, Snippet } from "./examples";
import logo from "./kasitek.png";

const pages = [
  { id: "appearance", title: "Appearance", icon: SlidersHorizontal },
  { id: "actions", title: "Actions & feedback", icon: Layers },
  { id: "forms", title: "Forms", icon: Type },
  { id: "table", title: "Data table", icon: Table2 },
  { id: "chat", title: "Chat", icon: MessageSquare },
];
const snippets = {
  actions:
    "import { Button } from '@kasitek-labs/design'\n\n<Button variant=\"primary\">Save</Button>",
  forms:
    'import { TextField } from \'@kasitek-labs/design\'\n\n<TextField type="email" label="Email" required />',
  table:
    "import { DataTable } from '@kasitek-labs/design/table'\n\n<DataTable label=\"Projects\" rows={projects}\n  rowKey={row => row.id}\n  columns={[{ key: 'name', label: 'Name', cell: row => row.name }]}\n/>",
  chat: "import { ChatComposer } from '@kasitek-labs/design/chat'\n\n<ChatComposer value={draft} onChange={setDraft}\n  onSend={send} streaming={busy} onStop={stop} />",
};
const initial: Appearance = { ...defaults, mode: "dark" };
const key = "kasitek-design:catalogue:v1";
function load(): Appearance {
  try {
    const s = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      s &&
      accents.includes(s.accent) &&
      ["light", "system", "dark"].includes(s.mode) &&
      ["compact", "comfortable"].includes(s.density) &&
      [s.uiSize, s.contentSize, s.codeSize].every(
        (n) => Number.isInteger(n) && n >= 11 && n <= 24,
      )
    )
      return s;
  } catch {
    /* Storage can be unavailable on file URLs. */
  }
  return initial;
}
function readPage() {
  return pages.find((p) => p.id === location.hash.slice(1)) ?? pages[0];
}
function App() {
  const [page, setPage] = useState(readPage);
  const [prefs, setPrefs] = useState(load);
  const [drawer, setDrawer] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch {
      /* Keep settings in memory. */
    }
  }, [prefs]);
  useEffect(() => {
    function route() {
      setPage(readPage());
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  const nav = (
    <nav aria-label="Catalogue">
      {pages.map(({ id, title, icon: Icon }, i) => (
        <div key={id}>
          {i < 2 && (
            <div className="navlabel">
              {i === 0 ? "Foundations" : "Components"}
            </div>
          )}
          <a
            href={"#" + id}
            aria-current={page.id === id ? "page" : undefined}
            onClick={() => setDrawer(false)}
          >
            <Icon size={16} strokeWidth={1.7} />
            {title}
          </a>
        </div>
      ))}
    </nav>
  );
  const isDark =
    prefs.mode === "dark" ||
    (prefs.mode === "system" &&
      matchMedia("(prefers-color-scheme:dark)").matches);
  return (
    <DesignProvider {...prefs} className="catalogue">
      <aside>
        <div className="wordmark">
          <img src={logo} alt="" />
          KasiTek Design
        </div>
        {nav}
      </aside>
      <main>
        <header className="top row">
          <div className="row start">
            <IconButton
              label="Menu"
              className="menu"
              onClick={() => setDrawer(true)}
            >
              <Menu />
            </IconButton>
            <span className="trail">
              {page.id === "appearance" ? "Foundations" : "Components"}
              <ChevronRight size={14} />
            </span>
            {page.title}
          </div>
          <IconButton
            label="Switch theme"
            onClick={() =>
              setPrefs({ ...prefs, mode: isDark ? "light" : "dark" })
            }
          >
            {isDark ? <Sun /> : <Moon />}
          </IconButton>
        </header>
        <article>
          <h1>{page.title}</h1>
          {page.id === "appearance" ? (
            <div className="layout">
              <Card className="stack">
                <h2>Preferences</h2>
                <AppearanceSettings
                  value={prefs}
                  onChange={setPrefs}
                  resetTo={initial}
                />
              </Card>
              <div className="stack">
                <Chat />
                <Projects />
              </div>
            </div>
          ) : (
            <div className="layout examples">
              {page.id === "actions" ? (
                <Actions />
              ) : page.id === "forms" ? (
                <Forms />
              ) : page.id === "table" ? (
                <Projects search />
              ) : (
                <Chat />
              )}
              <Snippet
                key={page.id}
                code={snippets[page.id as keyof typeof snippets]}
              />
            </div>
          )}
        </article>
      </main>
      <Modal
        open={drawer}
        title="KasiTek Design"
        onClose={() => setDrawer(false)}
      >
        {nav}
      </Modal>
    </DesignProvider>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
