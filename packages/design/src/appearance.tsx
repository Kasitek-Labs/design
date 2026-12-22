import { type Appearance, accents, defaults } from "./provider.js";
import { Button } from "./primitives.js";
import { Select } from "./controls.js";
import { useId } from "react";
const sizes = [
  ["uiSize", "Interface"],
  ["contentSize", "Content"],
  ["codeSize", "Code"],
] as const;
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
  function choice<K extends "mode" | "density" | "accent">(
    key: K,
    label: string,
    options: readonly Appearance[K][],
  ) {
    const labelId = `${id}-${key}-label`;
    const choices = options.map((option) => ({
      value: option,
      label: option[0].toUpperCase() + option.slice(1),
    }));
    return (
      <div className="kt-preference">
        <span id={labelId}>{label}</span>
        <Select
          aria-labelledby={labelId}
          value={value[key]}
          options={choices}
          onChange={(next) => onChange({ ...value, [key]: next })}
        />
      </div>
    );
  }
  return (
    <div className="kt-preferences">
      {choice("mode", "Colour mode", ["system", "light", "dark"])}
      {choice("accent", "Accent", accents)}
      {choice("density", "Density", ["comfortable", "compact"])}
      <fieldset>
        <legend>Text size</legend>
        {sizes.map(([key, label]) => (
          <div className="kt-preference" key={key}>
            <label htmlFor={id + key}>{label}</label>
            <div className="kt-stepper">
              <Button
                size="sm"
                variant="ghost"
                disabled={value[key] <= 11}
                aria-label={"Decrease " + label.toLowerCase() + " size"}
                onClick={() => onChange({ ...value, [key]: value[key] - 1 })}
              >
                −
              </Button>
              <output id={id + key}>{value[key]} px</output>
              <Button
                size="sm"
                variant="ghost"
                disabled={value[key] >= 24}
                aria-label={"Increase " + label.toLowerCase() + " size"}
                onClick={() => onChange({ ...value, [key]: value[key] + 1 })}
              >
                +
              </Button>
            </div>
          </div>
        ))}
      </fieldset>
      <Button size="sm" onClick={() => onChange({ ...resetTo })}>
        Reset to defaults
      </Button>
    </div>
  );
}
