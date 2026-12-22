import { useMemo, useState } from "react";
import {
  Button,
  Callout,
  Card,
  ConfirmationDialog,
  DesignProvider,
  IconButton,
  Modal,
  PasswordField,
  Text,
  TextField,
  ToastRegion,
  useToasts,
} from "@kasitek-labs/design";
import { DataTable, type Sort } from "@kasitek-labs/design/table";
import { KeyRound, Plus, Trash2 } from "@kasitek-labs/design/icons";
import "./api-key-screen.css";

type ApiKey = {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsed: string;
};

type SortKey = "name" | "createdAt" | "lastUsed";
type ColumnKey = SortKey | "actions";

// Synthetic fixture data only. The host application owns storage and secrets.
const initialKeys: ApiKey[] = [
  {
    id: "key-1",
    name: "CI agent",
    prefix: "kt_live_fx_7a21",
    createdAt: "2026-11-02",
    lastUsed: "2026-12-20",
  },
  {
    id: "key-2",
    name: "Spectra regression runner",
    prefix: "kt_live_fx_03bd",
    createdAt: "2026-11-18",
    lastUsed: "2026-12-21",
  },
];

export function ApiKeyScreen() {
  const [keys, setKeys] = useState<ApiKey[]>(initialKeys);
  const [sort, setSort] = useState<Sort<ColumnKey>>({
    key: "createdAt",
    direction: "desc",
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [revealed, setRevealed] = useState<string | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<ApiKey | null>(null);
  const { toasts, notify, dismiss } = useToasts();

  const rows = useMemo(() => {
    const factor = sort.direction === "asc" ? 1 : -1;
    return [...keys].sort((left, right) =>
      sort.key === "actions"
        ? 0
        : left[sort.key].localeCompare(right[sort.key], "en", {
            numeric: true,
          }) * factor,
    );
  }, [keys, sort]);

  function openCreate() {
    setName("");
    setNameError("");
    setCreateOpen(true);
  }

  function createKey() {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError("Enter a name so operators know what uses this key.");
      return;
    }
    const id = `key-${keys.length + 1}`;
    const next: ApiKey = {
      id,
      name: trimmed,
      prefix: `kt_live_fx_${String(keys.length + 1).padStart(4, "0")}`,
      createdAt: "2026-12-22",
      lastUsed: "Never",
    };
    setKeys((current) => [next, ...current]);
    setCreateOpen(false);
    setRevealed(`kt_live_fx_synthetic_${id}_not_a_real_secret`);
    notify({
      tone: "success",
      message: `Created key "${trimmed}". Copy it now; it will not be shown again.`,
    });
  }

  function revokeKey(key: ApiKey) {
    setKeys((current) => current.filter((item) => item.id !== key.id));
    setPendingRevoke(null);
    notify({ tone: "success", message: `Revoked ${key.name}.` });
  }

  return (
    <DesignProvider mode="system" accent="nexus" density="compact">
      <div className="api-keys-page">
        <header className="api-keys-header">
          <div className="api-keys-title">
            <Text variant="muted">Workspace · Production</Text>
            <h1>API keys</h1>
          </div>
          <Button variant="primary" onClick={openCreate}>
            <Plus size={14} aria-hidden />
            Create key
          </Button>
        </header>

        <Callout tone="info">
          <span className="api-keys-row">
            <KeyRound size={16} aria-hidden />
            Keys grant access to this workspace. Store them in a secret manager
            and revoke any key that leaks.
          </span>
        </Callout>

        <Card>
          {keys.length > 0 ? (
            <DataTable
              label="API keys"
              rows={rows}
              rowKey={(row) => row.id}
              sort={sort}
              onSort={setSort}
              columns={[
                {
                  key: "name",
                  label: "Name",
                  sortable: true,
                  cell: (row) => (
                    <span className="api-keys-stack">
                      <Text variant="ui">{row.name}</Text>
                      <Text variant="muted">
                        <code>{row.prefix}…</code>
                      </Text>
                    </span>
                  ),
                },
                {
                  key: "createdAt",
                  label: "Created",
                  sortable: true,
                  cell: (row) => <Text variant="muted">{row.createdAt}</Text>,
                },
                {
                  key: "lastUsed",
                  label: "Last used",
                  sortable: true,
                  cell: (row) => <Text variant="muted">{row.lastUsed}</Text>,
                },
                {
                  key: "actions",
                  label: "Actions",
                  cell: (row) => (
                    <IconButton
                      label={`Revoke ${row.name}`}
                      variant="ghost"
                      onClick={() => setPendingRevoke(row)}
                    >
                      <Trash2 size={15} aria-hidden />
                    </IconButton>
                  ),
                },
              ]}
            />
          ) : (
            <div className="api-keys-stack">
              <Text variant="ui">No API keys yet.</Text>
              <Text variant="muted">
                Create a key when an application needs programmatic access.
              </Text>
            </div>
          )}
        </Card>

        <Modal
          open={createOpen}
          title="Create API key"
          onClose={() => setCreateOpen(false)}
        >
          <form
            className="api-keys-form"
            onSubmit={(event) => {
              event.preventDefault();
              createKey();
            }}
          >
            <TextField
              data-autofocus
              label="Key name"
              hint="Synthetic fixture only; never paste a real key."
              value={name}
              error={nameError}
              onChange={(event) => {
                setName(event.target.value);
                if (nameError) setNameError("");
              }}
            />
            <div className="api-keys-form-actions">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Create key
              </Button>
            </div>
          </form>
        </Modal>

        <Modal
          open={revealed !== null}
          title="Copy your new key"
          onClose={() => setRevealed(null)}
          footer={
            <Button variant="primary" onClick={() => setRevealed(null)}>
              Done
            </Button>
          }
        >
          <div className="api-keys-stack">
            <Callout tone="warning">
              This synthetic test key is shown once. Copy it before closing.
            </Callout>
            <PasswordField
              label="API key"
              value={revealed ?? ""}
              readOnly
              hint="Fixture placeholder; the host application would send a one-time secret."
            />
          </div>
        </Modal>

        <ConfirmationDialog
          open={pendingRevoke !== null}
          title={`Revoke ${pendingRevoke?.name ?? "key"}?`}
          description="Applications using this key will fail immediately. This cannot be undone."
          tone="danger"
          confirmLabel="Revoke key"
          cancelLabel="Keep key"
          initialFocus="cancel"
          onClose={() => setPendingRevoke(null)}
          onConfirm={() => {
            if (pendingRevoke) revokeKey(pendingRevoke);
          }}
        />

        <ToastRegion
          toasts={toasts}
          onDismiss={dismiss}
          label="API key notifications"
        />
      </div>
    </DesignProvider>
  );
}
