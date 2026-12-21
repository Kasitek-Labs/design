import { type Appearance, accents, defaults } from "./provider.js";
import { Select, Button } from "./primitives.js";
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
    return (
      <label className="kt-preference">
        <span>{label}</span>
        <Select
          value={value[key]}
          onChange={(e) => onChange({ ...value, [key]: e.target.value })}
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {option[0].toUpperCase() + option.slice(1)}
            </option>
          ))}
        </Select>
      </label>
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
