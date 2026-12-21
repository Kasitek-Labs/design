import type { CSSProperties, ComponentPropsWithoutRef } from "react";

export const accents = [
  "teal",
  "nexus",
  "spectra",
  "ripple",
  "vessel",
] as const;
export type Accent = (typeof accents)[number];
export interface Appearance {
  mode: "system" | "light" | "dark";
  accent: Accent;
  density: "compact" | "comfortable";
  uiSize: number;
  contentSize: number;
  codeSize: number;
}
export const defaults: Readonly<Appearance> = {
  mode: "system",
  accent: "teal",
  density: "comfortable",
  uiSize: 14,
  contentSize: 15,
  codeSize: 13,
};
export type DesignProviderProps = Partial<Appearance> &
  ComponentPropsWithoutRef<"div">;
// Treat sizes as CSS px at the browser's default 16px root, respecting user overrides.
function relative(size: number, fallback: number) {
  return (Number.isFinite(size) && size > 0 ? size : fallback) / 16 + "rem";
}
export function DesignProvider({
  mode = defaults.mode,
  accent = defaults.accent,
  density = defaults.density,
  uiSize = defaults.uiSize,
  contentSize = defaults.contentSize,
  codeSize = defaults.codeSize,
  className = "",
  style,
  ...rest
}: DesignProviderProps) {
  const tokens = {
    "--kt-ui": relative(uiSize, defaults.uiSize),
    "--kt-content": relative(contentSize, defaults.contentSize),
    "--kt-code": relative(codeSize, defaults.codeSize),
    ...style,
  } as CSSProperties;
  return (
    <div
      {...rest}
      className={"kt-design " + className}
      data-mode={mode}
      data-accent={accent}
      data-density={density}
      style={tokens}
    />
  );
}
