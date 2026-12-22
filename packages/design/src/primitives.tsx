import {
  forwardRef,
  useId,
  useState,
  type ComponentPropsWithoutRef,
} from "react";
import { Eye, EyeOff } from "./icons.js";

function classes(...values: (string | undefined | false)[]) {
  return values.filter(Boolean).join(" ");
}
export type ButtonProps = ComponentPropsWithoutRef<"button"> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
};
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "secondary",
      size = "md",
      loading = false,
      type = "button",
      disabled,
      className,
      children,
      ...props
    },
    ref,
  ) {
    return (
      <button
        {...props}
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={classes(
          "kt-btn",
          "kt-" + variant,
          size === "sm" && "kt-sm",
          size === "lg" && "kt-lg",
          className,
        )}
      >
        {loading && <span aria-hidden className="kt-spinner" />}
        {children}
      </button>
    );
  },
);
export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonProps & { label: string }
>(function IconButton({ label, className, variant = "ghost", ...props }, ref) {
  return (
    <Button
      ref={ref}
      title={label}
      {...props}
      aria-label={label}
      variant={variant}
      className={classes("kt-icon", className)}
    />
  );
});
export const Input = forwardRef<
  HTMLInputElement,
  ComponentPropsWithoutRef<"input">
>(function Input({ className, ...props }, ref) {
  return (
    <input {...props} className={classes("kt-input", className)} ref={ref} />
  );
});
/** Native operating-system picker; the styled Select lives in controls. */
export const NativeSelect = forwardRef<
  HTMLSelectElement,
  ComponentPropsWithoutRef<"select">
>(function NativeSelect({ className, ...props }, ref) {
  return (
    <select {...props} className={classes("kt-input", className)} ref={ref} />
  );
});
export const Textarea = forwardRef<
  HTMLTextAreaElement,
  ComponentPropsWithoutRef<"textarea">
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea {...props} className={classes("kt-input", className)} ref={ref} />
  );
});
type LabelProps = { label: string; hint?: string; error?: string };
type FieldProps = LabelProps &
  Omit<ComponentPropsWithoutRef<"input">, "children">;
function useField({
  id,
  label,
  hint,
  error,
  "aria-describedby": description,
  ...props
}: FieldProps) {
  const uid = useId();
  const controlId = id ?? uid;
  const noteId = controlId + "-note";
  const message = error || hint;
  return {
    label: <label htmlFor={controlId}>{label}</label>,
    input: {
      ...props,
      id: controlId,
      "aria-invalid": error ? true : props["aria-invalid"],
      "aria-describedby":
        classes(description, message ? noteId : undefined) || undefined,
    },
    note: message && (
      <span
        id={noteId}
        role={error ? "alert" : undefined}
        className={error ? "kt-error" : "kt-muted"}
      >
        {message}
      </span>
    ),
  };
}
export const TextField = forwardRef<HTMLInputElement, FieldProps>(
  function TextField(props, ref) {
    const field = useField(props);
    return (
      <div className="kt-field">
        {field.label}
        <Input ref={ref} {...field.input} />
        {field.note}
      </div>
    );
  },
);
export const PasswordField = forwardRef<
  HTMLInputElement,
  Omit<FieldProps, "type">
>(function PasswordField(props, ref) {
  const [visible, setVisible] = useState(false);
  const field = useField(props);
  return (
    <div className="kt-field">
      {field.label}
      <div className="kt-password">
        <Input
          {...field.input}
          ref={ref}
          type={visible ? "text" : "password"}
        />
        <IconButton
          disabled={props.disabled}
          label={visible ? "Hide password" : "Show password"}
          aria-controls={field.input.id}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </IconButton>
      </div>
      {field.note}
    </div>
  );
});
export function Switch({
  label,
  ...props
}: Omit<ComponentPropsWithoutRef<"input">, "type" | "role" | "children"> & {
  label: string;
}) {
  return (
    <label className="kt-switch">
      <input {...props} type="checkbox" role="switch" />
      <span>{label}</span>
    </label>
  );
}
export type Tone = "neutral" | "success" | "warning" | "danger" | "info";
export function Badge({
  tone = "neutral",
  className,
  ...props
}: ComponentPropsWithoutRef<"span"> & { tone?: Tone }) {
  return (
    <span
      {...props}
      data-tone={tone}
      className={classes("kt-badge", className)}
    />
  );
}
export function Card({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div {...props} className={classes("kt-card", className)} />;
}
export function Callout({
  tone = "info",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { tone?: Tone }) {
  return (
    <div
      {...props}
      data-tone={tone}
      className={classes("kt-callout", className)}
    />
  );
}
export function Text({
  variant = "ui",
  className,
  ...props
}: ComponentPropsWithoutRef<"span"> & {
  variant?: "ui" | "content" | "code" | "muted";
}) {
  return (
    <span
      {...props}
      className={classes("kt-text", "kt-" + variant, className)}
    />
  );
}
