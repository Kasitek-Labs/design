import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  Callout,
  IconButton,
  Input,
  PasswordField,
  Switch,
  Text,
  Textarea,
  TextField,
} from "@kasitek-labs/design";
import {
  ArrowRight,
  CircleCheck,
  Copy,
  Plus,
  Search,
  Settings2,
  X,
} from "@kasitek-labs/design/icons";
import { ProductMark } from "@kasitek-labs/design/brand";
import { ChatComposer } from "@kasitek-labs/design/chat";
import { DataTable } from "@kasitek-labs/design/table";
import type { ComponentSpec } from "../components/DocParts";

// These specimens inherit the site's current DesignProvider. Interaction happens on the linked demo.
export const previews: Record<string, ComponentSpec["previews"]> = {
  button: [
    {
      name: "Button",
      group: "Actions",
      keywords: "primary secondary action",
      example: (
        <div className="row">
          <Button variant="primary">
            <Plus />
            Create
          </Button>
          <Button>Cancel</Button>
        </div>
      ),
    },
    {
      name: "Icon button",
      group: "Actions",
      keywords: "copy settings",
      example: (
        <div className="row">
          <IconButton label="Copy" variant="secondary">
            <Copy />
          </IconButton>
          <IconButton label="Settings" variant="secondary">
            <Settings2 />
          </IconButton>
          <IconButton variant="primary" label="Add">
            <Plus />
          </IconButton>
        </div>
      ),
    },
  ],
  feedback: [
    {
      name: "Badge",
      group: "Feedback",
      keywords: "status",
      example: (
        <div className="row">
          <Badge tone="success">Active</Badge>
          <Badge tone="warning">Pending</Badge>
          <Badge>Draft</Badge>
        </div>
      ),
    },
    {
      name: "Callout",
      group: "Feedback",
      keywords: "alert success",
      example: (
        <Callout tone="success">
          <span className="row start">
            <CircleCheck size={16} />
            Changes saved
          </span>
        </Callout>
      ),
    },
  ],
  forms: [
    {
      name: "Input",
      group: "Forms",
      keywords: "search",
      example: (
        <Input aria-label="Project name" placeholder="Project name" readOnly />
      ),
    },
    {
      name: "Text field",
      group: "Forms",
      keywords: "email label",
      example: <TextField label="Email" value="alex@example.com" readOnly />,
    },
    {
      name: "Password field",
      group: "Forms",
      keywords: "visibility eye",
      example: (
        <PasswordField
          label="Password"
          autoComplete="off"
          value="example123"
          readOnly
        />
      ),
    },
    {
      name: "Switch",
      group: "Forms",
      keywords: "toggle",
      example: <Switch label="Notifications" defaultChecked />,
    },
    {
      name: "Textarea",
      group: "Forms",
      keywords: "multiline",
      example: (
        <Textarea
          rows={2}
          readOnly
          aria-label="Description"
          placeholder="Add a description…"
        />
      ),
    },
  ],
  surface: [
    {
      name: "Card",
      group: "Display",
      example: (
        <Card>
          <div className="row">
            <strong>Production</strong>
            <Badge tone="success">Live</Badge>
          </div>
          <Text variant="muted">Updated 2 min ago</Text>
        </Card>
      ),
    },
    {
      name: "Text",
      group: "Display",
      keywords: "typography code",
      example: (
        <div className="type-sample">
          <Text variant="content">Geist Sans</Text>
          <Text variant="code">Geist Mono</Text>
        </div>
      ),
    },
  ],
  modal: [
    {
      name: "Modal",
      group: "Feedback",
      keywords: "dialog overlay",
      example: (
        <Card className="modal-sample">
          <div className="row">
            <strong>New project</strong>
            <X size={14} />
          </div>
          <div className="row end">
            <Button size="sm">Cancel</Button>
            <Button size="sm" variant="primary">
              Create
            </Button>
          </div>
        </Card>
      ),
    },
  ],
  table: [
    {
      name: "Data table",
      group: "Display",
      keywords: "sort rows",
      example: (
        <DataTable
          label="Runs"
          rows={["Nexus", "Spectra"]}
          rowKey={(name) => name}
          columns={[
            { key: "name", label: "Product", cell: (name) => name },
            {
              key: "runs",
              label: "Runs",
              cell: (name) => (name === "Nexus" ? 128 : 74),
            },
          ]}
        />
      ),
    },
  ],
  chat: [
    {
      name: "Chat composer",
      group: "Forms",
      keywords: "message prompt send",
      example: (
        <ChatComposer
          value="Summarise the latest run"
          onChange={() => {}}
          onSend={() => {}}
        />
      ),
    },
  ],
  brand: [
    {
      name: "Product mark",
      group: "Display",
      keywords: "logos nexus spectra ripple vessel",
      example: (
        <div className="mark-sample">
          {(["nexus", "spectra", "ripple", "vessel"] as const).map(
            (product) => (
              <ProductMark product={product} key={product} size={25} />
            ),
          )}
        </div>
      ),
    },
  ],
};
const normalize = (value: string) => value.toLowerCase().replace(/\s/g, "");
export function ComponentsIndexPage({
  components,
}: {
  components: ComponentSpec[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const items = components.flatMap((entry) =>
    entry.previews.map((item) => ({ ...item, id: entry.id })),
  );
  const groups = ["All", ...new Set(items.map((item) => item.group))];
  const visible = items.filter(
    (item) =>
      (category === "All" || item.group === category) &&
      normalize([item.name, item.group, item.keywords].join(" ")).includes(
        normalize(query),
      ),
  );
  return (
    <div className="stack">
      <div className="row gallery-bar">
        <div className="gallery-search">
          <Search size={16} />
          <Input
            type="search"
            aria-label="Search components"
            placeholder="Search components…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="row start" role="group" aria-label="Filter components">
          {groups.map((group) => (
            <Button
              key={group}
              size="sm"
              variant={category === group ? "secondary" : "ghost"}
              aria-pressed={category === group}
              onClick={() => setCategory(group)}
            >
              {group}
            </Button>
          ))}
        </div>
      </div>
      <div className="gallery">
        {visible.map((item) => (
          <div className="specimen" key={item.id + "/" + item.name}>
            <div className="specimen-stage" inert aria-hidden="true">
              <div>{item.example}</div>
            </div>
            <a href={"#/components/" + item.id}>
              {item.name}
              <ArrowRight aria-hidden size={15} />
            </a>
          </div>
        ))}
      </div>
      {!visible.length && (
        <div className="row gallery-empty">
          <span role="status">No matching components</span>
          <Button
            onClick={() => {
              setQuery("");
              setCategory("All");
            }}
          >
            Clear filters
          </Button>
        </div>
      )}
    </div>
  );
}
