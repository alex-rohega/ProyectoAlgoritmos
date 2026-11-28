import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchColorAlgorithms, solveGraphColoring } from '../api/coloringApi';
import { ColorGraphCanvas } from '../components/ColorGraphCanvas';
import {
  AlgorithmId,
  AlgorithmMeta,
  ColoringResult,
  ComparisonEntry,
  EditorTool,
  GraphEdge,
  GraphNode,
  StepAction,
} from '../types/coloring';
import { ALGORITHM_METADATA } from '../utils/colorFallbackSolver';
import {
  generateRandomWinterGraph,
  GRAPH_PRESETS,
  ORNAMENT_PALETTE,
} from '../utils/colorPresets';
import {
  playAssignSound,
  playBacktrackSound,
  playConflictSound,
  playVictoryFanfare,
} from '../utils/retroAudio';
import '../styles/retroChristmas.css';

const SPEEDS = [0.5, 1, 2, 3, 5];

const ACTION_LABELS_ES: Record<StepAction, string> = {
  sort: 'ORDENAR / HEAP',
  inspect: 'EXTRAER / INSPECCIONAR',
  try_color: 'PROBAR COLOR',
  assign: 'ASIGNAR',
  conflict: 'CONFLICTO',
  backtrack: 'RETROCEDER',
  new_k: 'NUEVO K',
  complete: 'COMPLETADO',
};

