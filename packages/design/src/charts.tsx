import {
  useId,
  useLayoutEffect,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

export interface ChartDatum {
  label: string;
  value: number;
}
export type ChartTone =
  "accent" | "neutral" | "success" | "warning" | "danger" | "info";

type ValueFormatter = (value: number) => string;
type ActiveSetter = (index: number | null) => void;

const numberFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});
const defaultFormat: ValueFormatter = (value) => numberFormat.format(value);

function cx(...values: (string | false | null | undefined)[]) {
  return values.filter(Boolean).join(" ");
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finiteData(
  data: readonly ChartDatum[] | null | undefined,
): ChartDatum[] {
  if (!Array.isArray(data)) return [];
  return data.filter(
    (item): item is ChartDatum =>
      item != null &&
      typeof item.label === "string" &&
      typeof item.value === "number" &&
      Number.isFinite(item.value),
  );
}

function valueText(
  value: number,
  unit: string | undefined,
  format: ValueFormatter,
) {
  return `${format(value)}${unit ? ` ${unit}` : ""}`;
}

function accessibleName(
  label: string | undefined,
  title: ReactNode,
  fallback: string,
) {
  if (label) return label;
  if (typeof title === "string" || typeof title === "number")
    return String(title);
  return fallback;
}

interface Scale {
  min: number;
  max: number;
  ticks: number[];
}

function niceStep(rough: number) {
  if (!Number.isFinite(rough) || rough <= 0) return 1;
  const power = Math.pow(10, Math.floor(Math.log10(rough)));
  const fraction = rough / power;
  const nice =
    fraction <= 1
      ? 1
      : fraction <= 2
        ? 2
        : fraction <= 2.5
          ? 2.5
          : fraction <= 5
            ? 5
            : 10;
  return nice * power;
}

function makeScale(values: readonly number[], targetTicks = 5): Scale {
  let rawMin = Math.min(0, ...values);
  let rawMax = Math.max(0, ...values);
  if (!Number.isFinite(rawMin) || !Number.isFinite(rawMax)) {
    rawMin = 0;
    rawMax = 1;
  }
  if (rawMin === rawMax) {
    if (rawMax === 0) rawMax = 1;
    else if (rawMax > 0) rawMin = 0;
    else rawMax = 0;
  }
  const step = niceStep((rawMax - rawMin) / Math.max(1, targetTicks));
  const min = Math.floor(rawMin / step) * step;
  const max = Math.ceil(rawMax / step) * step;
  const count = Math.max(1, Math.round((max - min) / step));
  const ticks: number[] = [];
  for (let i = 0; i <= count; i++) {
    ticks.push(Number((min + i * step).toPrecision(12)));
  }
  return { min, max, ticks };
}

function yPercent(value: number, scale: Scale) {
  return ((scale.max - value) / (scale.max - scale.min)) * 100;
}

function isZero(value: number) {
  return Math.abs(value) < 1e-9;
}

function smoothPath(points: readonly { x: number; y: number }[]) {
  if (!points.length) return "";
  let d = `M${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1];
    const current = points[i];
    const mid = (previous.x + current.x) / 2;
    d += ` C${mid} ${previous.y} ${mid} ${current.y} ${current.x} ${current.y}`;
  }
  return d;
}

function xTickIndexes(length: number, budget: number) {
  if (length <= 0) return [];
  if (length === 1) return [0];
  const count = Math.min(length, Math.max(2, budget));
  const indexes: number[] = [];
  for (let i = 0; i < count; i++) {
    const index = Math.round((i * (length - 1)) / (count - 1));
    if (indexes[indexes.length - 1] !== index) indexes.push(index);
  }
  return indexes;
}

function tickBudget(width: number) {
  if (!width) return 4;
  if (width < 260) return 3;
  if (width < 420) return 4;
  return 5;
}

function tickAlign(percent: number): "start" | "center" | "end" {
  if (percent <= 8) return "start";
  if (percent >= 92) return "end";
  return "center";
}

function tooltipAlign(percent: number): "start" | "center" | "end" {
  if (percent < 18) return "start";
  if (percent > 82) return "end";
  return "center";
}

function useElementWidth<T extends HTMLElement>() {
  const [node, setNode] = useState<T | null>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!node) {
      setWidth(0);
      return;
    }
    const update = () => setWidth(node.getBoundingClientRect().width);
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return { setNode, node, width };
}

function handleChartKey(
  event: ReactKeyboardEvent<HTMLDivElement>,
  active: number | null,
  count: number,
  setActive: ActiveSetter,
) {
  if (!count) return;
  if (event.key === "Escape") {
    setActive(null);
    return;
  }
  let next: number | null = null;
  if (event.key === "ArrowRight") {
    next = active === null ? count - 1 : Math.min(count - 1, active + 1);
  } else if (event.key === "ArrowLeft") {
    next = active === null ? count - 1 : Math.max(0, active - 1);
  } else if (event.key === "Home") {
    next = 0;
  } else if (event.key === "End") {
    next = count - 1;
  }
  if (next === null) return;
  event.preventDefault();
  setActive(next);
}

function PanelHeader({
  title,
  description,
  actions,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  if (title == null && description == null && actions == null) return null;
  return (
    <div className="kt-panel-head">
      <div className="kt-panel-heading">
        {title != null && <div className="kt-panel-title">{title}</div>}
        {description != null && (
          <div className="kt-panel-desc">{description}</div>
        )}
      </div>
      {actions != null && <div className="kt-panel-actions">{actions}</div>}
    </div>
  );
}

function chartStyle(height: number | undefined): CSSProperties | undefined {
  if (typeof height !== "number" || !Number.isFinite(height) || height <= 0) {
    return undefined;
  }
  return { "--kt-chart-height": `${height}px` } as CSSProperties;
}

function chartInteractionHandlers(
  count: number,
  setActive: ActiveSetter,
  setFromClientX: (clientX: number) => void,
) {
  return {
    onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
      if (event.pointerType === "touch") return;
      setFromClientX(event.clientX);
    },
    onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
      setFromClientX(event.clientX);
    },
    onPointerLeave(event: ReactPointerEvent<HTMLDivElement>) {
      if (event.pointerType !== "touch") setActive(null);
    },
    onPointerCancel() {
      setActive(null);
    },
    onFocus() {
      if (count) setActive(count - 1);
    },
    onBlur() {
      setActive(null);
    },
  };
}

/* ------------------------------- LineChart ------------------------------- */

export interface LineChartProps {
  data: readonly ChartDatum[];
  title?: ReactNode;
  description?: ReactNode;
  label?: string;
  area?: boolean;
  compact?: boolean;
  height?: number;
  unit?: string;
  formatValue?: ValueFormatter;
  emptyMessage?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function LineChart({
  data,
  title,
  description,
  label,
  area = false,
  compact = false,
  height,
  unit,
  formatValue = defaultFormat,
  emptyMessage = "No data yet",
  actions,
  className,
}: LineChartProps) {
  const points = finiteData(data);
  const scale = points.length
    ? makeScale(points.map((point) => point.value))
    : null;
  const [active, setActive] = useState<number | null>(null);
  const {
    setNode: setPlotNode,
    node: plotNode,
    width: plotWidth,
  } = useElementWidth<HTMLDivElement>();
  const rawId = useId();
  const hintId = useId();
  const gradientId = "kt-line-area-" + rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const activeIndex =
    active !== null && active >= 0 && active < points.length ? active : null;
  const activePoint = activeIndex !== null ? points[activeIndex] : null;
  const labelText = accessibleName(label, title, "Line chart");
  const rootClass = cx("kt-chart", compact && "kt-chart-compact", className);
  const style = chartStyle(height);

  if (!scale) {
    return (
      <div
        className={rootClass}
        data-kt-chart="line"
        data-points="0"
        style={style}
      >
        <PanelHeader
          title={title}
          description={description}
          actions={actions}
        />
        <div className="kt-chart-empty" role="status">
          {emptyMessage}
        </div>
      </div>
    );
  }

  const count = points.length;
  const xOf = (index: number) => (count === 1 ? 0.5 : index / (count - 1));
  const svgPoints = points.map((point, index) => ({
    x: xOf(index) * 1000,
    y: (yPercent(point.value, scale) / 100) * 200,
  }));
  const linePath = smoothPath(svgPoints);
  const areaPath = `${linePath} L${svgPoints[count - 1].x} 200 L${svgPoints[0].x} 200 Z`;
  const ticks = xTickIndexes(count, tickBudget(plotWidth));
  const formatted = (value: number) => valueText(value, unit, formatValue);
  const activePosition =
    activeIndex !== null
      ? {
          x: xOf(activeIndex) * 100,
          y: yPercent(points[activeIndex].value, scale),
        }
      : null;

  function setFromClientX(clientX: number) {
    if (!plotNode) return;
    const rect = plotNode.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    setActive(count === 1 ? 0 : Math.round(ratio * (count - 1)));
  }
  const handlers = chartInteractionHandlers(count, setActive, setFromClientX);

  return (
    <div
      className={rootClass}
      data-kt-chart="line"
      data-points={count}
      data-active={activePoint ? "true" : "false"}
      style={style}
    >
      <PanelHeader title={title} description={description} actions={actions} />
      <div className="kt-chart-body">
        <div className="kt-chart-y" aria-hidden="true">
          {scale.ticks.map((tick) => (
            <span
              key={tick}
              style={{ bottom: `${100 - yPercent(tick, scale)}%` }}
            >
              {formatValue(tick)}
            </span>
          ))}
        </div>
        <div
          ref={setPlotNode}
          className="kt-chart-plot"
          role="group"
          tabIndex={0}
          aria-label={labelText}
          aria-describedby={hintId}
          onKeyDown={(event) =>
            handleChartKey(event, activeIndex, count, setActive)
          }
          onFocus={handlers.onFocus}
          onBlur={handlers.onBlur}
          onPointerMove={handlers.onPointerMove}
          onPointerDown={handlers.onPointerDown}
          onPointerLeave={handlers.onPointerLeave}
          onPointerCancel={handlers.onPointerCancel}
        >
          <div className="kt-chart-grid" aria-hidden="true">
            {scale.ticks.map((tick) => (
              <span
                key={tick}
                style={{ bottom: `${100 - yPercent(tick, scale)}%` }}
                data-zero={isZero(tick) ? "true" : undefined}
              />
            ))}
          </div>
          <svg
            className="kt-chart-svg"
            viewBox="0 0 1000 200"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            {area && (
              <>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0"
                      stopColor="currentColor"
                      stopOpacity="0.26"
                    />
                    <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  className="kt-chart-area"
                  d={areaPath}
                  fill={`url(#${gradientId})`}
                />
              </>
            )}
            <path
              className="kt-chart-line"
              d={linePath}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <span
            className="kt-chart-end"
            aria-hidden="true"
            style={{
              left: `${xOf(count - 1) * 100}%`,
              top: `${yPercent(points[count - 1].value, scale)}%`,
            }}
          />
          {activePosition && activePoint && (
            <>
              <span
                className="kt-chart-probe"
                aria-hidden="true"
                style={{ left: `${activePosition.x}%` }}
              />
              <span
                className="kt-chart-marker"
                aria-hidden="true"
                style={{
                  left: `${activePosition.x}%`,
                  top: `${activePosition.y}%`,
                }}
              />
              <div
                className="kt-chart-tooltip"
                aria-hidden="true"
                data-side={activePosition.y < 24 ? "below" : "above"}
                data-align={tooltipAlign(activePosition.x)}
                style={{
                  left: `${activePosition.x}%`,
                  top: `${activePosition.y}%`,
                }}
              >
                <span className="kt-chart-tip-label">{activePoint.label}</span>
                <span className="kt-chart-tip-sep" aria-hidden="true">
                  ·
                </span>
                <span className="kt-chart-tip-value">
                  {formatted(activePoint.value)}
                </span>
              </div>
            </>
          )}
        </div>
        <div className="kt-chart-x" aria-hidden="true">
          {ticks.map((index) => {
            const percent = xOf(index) * 100;
            return (
              <span
                key={index}
                data-align={tickAlign(percent)}
                style={{ left: `${percent}%` }}
              >
                {points[index].label}
              </span>
            );
          })}
        </div>
      </div>
      <span id={hintId} className="kt-visually-hidden">
        {`${labelText}. ${count} ${count === 1 ? "data point" : "data points"}. Latest ${points[count - 1].label}: ${formatted(points[count - 1].value)}. Use left and right arrow keys to inspect values.`}
      </span>
      <span
        className="kt-visually-hidden"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {activePoint
          ? `${activePoint.label}: ${formatted(activePoint.value)}`
          : ""}
      </span>
    </div>
  );
}

