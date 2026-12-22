import { providerMarks, toolMarks } from "./generated-marks.js";
export type ProviderName = keyof typeof providerMarks;
export type ToolName = keyof typeof toolMarks;
export const providerNames = Object.keys(providerMarks) as ProviderName[];
export const toolNames = Object.keys(toolMarks) as ToolName[];
type MarkProps<Name> = { name: Name; size?: number; label?: string };
function Mark({
  src,
  size = 20,
  label = "",
}: {
  src: string;
  size?: number;
  label?: string;
}) {
  return (
    <img
      src={src}
      alt={label}
      width={size}
      height={size}
      style={{
        display: "inline-block",
        verticalAlign: "middle",
        objectFit: "contain",
        boxSizing: "border-box",
        padding: "1px",
        borderRadius: "20%",
        backgroundColor: "#fff",
      }}
    />
  );
}
export function ProviderIcon({ name, ...props }: MarkProps<ProviderName>) {
  return <Mark src={providerMarks[name]} {...props} />;
}
export function ToolIcon({ name, ...props }: MarkProps<ToolName>) {
  return <Mark src={toolMarks[name]} {...props} />;
}
