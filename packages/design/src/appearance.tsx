import { type ComponentPropsWithoutRef, type ReactNode, useId } from "react";
import { Check } from "./icons.js";
import { Button } from "./primitives.js";
import { type Appearance, accents, defaults } from "./provider.js";

const sizes = [
  ["uiSize", "Interface"],
  ["contentSize", "Content"],
  ["codeSize", "Code"],
] as const;

const modeOptions = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

const densityOptions = [
  { value: "comfortable", label: "Comfortable" },
  { value: "compact", label: "Compact" },
] as const;

const contrastOptions = [
  { value: "system", label: "System" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
] as const;

const motionOptions = [
  { value: "system", label: "System" },
  { value: "reduce", label: "Reduced" },
] as const;

type ChoiceKey = "mode" | "accent" | "density" | "contrast" | "motion";

function labelOf(value: string) {
  return value[0].toUpperCase() + value.slice(1);
}

function ModePreview({ mode }: { mode: "light" | "dark" }) {
  return (
    <span className="kt-mode-mini" data-preview-mode={mode}>
      <span className="kt-mode-mini-rail">
        <i className="is-accent" />
        <i />
        <i />
      </span>
      <span className="kt-mode-mini-main">
        <span className="kt-mode-mini-bar" />
        <span className="kt-mode-mini-cards">
          <i />
          <i />
        </span>
      </span>
    </span>
  );
}

export interface AppearanceSettingsProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onChange"
> {
  value: Appearance;
  onChange: (value: Appearance) => void;
  resetTo?: Appearance;
  showReset?: boolean;
  resetLabel?: ReactNode;
}

export function AppearanceSettings({
  value,
  onChange,
  resetTo = defaults,
  showReset = true,
  resetLabel = "Reset to defaults",
  className = "",
  ...rest
}: AppearanceSettingsProps) {
  const id = useId();
  const modeLabelId = `${id}-mode-label`;
  const accentLabelId = `${id}-accent-label`;
  const layoutLabelId = `${id}-layout-label`;
  const densityLabelId = `${id}-density-label`;
  const a11yLabelId = `${id}-a11y-label`;
  const contrastLabelId = `${id}-contrast-label`;
  const motionLabelId = `${id}-motion-label`;

  const current = <K extends ChoiceKey>(key: K) =>
    (value[key] ?? defaults[key]) as NonNullable<Appearance[K]>;

  function emit(patch: Partial<Appearance>) {
    onChange({ ...defaults, ...value, ...patch });
  }

  function stepSize(key: (typeof sizes)[number][0], delta: -1 | 1) {
    const raw = Number.isFinite(value[key]) ? value[key] : defaults[key];
    const next = Math.min(24, Math.max(11, raw + delta));
    if (next !== raw) emit({ [key]: next });
  }

  function segmentedRow<K extends "density" | "contrast" | "motion">(
    key: K,
    label: string,
    labelId: string,
    options: readonly { value: NonNullable<Appearance[K]>; label: string }[],
  ) {
    const selectedValue = current(key);
    return (
      <div className="kt-preference" key={key}>
        <span id={labelId}>{label}</span>
        <div
          className="kt-segmented"
          role="group"
          aria-labelledby={labelId}
        >
          {options.map((option) => {
            const active = selectedValue === option.value;
            return (
              <button
                key={option.value}
                type="button"
                className="kt-segmented-btn"
                aria-pressed={active}
                onClick={() => emit({ [key]: option.value })}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      {...rest}
      className={className ? `kt-preferences ${className}` : "kt-preferences"}
    >
      <section
        className="kt-pref-section"
        role="group"
        aria-labelledby={modeLabelId}
      >
        <div id={modeLabelId} className="kt-pref-heading">
          Colour mode
        </div>
        <div className="kt-mode-cards">
          {modeOptions.map((option) => {
            const selected = current("mode") === option.value;
            return (
              <button
                key={option.value}
                type="button"
                className="kt-mode-card"
                data-mode-option={option.value}
                aria-pressed={selected}
                onClick={() => emit({ mode: option.value })}
              >
                <span
                  className={
                    option.value === "system"
                      ? "kt-mode-thumb is-split"
                      : "kt-mode-thumb"
                  }
                  aria-hidden="true"
                >
                  {option.value !== "dark" && <ModePreview mode="light" />}
                  {option.value !== "light" && <ModePreview mode="dark" />}
                </span>
                <span className="kt-mode-caption">
                  <span>{option.label}</span>
                  {selected && (
                    <Check className="kt-mode-check" aria-hidden="true" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section
        className="kt-pref-section"
        role="group"
        aria-labelledby={accentLabelId}
      >
        <div id={accentLabelId} className="kt-pref-heading">
          Accent
        </div>
        <div className="kt-accent-swatches">
          {accents.map((option) => {
            const selected = current("accent") === option;
            return (
              <button
                key={option}
                type="button"
                className="kt-accent-swatch"
                data-swatch={option}
                aria-pressed={selected}
                onClick={() => emit({ accent: option })}
              >
                <span className="kt-accent-dot" aria-hidden="true" />
                <span>{labelOf(option)}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section
        className="kt-pref-section kt-pref-group"
        aria-labelledby={layoutLabelId}
      >
        <div id={layoutLabelId} className="kt-pref-heading">
          Layout &amp; text
        </div>
        <div className="kt-pref-list">
          {segmentedRow("density", "Density", densityLabelId, densityOptions)}
          <fieldset className="kt-pref-sizes">
            <legend>Text size</legend>
            {sizes.map(([key, label]) => {
              const labelId = `${id}-${key}-label`;
              const size = Number.isFinite(value[key])
                ? value[key]
                : defaults[key];
              return (
                <div
                  className="kt-preference"
                  key={key}
                  role="group"
                  aria-labelledby={labelId}
                >
                  <span id={labelId}>{label}</span>
                  <div className="kt-stepper">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={size <= 11}
                      aria-label={"Decrease " + label.toLowerCase() + " size"}
                      onClick={() => stepSize(key, -1)}
                    >
                      −
                    </Button>
                    <output id={id + key} aria-labelledby={labelId}>
                      {size} px
                    </output>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={size >= 24}
                      aria-label={"Increase " + label.toLowerCase() + " size"}
                      onClick={() => stepSize(key, 1)}
                    >
                      +
                    </Button>
                  </div>
                </div>
              );
            })}
          </fieldset>
        </div>
      </section>

      <section
        className="kt-pref-section kt-pref-group"
        aria-labelledby={a11yLabelId}
      >
        <div id={a11yLabelId} className="kt-pref-heading">
          Accessibility
        </div>
        <div className="kt-pref-list">
          {segmentedRow(
            "contrast",
            "Contrast",
            contrastLabelId,
            contrastOptions,
          )}
          {segmentedRow("motion", "Motion", motionLabelId, motionOptions)}
        </div>
      </section>

      {showReset ? (
        <div className="kt-pref-footer">
          <Button
            type="button"
            size="sm"
            onClick={() => onChange({ ...defaults, ...resetTo })}
          >
            {resetLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
