import {
  createContext,
  useContext,
  useMemo,
  type CSSProperties,
  type ComponentPropsWithoutRef,
} from "react";

export const accents = [
  "teal",
  "nexus",
  "spectra",
  "ripple",
  "vessel",
] as const;
export type Accent = (typeof accents)[number];
export type Contrast = "system" | "normal" | "high";
export type Motion = "system" | "reduce";
export interface Appearance {
  mode: "system" | "light" | "dark";
  accent: Accent;
  density: "compact" | "comfortable";
  uiSize: number;
  contentSize: number;
  codeSize: number;
  /** Optional so persisted v1 preferences remain valid. Defaults to system. */
  contrast?: Contrast;
  /** Optional so persisted v1 preferences remain valid. Defaults to system. */
  motion?: Motion;
}
export const defaults: Readonly<Required<Appearance>> = {
  mode: "system",
  accent: "teal",
  density: "comfortable",
  uiSize: 14,
  contentSize: 15,
  codeSize: 13,
  contrast: "system",
  motion: "system",
};

export interface TenantAccent {
  light?: string;
  dark?: string;
}
export interface TenantBrand {
  /** Opaque tenant identifier; never used for styling or injected into CSS. */
  id?: string;
  /**
   * Hex brand accent (#rgb or #rrggbb). A single value is checked per colour
   * mode; supply a light/dark pair for full white-label coverage.
   */
  accent?: string | TenantAccent;
}

export type FloatingMode = "popover" | "fixed";

interface DesignRuntimeValue {
  portalContainer: HTMLElement | null;
  floatingMode: FloatingMode;
}

const DesignRuntimeContext = createContext<DesignRuntimeValue>({
  portalContainer: null,
  floatingMode: "popover",
});

/** Reads runtime portal and floating-layer settings from the nearest DesignProvider. */
export function useDesignRuntime(): DesignRuntimeValue {
  return useContext(DesignRuntimeContext);
}

export type DesignProviderProps = Partial<Appearance> &
  ComponentPropsWithoutRef<"div"> & {
    /** Constrained accent override, applied only when accent is "vessel". */
    tenantBrand?: TenantBrand | null;
    /** Optional external portal container for floating overlays and pickers. */
    portalContainer?: HTMLElement | null;
    /** Use "fixed" when embedding inside a host overlay stack (e.g. Radix Dialog/Sheet). */
    floatingMode?: FloatingMode;
  };

// Treat sizes as CSS px at the browser's default 16px root, respecting user overrides.
function relative(size: number, fallback: number) {
  return (Number.isFinite(size) && size > 0 ? size : fallback) / 16 + "rem";
}

function normalizeContrast(value: unknown): Contrast {
  return value === "normal" || value === "high" ? value : "system";
}

function normalizeMotion(value: unknown): Motion {
  return value === "reduce" ? "reduce" : "system";
}

type Rgb = readonly [number, number, number];

function parseHex(value: unknown): Rgb | null {
  if (typeof value !== "string") return null;
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!match) return null;
  const hex =
    match[1].length === 3
      ? match[1]
          .split("")
          .map((part) => part + part)
          .join("")
      : match[1];
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}

function luminance([r, g, b]: Rgb) {
  const linear = (channel: number) => {
    const value = channel / 255;
    return value <= 0.04045
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrastRatio(a: Rgb, b: Rgb) {
  const first = luminance(a);
  const second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function mixRgb(foreground: Rgb, background: Rgb, amount: number): Rgb {
  return [
    Math.round(foreground[0] * amount + background[0] * (1 - amount)),
    Math.round(foreground[1] * amount + background[1] * (1 - amount)),
    Math.round(foreground[2] * amount + background[2] * (1 - amount)),
  ];
}

// Keep in sync with the default surface tokens in styles.css. Tenant accents
// are used for text, icons, active navigation and focus rings, so each
// candidate must clear WCAG AA text contrast against every surrounding
// surface and the 10% accent tint used for active/soft backgrounds.
const surfaces = {
  light: ["#ffffff", "#f4f5f6", "#eceef0"],
  dark: ["#1c1c1f", "#212124", "#141416", "#2c2c30"],
} as const;
const vesselFallback = { light: "#176b4b", dark: "#bce8c9" } as const;
const minimumAccentContrast = 4.5;

function safeAccent(candidate: unknown, mode: "light" | "dark"): string | null {
  const parsed = parseHex(candidate);
  if (!parsed) return null;
  for (const surface of surfaces[mode]) {
    const background = parseHex(surface)!;
    if (contrastRatio(parsed, background) < minimumAccentContrast) return null;
    if (
      contrastRatio(parsed, mixRgb(parsed, background, 0.1)) <
      minimumAccentContrast
    ) {
      return null;
    }
  }
  return typeof candidate === "string" ? candidate.trim() : null;
}

function tenantAccent(
  accent: Accent,
  tenantBrand: TenantBrand | null | undefined,
) {
  if (accent !== "vessel" || !tenantBrand) return null;
  const { accent: candidate } = tenantBrand;
  const lightCandidate =
    typeof candidate === "string" ? candidate : candidate?.light;
  const darkCandidate =
    typeof candidate === "string" ? candidate : candidate?.dark;
  const validLight = safeAccent(lightCandidate, "light");
  const validDark = safeAccent(darkCandidate, "dark");
  const light = validLight ?? vesselFallback.light;
  const dark = validDark ?? vesselFallback.dark;
  return {
    light,
    dark,
    status:
      validLight && validDark
        ? "custom"
        : validLight || validDark
          ? "partial"
          : "fallback",
  };
}

export function DesignProvider({
  mode = defaults.mode,
  accent = defaults.accent,
  density = defaults.density,
  uiSize = defaults.uiSize,
  contentSize = defaults.contentSize,
  codeSize = defaults.codeSize,
  contrast: contrastInput = defaults.contrast,
  motion: motionInput = defaults.motion,
  tenantBrand,
  portalContainer = null,
  floatingMode = "popover",
  className = "",
  style,
  children,
  ...rest
}: DesignProviderProps) {
  const contrast = normalizeContrast(contrastInput);
  const motion = normalizeMotion(motionInput);
  const tenant = tenantAccent(accent, tenantBrand);
  const runtime = useMemo<DesignRuntimeValue>(
    () => ({ portalContainer, floatingMode }),
    [portalContainer, floatingMode],
  );
  const tokens = {
    "--kt-ui": relative(uiSize, defaults.uiSize),
    "--kt-content": relative(contentSize, defaults.contentSize),
    "--kt-code": relative(codeSize, defaults.codeSize),
    ...(tenant
      ? { "--kt-accent": `light-dark(${tenant.light}, ${tenant.dark})` }
      : {}),
    ...style,
  } as CSSProperties;
  return (
    <DesignRuntimeContext.Provider value={runtime}>
      <div
        {...rest}
        className={"kt-design " + className}
        data-mode={mode}
        data-accent={accent}
        data-density={density}
        data-contrast={contrast === "system" ? undefined : contrast}
        data-motion={motion === "reduce" ? "reduce" : undefined}
        data-tenant-accent={tenant?.status}
        style={tokens}
      >
        {children}
      </div>
    </DesignRuntimeContext.Provider>
  );
}
