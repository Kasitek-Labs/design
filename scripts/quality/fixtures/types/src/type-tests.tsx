import { useState } from "react";
import {
  AppearanceSettings,
  Badge,
  Button,
  Callout,
  Card,
  DesignProvider,
  IconButton,
  Modal,
  PasswordField,
  Select,
  Switch,
  Text,
  Textarea,
  TextField,
  accents,
  defaults,
  type Appearance,
} from "@kasitek-labs/design";
import { DataTable, type Sort } from "@kasitek-labs/design/table";
import { ChatComposer } from "@kasitek-labs/design/chat";
import { CodeBlock, Markdown, formatBytes } from "@kasitek-labs/design/editor";
import { ProductMark } from "@kasitek-labs/design/brand";
import { ProviderIcon } from "@kasitek-labs/design/integrations";
import { AppShell } from "@kasitek-labs/design/shell";
import { Sparkline } from "@kasitek-labs/design/charts";
import { Plus } from "@kasitek-labs/design/icons";
import "@kasitek-labs/design/styles.css";

export function TypeTests() {
  const [prefs, setPrefs] = useState<Appearance>({
    ...defaults,
    mode: "light",
    accent: "nexus",
    density: "compact",
  });
  const [sort, setSort] = useState<Sort<"name">>();
  const [text, setText] = useState("");
  return (
    <DesignProvider {...prefs}>
      <Button variant="primary" size="sm" loading={false} onClick={() => {}}>
        <Plus size={14} />
        Save
      </Button>
      <IconButton label="Menu">
        <Plus />
      </IconButton>
      <TextField
        label="Name"
        hint="Shown in lists"
        error="Required"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <PasswordField label="Secret" />
      <Switch label="Notifications" checked onChange={() => {}} />
      <Select
        label="Role"
        name="role"
        defaultValue="viewer"
        options={[
          { value: "viewer", label: "Viewer" },
          { value: "admin", label: "Admin" },
        ]}
      />
      <Textarea rows={2} />
      <Badge tone="success">Live</Badge>
      <Callout tone="info">Preview</Callout>
      <Card>
        <Text variant="content">Body copy</Text>
      </Card>
      <AppearanceSettings
        value={prefs}
        onChange={setPrefs}
        resetTo={defaults}
      />
      <Modal open={false} title="Confirm" onClose={() => {}}>
        Body
      </Modal>
      <DataTable
        label="Projects"
        rows={[{ id: "1", name: "One" }]}
        rowKey={(row) => row.id}
        sort={sort}
        onSort={setSort}
        columns={[
          {
            key: "name",
            label: "Name",
            sortable: true,
            cell: (row) => row.name,
          },
        ]}
      />
      <ChatComposer
        value={text}
        onChange={setText}
        onSend={(message) => {
          void message;
        }}
      />
      <Markdown source="# Hello" />
      <CodeBlock code="const answer = 42" language="ts" copyable />
      <ProductMark product="nexus" size={18} />
      <ProviderIcon name="openai" />
      <AppShell sidebar={<div>Sidebar</div>}>
        <div>Content</div>
      </AppShell>
      <Sparkline data={[1, 2, 3]} label="Trend" />
      <Text variant="muted">
        {formatBytes(1024)} {accents[0]}
      </Text>
      {/* @ts-expect-error unknown button variant must fail to type-check */}
      <Button variant="unknown">Nope</Button>
      {/* @ts-expect-error DataTable requires an accessible label */}
      <DataTable
        rows={[{ id: "1" }]}
        rowKey={(row: { id: string }) => row.id}
        columns={[]}
      />
    </DesignProvider>
  );
}
