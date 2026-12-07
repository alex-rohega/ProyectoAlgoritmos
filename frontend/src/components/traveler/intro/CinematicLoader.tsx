export function CinematicLoader({ loaded, total, error, onRetry, onSkip }: { loaded: number; total: number; error: string; onRetry: () => void; onSkip: () => void }) {
  return <div className="ti-loader">
    <span className="ti-loader-symbol" aria-hidden="true">✦</span><p className="ti-eyebrow">FREQUENT FLYER CLUB</p><h1>TRAVELER</h1>
    <p role="status">{error || 'Preparando el jet privado…'}</p>
    <progress aria-label="Carga de recursos gráficos" max={total} value={loaded} />
    <small>{loaded} / {total} RECURSOS</small>
    <div>{error && <button className="ti-primary" onClick={onRetry}>REINTENTAR</button>}<button className="ti-text-button" onClick={onSkip}>OMITIR INTRODUCCIÓN →</button></div>
  </div>;
}
