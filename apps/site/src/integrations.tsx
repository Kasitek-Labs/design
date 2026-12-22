import { useState } from "react";
import {
  AppearanceSettings,
  Button,
  type Appearance,
  DesignProvider,
  Input,
  Select,
} from "@kasitek-labs/design";
import {
  ProviderIcon,
  ToolIcon,
  providerNames,
  toolNames,
} from "@kasitek-labs/design/integrations";
import type { ComponentSpec } from "./components/DocParts";
const providerPreview = [
  ["google", "Google"],
  ["deepseek", "DeepSeek"],
  ["mistral", "Mistral"],
  ["anthropic", "Anthropic"],
] as const;
const toolPreview = [
  ["slack", "Slack"],
  ["linear", "Linear"],
  ["gmail", "Gmail"],
  ["stripe", "Stripe"],
] as const;
function IntegrationMarks() {
  const [query, setQuery] = useState("");
  const matches = (name: string) =>
    name.includes(query.trim().toLowerCase().replace(/\s+/g, "-"));
  const providers = providerNames.filter(matches),
    tools = toolNames.filter(matches);
  return (
    <div className="stack" data-demo="integrations">
      <Input
        type="search"
        aria-label="Search providers and tools"
        placeholder="Search providers and tools…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {providers.length > 0 && (
        <>
          <h3>Providers</h3>
          <div className="icon-grid">
            {providers.map((name) => (
              <div className="icon-tile" key={name}>
                <ProviderIcon name={name} size={26} />
                <span className="icon-name">{name}</span>
              </div>
            ))}
          </div>
        </>
      )}
      {tools.length > 0 && (
        <>
          <h3>Tools</h3>
          <div className="icon-grid">
            {tools.map((name) => (
              <div className="icon-tile" key={name}>
                <ToolIcon name={name} size={26} />
                <span className="icon-name">{name}</span>
              </div>
            ))}
          </div>
        </>
      )}
      {!providers.length && !tools.length && (
        <span role="status">No matches</span>
      )}
    </div>
  );
}
function ThemeDemo({ prefs }: { prefs: Appearance }) {
  const [value, setValue] = useState(prefs);
  return (
    <div className="stack" data-demo="preferences">
      <AppearanceSettings value={value} onChange={setValue} resetTo={prefs} />
      <DesignProvider {...value} className="kt-card row start">
        <Button variant="primary">Create project</Button>
        <Button>Cancel</Button>
      </DesignProvider>
    </div>
  );
}
export const integrationsSpecs: ComponentSpec[] = [
  {
    id: "integrations",
    title: "Providers & tools",
    group: "Display",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/integrations",
    summary: "Integration marks from Nexus.",
    previews: [
      {
        name: "Provider icon",
        group: "Display",
        keywords: providerNames.join(" "),
        example: (
          <div className="row">
            {providerPreview.map(([name, label]) => (
              <ProviderIcon key={name} name={name} label={label} size={30} />
            ))}
          </div>
        ),
      },
      {
        name: "Tool icon",
        group: "Display",
        keywords: toolNames.join(" "),
        example: (
          <div className="row">
            {toolPreview.map(([name, label]) => (
              <ToolIcon key={name} name={name} label={label} size={30} />
            ))}
          </div>
        ),
      },
    ],
    demo: IntegrationMarks,
    props: [
      {
        name: "name",
        type: "ProviderName | ToolName",
        notes: "Choose from providerNames or toolNames.",
      },
      {
        name: "size",
        type: "number",
        defaultValue: "20",
        notes: "Width and height in pixels.",
      },
      { name: "label", type: "string", notes: "Image alternative text." },
    ],
    accessibility: ["Supply a label when the mark appears alone."],
    code: 'import { ProviderIcon, ToolIcon } from "@kasitek-labs/design/integrations";\n\n<ProviderIcon name="deepseek" label="DeepSeek" />\n<ToolIcon name="linear" label="Linear" />',
  },
  {
    id: "preferences",
    title: "Appearance settings",
    group: "Forms",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary: "Preview local theme changes.",
    previews: [
      {
        name: "Design provider",
        group: "Display",
        keywords: "theme",
        example: (
          <div className="row">
            {(["dark", "light"] as const).map((mode) => (
              <DesignProvider key={mode} mode={mode}>
                <Button variant="primary">Create</Button>
              </DesignProvider>
            ))}
          </div>
        ),
      },
      {
        name: "Appearance settings",
        group: "Forms",
        keywords: "theme preferences",
        example: (
          <Select
            label="Density"
            defaultValue="comfortable"
            options={[{ value: "comfortable", label: "Comfortable" }]}
          />
        ),
      },
    ],
    demo: ({ prefs }) => (
      <ThemeDemo key={JSON.stringify(prefs)} prefs={prefs} />
    ),
    props: [
      { name: "value", type: "Appearance", notes: "Current preferences." },
      {
        name: "onChange",
        type: "(next: Appearance) => void",
        notes: "Update the preview.",
      },
    ],
    accessibility: ["Keep text sizing independent of density."],
    code: 'import { useState } from "react";\nimport { defaults, DesignProvider, AppearanceSettings } from "@kasitek-labs/design";\n\nfunction Preferences() {\n  const [value, setValue] = useState(defaults);\n  return <DesignProvider {...value}>\n    <AppearanceSettings value={value} onChange={setValue} />\n  </DesignProvider>;\n}',
  },
];
