import { StrictMode, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AppearanceSettings,
  Button,
  DesignProvider,
  IconButton,
  Input,
  Modal,
  Text,
  accents,
  defaults,
  type Appearance,
} from "@kasitek-labs/design";
import {
  ChevronRight,
  Lock,
  Menu,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
} from "@kasitek-labs/design/icons";
import "@kasitek-labs/design/styles.css";
import "./site.css";
import { navPages, resolvePage } from "./registry";
import logo from "./kasitek.png";

const initial: Appearance = { ...defaults, mode: "dark" };
const STORAGE_KEY = "kasitek-design:site:v1";

function loadPrefs(): Appearance {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (
      raw &&
      accents.includes(raw.accent) &&
      ["light", "system", "dark"].includes(raw.mode) &&
      ["compact", "comfortable"].includes(raw.density) &&
      [raw.uiSize, raw.contentSize, raw.codeSize].every(
        (n) => Number.isInteger(n) && n >= 11 && n <= 24,
      )
    ) {
      return raw;
    }
  } catch {
    /* Storage can be unavailable on file URLs. */
  }
  return initial;
}

const groups = Array.from(new Set(navPages.map((p) => p.group)));

function App() {
  const [page, setPage] = useState(() => resolvePage(location.hash));
  const [prefs, setPrefs] = useState<Appearance>(loadPrefs);
  const [drawer, setDrawer] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [finderOpen, setFinderOpen] = useState(false);
  const [finderQuery, setFinderQuery] = useState("");
  const sidebarRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const sidebar = sidebarRef.current;
    const active = sidebar?.querySelector('[aria-current="page"]');
    if (!sidebar || !active) return;
    const bounds = sidebar.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.bottom > bounds.bottom || item.top < bounds.top)
      sidebar.scrollTop +=
        item.top - bounds.top - (bounds.height - item.height) / 2;
  }, [page.id]);
  const finderListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      /* Keep settings in memory. */
    }
  }, [prefs]);

  useEffect(() => {
    function onHash() {
      setPage(resolvePage(location.hash));
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        !e.defaultPrevented &&
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        setFinderQuery("");
        setFinderOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const matches = useMemo(() => {
    const q = finderQuery.trim().toLowerCase();
    if (!q) return navPages;
    return navPages.filter((p) =>
      `${p.title} ${p.group} ${p.keywords ?? ""}`.toLowerCase().includes(q),
    );
  }, [finderQuery]);

  function go(id: string) {
    location.hash = `#/${id}`;
    setDrawer(false);
    setFinderOpen(false);
  }

  const nav = (
    <nav aria-label="Site navigation">
      {groups.map((group) => (
        <div key={group} className="navgroup">
          <div className="navlabel">{group}</div>
          {navPages
            .filter((p) => p.group === group)
            .map(({ id, title, icon: Icon }) => (
              <a
                key={id}
                href={`#/${id}`}
                aria-current={page.id === id ? "page" : undefined}
                onClick={() => setDrawer(false)}
              >
                <Icon size={15} strokeWidth={1.7} aria-hidden />
                <span>{title}</span>
              </a>
            ))}
        </div>
      ))}
    </nav>
  );

  const isDark =
    prefs.mode === "dark" ||
    (prefs.mode === "system" &&
      matchMedia("(prefers-color-scheme:dark)").matches);

  return (
    <DesignProvider {...prefs} className="hub">
      <aside ref={sidebarRef}>
        <div className="wordmark-row">
          <a href="#/overview" className="wordmark">
            <img src={logo} alt="" width={24} height={24} />
            <span>KasiTek Design</span>
          </a>
          <span className="private-tag" title="Internal · noindex">
            <Lock size={12} strokeWidth={1.8} aria-hidden />
            <span className="visually-hidden">Internal</span>
          </span>
        </div>
        <button
          type="button"
          className="quick-find"
          aria-label="Quick find"
          onClick={() => {
            setFinderQuery("");
            setFinderOpen(true);
          }}
        >
          <Search size={14} strokeWidth={1.7} aria-hidden />
          <span>Search hub…</span>
          <kbd>Ctrl K</kbd>
        </button>
        {nav}
      </aside>

      <main>
        <header className="top row">
          <div className="row start top-left">
            <IconButton
              label="Menu"
              className="menu"
              onClick={() => setDrawer(true)}
            >
              <Menu />
            </IconButton>
            <span className="trail">
              {page.group}
              <ChevronRight size={14} aria-hidden />
            </span>
            <span className="crumb-title">{page.title}</span>
          </div>
          <div className="row start top-actions">
            <IconButton
              label="Search hub"
              className="mobile-search"
              onClick={() => {
                setFinderQuery("");
                setFinderOpen(true);
              }}
            >
              <Search />
            </IconButton>
            <IconButton
              label="Appearance settings"
              onClick={() => setAppearanceOpen(true)}
            >
              <SlidersHorizontal />
            </IconButton>
            <IconButton
              label="Switch theme"
              onClick={() =>
                setPrefs({ ...prefs, mode: isDark ? "light" : "dark" })
              }
            >
              {isDark ? <Sun /> : <Moon />}
            </IconButton>
          </div>
        </header>

        <article>
          <h1>{page.title}</h1>
          {page.render({ prefs, setPrefs, resetTo: initial })}
        </article>
      </main>

      <Modal
        open={drawer}
        title="KasiTek Design"
        onClose={() => setDrawer(false)}
      >
        {nav}
      </Modal>

      <Modal
        open={appearanceOpen}
        title="Appearance"
        onClose={() => setAppearanceOpen(false)}
      >
        <AppearanceSettings
          value={prefs}
          onChange={setPrefs}
          resetTo={initial}
        />
      </Modal>

      <Modal
        open={finderOpen}
        title="Quick find"
        onClose={() => setFinderOpen(false)}
      >
        <form
          className="stack-tight"
          onSubmit={(e) => {
            e.preventDefault();
            if (matches[0]) go(matches[0].id);
          }}
        >
          <Input
            data-autofocus
            type="search"
            aria-label="Search pages and components"
            placeholder="Search brand, standards, components…"
            value={finderQuery}
            onChange={(e) => setFinderQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                const first =
                  finderListRef.current?.querySelector<HTMLButtonElement>(
                    "button",
                  );
                first?.focus();
              }
            }}
          />
          <div
            ref={finderListRef}
            className="finder-list"
            onKeyDown={(e) => {
              if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
              const items = Array.from(
                finderListRef.current?.querySelectorAll<HTMLButtonElement>(
                  "button",
                ) ?? [],
              );
              const idx = items.indexOf(
                document.activeElement as HTMLButtonElement,
              );
              if (idx < 0 || !items.length) return;
              e.preventDefault();
              const next =
                e.key === "ArrowDown"
                  ? items[(idx + 1) % items.length]
                  : items[(idx - 1 + items.length) % items.length];
              next.focus();
            }}
          >
            {matches.map((item) => {
              const Icon = item.icon;
              return (
                <Button
                  key={item.id}
                  variant="ghost"
                  className="finder-item"
                  onClick={() => go(item.id)}
                >
                  <Icon size={15} strokeWidth={1.7} aria-hidden />
                  <span>{item.title}</span>
                  <Text variant="muted" className="finder-group">
                    {item.group}
                  </Text>
                </Button>
              );
            })}
            {matches.length === 0 && (
              <Text variant="muted" className="finder-empty">
                No matching pages.
              </Text>
            )}
          </div>
        </form>
      </Modal>
    </DesignProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
