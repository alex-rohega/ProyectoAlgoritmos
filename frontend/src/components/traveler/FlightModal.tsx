import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
export function FlightModal({
  title,
  onClose,
  children,
  wide = false,
  eyebrow = "TRAVELER / CONTROL CENTER",
  className = "",
  scene,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  eyebrow?: string;
  className?: string;
  scene?: ReactNode;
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
  const panel = (
    <>
      <header>
        <div>
          <span className="flight-kicker">{eyebrow}</span>
          <h2>{title}</h2>
        </div>
        <button onClick={onClose} aria-label="Cerrar ventana">
          ✕
        </button>
      </header>
      <div className="flight-modal-content">{children}</div>
    </>
  );
  return (
    <dialog
      ref={ref}
      className={`flight-modal ${wide ? "wide" : ""} ${className}`}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label={title}
    >
      {scene ? (
        <>
          {scene}
          <div className="flight-modal-panel">{panel}</div>
        </>
      ) : panel}
    </dialog>
  );
}
