import { useEffect, useRef, useState } from "react";
import {
  Button,
  Card,
  ColorPicker,
  DateTimePicker,
  FieldGroup,
  MultiSelect,
  NumberInput,
  SearchField,
  Select,
  Slider,
  Stepper,
  TagInput,
  Text,
  TextField,
  TimePicker,
  ValidatedField,
  type SelectOption,
  type StepperStep,
} from "@kasitek-labs/design";
import type { ComponentSpec } from "./components/DocParts";

const grid = {
  display: "grid",
  gap: "12px",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 13em), 1fr))",
  alignItems: "start",
} as const;

function LiveStatus({ message }: { message: string }) {
  return (
    <span
      role="status"
      aria-live="polite"
      className="kt-muted"
      style={{
        display: "block",
        minHeight: "1.5em",
        fontSize: "var(--kt-sm)",
        lineHeight: 1.5,
        overflowWrap: "anywhere",
      }}
    >
      {message}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* FieldGroup & SearchField                                                   */
/* -------------------------------------------------------------------------- */

const nexusRuns = [
  "Nexus nightly",
  "Nexus release",
  "Nexus evaluation",
  "Spectra baseline",
  "Ripple draft",
];

function FieldLayoutDemo() {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("Showing every run.");
  const timer = useRef<number | undefined>(undefined);
  const term = (submitted || query).trim().toLowerCase();
  const matches = nexusRuns.filter((run) => run.toLowerCase().includes(term));

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  function search(value: string) {
    const next = value.trim();
    setSubmitted(next);
    setLoading(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLoading(false), 550);
    const count = nexusRuns.filter((run) =>
      run.toLowerCase().includes(next.toLowerCase()),
    ).length;
    setStatus(
      next
        ? `${count} ${count === 1 ? "run matches" : "runs match"} “${next}”.`
        : "Showing every run.",
    );
  }

  return (
    <div className="stack">
      <Card className="stack-tight">
        <h2>Nexus run search</h2>
        <FieldGroup
          label="Run filters"
          description="Pair related controls in a responsive fieldset."
          columns={2}
        >
          <SearchField
            label="Find a run"
            name="run-search"
            placeholder="Search runs…"
            value={query}
            loading={loading}
            hint="Press Enter to search or Escape to clear."
            onChange={(value) => {
              setQuery(value);
              const next = value.trim().toLowerCase();
              const count = nexusRuns.filter((run) =>
                run.toLowerCase().includes(next),
              ).length;
              if (!value.trim()) {
                setSubmitted("");
                setStatus("Showing every run.");
              } else {
                setStatus(
                  `${count} ${count === 1 ? "run matches" : "runs match"} “${value.trim()}”.`,
                );
              }
            }}
            onSearch={search}
            onClear={() => {
              setSubmitted("");
              setStatus("Showing every run.");
              if (timer.current) window.clearTimeout(timer.current);
              setLoading(false);
            }}
          />
          <TextField
            label="Owner"
            name="owner-filter"
            defaultValue="Platform"
            hint="Optional scope filter."
          />
        </FieldGroup>
        <Text variant="muted" role="status" aria-live="polite">
          {matches.length
            ? matches.join(" · ")
            : "No runs match the current filter."}
        </Text>
        <LiveStatus message={status} />
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ValidatedField                                                             */
/* -------------------------------------------------------------------------- */

const reservedHandles = ["admin", "support", "nexus"];

function validateHandle(value: string) {
  const normalized = value.trim().toLowerCase();
  const delay = normalized === "taken" ? 900 : 240;
  return new Promise<string | null>((resolve) => {
    window.setTimeout(() => {
      if (!normalized) {
        resolve(null);
      } else if (normalized.length < 3) {
        resolve("Use at least 3 characters.");
      } else if (normalized === "taken") {
        resolve("That handle is already in use.");
      } else if (reservedHandles.includes(normalized)) {
        resolve("That handle is reserved.");
      } else {
        resolve(null);
      }
    }, delay);
  });
}

function ValidatedFieldDemo() {
  const [handle, setHandle] = useState("calm-nexus");
  const [status, setStatus] = useState("Enter a handle to check availability.");

  return (
    <Card className="stack-tight">
      <h2>Check a Nexus handle</h2>
      <div style={{ maxWidth: "24em", minWidth: 0 }}>
        <ValidatedField
          label="Nexus handle"
          name="handle"
          placeholder="e.g. calm-nexus"
          value={handle}
          onChange={setHandle}
          required
          clearable
          validate={validateHandle}
          validateOn="change"
          hint="Try “taken” (slow) then quickly type “calm-nexus” to see stale results ignored."
          validMessage="Handle is available."
          onValidate={({ status: next, error, value }) => {
            if (next === "validating") {
              setStatus(`Checking “${value}”…`);
            } else if (next === "valid") {
              setStatus(
                value
                  ? `“${value}” is available.`
                  : "Enter a handle to check availability.",
              );
            } else if (next === "invalid") {
              setStatus(
                value
                  ? `“${value}”: ${error ?? "Check the handle."}`
                  : (error ?? "Check the handle."),
              );
            } else {
              setStatus("Enter a handle to check availability.");
            }
          }}
        />
      </div>
      <LiveStatus message={status} />
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* MultiSelect & TagInput                                                     */
/* -------------------------------------------------------------------------- */

const capabilityOptions: SelectOption[] = [
  {
    value: "browse",
    label: "Web browsing",
    description: "Open approved pages",
    group: "Nexus tools",
  },
  {
    value: "terminal",
    label: "Terminal",
    description: "Run workspace commands",
    group: "Nexus tools",
  },
  {
    value: "files",
    label: "Files",
    description: "Read and edit project files",
    group: "Nexus tools",
  },
  {
    value: "search",
    label: "Knowledge search",
    description: "Search docs and runs",
    group: "Workspace",
  },
  {
    value: "notify",
    label: "Notifications",
    description: "Send status updates",
    group: "Workspace",
  },
];

function MultiSelectDemo() {
  const [selected, setSelected] = useState<string[]>(["browse", "files"]);
  const [status, setStatus] = useState("Selected Web browsing and Files.");
  const labels = selected.map(
    (entry) =>
      capabilityOptions.find((option) => option.value === entry)?.label ??
      entry,
  );

  return (
    <Card className="stack-tight">
      <h2>Nexus capabilities</h2>
      <div style={{ maxWidth: "26em", minWidth: 0 }}>
        <MultiSelect
          label="Capabilities"
          name="capabilities"
          options={capabilityOptions}
          value={selected}
          max={4}
          hint="Use arrow keys and Space to toggle. Choose up to four."
          onChange={(next) => {
            setSelected(next);
            const nextLabels = next.map(
              (entry) =>
                capabilityOptions.find((option) => option.value === entry)
                  ?.label ?? entry,
            );
            setStatus(
              nextLabels.length
                ? `Selected ${nextLabels.join(", ")}.`
                : "No capabilities selected.",
            );
          }}
        />
      </div>
      <LiveStatus message={status} />
      <span className="kt-sr" data-selected={selected.join(",")}>
        {labels.join(",")}
      </span>
    </Card>
  );
}

function TagInputDemo() {
  const [tags, setTags] = useState<string[]>(["production", "eu-west"]);
  const [status, setStatus] = useState("Tags: production, eu-west.");

  return (
    <Card className="stack-tight">
      <h2>Run labels</h2>
      <div style={{ maxWidth: "26em", minWidth: 0 }}>
        <TagInput
          label="Labels"
          name="labels"
          value={tags}
          placeholder="Type a label and press Enter"
          suggestions={[
            "production",
            "staging",
            "eu-west",
            "us-east",
            "canary",
            "nightly",
          ]}
          max={5}
          validateTag={(tag) =>
            tag.startsWith("_")
              ? "Labels cannot start with an underscore."
              : null
          }
          hint="Press Enter or comma to add. Backspace removes the last label."
          onChange={(next) => {
            setTags(next);
            setStatus(
              next.length ? `Tags: ${next.join(", ")}.` : "No labels added.",
            );
          }}
        />
      </div>
      <LiveStatus message={status} />
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* NumberInput & Slider                                                       */
/* -------------------------------------------------------------------------- */

function NumericFieldsDemo() {
  const [concurrency, setConcurrency] = useState<number | null>(4);
  const [budget, setBudget] = useState(35);
  const [status, setStatus] = useState(
    "Max concurrency 4 · reasoning budget 35%.",
  );

  return (
    <div style={grid}>
      <Card className="stack-tight">
        <h2>Concurrency limit</h2>
        <NumberInput
          label="Max concurrency"
          name="concurrency"
          value={concurrency}
          onChange={(next) => {
            setConcurrency(next);
            setStatus(
              `Max concurrency ${next ?? "cleared"} · reasoning budget ${budget}%.`,
            );
          }}
          min={1}
          max={16}
          step={1}
          suffix="slots"
          hint="Between 1 and 16. Arrow keys step by one."
        />
        <LiveStatus message={status} />
      </Card>
      <Card className="stack-tight">
        <h2>Reasoning budget</h2>
        <Slider
          label="Reasoning budget"
          name="budget"
          value={budget}
          onChange={(next) => {
            setBudget(next);
            setStatus(
              `Max concurrency ${concurrency ?? "cleared"} · reasoning budget ${next}%.`,
            );
          }}
          min={0}
          max={100}
          step={5}
          formatValue={(value) => `${value}%`}
          marks={[
            { value: 0, label: "Quick" },
            { value: 50, label: "Balanced" },
            { value: 100, label: "Deep" },
          ]}
          hint="Applies to new Nexus runs."
        />
        <LiveStatus message={status} />
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ColorPicker, TimePicker & DateTimePicker                                   */
/* -------------------------------------------------------------------------- */

function Pad2(value: number) {
  return String(value).padStart(2, "0");
}

function localDateTime(date: Date | null) {
  if (!date) return "";
  return (
    `${date.getFullYear()}-${Pad2(date.getMonth() + 1)}-${Pad2(date.getDate())}` +
    `T${Pad2(date.getHours())}:${Pad2(date.getMinutes())}`
  );
}

function formatDateTime(date: Date | null) {
  if (!date) return "No schedule set.";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function PickersDemo() {
  const [colour, setColour] = useState("#6b3fd1");
  const [time, setTime] = useState<string | null>("09:30");
  const [scheduled, setScheduled] = useState<Date | null>(() => {
    const next = new Date();
    next.setDate(next.getDate() + 1);
    next.setHours(10, 0, 0, 0);
    return next;
  });
  const [colourStatus, setColourStatus] = useState(
    "Run accent set to #6b3fd1.",
  );
  const [timeStatus, setTimeStatus] = useState("Start time set to 09:30.");
  const [scheduleStatus, setScheduleStatus] = useState(
    `Schedule set to ${formatDateTime(scheduled)}.`,
  );

  return (
    <div className="stack">
      <div style={grid}>
        <Card className="stack-tight">
          <h2>Run accent</h2>
          <ColorPicker
            label="Run accent"
            name="run-accent"
            value={colour}
            onChange={(next) => {
              setColour(next);
              setColourStatus(
                next ? `Run accent set to ${next}.` : "Run accent cleared.",
              );
            }}
            hint="Pick a preset or enter a hex value."
          />
          <LiveStatus message={colourStatus} />
        </Card>
        <Card className="stack-tight">
          <h2>Start time</h2>
          <TimePicker
            label="Start time"
            name="start-time"
            value={time}
            onChange={(next) => {
              setTime(next);
              setTimeStatus(
                next ? `Start time set to ${next}.` : "Start time cleared.",
              );
            }}
            required
            min="08:00"
            max="18:00"
            minuteStep={5}
            hint="08:00–18:00, every five minutes."
          />
          <LiveStatus message={timeStatus} />
        </Card>
      </div>
      <Card className="stack-tight">
        <h2>Schedule a Nexus run</h2>
        <div style={{ maxWidth: "26em", minWidth: 0 }}>
          <DateTimePicker
            label="Schedule run"
            name="scheduled"
            value={scheduled}
            onChange={(next) => {
              setScheduled(next);
              setScheduleStatus(
                next
                  ? `Schedule set to ${formatDateTime(next)}.`
                  : "No schedule set.",
              );
            }}
            defaultTime="10:00"
            minuteStep={5}
            hint="Date and time are combined in local time."
          />
        </div>
        <LiveStatus message={scheduleStatus} />
        <span className="kt-sr" data-local-datetime={localDateTime(scheduled)}>
          {localDateTime(scheduled)}
        </span>
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Stepper & multi-step demo                                                  */
/* -------------------------------------------------------------------------- */

const wizardSteps: StepperStep[] = [
  {
    id: "scope",
    label: "Scope",
    description: "Name the run and choose a workspace.",
  },
  {
    id: "limits",
    label: "Limits",
    description: "Set concurrency and the start time.",
  },
  {
    id: "review",
    label: "Review",
    description: "Confirm the details and start.",
  },
];

const workspaceOptions: SelectOption[] = [
  { value: "nexus", label: "Nexus" },
  { value: "spectra", label: "Spectra" },
  { value: "ripple", label: "Ripple" },
];

function validateRunName(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "Name your run.";
  if (trimmed.length < 3) return "Use at least 3 characters.";
  if (trimmed.toLowerCase() === "test") return "Choose a real run name.";
  return null;
}

function StepperDemo() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("Nightly regression");
  const [workspace, setWorkspace] = useState("nexus");
  const [concurrency, setConcurrency] = useState<number | null>(3);
  const [startTime, setStartTime] = useState<string | null>("02:30");
  const [created, setCreated] = useState(false);
  const [status, setStatus] = useState("Step 1 of 3: Scope.");

  function goTo(next: number) {
    setStep(next);
    setStatus(`Step ${next + 1} of 3: ${wizardSteps[next].label}.`);
  }

  function back() {
    if (step === 0) return;
    goTo(step - 1);
  }

  function next() {
    if (step === 0) {
      const problem = validateRunName(name);
      if (problem) {
        setStatus(`Fix the run name before continuing: ${problem}`);
        return;
      }
    }
    if (step === 1) {
      if (concurrency === null) {
        setStatus("Set max concurrency before continuing.");
        return;
      }
      if (!startTime) {
        setStatus("Choose a start time before continuing.");
        return;
      }
    }
    goTo(Math.min(2, step + 1));
  }

  function startRun() {
    const problem = validateRunName(name);
    if (problem) {
      setStatus(`Fix the run name before starting: ${problem}`);
      return;
    }
    if (concurrency === null || !startTime) {
      setStatus("Complete the limits before starting.");
      return;
    }
    setCreated(true);
    setStatus(
      `${name.trim()} queued in ${workspaceLabel} with ${concurrency} slots at ${startTime}.`,
    );
  }

  function reset() {
    setStep(0);
    setName("Nightly regression");
    setWorkspace("nexus");
    setConcurrency(3);
    setStartTime("02:30");
    setCreated(false);
    setStatus("Step 1 of 3: Scope.");
  }

  const workspaceLabel =
    workspaceOptions.find((option) => option.value === workspace)?.label ??
    workspace;

  return (
    <Card className="stack-tight">
      <div className="row">
        <h2>New Nexus run</h2>
        {created ? <Text variant="muted">Queued</Text> : null}
      </div>
      <Stepper
        steps={wizardSteps}
        current={step}
        completed={created ? [0, 1] : undefined}
        onStepChange={(nextStep) => {
          if (nextStep < step) goTo(nextStep);
        }}
      />
      {created ? (
        <div className="stack-tight">
          <Text variant="content">
            {name.trim()} is queued in {workspaceLabel} with {concurrency} slots
            at {startTime}.
          </Text>
          <div className="row start">
            <Button variant="primary" onClick={reset}>
              Start another run
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="stack-tight"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (step < 2) next();
            else startRun();
          }}
        >
          {step === 0 ? (
            <FieldGroup
              label="Run scope"
              description="These details are used on the review step."
              columns={2}
            >
              <ValidatedField
                label="Run name"
                name="run-name"
                placeholder="e.g. Nightly regression"
                value={name}
                onChange={(value) => {
                  setName(value);
                  if (!created && step === 0) {
                    setStatus("Step 1 of 3: Scope.");
                  }
                }}
                validate={validateRunName}
                validateOn="change"
                required
                clearable
                validMessage="Looks good."
                hint="Avoid the name “test”."
              />
              <Select
                label="Workspace"
                name="workspace"
                value={workspace}
                options={workspaceOptions}
                onChange={(nextWorkspace) => setWorkspace(nextWorkspace)}
              />
            </FieldGroup>
          ) : null}
          {step === 1 ? (
            <FieldGroup
              label="Run limits"
              description="Values are kept when you move between steps."
              columns={2}
            >
              <NumberInput
                label="Max concurrency"
                name="run-concurrency"
                value={concurrency}
                onChange={setConcurrency}
                min={1}
                max={8}
                step={1}
                suffix="slots"
              />
              <TimePicker
                label="Start time"
                name="run-start"
                value={startTime}
                onChange={setStartTime}
                minuteStep={5}
                hint="24-hour time, e.g. 02:30."
              />
            </FieldGroup>
          ) : null}
          {step === 2 ? (
            <FieldGroup
              label="Review"
              description="Starting a run queues it with the settings below."
            >
              <div style={grid}>
                <div className="stack-xs">
                  <Text variant="muted">Run name</Text>
                  <Text variant="ui">{name.trim() || "Not set"}</Text>
                </div>
                <div className="stack-xs">
                  <Text variant="muted">Workspace</Text>
                  <Text variant="ui">{workspaceLabel}</Text>
                </div>
                <div className="stack-xs">
                  <Text variant="muted">Max concurrency</Text>
                  <Text variant="ui">
                    {concurrency !== null ? `${concurrency} slots` : "Not set"}
                  </Text>
                </div>
                <div className="stack-xs">
                  <Text variant="muted">Start time</Text>
                  <Text variant="ui">{startTime ?? "Not set"}</Text>
                </div>
              </div>
            </FieldGroup>
          ) : null}
          <div className="row start">
            {step > 0 ? <Button onClick={back}>Back</Button> : null}
            <Button variant="primary" type="submit">
              {step < 2 ? "Continue" : "Start run"}
            </Button>
          </div>
        </form>
      )}
      <LiveStatus message={status} />
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Gallery previews                                                           */
/* -------------------------------------------------------------------------- */

const previews = {
  fieldLayout: [
    {
      name: "Field group",
      group: "Forms",
      keywords:
        "FieldGroup fieldset legend columns group fields run scope filter",
      example: (
        <div style={{ width: "100%" }}>
          <FieldGroup
            label="Run scope"
            description="Group related fields."
            columns={2}
          >
            <SearchField
              label="Find a run"
              defaultValue="Nightly"
              placeholder="Search…"
            />
            <TextField label="Owner" defaultValue="Platform" />
          </FieldGroup>
        </div>
      ),
    },
    {
      name: "Search field",
      group: "Forms",
      keywords: "SearchField search field filter find clear query",
      example: (
        <div style={{ width: "100%" }}>
          <SearchField
            label="Search runs"
            defaultValue="nightly"
            placeholder="Search Nexus runs…"
          />
        </div>
      ),
    },
  ],
  validatedField: [
    {
      name: "Validated field",
      group: "Forms",
      keywords:
        "ValidatedField validation async stale request checking availability handle email",
      example: (
        <div style={{ width: "100%" }}>
          <ValidatedField
            label="Nexus handle"
            defaultValue="calm-nexus"
            hint="Availability is checked as you type."
            clearable
          />
        </div>
      ),
    },
  ],
  multiSelect: [
    {
      name: "Multi select",
      group: "Forms",
      keywords:
        "MultiSelect multiselect multiple choose options chips combobox listbox capabilities",
      example: (
        <div style={{ width: "100%" }}>
          <MultiSelect
            label="Capabilities"
            defaultValue={["browse", "files"]}
            options={capabilityOptions}
            max={4}
          />
        </div>
      ),
    },
    {
      name: "Tag input",
      group: "Forms",
      keywords: "TagInput taginput tags chips tokens labels suggestions enter",
      example: (
        <div style={{ width: "100%" }}>
          <TagInput
            label="Run labels"
            defaultValue={["production", "eu-west"]}
            placeholder="Add a label…"
            suggestions={["staging", "canary"]}
          />
        </div>
      ),
    },
  ],
  numericFields: [
    {
      name: "Number input",
      group: "Forms",
      keywords:
        "NumberInput numberinput numeric increment decrement spinbutton slots concurrency",
      example: (
        <div style={{ width: "100%" }}>
          <NumberInput
            label="Max concurrency"
            defaultValue={4}
            min={1}
            max={16}
            suffix="slots"
          />
        </div>
      ),
    },
    {
      name: "Slider",
      group: "Forms",
      keywords: "Slider range percent marks budget reasoning",
      example: (
        <div style={{ width: "100%" }}>
          <Slider
            label="Reasoning budget"
            defaultValue={50}
            formatValue={(value) => `${value}%`}
            marks={[
              { value: 0, label: "Quick" },
              { value: 50, label: "Balanced" },
              { value: 100, label: "Deep" },
            ]}
          />
        </div>
      ),
    },
  ],
  pickers: [
    {
      name: "Color picker",
      group: "Forms",
      keywords:
        "ColorPicker colour color picker hex swatch palette accent iris teal",
      example: (
        <div style={{ width: "100%" }}>
          <ColorPicker label="Run accent" defaultValue="#6b3fd1" />
        </div>
      ),
    },
    {
      name: "Time picker",
      group: "Forms",
      keywords:
        "TimePicker time picker clock hour minute schedule 24-hour 12-hour",
      example: (
        <div style={{ width: "100%" }}>
          <TimePicker label="Start time" defaultValue="09:30" minuteStep={5} />
        </div>
      ),
    },
    {
      name: "Date time picker",
      group: "Forms",
      keywords:
        "DateTimePicker date time picker schedule calendar combined local time",
      example: (
        <div style={{ width: "100%" }}>
          <DateTimePicker
            label="Schedule run"
            defaultValue={new Date(2026, 11, 21, 9, 30)}
          />
        </div>
      ),
    },
  ],
  stepper: [
    {
      name: "Stepper",
      group: "Forms",
      keywords: "Stepper multi-step wizard steps progress form navigation",
      example: (
        <div style={{ width: "100%" }}>
          <Stepper
            steps={[
              { id: "scope", label: "Scope" },
              { id: "limits", label: "Limits" },
              { id: "review", label: "Review" },
            ]}
            current={1}
            onStepChange={() => {}}
          />
        </div>
      ),
    },
  ],
} satisfies Record<string, ComponentSpec["previews"]>;

/* -------------------------------------------------------------------------- */
/* Documentation specs                                                        */
/* -------------------------------------------------------------------------- */

export const fieldsSpecs: ComponentSpec[] = [
  {
    id: "field-layout",
    previews: previews.fieldLayout,
    title: "FieldGroup & SearchField",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Responsive fieldsets for related controls plus a search input with loading and clear states.",
    demo: FieldLayoutDemo,
    props: [
      {
        name: "FieldGroup.label / description / hint / error",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Legend, supporting copy and described note or alert",
      },
      {
        name: "FieldGroup.columns",
        type: "1 | 2 | 3",
        defaultValue: "1",
        notes: "Field grid that collapses in narrow containers",
      },
      {
        name: "SearchField.value / defaultValue / onChange",
        type: "string / (value: string) => void",
        defaultValue: "''",
        notes: "Controlled or uncontrolled query",
      },
      {
        name: "SearchField.onSearch / onClear",
        type: "(value: string) => void / () => void",
        defaultValue: "—",
        notes: "Enter submits the query; clear or Escape empties it",
      },
      {
        name: "SearchField.loading / clearable / size",
        type: "boolean / boolean / 'sm' | 'md'",
        defaultValue: "false / true / 'md'",
        notes: "Busy indicator with live status and compact sizing",
      },
    ],
    accessibility: [
      "FieldGroup renders a native fieldset with legend and wires description, hint and error through aria-describedby.",
      "SearchField uses type='search' with a labelled clear button, Escape to clear and Enter to submit.",
      "Loading announces through a polite status region and sets aria-busy on the input.",
    ],
    code: `import { FieldGroup, SearchField } from '@kasitek-labs/design'

<FieldGroup label="Run filters" description="Pair related controls." columns={2}>
  <SearchField
    label="Find a run"
    value={query}
    onChange={setQuery}
    onSearch={search}
    loading={busy}
    clearable
  />
</FieldGroup>`,
  },
  {
    id: "validated-field",
    previews: previews.validatedField,
    title: "ValidatedField",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Input with sync or async validation, live checking state and stale response handling.",
    demo: ValidatedFieldDemo,
    props: [
      {
        name: "validate",
        type: "(value, { signal, fieldId }) => string | null | Promise",
        defaultValue: "—",
        notes: "Return an error message or null; stale responses are discarded",
      },
      {
        name: "validateOn / debounce",
        type: "'blur' | 'change' / number",
        defaultValue: "'blur' / 0",
        notes: "When to run validation and the change debounce delay",
      },
      {
        name: "value / defaultValue / onChange",
        type: "string / (value: string) => void",
        defaultValue: "''",
        notes: "Controlled or uncontrolled draft, preserved on errors",
      },
      {
        name: "required / clearable / validMessage",
        type: "boolean / boolean / ReactNode",
        defaultValue: "false / false / —",
        notes: "Built-in required error, clear action and success note",
      },
      {
        name: "error / hint / onValidate",
        type: "ReactNode / ReactNode / callback",
        defaultValue: "—",
        notes:
          "External error override plus validation status callback for forms",
      },
    ],
    accessibility: [
      "Validation errors use role='alert' and aria-describedby while aria-invalid reflects the latest state.",
      "Checking sets aria-busy and announces through a polite status region; success exposes validMessage.",
      "Each new value aborts the previous request and ignores stale resolutions, even if the validator ignores its AbortSignal.",
      "Editing clears stale errors without discarding the typed draft, and clearing can be restored by typing again.",
    ],
    code: `import { ValidatedField } from '@kasitek-labs/design'

<ValidatedField
  label="Nexus handle"
  name="handle"
  value={handle}
  onChange={setHandle}
  required
  clearable
  validate={async (value, { signal }) => {
    const response = await fetch('/api/handles/' + value, { signal })
    return response.ok ? null : 'That handle is already in use.'
  }}
  validateOn="change"
  validMessage="Handle is available."
/>`,
  },
  {
    id: "multi-select",
    previews: previews.multiSelect,
    title: "MultiSelect & TagInput",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Searchable-by-type custom multi-select chips and a recoverable tag editor with suggestions.",
    demo: () => (
      <div className="stack">
        <MultiSelectDemo />
        <TagInputDemo />
      </div>
    ),
    props: [
      {
        name: "MultiSelect.options / value / defaultValue / onChange",
        type: "SelectOption[] / T[] / (value, options) => void",
        defaultValue: "[]",
        notes: "Custom top-layer listbox with grouped options and chips",
      },
      {
        name: "MultiSelect.max / clearable / showChips",
        type: "number / boolean / boolean",
        defaultValue: "— / true / true",
        notes: "Limits picks, clears all values or hides removable chips",
      },
      {
        name: "MultiSelect.hint / error / invalid / required",
        type: "ReactNode / boolean",
        defaultValue: "—",
        notes: "Field messaging wired to the trigger",
      },
      {
        name: "TagInput.value / defaultValue / onChange",
        type: "string[] / (tags: string[]) => void",
        defaultValue: "[]",
        notes: "Controlled or uncontrolled tags with hidden inputs",
      },
      {
        name: "TagInput.max / minLength / maxLength / allowDuplicates",
        type: "number / boolean",
        defaultValue: "— / false",
        notes: "Tag limits with inline error recovery",
      },
      {
        name: "TagInput.suggestions / validateTag / clearable",
        type: "string[] / (tag) => string | null / boolean",
        defaultValue: "— / true",
        notes: "Custom themed suggestion menu and custom validation",
      },
    ],
    accessibility: [
      "MultiSelect keeps focus on the trigger while a top-layer listbox is open; arrow keys, Home, End, Enter and Space toggle options, Escape closes and returns focus.",
      "Options expose aria-selected and aria-disabled, the listbox is aria-multiselectable and chips have labelled remove buttons.",
      "TagInput adds tags with Enter or comma, removes the last with Backspace, splits pasted lists and supports Arrow keys in its suggestion listbox.",
      "Both components wire errors with role='alert' and aria-describedby and render hidden inputs for form submission.",
    ],
    code: `import { MultiSelect, TagInput } from '@kasitek-labs/design'

<MultiSelect
  label="Capabilities"
  name="capabilities"
  options={capabilityOptions}
  value={capabilities}
  onChange={setCapabilities}
  max={4}
/>

<TagInput
  label="Labels"
  name="labels"
  value={tags}
  onChange={setTags}
  suggestions={['production', 'staging', 'canary']}
  max={5}
  validateTag={(tag) => tag.startsWith('_') ? 'No leading underscore.' : null}
/>`,
  },
  {
    id: "numeric-fields",
    previews: previews.numericFields,
    title: "NumberInput & Slider",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Stepped numeric input with clamping and keyboard control plus a themed range slider with marks.",
    demo: NumericFieldsDemo,
    props: [
      {
        name: "NumberInput.value / defaultValue / onChange",
        type: "number | null / (value: number | null) => void",
        defaultValue: "null",
        notes: "Controlled or uncontrolled draft with null for empty",
      },
      {
        name: "NumberInput.min / max / step / precision",
        type: "number",
        defaultValue: "— / — / 1 / step decimals",
        notes: "Clamped on blur, step buttons and navigation keys",
      },
      {
        name: "NumberInput.prefix / suffix / label / hint / error",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Affixes and field messaging around the spinbutton",
      },
      {
        name: "Slider.value / defaultValue / onChange",
        type: "number / (value: number) => void",
        defaultValue: "0",
        notes: "Clamped native range input with CSS fill progress",
      },
      {
        name: "Slider.min / max / step",
        type: "number",
        defaultValue: "0 / 100 / 1",
        notes: "Range bounds and increment",
      },
      {
        name: "Slider.showValue / formatValue / marks",
        type: "boolean / (value) => string / { value, label }[]",
        defaultValue: "true / String / —",
        notes: "Output readout, accessible value text and tick labels",
      },
    ],
    accessibility: [
      "NumberInput is a labelled spinbutton with aria-valuenow, aria-valuemin and aria-valuemax; ArrowUp/Down step, Shift accelerates, PageUp/PageDown jump ten steps, Home/End jump bounds and Escape restores the last value.",
      "Invalid numeric drafts keep the user's text and show role='alert' with aria-invalid until corrected.",
      "Slider keeps the native range input for keyboard, pointer and autofill semantics, with output linked by htmlFor and formatted aria-valuetext.",
      "Both controls collapse cleanly at 320px and honour disabled and reduced-motion styling.",
    ],
    code: `import { NumberInput, Slider } from '@kasitek-labs/design'

<NumberInput
  label="Max concurrency"
  name="concurrency"
  value={concurrency}
  onChange={setConcurrency}
  min={1}
  max={16}
  suffix="slots"
/>

<Slider
  label="Reasoning budget"
  value={budget}
  onChange={setBudget}
  min={0}
  max={100}
  step={5}
  formatValue={(value) => value + '%'}
  marks={[
    { value: 0, label: 'Quick' },
    { value: 50, label: 'Balanced' },
    { value: 100, label: 'Deep' },
  ]}
/>`,
  },
  {
    id: "pickers",
    previews: previews.pickers,
    title: "Colour & time pickers",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Custom themed colour menu, editable time picker and combined date-time field built on DatePicker.",
    demo: PickersDemo,
    props: [
      {
        name: "ColorPicker.value / defaultValue / onChange",
        type: "string / (value: string) => void",
        defaultValue: "''",
        notes: "Normalised lowercase hex value; empty string clears",
      },
      {
        name: "ColorPicker.colors / allowCustom / clearable",
        type: "(string | { value, label })[] / boolean",
        defaultValue: "built-in palette / true / true",
        notes: "Preset swatches and custom hex entry",
      },
      {
        name: "TimePicker.value / defaultValue / onChange",
        type: "string | null / (value: string | null) => void",
        defaultValue: "null",
        notes: "24-hour HH:mm or HH:mm:ss with typed parsing",
      },
      {
        name: "TimePicker.showSeconds / hour12 / minuteStep / secondStep",
        type: "boolean / number",
        defaultValue: "false / 1 / 1",
        notes: "Display format and step options in the popup",
      },
      {
        name: "TimePicker.min / max / clearable / error / hint",
        type: "string / boolean / ReactNode",
        defaultValue: "— / true",
        notes: "Time bounds validated for typed entry and popup picks",
      },
      {
        name: "DateTimePicker.value / onChange / name",
        type: "Date | null / (date: Date | null) => void / string",
        defaultValue: "null",
        notes: "Combines DatePicker and TimePicker; hidden value is local ISO",
      },
      {
        name: "DateTimePicker.min / max / isDateDisabled",
        type: "Date / (date: Date) => boolean",
        defaultValue: "—",
        notes: "Passed through to the date picker",
      },
    ],
    accessibility: [
      "ColorPicker renders a top-layer dialog with a radio-group palette: positions use roving focus and arrow keys, selected swatches use aria-checked, and custom hex errors use role='alert'.",
      "TimePicker opens a top-layer dialog of custom Select menus, supports typed 24-hour or AM/PM entry, validates min/max bounds and returns focus to the toggle on Escape.",
      "DateTimePicker groups Date and Time controls with a labelled fieldset-like container; each child has its own accessible name and the combined value posts in local ISO form.",
      "Every popup stays inside the viewport at 320px, flips near edges and closes on outside pointer or focus loss.",
    ],
    code: `import { ColorPicker, TimePicker, DateTimePicker } from '@kasitek-labs/design'

<ColorPicker label="Run accent" value={colour} onChange={setColour} />
<TimePicker
  label="Start time"
  value={time}
  onChange={setTime}
  min="08:00"
  max="18:00"
  minuteStep={5}
/>
<DateTimePicker
  label="Schedule run"
  name="scheduled"
  value={scheduled}
  onChange={setScheduled}
  minuteStep={5}
/>`,
  },
  {
    id: "stepper",
    previews: previews.stepper,
    title: "Stepper & multi-step form",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Accessible step navigation with a quiet three-step Nexus run setup demo that preserves drafts.",
    demo: StepperDemo,
    props: [
      {
        name: "Stepper.steps",
        type: "{ id, label, description?, optional? }[]",
        defaultValue: "—",
        notes: "Ordered steps rendered as an ordered list",
      },
      {
        name: "Stepper.current / completed",
        type: "number / readonly number[]",
        defaultValue: "0 / earlier steps",
        notes: "Active index and explicit completed indices",
      },
      {
        name: "Stepper.onStepChange / allowFuture",
        type: "(index: number) => void / boolean",
        defaultValue: "— / false",
        notes: "Enables previous-step buttons and optional forward jumps",
      },
      {
        name: "Stepper.orientation / label",
        type: "'horizontal' | 'vertical' / string",
        defaultValue: "'horizontal' / 'Progress'",
        notes: "Stacks vertically automatically in narrow containers",
      },
    ],
    accessibility: [
      "Steps render as a labelled navigation landmark with an ordered list; the active step uses aria-current='step' and each step announces Completed, Current step or Upcoming.",
      "Completed and current steps become buttons when onStepChange is provided; future steps stay non-interactive unless allowFuture is set.",
      "Horizontal steps switch to a vertical layout in narrow containers, and the multi-step demo preserves values when moving Back and Continue.",
      "Validation errors keep focus and draft values intact, and inline alerts stay reachable without horizontal scrolling.",
    ],
    code: `import { Stepper } from '@kasitek-labs/design'

const steps = [
  { id: 'scope', label: 'Scope', description: 'Name the run.' },
  { id: 'limits', label: 'Limits', description: 'Set concurrency.' },
  { id: 'review', label: 'Review', description: 'Confirm and start.' },
]

<Stepper
  steps={steps}
  current={step}
  onStepChange={(next) => next < step && setStep(next)}
/>`,
  },
];
