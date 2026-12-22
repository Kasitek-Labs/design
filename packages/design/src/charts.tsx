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
          : fraction <= 3
            ? 3
            : fraction <= 4
              ? 4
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
  if (percent < 30) return "start";
  if (percent > 70) return "end";
  return "center";
}

function useElementSize<T extends HTMLElement>() {
  const [node, setNode] = useState<T | null>(null);
  const [box, setBox] = useState({ width: 0, height: 0, fontSize: 0 });
  useLayoutEffect(() => {
    if (!node) {
      setBox({ width: 0, height: 0, fontSize: 0 });
      return;
    }
    const update = () => {
      const rect = node.getBoundingClientRect();
      const fontSize = parseFloat(getComputedStyle(node).fontSize) || 0;
      setBox((previous) =>
        previous.width === rect.width &&
        previous.height === rect.height &&
        previous.fontSize === fontSize
          ? previous
          : {
              width: rect.width,
              height: rect.height,
              fontSize,
            },
      );
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  useLayoutEffect(() => {
    if (!node) return;
    const fontSize = parseFloat(getComputedStyle(node).fontSize) || 0;
    setBox((previous) =>
      previous.fontSize === fontSize ? previous : { ...previous, fontSize },
    );
  });
  return {
    setNode,
    node,
    width: box.width,
    height: box.height,
    fontSize: box.fontSize,
  };
}

function fallbackChartHeight(height: number | undefined, compact: boolean) {
  if (typeof height === "number" && Number.isFinite(height) && height > 0) {
    return height;
  }
  return compact ? 132 : 184;
}

function yAxisTickTarget(plotHeight: number, uiFontSize: number) {
  const caption = Math.max(11, (uiFontSize > 0 ? uiFontSize : 14) * 0.85714);
  return clamp(Math.floor(plotHeight / (caption + 3)), 2, 5);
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
  activeIndex: number | null,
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
      if (count && activeIndex === null) setActive(count - 1);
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
  const [active, setActive] = useState<number | null>(null);
  const {
    setNode: setPlotNode,
    node: plotNode,
    width: plotWidth,
    height: plotHeight,
    fontSize: axisFontSize,
  } = useElementSize<HTMLDivElement>();
  const rawId = useId();
  const hintId = useId();
  const gradientId = "kt-line-area-" + rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const activeIndex =
    active !== null && active >= 0 && active < points.length ? active : null;
  const activePoint = activeIndex !== null ? points[activeIndex] : null;
  const labelText = accessibleName(label, title, "Line chart");
  const rootClass = cx("kt-chart", compact && "kt-chart-compact", className);
  const style = chartStyle(height);
  const scale = points.length
    ? makeScale(
        points.map((point) => point.value),
        yAxisTickTarget(
          plotHeight || fallbackChartHeight(height, compact),
          axisFontSize,
        ),
      )
    : null;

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
  const yTickLabels = scale.ticks.map((tick) => formatValue(tick));
  const widestYTick = yTickLabels.reduce(
    (longest, current) => (current.length > longest.length ? current : longest),
    "",
  );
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
  const handlers = chartInteractionHandlers(
    count,
    activeIndex,
    setActive,
    setFromClientX,
  );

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
        <div
          className="kt-chart-y"
          aria-hidden="true"
          data-measure={widestYTick}
        >
          {scale.ticks.map((tick, index) => (
            <span
              key={tick}
              style={{ bottom: `${100 - yPercent(tick, scale)}%` }}
            >
              {yTickLabels[index]}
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
  const [active, setActive] = useState<number | null>(null);
  const {
    setNode: setPlotNode,
    node: plotNode,
    width: plotWidth,
    height: plotHeight,
    fontSize: axisFontSize,
  } = useElementSize<HTMLDivElement>();
  const hintId = useId();
  const activeIndex =
    active !== null && active >= 0 && active < points.length ? active : null;
  const activePoint = activeIndex !== null ? points[activeIndex] : null;
  const labelText = accessibleName(label, title, "Bar chart");
  const rootClass = cx("kt-chart", compact && "kt-chart-compact", className);
  const style = chartStyle(height);
  const scale = points.length
    ? makeScale(
        points.map((point) => point.value),
        yAxisTickTarget(
          plotHeight || fallbackChartHeight(height, compact),
          axisFontSize,
        ),
      )
    : null;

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
  const yTickLabels = scale.ticks.map((tick) => formatValue(tick));
  const widestYTick = yTickLabels.reduce(
    (longest, current) => (current.length > longest.length ? current : longest),
    "",
  );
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
  const handlers = chartInteractionHandlers(
    count,
    activeIndex,
    setActive,
    setFromClientX,
  );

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
        <div
          className="kt-chart-y"
          aria-hidden="true"
          data-measure={widestYTick}
        >
          {scale.ticks.map((tick, index) => (
            <span
              key={tick}
              style={{ bottom: `${100 - yPercent(tick, scale)}%` }}
            >
              {yTickLabels[index]}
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
            <span className="kt-delta-value">
              {arrow && (
                <span className="kt-metric-delta-arrow" aria-hidden="true">
                  {arrow}
                </span>
              )}
              {directionWord && (
                <span className="kt-visually-hidden">{directionWord}</span>
              )}
              <span>{delta.value}</span>
            </span>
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

/* --------------------------- Multi-series charts -------------------------- */

export type SeriesValue = number | null | undefined;

export interface SeriesDatum {
  label: string;
  value?: SeriesValue;
}

export interface ChartSeries {
  id?: string;
  name: string;
  /** Values aligned with the shared labels. Null, undefined and NaN make a gap. */
  values?: readonly SeriesValue[];
  /** Alternative labelled or positional data. */
  data?: readonly (SeriesValue | SeriesDatum)[];
  tone?: ChartTone;
  unit?: string;
  delta?: MetricDelta;
}

export interface MultiSeriesChartProps {
  labels?: readonly string[];
  series: readonly ChartSeries[];
  chartType?: "line" | "bar";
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
  showTable?: boolean;
  caption?: ReactNode;
}

export interface ChartDataTableProps {
  labels?: readonly string[];
  series: readonly ChartSeries[];
  title?: ReactNode;
  description?: ReactNode;
  caption?: ReactNode;
  label?: string;
  unit?: string;
  formatValue?: ValueFormatter;
  compact?: boolean;
  showDeltas?: boolean;
  emptyMessage?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

interface NormalizedSeries {
  id: string;
  name: string;
  values: (number | null)[];
  tone?: ChartTone;
  unit?: string;
  delta?: MetricDelta;
}

const seriesDash = ["", "7 4", "2 3", "10 3 2 3", "1 2", "12 4"] as const;

function finiteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function isSeriesDatum(value: SeriesValue | SeriesDatum): value is SeriesDatum {
  return value != null && typeof value === "object" && "label" in value;
}

function toneVariable(tone: ChartTone | undefined, index: number) {
  if (tone === "neutral") return "var(--kt-chart-6)";
  if (tone === "info") return "var(--kt-chart-2)";
  if (tone === "success") return "var(--kt-chart-3)";
  if (tone === "warning") return "var(--kt-chart-4)";
  if (tone === "danger") return "var(--kt-chart-5)";
  if (tone === "accent") return "var(--kt-chart-1)";
  return `var(--kt-chart-${(index % 6) + 1})`;
}

function resolveSeriesData(
  labelsInput: readonly string[] | undefined,
  seriesInput: readonly ChartSeries[] | null | undefined,
  unit: string | undefined,
) {
  const rawSeries: readonly ChartSeries[] = Array.isArray(seriesInput)
    ? seriesInput.filter(
        (item): item is ChartSeries => item != null && typeof item === "object",
      )
    : [];
  let labels: string[] = Array.isArray(labelsInput)
    ? labelsInput.map((value) => String(value))
    : [];
  if (!labels.length) {
    const first = rawSeries[0];
    if (Array.isArray(first?.values) && first.values.length) {
      labels = first.values.map((_, index) => `Point ${index + 1}`);
    } else if (Array.isArray(first?.data) && first.data.length) {
      const data = first.data;
      labels = data.some(isSeriesDatum)
        ? data.map((item, index) =>
            isSeriesDatum(item) ? String(item.label) : `Point ${index + 1}`,
          )
        : data.map((_, index) => `Point ${index + 1}`);
    }
  }
  const series: NormalizedSeries[] = rawSeries.map((item, index) => {
    const values: (number | null)[] = labels.map(() => null);
    if (Array.isArray(item.values)) {
      labels.forEach((_, pointIndex) => {
        values[pointIndex] = finiteOrNull(item.values?.[pointIndex]);
      });
    } else if (Array.isArray(item.data)) {
      if (item.data.some(isSeriesDatum)) {
        const byLabel = new Map<string, SeriesValue>();
        item.data.forEach((entry) => {
          if (isSeriesDatum(entry)) byLabel.set(entry.label, entry.value);
        });
        labels.forEach((label, pointIndex) => {
          if (byLabel.has(label)) {
            values[pointIndex] = finiteOrNull(byLabel.get(label));
          }
        });
      } else {
        labels.forEach((_, pointIndex) => {
          const entry = item.data?.[pointIndex];
          values[pointIndex] = isSeriesDatum(entry)
            ? finiteOrNull(entry.value)
            : finiteOrNull(entry);
        });
      }
    }
    return {
      id:
        typeof item.id === "string" && item.id
          ? item.id
          : `series-${index + 1}`,
      name:
        typeof item.name === "string" && item.name
          ? item.name
          : `Series ${index + 1}`,
      values,
      tone: item.tone,
      unit: item.unit ?? unit,
      delta: item.delta,
    };
  });
  return { labels, series };
}

function deltaPresentation(delta?: MetricDelta) {
  if (!delta) return null;
  const tone =
    delta.tone ??
    (delta.direction === "up"
      ? "success"
      : delta.direction === "down"
        ? "danger"
        : "neutral");
  const arrow =
    delta.direction === "up"
      ? "↑"
      : delta.direction === "down"
        ? "↓"
        : delta.direction === "flat"
          ? "→"
          : null;
  const directionWord =
    delta.direction === "up"
      ? "Up"
      : delta.direction === "down"
        ? "Down"
        : delta.direction === "flat"
          ? "No change"
          : "";
  return { tone, arrow, directionWord };
}

function seriesValueText(
  value: number | null,
  series: NormalizedSeries,
  formatValue: ValueFormatter,
) {
  if (value === null) return "No data";
  return valueText(value, series.unit, formatValue);
}

function chartSeriesSummary(
  labels: readonly string[],
  series: readonly NormalizedSeries[],
  formatValue: ValueFormatter,
) {
  if (!labels.length) return "No data";
  const last = labels.length - 1;
  return series
    .map(
      (item) =>
        `${item.name} ${seriesValueText(item.values[last] ?? null, item, formatValue)}`,
    )
    .join(", ");
}

/* --------------------------- ChartDataTable ------------------------------- */

export function ChartDataTable({
  labels: labelsInput,
  series: seriesInput,
  title,
  description,
  caption,
  label,
  unit,
  formatValue = defaultFormat,
  compact = false,
  showDeltas = true,
  emptyMessage = "No data yet",
  actions,
  className,
}: ChartDataTableProps) {
  const { labels, series } = resolveSeriesData(labelsInput, seriesInput, unit);
  const labelText = accessibleName(label, title, "Chart data table");
  const captionText = caption ?? accessibleName(label, title, "Chart data");
  const hasDeltas = showDeltas && series.some((item) => item.delta);
  return (
    <div
      className={cx(
        "kt-chart-table-panel",
        compact && "kt-chart-table-compact",
        className,
      )}
      data-kt-chart-table="true"
      data-points={labels.length}
      data-series={series.length}
    >
      <PanelHeader title={title} description={description} actions={actions} />
      {labels.length && series.length ? (
        <div
          className="kt-chart-table-scroll"
          role="region"
          aria-label={`${labelText} scroll region`}
          tabIndex={0}
        >
          <table className="kt-chart-table">
            <caption
              className={
                caption != null || title == null
                  ? undefined
                  : "kt-visually-hidden"
              }
            >
              {captionText}
            </caption>
            <thead>
              <tr>
                <th scope="col">Label</th>
                {series.map((item) => (
                  <th scope="col" key={item.id}>
                    <span>{item.name}</span>
                    {item.unit ? (
                      <span className="kt-chart-table-unit">{item.unit}</span>
                    ) : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {labels.map((rowLabel, rowIndex) => (
                <tr key={`${rowLabel}-${rowIndex}`}>
                  <th scope="row">{rowLabel}</th>
                  {series.map((item) => {
                    const value = item.values[rowIndex] ?? null;
                    return (
                      <td
                        key={item.id}
                        data-missing={value === null ? "true" : undefined}
                        data-negative={
                          value !== null && value < 0 ? "true" : undefined
                        }
                      >
                        {value === null ? "No data" : formatValue(value)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            {hasDeltas ? (
              <tfoot>
                <tr>
                  <th scope="row">Change</th>
                  {series.map((item) => {
                    const delta = deltaPresentation(item.delta);
                    return (
                      <td key={item.id}>
                        {item.delta && delta ? (
                          <span
                            className="kt-chart-table-delta"
                            data-tone={delta.tone}
                          >
                            <span className="kt-delta-value">
                              {delta.arrow ? (
                                <span aria-hidden="true">{delta.arrow}</span>
                              ) : null}
                              {delta.directionWord ? (
                                <span className="kt-visually-hidden">
                                  {delta.directionWord}{" "}
                                </span>
                              ) : null}
                              <span>{item.delta.value}</span>
                            </span>
                            {item.delta.label ? (
                              <span className="kt-chart-table-delta-label">
                                {item.delta.label}
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      ) : (
        <div className="kt-chart-empty" role="status">
          {emptyMessage}
        </div>
      )}
    </div>
  );
}

/* -------------------------- MultiSeriesChart ------------------------------ */

export function MultiSeriesChart({
  labels: labelsInput,
  series: seriesInput,
  chartType = "line",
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
  showTable = false,
  caption,
}: MultiSeriesChartProps) {
  const { labels, series } = resolveSeriesData(labelsInput, seriesInput, unit);
  const [active, setActive] = useState<number | null>(null);
  const {
    setNode: setPlotNode,
    node: plotNode,
    width: plotWidth,
    height: plotHeight,
    fontSize: axisFontSize,
  } = useElementSize<HTMLDivElement>();
  const rawId = useId();
  const hintId = useId();
  const idBase = "kt-multi-" + rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const allValues: number[] = [];
  series.forEach((item) => {
    item.values.forEach((value) => {
      if (value !== null) allValues.push(value);
    });
  });
  const scale =
    labels.length && allValues.length
      ? makeScale(
          allValues,
          yAxisTickTarget(
            plotHeight || fallbackChartHeight(height, compact),
            axisFontSize,
          ),
        )
      : null;
  const activeIndex =
    active !== null && active >= 0 && active < labels.length ? active : null;
  const labelText = accessibleName(label, title, "Multi-series chart");
  const rootClass = cx("kt-chart", compact && "kt-chart-compact", className);
  const style = chartStyle(height);

  if (!scale || !series.length) {
    return (
      <div
        className={rootClass}
        data-kt-chart="multi"
        data-chart-type={chartType}
        data-points="0"
        data-series={series.length}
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

  const count = labels.length;
  const xPercent = (index: number) =>
    chartType === "bar"
      ? ((index + 0.5) / count) * 100
      : count === 1
        ? 50
        : (index / (count - 1)) * 100;
  const xSvg = (index: number) => (xPercent(index) / 100) * 1000;
  const zeroY = (yPercent(0, scale) / 100) * 200;
  const ticks = xTickIndexes(count, tickBudget(plotWidth));
  const formatted = (value: number) => valueText(value, unit, formatValue);
  const yTickLabels = scale.ticks.map((tick) => formatValue(tick));
  const widestYTick = yTickLabels.reduce(
    (longest, current) => (current.length > longest.length ? current : longest),
    "",
  );

  const lineGeometry = series.map((item, seriesIndex) => {
    const paths: string[] = [];
    const singles: { x: number; y: number }[] = [];
    let segment: { x: number; y: number }[] = [];
    item.values.forEach((value, index) => {
      if (value === null) {
        if (segment.length > 1) paths.push(smoothPath(segment));
        else if (segment.length === 1) singles.push(segment[0]);
        segment = [];
        return;
      }
      segment.push({
        x: xSvg(index),
        y: (yPercent(value, scale) / 100) * 200,
      });
    });
    if (segment.length > 1) paths.push(smoothPath(segment));
    else if (segment.length === 1) singles.push(segment[0]);
    const lastFinite = [...item.values]
      .map((value, index) => ({ value, index }))
      .reverse()
      .find((entry) => entry.value !== null);
    const end = lastFinite
      ? {
          x: xSvg(lastFinite.index),
          y: (yPercent(lastFinite.value as number, scale) / 100) * 200,
        }
      : null;
    return {
      item,
      seriesIndex,
      color: toneVariable(item.tone, seriesIndex),
      dash: seriesDash[seriesIndex % seriesDash.length],
      paths,
      singles,
      end,
    };
  });

  const groupWidth = 1000 / count;
  const groupPad = groupWidth * 0.12;
  const barSlot = (groupWidth - groupPad * 2) / Math.max(1, series.length, 1);
  const barWidth = Math.max(1, barSlot * 0.78);

  const barGeometry = series.map((item, seriesIndex) => {
    const color = toneVariable(item.tone, seriesIndex);
    const patternId = `${idBase}-pat-${seriesIndex}`;
    const pattern = seriesIndex % 4;
    const bars: {
      index: number;
      x: number;
      y: number;
      height: number;
      value: number;
    }[] = [];
    item.values.forEach((value, index) => {
      if (value === null) return;
      const top = (yPercent(value, scale) / 100) * 200;
      const x =
        index * groupWidth +
        groupPad +
        seriesIndex * barSlot +
        (barSlot - barWidth) / 2;
      bars.push({
        index,
        x,
        y: Math.min(top, zeroY),
        height: Math.abs(zeroY - top),
        value,
      });
    });
    return { item, seriesIndex, color, patternId, pattern, bars };
  });

  const activePosition =
    activeIndex !== null
      ? {
          x: xPercent(activeIndex),
          values: series.map((item) => item.values[activeIndex] ?? null),
          markers: series
            .map((item, seriesIndex) => {
              const value = item.values[activeIndex] ?? null;
              if (value === null) return null;
              return {
                id: item.id,
                color: toneVariable(item.tone, seriesIndex),
                y: yPercent(value, scale),
              };
            })
            .filter(
              (entry): entry is { id: string; color: string; y: number } =>
                entry !== null,
            ),
        }
      : null;

  function setFromClientX(clientX: number) {
    if (!plotNode) return;
    const rect = plotNode.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    setActive(
      chartType === "bar"
        ? Math.min(count - 1, Math.floor(ratio * count))
        : count === 1
          ? 0
          : Math.round(ratio * (count - 1)),
    );
  }
  const handlers = chartInteractionHandlers(
    count,
    activeIndex,
    setActive,
    setFromClientX,
  );

  return (
    <div
      className={rootClass}
      data-kt-chart="multi"
      data-chart-type={chartType}
      data-points={count}
      data-series={series.length}
      data-active={activeIndex !== null ? "true" : "false"}
      style={style}
    >
      <PanelHeader title={title} description={description} actions={actions} />
      <ul
        className="kt-chart-legend"
        aria-label="Series legend"
        data-kt-chart-legend="true"
      >
        {series.map((item, seriesIndex) => {
          const delta = deltaPresentation(item.delta);
          const color = toneVariable(item.tone, seriesIndex);
          const dash = seriesDash[seriesIndex % seriesDash.length];
          const pattern = seriesIndex % 4;
          const lastValue = item.values[count - 1] ?? null;
          return (
            <li
              className="kt-chart-legend-item"
              key={item.id}
              style={{ color }}
              data-series-name={item.name}
            >
              <span
                className="kt-chart-legend-swatch"
                aria-hidden="true"
                data-pattern={chartType === "bar" ? String(pattern) : undefined}
              >
                {chartType === "bar" ? (
                  <svg viewBox="0 0 18 10" width="18" height="10">
                    <rect x="1" y="1" width="16" height="8" rx="1" />
                    {pattern === 1 ? (
                      <path d="M2 8 L8 2 M5 9 L12 2 M10 9 L17 2" />
                    ) : null}
                    {pattern === 2 ? (
                      <>
                        <circle cx="4.5" cy="3" r="1" />
                        <circle cx="9" cy="6.5" r="1" />
                        <circle cx="13.5" cy="3" r="1" />
                        <circle cx="9" cy="2.5" r="0.7" />
                        <circle cx="14.5" cy="7.5" r="0.7" />
                      </>
                    ) : null}
                    {pattern === 3 ? <path d="M3 4 H15 M3 6.5 H15" /> : null}
                  </svg>
                ) : (
                  <svg viewBox="0 0 22 8" width="22" height="8">
                    <line
                      x1="1"
                      y1="4"
                      x2="21"
                      y2="4"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeDasharray={dash || undefined}
                    />
                  </svg>
                )}
              </span>
              <span className="kt-chart-legend-name">{item.name}</span>
              <span className="kt-chart-legend-value">
                <span className="kt-visually-hidden">latest </span>
                {seriesValueText(lastValue, item, formatValue)}
              </span>
              {item.delta && delta ? (
                <span className="kt-chart-legend-delta" data-tone={delta.tone}>
                  <span className="kt-delta-value">
                    {delta.arrow ? (
                      <span aria-hidden="true">{delta.arrow}</span>
                    ) : null}
                    {delta.directionWord ? (
                      <span className="kt-visually-hidden">
                        {delta.directionWord}{" "}
                      </span>
                    ) : null}
                    <span>{item.delta.value}</span>
                  </span>
                  {item.delta.label ? (
                    <span className="kt-chart-legend-delta-label">
                      {item.delta.label}
                    </span>
                  ) : null}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="kt-chart-body">
        <div
          className="kt-chart-y"
          aria-hidden="true"
          data-measure={widestYTick}
        >
          {scale.ticks.map((tick, index) => (
            <span
              key={tick}
              style={{ bottom: `${100 - yPercent(tick, scale)}%` }}
            >
              {yTickLabels[index]}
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
            {chartType === "bar" ? (
              <>
                <defs>
                  {barGeometry.map(({ patternId, pattern, color }) => (
                    <pattern
                      key={patternId}
                      id={patternId}
                      width="6"
                      height="6"
                      patternUnits="userSpaceOnUse"
                      style={{ color }}
                    >
                      <rect
                        width="6"
                        height="6"
                        fill="currentColor"
                        opacity={pattern === 0 ? 0.72 : 0.18}
                      />
                      {pattern === 1 ? (
                        <path
                          d="M-1 7 L7 -1 M-1 1 L1 -1 M5 7 L7 5"
                          stroke="currentColor"
                          strokeWidth="1.2"
                        />
                      ) : null}
                      {pattern === 2 ? (
                        <>
                          <circle cx="1.6" cy="1.6" r="1" fill="currentColor" />
                          <circle cx="4.6" cy="4.6" r="1" fill="currentColor" />
                        </>
                      ) : null}
                      {pattern === 3 ? (
                        <path
                          d="M0 2 H6 M0 5 H6"
                          stroke="currentColor"
                          strokeWidth="1"
                        />
                      ) : null}
                    </pattern>
                  ))}
                </defs>
                {barGeometry.map(({ item, bars, patternId }) =>
                  bars.map((bar) => (
                    <rect
                      key={`${item.id}-${bar.index}`}
                      className={cx(
                        "kt-chart-bar",
                        "kt-chart-series-bar",
                        activeIndex === bar.index && "is-active",
                      )}
                      data-series={item.id}
                      data-point={bar.index}
                      data-negative={bar.value < 0 ? "true" : undefined}
                      x={bar.x}
                      y={bar.y}
                      width={barWidth}
                      height={bar.height}
                      rx={compact ? 2 : 4}
                      style={{ fill: `url(#${patternId})` }}
                    />
                  )),
                )}
              </>
            ) : (
              lineGeometry.map(({ item, color, dash, paths, singles, end }) => (
                <g key={item.id} style={{ color }}>
                  {paths.map((path, pathIndex) => (
                    <path
                      key={pathIndex}
                      className="kt-chart-line kt-chart-series-line"
                      data-series={item.id}
                      d={path}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={dash || undefined}
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                  {singles.map((point, pointIndex) => (
                    <circle
                      key={pointIndex}
                      className="kt-chart-series-dot"
                      cx={point.x}
                      cy={point.y}
                      r="3"
                      fill="currentColor"
                    />
                  ))}
                  {end ? (
                    <circle
                      className="kt-chart-series-end"
                      cx={end.x}
                      cy={end.y}
                      r="3.4"
                      fill="currentColor"
                    />
                  ) : null}
                </g>
              ))
            )}
          </svg>
          {activePosition && activeIndex !== null && (
            <>
              <span
                className="kt-chart-probe"
                aria-hidden="true"
                style={{ left: `${activePosition.x}%` }}
              />
              {activePosition.markers.map((marker) => (
                <span
                  key={marker.id}
                  className="kt-chart-multi-marker"
                  aria-hidden="true"
                  style={{
                    left: `${activePosition.x}%`,
                    top: `${marker.y}%`,
                    background: marker.color,
                  }}
                />
              ))}
              <div
                className="kt-chart-tooltip kt-chart-tooltip-multi"
                aria-hidden="true"
                data-side="below"
                data-align={tooltipAlign(activePosition.x)}
                style={{ left: `${activePosition.x}%`, top: 0 }}
              >
                <span className="kt-chart-tip-label kt-chart-tip-heading">
                  {labels[activeIndex]}
                </span>
                <span className="kt-chart-tooltip-rows">
                  {series.map((item, seriesIndex) => {
                    const value = item.values[activeIndex] ?? null;
                    return (
                      <span className="kt-chart-tip-row" key={item.id}>
                        <span
                          className="kt-chart-tip-swatch"
                          aria-hidden="true"
                          style={{
                            background: toneVariable(item.tone, seriesIndex),
                          }}
                        />
                        <span className="kt-chart-tip-series">{item.name}</span>
                        <span className="kt-chart-tip-value">
                          {seriesValueText(value, item, formatValue)}
                        </span>
                      </span>
                    );
                  })}
                </span>
              </div>
            </>
          )}
        </div>
        <div className="kt-chart-x" aria-hidden="true">
          {ticks.map((index) => {
            const percent = xPercent(index);
            return (
              <span
                key={index}
                data-align={tickAlign(percent)}
                style={{ left: `${percent}%` }}
              >
                {labels[index]}
              </span>
            );
          })}
        </div>
      </div>
      <span id={hintId} className="kt-visually-hidden">
        {`${labelText}. ${series.length} ${series.length === 1 ? "series" : "series"} across ${count} ${count === 1 ? "label" : "labels"}. Latest ${labels[count - 1]}: ${chartSeriesSummary(labels, series, formatValue)}. Use left and right arrow keys to inspect values.`}
      </span>
      <span
        className="kt-visually-hidden"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {activePosition && activeIndex !== null
          ? `${labels[activeIndex]}: ${series
              .map(
                (item, seriesIndex) =>
                  `${item.name} ${seriesValueText(
                    activePosition.values[seriesIndex] ?? null,
                    item,
                    formatValue,
                  )}`,
              )
              .join("; ")}`
          : ""}
      </span>
      {showTable ? (
        <ChartDataTable
          className="kt-chart-inline-table"
          labels={labels}
          series={series}
          unit={unit}
          formatValue={formatValue}
          compact
          caption={caption ?? labelText}
          showDeltas
        />
      ) : null}
    </div>
  );
}
