export interface DialogueBoxProps {
  speaker: string; portrait: string; text: string; visibleCharacters: number;
  typing: boolean; label: string; index: number; total: number; onAdvance: () => void;
}

/** Reusable reading surface; its owner supplies the script and the sequence clock. */
export function DialogueBox({ speaker, portrait, text, visibleCharacters, typing, label, index, total, onAdvance }: DialogueBoxProps) {
  return <section className="ti-dialogue" aria-label={`Diálogo de ${speaker}`}>
    <div className={`ti-portrait ${typing ? 'is-speaking' : ''}`}><img src={portrait} alt="" /></div>
    <div className="ti-dialogue-content">
      <div className="ti-dialogue-heading"><strong>{speaker}</strong><span>{label}<i /> {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span></div>
      <button className="ti-dialogue-text" onClick={onAdvance} aria-label={typing ? 'Completar diálogo' : 'Continuar diálogo'}>
        <span aria-hidden="true">{text.slice(0, Math.floor(visibleCharacters))}<span className={typing ? 'ti-caret' : 'ti-caret is-done'} /></span>
      </button>
      <p className="ti-sr-only" role="status" aria-live="polite">{text}</p>
      <div className="ti-dialogue-foot"><span>TOCÁ PARA {typing ? 'COMPLETAR' : 'CONTINUAR'} <kbd>↵</kbd><kbd>ESPACIO</kbd></span><button onClick={onAdvance} aria-label={typing ? 'Mostrar el diálogo completo' : 'Avanzar al siguiente diálogo'}>{typing ? 'COMPLETAR' : 'CONTINUAR'} <span>→</span></button></div>
    </div>
  </section>;
}
