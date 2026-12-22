import { useRef, useEffect, type ReactNode } from "react";
import { IconButton } from "./primitives.js";
import { ArrowUp, Square } from "./icons.js";
export interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: (message: string) => void;
  onStop?: () => void;
  streaming?: boolean;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
  tools?: ReactNode;
}
export function ChatComposer({
  value,
  onChange,
  onSend,
  onStop,
  streaming = false,
  disabled = false,
  label = "Message",
  placeholder = "Write a message…",
  tools,
}: ChatComposerProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    function fit(area: HTMLTextAreaElement) {
      area.style.height = "auto";
      area.style.height = area.scrollHeight + "px";
    }
    fit(el);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => fit(el));
    if (el.parentElement) observer.observe(el.parentElement);
    return () => observer.disconnect();
  }, [value]);
  function send() {
    if (!disabled && !streaming && value.trim()) onSend(value.trim());
  }
  return (
    <div
      className="kt-composer"
      data-disabled={disabled ? "true" : undefined}
      data-streaming={streaming ? "true" : undefined}
    >
      <textarea
        rows={1}
        ref={ref}
        aria-label={label}
        placeholder={placeholder}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (
            event.key === "Enter" &&
            !event.shiftKey &&
            !streaming &&
            !event.nativeEvent.isComposing &&
            event.nativeEvent.keyCode !== 229
          ) {
            event.preventDefault();
            send();
          }
        }}
      />
      <div className="kt-tools">
        {tools}
        <IconButton
          variant="primary"
          disabled={disabled || (streaming ? !onStop : !value.trim())}
          label={streaming ? "Stop" : "Send"}
          onClick={streaming ? onStop : send}
        >
          {streaming ? <Square /> : <ArrowUp />}
        </IconButton>
      </div>
    </div>
  );
}

export * from "./conversation.js";
