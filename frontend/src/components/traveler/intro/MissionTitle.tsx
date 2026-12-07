export function MissionTitle({ onBegin }: { onBegin: () => void }) {
  return <div className="ti-mission">
    <div className="ti-mission-seal" aria-hidden="true">✦</div>
    <p className="ti-eyebrow">EL MUNDO ESPERA TU PRÓXIMA JUGADA</p>
    <h1>TRAVELER<span>THE FREQUENT FLYER CHALLENGE</span></h1>
    <div className="ti-mission-rule" />
    <p className="ti-mission-label">MISIÓN</p><h2>ENCONTRAR LA RUTA MÁS CORTA</h2>
    <button autoFocus className="ti-primary" onClick={onBegin}>COMENZAR MISIÓN <span>→</span></button>
    <p className="ti-fineprint">Cinco algoritmos. Un mundo de posibilidades.</p>
  </div>;
}
