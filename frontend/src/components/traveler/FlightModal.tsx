import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
export function FlightModal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    return () => {
      dialog?.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`flight-modal ${wide ? "wide" : ""}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label={title}
    >
      <header>
        <div>
          <span className="flight-kicker">TRAVELER / CONTROL CENTER</span>
          <h2>{title}</h2>
        </div>
        <button onClick={onClose} aria-label="Cerrar ventana">
          ✕
        </button>
      </header>
      <div className="flight-modal-content">{children}</div>
    </dialog>
  );
}
