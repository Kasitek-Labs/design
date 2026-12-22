import { useState, useRef, useEffect, useId } from "react";
import {
  Badge,
  Button,
  Callout,
  Card,
  IconButton,
  Input,
  Modal,
  PasswordField,
  Select,
  type SelectOption,
  Switch,
  Text,
  Textarea,
  TextField,
} from "@kasitek-labs/design";
import { DataTable, type Sort } from "@kasitek-labs/design/table";
import { ChatComposer } from "@kasitek-labs/design/chat";
import {
  ProductMark,
  productBrands,
  type MarkSurface,
  type Product,
} from "@kasitek-labs/design/brand";
import {
  Check,
  CircleAlert,
  CircleCheck,
  Plus,
  Search,
  UserPlus,
} from "@kasitek-labs/design/icons";

const products: Array<{
  name: Product;
  status: "Live" | "Draft" | "Paused";
  runs: number;
}> = [
  { name: "nexus", status: "Live", runs: 1284 },
  { name: "spectra", status: "Live", runs: 842 },
  { name: "ripple", status: "Draft", runs: 36 },
  { name: "vessel", status: "Paused", runs: 159 },
];

const tones = {
  Live: "success",
  Draft: "neutral",
  Paused: "warning",
} as const;

const assistantOptions: SelectOption[] = [
  { value: "Nexus", label: "Nexus" },
  { value: "Spectra", label: "Spectra" },
];
const roleOptions: SelectOption[] = [
  { value: "Viewer", label: "Viewer" },
  { value: "Editor", label: "Editor" },
  { value: "Admin", label: "Admin" },
];
const markSizeOptions: SelectOption[] = [16, 24, 36, 48].map((n) => ({
  value: String(n),
  label: n + " px",
}));
const markSurfaceOptions: SelectOption<MarkSurface>[] = [
  { value: "auto", label: "Auto" },
  { value: "dark", label: "On dark" },
  { value: "light", label: "On light" },
  { value: "mono", label: "Monochrome" },
];

export function ProjectsDemo({ search = false }: { search?: boolean }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort<"name" | "status" | "runs">>();
  const rows = products.filter((p) => p.name.includes(query.toLowerCase()));
  if (sort) {
    rows.sort(
      (a, b) =>
        String(a[sort.key]).localeCompare(String(b[sort.key]), "en", {
          numeric: true,
        }) * (sort.direction === "asc" ? 1 : -1),
    );
  }
  return (
    <div className="stack" data-demo="table">
      {search && (
        <Input
          type="search"
          aria-label="Search products"
          value={query}
          placeholder="Search products…"
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      <DataTable
        label="Products"
        rows={rows}
        rowKey={(p) => p.name}
        sort={sort}
        onSort={setSort}
        columns={[
          {
            key: "name",
            label: "Product",
            sortable: true,
            cell: (p) => (
              <span className="product">
                <ProductMark product={p.name} size={18} />
                <span aria-hidden>{p.name}</span>
              </span>
            ),
          },
          {
            key: "status",
            label: "Status",
            sortable: true,
            cell: (p) => <Badge tone={tones[p.status]}>{p.status}</Badge>,
          },
          {
            key: "runs",
            label: "Runs",
            sortable: true,
            cell: (p) => p.runs.toLocaleString("en-US"),
          },
        ]}
      />
    </div>
  );
}

export function ChatDemo() {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [model, setModel] = useState("Nexus");

  useEffect(() => {
    if (!busy) return;
    const id = window.setTimeout(() => {
      setBusy(false);
      setMessages((prev) => [...prev, model + " · Preview complete"]);
    }, 1800);
    return () => window.clearTimeout(id);
  }, [busy, model]);

  return (
    <Card className="stack" data-demo="chat">
      <div className="row">
        <h2>Conversation</h2>
        <Badge>Preview</Badge>
      </div>
      <div className="reply">
        <Text variant="content">
          Nexus and Spectra are live. Ripple is still in draft. Run the checks
          before deploying.
        </Text>
        <pre>
          <Text variant="code">npm run test --workspace ripple</Text>
        </pre>
      </div>
      <div role="log" className="messages">
        {messages.map((text, i) => (
          <Text variant="content" key={i}>
            {text}
          </Text>
        ))}
        {busy && <Text variant="muted">Working…</Text>}
      </div>
      <ChatComposer
        value={draft}
        onChange={setDraft}
        streaming={busy}
        onStop={() => setBusy(false)}
        onSend={(msg) => {
          setMessages((prev) => [...prev, msg]);
          setDraft("");
          setBusy(true);
        }}
        tools={
          <Select
            aria-label="Assistant"
            disabled={busy}
            value={model}
            options={assistantOptions}
            onChange={(next) => setModel(next)}
          />
        }
      />
    </Card>
  );
}

export function ButtonsDemo() {
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => {
      setSaved(true);
      setPending(false);
    }, 1200);
    return () => clearTimeout(id);
  }, [pending]);

  return (
    <div className="stack" data-demo="button">
      <Card className="stack">
        <h2>Variants</h2>
        <div className="row start">
          <Button variant="primary">
            <Plus />
            New project
          </Button>
          <Button
            loading={pending}
            onClick={() => {
              setSaved(false);
              setPending(true);
            }}
          >
            {saved ? (
              <>
                <Check />
                Saved
              </>
            ) : pending ? (
              "Saving…"
            ) : (
              "Save"
            )}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setSaved(false);
              setPending(false);
            }}
          >
            Reset
          </Button>
          <Button variant="danger">Delete</Button>
          <Button disabled>Deploy</Button>
        </div>
      </Card>
      <Card className="stack">
        <h2>Sizes &amp; icon buttons</h2>
        <div className="row start">
          <Button size="sm" variant="primary">
            Small primary
          </Button>
          <Button>Medium</Button>
          <Button size="lg">Large</Button>
          <IconButton label="Search items" variant="secondary">
            <Search />
          </IconButton>
          <IconButton label="Add item" variant="ghost">
            <Plus />
          </IconButton>
        </div>
      </Card>
    </div>
  );
}