export const ColorPortalPage: React.FC = () => {
  const navigate = useNavigate();

  const [algorithms, setAlgorithms] = useState<AlgorithmMeta[]>(ALGORITHM_METADATA);
  const [selectedAlgo, setSelectedAlgo] = useState<AlgorithmId>('alexgoritmo');
  const [backendOnline, setBackendOnline] = useState<boolean>(false);

  const [activePresetId, setActivePresetId] = useState<string>(GRAPH_PRESETS[0].id);
  const [nodes, setNodes] = useState<GraphNode[]>(() =>
    GRAPH_PRESETS[0].nodes.map((n) => ({ ...n }))
  );
  const [edges, setEdges] = useState<GraphEdge[]>(() =>
    GRAPH_PRESETS[0].edges.map(([u, v]) => [u, v])
  );

  const [tool, setTool] = useState<EditorTool>('move');
  const [pendingEdgeFrom, setPendingEdgeFrom] = useState<number | null>(null);

  const [result, setResult] = useState<ColoringResult | null>(null);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedIdx, setSpeedIdx] = useState<number>(1);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [isSolving, setIsSolving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [comparison, setComparison] = useState<ComparisonEntry[]>([]);
  const [isComparing, setIsComparing] = useState<boolean>(false);

  const lastPlayedStepRef = useRef<number>(-1);

  useEffect(() => {
    let cancelled = false;
    fetchColorAlgorithms().then(({ algorithms: list, fromBackend }) => {
      if (cancelled) return;
      setAlgorithms(list);
      setBackendOnline(fromBackend);
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        navigate('/home', { state: { fromPortal: 'color' } });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [navigate]);

  const runSolver = useCallback(
    async (
      algo: AlgorithmId,
      graphNodes: GraphNode[],
      graphEdges: GraphEdge[],
      autoPlay: boolean
    ) => {
      if (graphNodes.length === 0) {
        setResult(null);
        setStepIndex(0);
        setIsPlaying(false);
        return;
      }
      setIsSolving(true);
      setErrorMsg(null);
      const { result: solved, fromBackend, error } = await solveGraphColoring(
        algo,
        graphNodes.length,
        graphEdges
      );
      setBackendOnline(fromBackend);
      if (error) {
        setErrorMsg(error);
      }
      setResult(solved);
      setStepIndex(0);
      lastPlayedStepRef.current = -1;
      setIsPlaying(autoPlay);
      setIsSolving(false);
    },
    []
  );

  // Ejecutar al cambiar de algoritmo
  useEffect(() => {
    runSolver(selectedAlgo, nodes, edges, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAlgo]);

  // Temporizador de reproducción
  useEffect(() => {
    if (!isPlaying || !result) return;
    const total = result.steps.length;
    if (stepIndex >= total - 1) {
      setIsPlaying(false);
      return;
    }
    const intervalMs = Math.max(70, Math.round(520 / SPEEDS[speedIdx]));
    const timer = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(total - 1, prev + 1));
    }, intervalMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, result, stepIndex, speedIdx]);

  // Efectos de sonido retro 8-bit
  useEffect(() => {
    if (!sfxEnabled || !result || !isPlaying) return;
    if (stepIndex === lastPlayedStepRef.current) return;
    lastPlayedStepRef.current = stepIndex;
    const step = result.steps[stepIndex];
    if (!step) return;
    if (step.action === 'assign') {
      playAssignSound(step.candidateColor);
    } else if (step.action === 'conflict') {
      playConflictSound();
    } else if (step.action === 'backtrack') {
      playBacktrackSound();
    } else if (step.action === 'complete') {
      playVictoryFanfare();
    }
  }, [stepIndex, isPlaying, result, sfxEnabled]);

  const currentStep = useMemo(() => {
    if (!result || result.steps.length === 0) return null;
    return result.steps[Math.min(stepIndex, result.steps.length - 1)];
  }, [result, stepIndex]);

  const selectedMeta = useMemo(
    () => algorithms.find((a) => a.id === selectedAlgo) ?? algorithms[0],
    [algorithms, selectedAlgo]
  );

  const resetTraceForGraphEdit = () => {
    setResult(null);
    setComparison([]);
    setStepIndex(0);
    setIsPlaying(false);
    setErrorMsg(null);
  };

  const loadPreset = (presetId: string) => {
    const preset = GRAPH_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const nextNodes = preset.nodes.map((n) => ({ ...n }));
    const nextEdges: GraphEdge[] = preset.edges.map(([u, v]) => [u, v]);
    setActivePresetId(preset.id);
    setNodes(nextNodes);
    setEdges(nextEdges);
    setPendingEdgeFrom(null);
    setComparison([]);
    runSolver(selectedAlgo, nextNodes, nextEdges, true);
  };

  const loadRandomGraph = () => {
    const { nodes: nextNodes, edges: nextEdges } = generateRandomWinterGraph();
    setActivePresetId('random');
    setNodes(nextNodes);
    setEdges(nextEdges);
    setPendingEdgeFrom(null);
    setComparison([]);
    runSolver(selectedAlgo, nextNodes, nextEdges, true);
  };

  const clearGraph = () => {
    setActivePresetId('custom');
    setNodes([]);
    setEdges([]);
    setPendingEdgeFrom(null);
    resetTraceForGraphEdit();
  };

  const handleMoveNode = useCallback((id: number, x: number, y: number) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, x, y } : n)));
  }, []);

  const handleAddNode = useCallback(
    (x: number, y: number) => {
      if (nodes.length >= 18) {
        setErrorMsg(
          'Máximo 18 esferas permitidas para una visualización clara y Backtracking O(k^V).'
        );
        return;
      }
      const nextId = nodes.length;
      setNodes((prev) => [...prev, { id: nextId, x, y, label: String(nextId) }]);
      setActivePresetId('custom');
      resetTraceForGraphEdit();
    },
    [nodes.length]
  );

  const handleSelectEdgeNode = useCallback(
    (id: number) => {
      if (pendingEdgeFrom === null) {
        setPendingEdgeFrom(id);
        return;
      }
      if (pendingEdgeFrom === id) {
        setPendingEdgeFrom(null);
        return;
      }
      const a = Math.min(pendingEdgeFrom, id);
      const b = Math.max(pendingEdgeFrom, id);
      setEdges((prev) => {
        const exists = prev.some(([u, v]) => u === a && v === b);
        if (exists) {
          return prev.filter(([u, v]) => !(u === a && v === b));
        }
        return [...prev, [a, b]];
      });
      setPendingEdgeFrom(null);
      setActivePresetId('custom');
      resetTraceForGraphEdit();
    },
    [pendingEdgeFrom]
  );

  const handleDeleteNode = useCallback((id: number) => {
    setNodes((prev) => {
      const remaining = prev.filter((n) => n.id !== id);
      return remaining.map((n, newIdx) => ({
        ...n,
        id: newIdx,
        label: String(newIdx),
      }));
    });
    setEdges((prev) =>
      prev
        .filter(([u, v]) => u !== id && v !== id)
        .map(([u, v]): GraphEdge => {
          const nu = u > id ? u - 1 : u;
          const nv = v > id ? v - 1 : v;
          return [Math.min(nu, nv), Math.max(nu, nv)];
        })
    );
    setPendingEdgeFrom(null);
    setActivePresetId('custom');
    resetTraceForGraphEdit();
  }, []);

  const handleDeleteEdge = useCallback((u: number, v: number) => {
    const a = Math.min(u, v);
    const b = Math.max(u, v);
    setEdges((prev) => prev.filter(([eu, ev]) => !(eu === a && ev === b)));
    setActivePresetId('custom');
    resetTraceForGraphEdit();
  }, []);

  const handleCompareAll = async () => {
    if (nodes.length === 0) return;
    setIsComparing(true);
    setErrorMsg(null);
    const ids: AlgorithmId[] = [
      'welsh_powell',
      'dsatur',
      'backtracking',
      'alexgoritmo',
    ];
    const responses = await Promise.all(
      ids.map((id) => solveGraphColoring(id, nodes.length, edges))
    );
    setBackendOnline(responses.some((r) => r.fromBackend));
    setComparison(
      responses.map(({ result: r }) => ({
        algorithm: r.algorithm,
        name: r.name,
        timeComplexity: r.timeComplexity,
        chromaticCount: r.chromaticCount,
        totalOperations: r.totalOperations,
        conflictCount: r.conflictCount,
        backtrackCount: r.backtrackCount,
        elapsedMicros: r.elapsedMicros,
        isOptimalGuaranteed: r.isOptimalGuaranteed,
      }))
    );
    setIsComparing(false);
  };

  const activeColorsUsed = useMemo(() => {
    if (!currentStep) return 0;
    const maxC = currentStep.colors.reduce((acc, c) => (c > acc ? c : acc), -1);
    return maxC + 1;
  }, [currentStep]);

  return (
    <div className="retro-xmas-page">
      <header className="retro-header">
        <div className="retro-title-wrap">
          <h1 className="retro-title">
            ★ ARCADE NAVIDEÑO DE COLORACIÓN DE GRAFOS ★
          </h1>
          <span className="retro-badge">/color</span>
          <span className={`retro-badge ${backendOnline ? 'online' : 'fallback'}`}>
            {backendOnline ? 'MOTOR C++17 EN LÍNEA' : 'MODO LOCAL'}
          </span>
        </div>

        <div className="retro-header-actions">
          <button
            type="button"
            className={`pixel-btn ${sfxEnabled ? 'green' : ''}`}
            onClick={() => setSfxEnabled((s) => !s)}
          >
            SFX: {sfxEnabled ? 'SÍ' : 'NO'}
          </button>
          <button
            type="button"
            className="pixel-btn red"
            onClick={() => navigate('/home', { state: { fromPortal: 'color' } })}
          >
            ← LOBBY (/home)
          </button>
        </div>
      </header>

      <main className="retro-main">
        {/* Los 4 Algoritmos + Complejidad Big-O */}
        <section className="algo-deck" aria-label="Algoritmos de Coloración de Grafos">
          {algorithms.map((algo) => {
            const isSelected = algo.id === selectedAlgo;
            const isFeatured = algo.id === 'alexgoritmo';
            return (
              <button
                key={algo.id}
                type="button"
                className={`algo-cartridge ${isFeatured ? 'featured' : ''} ${
                  isSelected ? 'selected' : ''
                }`}
                onClick={() => setSelectedAlgo(algo.id)}
              >
                <div className="cartridge-top">
                  <span className="cartridge-name">
                    {isFeatured ? `★ ${algo.name}` : algo.name}
                  </span>
                  <span className="cartridge-cat">{algo.category}</span>
                </div>
                <div className="complexity-pills">
                  <span className="big-o-pill">Tiempo: {algo.timeComplexity}</span>
                  <span className="big-o-pill space">
                    Espacio: {algo.spaceComplexity}
                  </span>
                </div>
                <p className="cartridge-desc">{algo.description}</p>
              </button>
            );
          })}
        </section>

        {errorMsg && <div className="error-banner">{errorMsg}</div>}

        <section className="retro-workbench">
          {/* Izquierda: Mapas + Herramientas + Canvas + Reproducción + Diálogo RPG */}
          <div className="arcade-panel">
            <div className="toolbar-row">
              <div className="btn-group">
                <span className="tool-label">MAPAS:</span>
                {GRAPH_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`pixel-btn ${activePresetId === preset.id ? 'active' : ''}`}
                    onClick={() => loadPreset(preset.id)}
                    title={preset.description}
                  >
                    {preset.name}
                  </button>
                ))}
                <button
                  type="button"
                  className={`pixel-btn gold ${activePresetId === 'random' ? 'active' : ''}`}
                  onClick={loadRandomGraph}
                >
                  🎲 ALEATORIO
                </button>
              </div>
            </div>

            <div className="toolbar-row">
              <div className="btn-group">
                <span className="tool-label">HERRAMIENTAS:</span>
                {(
                  [
                    ['move', '✋ MOVER'],
                    ['add_node', '➕ ESFERA'],
                    ['add_edge', '🔗 GUIRNALDA'],
                    ['delete', '✖ BORRAR'],
                  ] as Array<[EditorTool, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`pixel-btn ${tool === id ? 'active' : ''}`}
                    onClick={() => {
                      setTool(id);
                      setPendingEdgeFrom(null);
                    }}
                  >
                    {label}
                  </button>
                ))}
                <button type="button" className="pixel-btn red" onClick={clearGraph}>
                  LIMPIAR
                </button>
              </div>

              <button
                type="button"
                className="pixel-btn green"
                disabled={isSolving || nodes.length === 0}
                onClick={() => runSolver(selectedAlgo, nodes, edges, true)}
              >
                {isSolving ? 'RESOLVIENDO...' : '★ RESOLVER Y ANIMAR'}
              </button>
            </div>

            <ColorGraphCanvas
              nodes={nodes}
              edges={edges}
              currentStep={currentStep}
              tool={tool}
              pendingEdgeFrom={pendingEdgeFrom}
              onMoveNode={handleMoveNode}
              onAddNode={handleAddNode}
              onSelectEdgeNode={handleSelectEdgeNode}
              onDeleteNode={handleDeleteNode}
              onDeleteEdge={handleDeleteEdge}
            />

            <div className="playback-bar">
              <div className="btn-group">
                <button
                  type="button"
                  className="pixel-btn cyan"
                  disabled={!result}
                  onClick={() => {
                    setIsPlaying(false);
                    setStepIndex(0);
                  }}
                  title="Primer paso"
                >
                  ⏮
                </button>
                <button
                  type="button"
                  className="pixel-btn cyan"
                  disabled={!result || stepIndex <= 0}
                  onClick={() => {
                    setIsPlaying(false);
                    setStepIndex((i) => Math.max(0, i - 1));
                  }}
                  title="Paso anterior"
                >
                  ◀
                </button>
                <button
                  type="button"
                  className="pixel-btn gold"
                  disabled={!result}
                  onClick={() => {
                    if (!result) return;
                    if (stepIndex >= result.steps.length - 1) {
                      setStepIndex(0);
                      lastPlayedStepRef.current = -1;
                      setIsPlaying(true);
                    } else {
                      setIsPlaying((p) => !p);
                    }
                  }}
                >
                  {isPlaying ? '⏸ PAUSA' : '▶ REPRODUCIR'}
                </button>
                <button
                  type="button"
                  className="pixel-btn cyan"
                  disabled={!result || stepIndex >= result.steps.length - 1}
                  onClick={() => {
                    setIsPlaying(false);
                    setStepIndex((i) =>
                      result ? Math.min(result.steps.length - 1, i + 1) : 0
                    );
                  }}
                  title="Siguiente paso"
                >
                  ▶
                </button>
                <button
                  type="button"
                  className="pixel-btn cyan"
                  disabled={!result}
                  onClick={() => {
                    if (!result) return;
                    setIsPlaying(false);
                    setStepIndex(result.steps.length - 1);
                  }}
                  title="Último paso"
                >
                  ⏭
                </button>
              </div>

              <div className="scrubber-wrap">
                <span>
                  PASO {result ? stepIndex + 1 : 0}/{result ? result.steps.length : 0}
                </span>
                <input
                  type="range"
                  min={0}
                  max={result ? Math.max(0, result.steps.length - 1) : 0}
                  value={stepIndex}
                  disabled={!result}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setStepIndex(Number(e.target.value));
                  }}
                />
              </div>

              <button
                type="button"
                className="pixel-btn"
                onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
              >
                VEL: {SPEEDS[speedIdx]}x
              </button>
            </div>

            <div className="rpg-dialogue">
              <div className="rpg-dialogue-head">
                <span
                  className={`rpg-action-tag ${
                    currentStep?.action === 'conflict' ||
                    currentStep?.action === 'backtrack'
                      ? currentStep.action
                      : ''
                  }`}
                >
                  {currentStep ? ACTION_LABELS_ES[currentStep.action] : 'LISTO'}
                </span>
                <span className="vt-font" style={{ color: '#94a3b8', fontSize: 18 }}>
                  {nodes.length} Esferas · {edges.length} Guirnaldas
                </span>
              </div>
              <p className="rpg-message">
                {currentStep
                  ? currentStep.message
                  : '¡Grafo modificado! Presiona ★ RESOLVER Y ANIMAR para ejecutar el motor C++17.'}
              </p>
              <div className="palette-legend">
                {ORNAMENT_PALETTE.slice(
                  0,
                  Math.max(4, result?.chromaticCount ?? 4)
                ).map((sw) => (
                  <span key={sw.id} className="swatch-chip">
                    <span
                      className="swatch-box"
                      style={{ backgroundColor: sw.fill }}
                    />
                    #{sw.id} {sw.name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Derecha: Telemetría + Big-O + Comparativa de los 4 Algoritmos */}
          <div className="telemetry-column">
            <div className="arcade-panel">
              <h2 className="panel-heading">
                <span>⚡ TELEMETRÍA EN VIVO</span>
                <span style={{ color: '#86efac', fontSize: 9 }}>
                  {selectedMeta.timeComplexity}
                </span>
              </h2>

              <div className="hud-stats-grid">
                <div className="hud-stat gold">
                  <span>Colores Usados (Ahora / Final)</span>
                  <strong>
                    {activeColorsUsed} / {result?.chromaticCount ?? '-'}
                  </strong>
                </div>
                <div className="hud-stat">
                  <span>Operaciones Totales</span>
                  <strong>{result?.totalOperations ?? 0}</strong>
                </div>
                <div className="hud-stat red">
                  <span>Conflictos / Retrocesos</span>
                  <strong>
                    {result?.conflictCount ?? 0} / {result?.backtrackCount ?? 0}
                  </strong>
                </div>
                <div className="hud-stat">
                  <span>Tiempo C++</span>
                  <strong>{result ? `${result.elapsedMicros} µs` : '-'}</strong>
                </div>
              </div>

              <div className="pros-cons-box">
                <p>
                  <strong style={{ color: '#86efac' }}>Ventaja:</strong>{' '}
                  {selectedMeta.pros}
                </p>
                <p>
                  <strong style={{ color: '#fca5a5' }}>Limitación:</strong>{' '}
                  {selectedMeta.cons}
                </p>
                {result?.stepsTruncated && (
                  <p style={{ color: '#fde047' }}>
                    Nota: Animación limitada a 500 cuadros; el conteo cromático final
                    corresponde a la ejecución completa.
                  </p>
                )}
              </div>

              {currentStep && currentStep.order.length > 0 && (
                <div>
                  <div className="tool-label" style={{ marginBottom: 6 }}>
                    ORDEN DE VÉRTICES ({selectedMeta.name.toUpperCase()}):
                  </div>
                  <div className="order-strip">
                    {currentStep.order.map((v) => (
                      <span
                        key={v}
                        className={`order-node-chip ${
                          currentStep.node === v ? 'current' : ''
                        }`}
                      >
                        #{v} (g={currentStep.degrees[v] ?? 0}, s=
                        {currentStep.saturation[v] ?? 0})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="arcade-panel">
              <div className="panel-heading">
                <span>🏆 TABLA DE PUNTUACIÓN</span>
                <button
                  type="button"
                  className="pixel-btn gold"
                  disabled={isComparing || nodes.length === 0}
                  onClick={handleCompareAll}
                >
                  {isComparing ? 'EJECUTANDO...' : '⚔ COMPARAR LOS 4'}
                </button>
              </div>

              {comparison.length === 0 ? (
                <p className="cartridge-desc">
                  Haz clic en <strong>⚔ COMPARAR LOS 4</strong> para comparar
                  Welsh-Powell, DSATUR, Backtracking y Alexgoritmo (Cola de
                  Prioridad) sobre el grafo actual.
                </p>
              ) : (
                <table className="leaderboard-table">
                  <thead>
                    <tr>
                      <th>ALGORITMO</th>
                      <th>BIG-O</th>
                      <th>COLORES</th>
                      <th>OPS</th>
                      <th>BT</th>
                      <th>TIEMPO</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.map((row) => (
                      <tr key={row.algorithm}>
                        <td style={{ color: '#fef08a', fontWeight: 700 }}>
                          {row.name}
                        </td>
                        <td style={{ color: '#fca5a5' }}>{row.timeComplexity}</td>
                        <td style={{ color: '#86efac', fontWeight: 700 }}>
                          {row.chromaticCount}
                          {row.isOptimalGuaranteed ? ' ★' : ''}
                        </td>
                        <td>{row.totalOperations}</td>
                        <td>{row.backtrackCount}</td>
                        <td>{row.elapsedMicros}µs</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
