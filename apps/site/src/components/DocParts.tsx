import { useRef, useState, useEffect, type ReactNode } from "react";
import {
  type Appearance,
  Badge,
  Card,
  IconButton,
  Text,
} from "@kasitek-labs/design";
import { DataTable } from "@kasitek-labs/design/table";
import { Check, Copy } from "@kasitek-labs/design/icons";

export interface PropRow {
  name: string;
  type: string;
  defaultValue?: string;
  notes: string;
}

export interface ComponentSpec {
  id: string;
  title: string;
  group: string;
  status: "Implemented" | "Planned";
  exportPath: string;
  summary: string;
  previews: {
    name: string;
    group: string;
    example: ReactNode;
    keywords?: string;
  }[];
  demo: (props: { prefs: Appearance }) => ReactNode;
  props: PropRow[];
  accessibility: string[];
  code: string;
}

export function Snippet({
  code,
  title = "React",
}: {
  code: string;
  title?: string;
}) {
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      if (ref.current) {
        const range = document.createRange();
        range.selectNodeContents(ref.current);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
      setCopied(true);
    }
  }

  return (
    <Card className="stack">
      <div className="row">
        <h2>{title}</h2>
        <IconButton label={copied ? "Copied" : "Copy code"} onClick={copy}>
          {copied ? <Check /> : <Copy />}
        </IconButton>
      </div>
      <pre ref={ref}>
        <Text variant="code">{code}</Text>
      </pre>
    </Card>
  );
}

export function PropsTable({ rows }: { rows: PropRow[] }) {
  return (
    <DataTable
      label="Props"
      rows={rows}
      rowKey={(row) => row.name}
      columns={[
        {
          key: "name",
          label: "Prop",
          cell: (row) => <Text variant="code">{row.name}</Text>,
        },
        {
          key: "type",
          label: "Type",
          cell: (row) => (
            <Text variant="code" className="kt-muted">
              {row.type}
            </Text>
          ),
        },
        {
          key: "defaultValue",
          label: "Default",
          cell: (row) => row.defaultValue ?? "—",
        },
        {
          key: "notes",
          label: "Notes",
          cell: (row) => row.notes,
        },
      ]}
    />
  );
}

export function ComponentPageLayout({
  entry,
  prefs,
}: {
  entry: ComponentSpec;
  prefs: Appearance;
}) {
  const Demo = entry.demo;
  return (
    <div className="stack">
      <div className="row start meta-row">
        <Badge tone={entry.status === "Implemented" ? "success" : "neutral"}>
          {entry.status}
        </Badge>
        <Text variant="code" className="export-pill">
          {entry.exportPath}
        </Text>
      </div>
      <div className="layout examples">
        <div className="stack">
          <Demo prefs={prefs} />
        </div>
        <div className="stack">
          <Snippet key={entry.id} code={entry.code} />
          <Card className="stack">
            <h2>Accessibility</h2>
            <ul className="plain-list">
              {entry.accessibility.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
      {entry.props.length > 0 && (
        <section className="stack-tight">
          <h2>Props</h2>
          <PropsTable rows={entry.props} />
        </section>
      )}
    </div>
  );
}