export function FeedbackDemo() {
  return (
    <div className="stack" data-demo="feedback">
      <Card className="stack">
        <h2>Badges</h2>
        <div className="row start">
          <Badge>Draft</Badge>
          <Badge tone="success">Live</Badge>
          <Badge tone="info">Building</Badge>
          <Badge tone="warning">Paused</Badge>
          <Badge tone="danger">Failed</Badge>
        </div>
      </Card>
      <Card className="stack">
        <h2>Callouts</h2>
        <Callout tone="info">Preview expires in 24 hours.</Callout>
        <Callout tone="success">
          <span className="row start">
            <CircleCheck size={16} />
            All checks passed.
          </span>
        </Callout>
        <Callout tone="warning">
          <span className="row start">
            <CircleAlert size={16} />
            Rate limit approaching.
          </span>
        </Callout>
        <Callout tone="danger">
          Build failed. Check the deployment logs.
        </Callout>
      </Card>
    </div>
  );
}

export function SurfaceDemo() {
  return (
    <div className="stack" data-demo="surface">
      <Card className="stack">
        <div className="row">
          <h2>Workspace summary</h2>
          <Badge tone="success">Active</Badge>
        </div>
        <Text variant="ui">Interface text follows the UI size preference.</Text>
        <Text variant="content">
          Reading text adapts independently for messages, docs and summaries.
        </Text>
        <pre>
          <Text variant="code">
            import &#123; Card, Text &#125; from '@kasitek-labs/design'
          </Text>
        </pre>
        <Text variant="muted">
          Secondary labels remain legible at 11px minimum.
        </Text>
      </Card>
    </div>
  );
}

export function FormsDemo() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const messageId = useId();

  return (
    <div className="stack" data-demo="forms">
      <Card>
        <form
          className="stack"
          noValidate
          onChange={() => setSent(false)}
          onSubmit={(e) => {
            e.preventDefault();
            if (!ref.current?.validity.valid) {
              setError("Enter a valid email address.");
              ref.current?.focus();
              return;
            }
            setSent(true);
          }}
        >
          <h2>Invite a member</h2>
          <TextField
            label="Email"
            ref={ref}
            required
            type="email"
            value={email}
            placeholder="name@example.com"
            error={error}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
          />
          <Select label="Role" defaultValue="Viewer" options={roleOptions} />
          <div className="kt-field">
            <label htmlFor={messageId}>Message</label>
            <Textarea id={messageId} rows={3} />
          </div>
          <Switch label="Send a welcome message" defaultChecked />
          <div className="row start">
            <Button type="submit" variant="primary">
              <UserPlus />
              Preview invite
            </Button>
          </div>
          {sent && (
            <Callout tone="success" role="status">
              Invitation ready for {email}.
            </Callout>
          )}
        </form>
      </Card>
      <Card className="stack">
        <h2>Workspace fields</h2>
        <TextField label="Project name" placeholder="Project name" />
        <PasswordField
          autoComplete="new-password"
          label="Demo password"
          defaultValue="test-only"
        />
        <TextField label="Workspace ID" defaultValue="ws_preview_01" disabled />
      </Card>
    </div>
  );
}

export function ModalDemo() {
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);

  return (
    <Card className="stack" data-demo="modal">
      <h2>Confirmation &amp; form dialog</h2>
      <div className="row start">
        <Button variant="primary" onClick={() => setOpen(true)}>
          <Plus />
          New project
        </Button>
        {added && (
          <Button variant="ghost" onClick={() => setAdded(false)}>
            Reset
          </Button>
        )}
      </div>
      {added && (
        <Callout tone="success" role="status">
          Project created in preview.
        </Callout>
      )}
      <Modal open={open} title="New project" onClose={() => setOpen(false)}>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(false);
            setAdded(true);
          }}
        >
          <TextField
            data-autofocus
            label="Project name"
            required
            pattern=".*\S.*"
          />
          <div className="row end">
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit">
              Create project
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}

export function BrandMarkDemo() {
  const [size, setSize] = useState(36);
  const [surface, setSurface] = useState<MarkSurface>("auto");

  return (
    <Card className="stack" data-demo="brand">
      <div className="row">
        <h2>Interactive preview</h2>
        <div className="row start">
          <Select
            aria-label="Mark size"
            value={String(size)}
            options={markSizeOptions}
            onChange={(next) => setSize(Number(next))}
          />
          <Select
            aria-label="Mark surface"
            value={surface}
            options={markSurfaceOptions}
            onChange={(next) => setSurface(next)}
          />
        </div>
      </div>
      <div
        className={
          surface === "light"
            ? "brand-stage is-light"
            : surface === "dark"
              ? "brand-stage is-dark"
              : "brand-stage"
        }
      >
        {productBrands.map((brand) => (
          <div className="brand-cell" key={brand.id}>
            <ProductMark product={brand.id} size={size} surface={surface} />
            <Text variant="muted" aria-hidden="true">
              {brand.name}
            </Text>
          </div>
        ))}
      </div>
    </Card>
  );
}
