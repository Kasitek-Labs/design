import { useRef, type ReactNode } from "react";
import { IconButton } from "./primitives.js";
import { ArrowUp, Square } from "./icons.js";
import { LoaderCircle } from "lucide-react";
import {
  shouldSubmitOnEnter,
  useAutoGrowTextarea,
  useCoarsePointer,
  useSubmitGuard,
} from "./composer-utils.js";

export interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: (message: string) => void;
  onStop?: () => void;
  streaming?: boolean;
  sending?: boolean;
  stopping?: boolean;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
  maxHeight?: number;
  className?: string;
  tools?: ReactNode;
}

export function ChatComposer({
  value,
  onChange,
  onSend,
  onStop,
  streaming = false,
  sending = false,
  stopping = false,
  disabled = false,
  label = "Message",
  placeholder = "Write a message…",
  maxHeight = 200,
  className,
  tools,
}: ChatComposerProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const composingRef = useRef(false);
  const coarsePointer = useCoarsePointer();
  const guardSubmit = useSubmitGuard();
  useAutoGrowTextarea(ref, value, maxHeight);

  function send() {
    if (disabled || sending || streaming) return;
    const text = value.trim();
    if (!text) return;
    if (!guardSubmit(text)) return;
    onSend(text);
  }

  function stop() {
    if (disabled || stopping) return;
    onStop?.();
  }

  const busy = sending || stopping;
  const actionDisabled =
    disabled ||
    sending ||
    (streaming ? !onStop || stopping : !value.trim());
  const actionLabel = streaming
    ? stopping
      ? "Stopping"
      : "Stop"
    : sending
      ? "Sending"
      : "Send";

  return (
    <div
      className={className ? `kt-composer ${className}` : "kt-composer"}
      data-disabled={disabled ? "true" : undefined}
      data-streaming={streaming ? "true" : undefined}
      data-sending={sending ? "true" : undefined}
      data-stopping={stopping ? "true" : undefined}
      aria-busy={sending || streaming ? true : undefined}
    >
      <textarea
        rows={1}
        ref={ref}
        aria-label={label}
        placeholder={placeholder}
        disabled={disabled}
        value={value}
        enterKeyHint={coarsePointer ? "enter" : "send"}
        onChange={(event) => onChange(event.target.value)}
        onCompositionStart={() => {
          composingRef.current = true;
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
        }}
        onKeyDown={(event) => {
          if (streaming) return;
          if (!shouldSubmitOnEnter(event, coarsePointer, composingRef.current))
            return;
          event.preventDefault();
          send();
        }}
      />
      <div className="kt-tools">
        {tools}
        <IconButton
          variant="primary"
          disabled={actionDisabled}
          label={actionLabel}
          aria-busy={busy || undefined}
          onClick={streaming ? stop : send}
        >
          {busy ? (
            <LoaderCircle className="kt-chat-spin" aria-hidden="true" />
          ) : streaming ? (
            <Square aria-hidden="true" fill="currentColor" strokeWidth={0} />
          ) : (
            <ArrowUp aria-hidden="true" />
          )}
        </IconButton>
      </div>
    </div>
  );
}

export * from "./conversation.js";