/* -------------------------------- BarChart ------------------------------- */

export interface BarChartProps {
  data: readonly ChartDatum[];
  title?: ReactNode;
  description?: ReactNode;
  label?: string;
  compact?: boolean;
  height?: number;
  unit?: string;
  formatValue?: ValueFormatter;
  emptyMessage?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function BarChart({
  data,
  title,
  description,
  label,
  compact = false,
  height,
  unit,
  formatValue = defaultFormat,
  emptyMessage = "No data yet",
  actions,
  className,
}: BarChartProps) {
  const points = finiteData(data);
  const scale = points.length
    ? makeScale(points.map((point) => point.value))
    : null;
  const [active, setActive] = useState<number | null>(null);
  const {
    setNode: setPlotNode,
    node: plotNode,
    width: plotWidth,
  } = useElementWidth<HTMLDivElement>();
  const hintId = useId();
  const activeIndex =
    active !== null && active >= 0 && active < points.length ? active : null;
  const activePoint = activeIndex !== null ? points[activeIndex] : null;
  const labelText = accessibleName(label, title, "Bar chart");
  const rootClass = cx("kt-chart", compact && "kt-chart-compact", className);
  const style = chartStyle(height);

  if (!scale) {
    return (
      <div
        className={rootClass}
        data-kt-chart="bar"
        data-points="0"
        style={style}
      >
        <PanelHeader
          title={title}
          description={description}
          actions={actions}
        />
        <div className="kt-chart-empty" role="status">
          {emptyMessage}
        </div>
      </div>
    );
  }

  const count = points.length;
  const slot = 1000 / count;
  const barWidth = Math.min(slot * 0.64, 130);
  const zeroY = (yPercent(0, scale) / 100) * 200;
  const bars = points.map((point, index) => {
    const valueY = (yPercent(point.value, scale) / 100) * 200;
    return {
      x: (index + 0.5) * slot - barWidth / 2,
      y: Math.min(valueY, zeroY),
      width: barWidth,
      height: Math.abs(zeroY - valueY),
    };
  });
  const ticks = xTickIndexes(count, tickBudget(plotWidth));
  const formatted = (value: number) => valueText(value, unit, formatValue);
  const activePosition =
    activeIndex !== null
      ? {
          x: ((activeIndex + 0.5) / count) * 100,
          y: Math.min(
            yPercent(points[activeIndex].value, scale),
            yPercent(0, scale),
          ),
        }
      : null;

  function setFromClientX(clientX: number) {
    if (!plotNode) return;
    const rect = plotNode.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    setActive(Math.min(count - 1, Math.floor(ratio * count)));
  }
  const handlers = chartInteractionHandlers(count, setActive, setFromClientX);

  return (
    <div
      className={rootClass}
      data-kt-chart="bar"
      data-points={count}
      data-active={activePoint ? "true" : "false"}
      style={style}
    >
      <PanelHeader title={title} description={description} actions={actions} />
      <div className="kt-chart-body">
        <div className="kt-chart-y" aria-hidden="true">
          {scale.ticks.map((tick) => (
            <span
              key={tick}
              style={{ bottom: `${100 - yPercent(tick, scale)}%` }}
            >
              {formatValue(tick)}
            </span>
          ))}
        </div>
        <div
          ref={setPlotNode}
          className="kt-chart-plot"
          role="group"
          tabIndex={0}
          aria-label={labelText}
          aria-describedby={hintId}
          onKeyDown={(event) =>
            handleChartKey(event, activeIndex, count, setActive)
          }
          onFocus={handlers.onFocus}
          onBlur={handlers.onBlur}
          onPointerMove={handlers.onPointerMove}
          onPointerDown={handlers.onPointerDown}
          onPointerLeave={handlers.onPointerLeave}
          onPointerCancel={handlers.onPointerCancel}
        >
          <div className="kt-chart-grid" aria-hidden="true">
            {scale.ticks.map((tick) => (
              <span
                key={tick}
                style={{ bottom: `${100 - yPercent(tick, scale)}%` }}
                data-zero={isZero(tick) ? "true" : undefined}
              />
            ))}
          </div>
          <svg
            className="kt-chart-svg"
            viewBox="0 0 1000 200"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            {bars.map((bar, index) => (
              <rect
                key={index}
                className={cx(
                  "kt-chart-bar",
                  activeIndex === index && "is-active",
                )}
                x={bar.x}
                y={bar.y}
                width={bar.width}
                height={bar.height}
                rx={compact ? 3 : 5}
              />
            ))}
          </svg>
          {activePosition && activePoint && (
            <div
              className="kt-chart-tooltip"
              aria-hidden="true"
              data-side={activePosition.y < 24 ? "below" : "above"}
              data-align={tooltipAlign(activePosition.x)}
              style={{
                left: `${activePosition.x}%`,
                top: `${activePosition.y}%`,
              }}
            >
              <span className="kt-chart-tip-label">{activePoint.label}</span>
              <span className="kt-chart-tip-sep" aria-hidden="true">
                ·
              </span>
              <span className="kt-chart-tip-value">
                {formatted(activePoint.value)}
              </span>
            </div>
          )}
        </div>
        <div className="kt-chart-x" aria-hidden="true">
          {ticks.map((index) => {
            const percent = ((index + 0.5) / count) * 100;
            return (
              <span
                key={index}
                data-align={tickAlign(percent)}
                style={{ left: `${percent}%` }}
              >
                {points[index].label}
              </span>
            );
          })}
        </div>
      </div>
      <span id={hintId} className="kt-visually-hidden">
        {`${labelText}. ${count} ${count === 1 ? "bar" : "bars"}. Highest ${formatted(Math.max(...points.map((point) => point.value)))}. Use left and right arrow keys to inspect values.`}
      </span>
      <span
        className="kt-visually-hidden"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {activePoint
          ? `${activePoint.label}: ${formatted(activePoint.value)}`
          : ""}
      </span>
    </div>
  );
}

/* ------------------------------- Sparkline ------------------------------- */

export type SparklineData = readonly number[] | readonly ChartDatum[];

export interface SparklineProps {
  data: SparklineData;
  label?: string;
  tone?: ChartTone;
  area?: boolean;
  compact?: boolean;
  height?: number;
  interactive?: boolean;
  unit?: string;
  formatValue?: ValueFormatter;
  emptyLabel?: string;
  className?: string;
}

function sparkPoints(data: SparklineData | null | undefined) {
  if (!Array.isArray(data)) return [];
  const points: { label: string; value: number }[] = [];
  data.forEach((item, index) => {
    if (typeof item === "number") {
      if (Number.isFinite(item)) {
        points.push({ label: `Point ${index + 1}`, value: item });
      }
    } else if (
      item != null &&
      typeof item.label === "string" &&
      typeof item.value === "number" &&
      Number.isFinite(item.value)
    ) {
      points.push({ label: item.label, value: item.value });
    }
  });
  return points;
}

export function Sparkline({
  data,
  label = "Sparkline",
  tone = "accent",
  area = true,
  compact = false,
  height,
  interactive = false,
  unit,
  formatValue = defaultFormat,
  emptyLabel = "No data",
  className,
}: SparklineProps) {
  const points = sparkPoints(data);
  const [active, setActive] = useState<number | null>(null);
  const rawId = useId();
  const hintId = useId();
  const gradientId = "kt-spark-area-" + rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const resolvedHeight =
    typeof height === "number" && Number.isFinite(height) && height > 0
      ? height
      : interactive
        ? 40
        : compact
          ? 22
          : 32;
  const style = {
    "--kt-sparkline-height": `${resolvedHeight}px`,
  } as CSSProperties;
  const activeIndex =
    active !== null && active >= 0 && active < points.length ? active : null;
  const activePoint = activeIndex !== null ? points[activeIndex] : null;
  const formatted = (value: number) => valueText(value, unit, formatValue);

  if (!points.length) {
    return (
      <span
        className={cx(
          "kt-sparkline",
          "kt-sparkline-empty",
          interactive && "kt-sparkline-interactive",
          compact && "kt-sparkline-compact",
          className,
        )}
        data-tone={tone}
        data-kt-sparkline="true"
        data-points="0"
        role="img"
        aria-label={`${label}: ${emptyLabel}`}
        style={style}
      >
        <span aria-hidden="true">—</span>
      </span>
    );
  }

  const values = points.map((point) => point.value);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const min = rawMin === rawMax ? rawMin - 1 : rawMin;
  const max = rawMin === rawMax ? rawMax + 1 : rawMax;
  const viewHeight = 40;
  const pad = 4;
  const coordinates = points.map((point, index) => ({
    x: points.length === 1 ? 50 : (index / (points.length - 1)) * 100,
    y: pad + (1 - (point.value - min) / (max - min)) * (viewHeight - pad * 2),
  }));
  const curve =
    coordinates.length === 1
      ? [
          { x: 35, y: coordinates[0].y },
          { x: 65, y: coordinates[0].y },
        ]
      : coordinates;
  const linePath = smoothPath(curve);
  const areaPath = `${linePath} L${curve[curve.length - 1].x} ${viewHeight} L${curve[0].x} ${viewHeight} Z`;
  const last = points[points.length - 1];
  const summary =
    points.length === 1
      ? `${label}. One value: ${formatted(last.value)}.`
      : `${label}. ${points.length} values. Latest ${formatted(last.value)}, low ${formatted(rawMin)}, high ${formatted(rawMax)}.`;
  const activePosition = activePoint
    ? {
        x: coordinates[activeIndex!].x,
        y: (coordinates[activeIndex!].y / viewHeight) * 100,
      }
    : null;

  const visual = (
    <svg
      className="kt-sparkline-svg"
      viewBox={`0 0 100 ${viewHeight}`}
      preserveAspectRatio="none"
      aria-hidden={interactive ? "true" : undefined}
      role={interactive ? undefined : "img"}
      aria-label={interactive ? undefined : summary}
      focusable="false"
    >
      {area && (
        <>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="currentColor" stopOpacity="0.22" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            className="kt-sparkline-area"
            d={areaPath}
            fill={`url(#${gradientId})`}
          />
        </>
      )}
      <path
        className="kt-sparkline-line"
        d={linePath}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );

  if (!interactive) {
    return (
      <span
        className={cx(
          "kt-sparkline",
          compact && "kt-sparkline-compact",
          className,
        )}
        data-tone={tone}
        data-kt-sparkline="true"
        data-points={points.length}
        style={style}
      >
        {visual}
      </span>
    );
  }

  function setFromClientX(clientX: number, node: HTMLElement) {
    const rect = node.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    setActive(
      points.length === 1 ? 0 : Math.round(ratio * (points.length - 1)),
    );
  }

  return (
    <div
      className={cx(
        "kt-sparkline",
        "kt-sparkline-interactive",
        compact && "kt-sparkline-compact",
        className,
      )}
      data-tone={tone}
      data-kt-sparkline="true"
      data-points={points.length}
      data-active={activePoint ? "true" : "false"}
      role="group"
      tabIndex={0}
      aria-label={label}
      aria-describedby={hintId}
      style={style}
      onPointerMove={(event) => {
        if (event.pointerType !== "touch")
          setFromClientX(event.clientX, event.currentTarget);
      }}
      onPointerDown={(event) =>
        setFromClientX(event.clientX, event.currentTarget)
      }
      onPointerLeave={(event) => {
        if (event.pointerType !== "touch") setActive(null);
      }}
      onPointerCancel={() => setActive(null)}
      onKeyDown={(event) =>
        handleChartKey(event, activeIndex, points.length, setActive)
      }
      onFocus={() => {
        if (activeIndex === null) setActive(points.length - 1);
      }}
      onBlur={() => setActive(null)}
    >
      {visual}
      {activePosition && activePoint && (
        <>
          <span
            className="kt-sparkline-marker"
            aria-hidden="true"
            style={{
              left: `${activePosition.x}%`,
              top: `${activePosition.y}%`,
            }}
          />
          <div
            className="kt-chart-tooltip kt-sparkline-tooltip"
            aria-hidden="true"
            data-side={activePosition.y < 35 ? "below" : "above"}
            data-align={tooltipAlign(activePosition.x)}
            style={{
              left: `${activePosition.x}%`,
              top: `${activePosition.y}%`,
            }}
          >
            <span className="kt-chart-tip-label">{activePoint.label}</span>
            <span className="kt-chart-tip-sep" aria-hidden="true">
              ·
            </span>
            <span className="kt-chart-tip-value">
              {formatted(activePoint.value)}
            </span>
          </div>
        </>
      )}
      <span id={hintId} className="kt-visually-hidden">
        {`${summary} Use left and right arrow keys to inspect values.`}
      </span>
      <span
        className="kt-visually-hidden"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {activePoint
          ? `${activePoint.label}: ${formatted(activePoint.value)}`
          : ""}
      </span>
    </div>
  );
}

/* -------------------------------- Metric --------------------------------- */

export interface MetricDelta {
  value: string;
  direction?: "up" | "down" | "flat";
  tone?: ChartTone;
  label?: string;
}
export interface MetricSparkline {
  data: SparklineData;
  tone?: ChartTone;
  area?: boolean;
  label?: string;
  unit?: string;
  formatValue?: ValueFormatter;
}
export interface MetricProps {
  label: ReactNode;
  value?: ReactNode;
  unit?: ReactNode;
  delta?: MetricDelta;
  sparkline?: MetricSparkline;
  icon?: ReactNode;
  visual?: ReactNode;
  footer?: ReactNode;
  compact?: boolean;
  className?: string;
}

export function Metric({
  label,
  value,
  unit,
  delta,
  sparkline,
  icon,
  visual,
  footer,
  compact = false,
  className,
}: MetricProps) {
  const hasValue = value !== undefined && value !== null && value !== "";
  const direction = delta?.direction;
  const tone =
    delta?.tone ??
    (direction === "up"
      ? "success"
      : direction === "down"
        ? "danger"
        : "neutral");
  const arrow =
    direction === "up"
      ? "↑"
      : direction === "down"
        ? "↓"
        : direction === "flat"
          ? "→"
          : null;
  const directionWord =
    direction === "up"
      ? "Up "
      : direction === "down"
        ? "Down "
        : direction === "flat"
          ? "No change "
          : "";
  const sparkLabel =
    sparkline?.label ??
    (typeof label === "string" ? `${label} trend` : "Metric trend");

  return (
    <div
      className={cx("kt-metric", compact && "kt-metric-compact", className)}
      data-kt-metric="true"
      data-empty={hasValue ? undefined : "true"}
    >
      <div className="kt-metric-head">
        <span className="kt-metric-label">{label}</span>
        {icon != null && (
          <span className="kt-metric-icon" aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <div className="kt-metric-body">
        <div className="kt-metric-value-row">
          <div className="kt-metric-value">
            {hasValue ? (
              <>
                {value}
                {unit != null && <span className="kt-metric-unit">{unit}</span>}
              </>
            ) : (
              "—"
            )}
          </div>
          {sparkline && (
            <div className="kt-metric-spark">
              <Sparkline
                data={sparkline.data}
                tone={sparkline.tone}
                area={sparkline.area ?? true}
                label={sparkLabel}
                unit={sparkline.unit}
                formatValue={sparkline.formatValue}
                height={compact ? 24 : 30}
                compact={compact}
              />
            </div>
          )}
        </div>
        {delta && (
          <div className="kt-metric-delta" data-tone={tone}>
            {arrow && (
              <span className="kt-metric-delta-arrow" aria-hidden="true">
                {arrow}
              </span>
            )}
            {directionWord && (
              <span className="kt-visually-hidden">{directionWord}</span>
            )}
            <span>{delta.value}</span>
            {delta.label && (
              <span className="kt-metric-delta-label">{delta.label}</span>
            )}
          </div>
        )}
      </div>
      {visual != null && <div className="kt-metric-visual">{visual}</div>}
      {footer != null && <div className="kt-metric-footer">{footer}</div>}
    </div>
  );
}

/* ------------------------------- Timeline -------------------------------- */

export interface TimelineItem {
  id?: string;
  title: ReactNode;
  description?: ReactNode;
  time?: ReactNode;
  dateTime?: string;
  tone?: ChartTone;
  meta?: ReactNode;
}
export interface TimelineProps {
  items: readonly TimelineItem[];
  title?: ReactNode;
  description?: ReactNode;
  label?: string;
  compact?: boolean;
  emptyMessage?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

function TimeLabel({
  time,
  dateTime,
  className,
}: {
  time: ReactNode;
  dateTime?: string;
  className: string;
}) {
  if (dateTime) {
    return (
      <time className={className} dateTime={dateTime}>
        {time}
      </time>
    );
  }
  return <span className={className}>{time}</span>;
}

export function Timeline({
  items,
  title,
  description,
  label,
  compact = false,
  emptyMessage = "No events yet",
  actions,
  className,
}: TimelineProps) {
  const listLabel = accessibleName(label, title, "Timeline");
  return (
    <div
      className={cx("kt-timeline", compact && "kt-timeline-compact", className)}
      data-kt-timeline="true"
      data-items={items.length}
    >
      <PanelHeader title={title} description={description} actions={actions} />
      {items.length ? (
        <ol className="kt-timeline-list" aria-label={listLabel}>
          {items.map((item, index) => (
            <li
              key={item.id ?? index}
              className="kt-timeline-item"
              data-tone={item.tone ?? "accent"}
            >
              <span className="kt-timeline-marker" aria-hidden="true" />
              <div className="kt-timeline-content">
                <div className="kt-timeline-row">
                  <span className="kt-timeline-item-title">{item.title}</span>
                  {item.time != null && (
                    <TimeLabel
                      time={item.time}
                      dateTime={item.dateTime}
                      className="kt-timeline-time"
                    />
                  )}
                </div>
                {item.description != null && (
                  <div className="kt-timeline-desc">{item.description}</div>
                )}
                {item.meta != null && (
                  <div className="kt-timeline-meta">{item.meta}</div>
                )}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="kt-timeline-empty" role="status">
          {emptyMessage}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ ActivityFeed ----------------------------- */

export interface ActivityItem {
  id?: string;
  actor: ReactNode;
  action: ReactNode;
  target?: ReactNode;
  time?: ReactNode;
  dateTime?: string;
  tone?: ChartTone;
  icon?: ReactNode;
  description?: ReactNode;
}
export interface ActivityFeedProps {
  items: readonly ActivityItem[];
  title?: ReactNode;
  description?: ReactNode;
  label?: string;
  compact?: boolean;
  emptyMessage?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function ActivityFeed({
  items,
  title,
  description,
  label,
  compact = false,
  emptyMessage = "No activity yet",
  actions,
  className,
}: ActivityFeedProps) {
  const listLabel = accessibleName(label, title, "Activity");
  return (
    <div
      className={cx("kt-activity", compact && "kt-activity-compact", className)}
      data-kt-activity="true"
      data-items={items.length}
    >
      <PanelHeader title={title} description={description} actions={actions} />
      {items.length ? (
        <ol className="kt-activity-list" aria-label={listLabel}>
          {items.map((item, index) => (
            <li
              key={item.id ?? index}
              className="kt-activity-item"
              data-tone={item.tone ?? "accent"}
            >
              <span className="kt-activity-marker" aria-hidden="true">
                {item.icon ?? <span className="kt-activity-node" />}
              </span>
              <div className="kt-activity-content">
                <div className="kt-activity-row">
                  <div className="kt-activity-text">
                    <span className="kt-activity-actor">{item.actor}</span>{" "}
                    <span className="kt-activity-action">{item.action}</span>
                    {item.target != null && (
                      <>
                        {" "}
                        <span className="kt-activity-target">
                          {item.target}
                        </span>
                      </>
                    )}
                  </div>
                  {item.time != null && (
                    <TimeLabel
                      time={item.time}
                      dateTime={item.dateTime}
                      className="kt-activity-time"
                    />
                  )}
                </div>
                {item.description != null && (
                  <div className="kt-activity-desc">{item.description}</div>
                )}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="kt-activity-empty" role="status">
          {emptyMessage}
        </div>
      )}
    </div>
  );
}
