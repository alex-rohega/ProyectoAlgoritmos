import { useMemo, useState } from "react";
import type { Algorithm } from "../../types/traveler";
import sources from "virtual:traveler-algorithm-sources";
import { FlightModal } from "./FlightModal";
import { highlightedLines } from "./cppHighlight";
import "./algorithm-source.css";
export default function AlgorithmSourceModal({
  algorithm,
  onClose,
}: {
  algorithm: Algorithm;
  onClose: () => void;
}) {
  const files = sources[algorithm.id];
  const [selected, setSelected] = useState(0),
    [full, setFull] = useState(false),
    [message, setMessage] = useState("");
  const file = files?.[selected];
  const lines = useMemo(() => highlightedLines(file?.content ?? ""), [file]);
  const copy = async () => {
    try {
      if (!file) throw new Error();
      await navigator.clipboard.writeText(file.content);
      setMessage("Versión en español copiada");
    } catch {
      setMessage(
        "No se pudo copiar. Selecciona el texto del archivo y cópialo manualmente.",
      );
    }
  };
  return (
    <FlightModal
      title={algorithm.name}
      eyebrow="VIAJERO / CÓDIGO EN ESPAÑOL"
      className={`flight-source-modal ${full ? "full-screen" : ""}`}
      onClose={onClose}
    >
      <div className="flight-source-meta">
        <span>C++17</span>
        <span>{algorithm.category === "exact" ? "Exacto" : "Heurístico"}</span>
        <span>
          {algorithm.author === "project"
            ? "Implementación propia del proyecto"
            : "Referencia"}
        </span>
        <span>Tiempo {algorithm.timeComplexity}</span>
        <span>Espacio auxiliar {algorithm.spaceComplexity}</span>
      </div>
      <p className="tsp-muted flight-source-language-note">
        Versión de lectura en español: nombres, comentarios y mensajes traducidos.
        La sintaxis de C++ y los archivos originales conservan sus nombres.
      </p>
      {algorithm.id === "kenny_recursive" && (
        <p className="tsp-muted">
          Recursividad explícita · profundidad O(n) · vecino más cercano.
          Implementación propia basada en una estrategia voraz conocida, sin
          garantía de óptimo global.
        </p>
      )}
      <div className="flight-source-toolbar">
        <div role="tablist" aria-label="Archivos fuente">
          {files?.map((entry, i) => (
            <button
              key={entry.name}
              role="tab"
              aria-selected={i === selected}
              aria-controls="traveler-source-code"
              id={`traveler-source-tab-${i}`}
              onClick={() => {
                setSelected(i);
                setMessage("");
              }}
            >
              {entry.name}
            </button>
          ))}
        </div>
        <div>
          <button
            onClick={() => void copy()}
            disabled={!file}
            aria-label="Copiar código"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <path
                d="M8 8h12v13H8zM4 16H2V2h13v3"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>{" "}
            Copiar código
          </button>
          <button onClick={() => setFull(!full)} aria-pressed={full}>
            {full ? "Restaurar tamaño" : "Ampliar visor"}
          </button>
        </div>
      </div>
      <p role="status" className="flight-source-copy-status">
        {message ||
          `${file?.name ?? "Archivo no disponible"} · ${lines.length} líneas · Solo lectura`}
      </p>
      {file ? (
        <div
          className="flight-source-scroll"
          role="tabpanel"
          id="traveler-source-code"
          aria-labelledby={`traveler-source-tab-${selected}`}
          tabIndex={0}
          key={file.name}
        >
          <pre>
            <code>
              {lines.map((tokens, i) => (
                <span className="flight-code-line" key={i}>
                  <span aria-hidden="true" className="flight-line-number">
                    {i + 1}
                  </span>
                  <span>
                    {tokens.map((token, j) => (
                      <span className={`cpp-${token.kind}`} key={j}>
                        {token.text}
                      </span>
                    ))}
                    {i < lines.length - 1 ? "\n" : ""}
                  </span>
                </span>
              ))}
            </code>
          </pre>
        </div>
      ) : (
        <p role="alert">No hay archivos autorizados para este algoritmo.</p>
      )}
    </FlightModal>
  );
}
