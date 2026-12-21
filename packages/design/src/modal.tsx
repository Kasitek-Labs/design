import { useEffect, useRef, useId, type ReactNode } from "react";
import { X } from "./icons.js";
import { IconButton } from "./primitives.js";

export interface ModalProps {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}
// The native top layer preserves the nearest provider's CSS inheritance.
export function Modal({ title, open, onClose, children, footer }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="kt-dialog"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && (
        <div className="kt-modal">
          <header>
            <h2 id={id}>{title}</h2>
            <IconButton label="Close" onClick={onClose}>
              <X />
            </IconButton>
          </header>
          {children}
          {footer && <footer>{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
