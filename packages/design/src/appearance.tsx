import { type Appearance, accents, defaults } from "./provider.js";
import { Button } from "./primitives.js";
import { Select } from "./controls.js";
import { useId } from "react";
const sizes = [
  ["uiSize", "Interface"],
  ["contentSize", "Content"],
  ["codeSize", "Code"],
] as const;

type ChoiceKey = "mode" | "accent" | "density" | "contrast" | "motion";

export interface AppearanceSettingsProps {
  value: Appearance;
  onChange: (value: Appearance) => void;
  resetTo?: Appearance;
}
export function AppearanceSettings({
  value,
  onChange,
  resetTo = defaults,
}: AppearanceSettingsProps) {
  const id = useId();
  const current = <K extends ChoiceKey>(key: K) =>
    (value[key] ?? defaults[key]) as NonNullable<Appearance[K]>;
  function emit(patch: Partial<Appearance>) {
    onChange({ ...defaults, ...value, ...patch });
  }
  function stepSize(key: (typeof sizes)[number][0], delta: -1 | 1) {
    const raw = Number.isFinite(value[key]) ? value[key] : defaults[key];
    const next = Math.min(24, Math.max(11, raw + delta));
    if (next !== value[key]) emit({ [key]: next });
  }
  function choice<K extends ChoiceKey>(
    key: K,
    label: string,
    options: readonly NonNullable<Appearance[K]>[],
    labels?: Partial<Record<string, string>>,
  ) {
    const labelId = `${id}-${key}-label`;
    const choices = options.map((option) => ({
      value: option,
      label:
        labels?.[option as string] ??
        (option as string)[0].toUpperCase() + (option as string).slice(1),
    }));
    return (
      <div className="kt-preference" key={key}>
        <span id={labelId}>{label}</span>
        <Select
          aria-labelledby={labelId}
          value={current(key)}
          options={choices}
          onChange={(next) => emit({ [key]: next })}
        />
      </div>
    );
  }
  return (
    <div className="kt-preferences">
      {choice("mode", "Colour mode", ["system", "light", "dark"])}
      {choice("accent", "Accent", accents)}
      {choice("density", "Density", ["comfortable", "compact"])}
      {choice("contrast", "Contrast", ["system", "normal", "high"])}
      {choice("motion", "Motion", ["system", "reduce"], { reduce: "Reduced" })}
      <fieldset>
        <legend>Text size</legend>
        {sizes.map(([key, label]) => {
          const labelId = `${id}-${key}-label`;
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
                  size="sm"
                  variant="ghost"
                  disabled={value[key] <= 11}
                  aria-label={"Decrease " + label.toLowerCase() + " size"}
                  onClick={() => stepSize(key, -1)}
                >
                  −
                </Button>
                <output id={id + key} aria-labelledby={labelId}>
                  {value[key]} px
                </output>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={value[key] >= 24}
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
      <Button size="sm" onClick={() => onChange({ ...defaults, ...resetTo })}>
        Reset to defaults
      </Button>
    </div>
  );
}
