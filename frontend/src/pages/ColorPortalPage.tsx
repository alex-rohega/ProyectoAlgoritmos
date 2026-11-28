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

export const ColorPortalPage: React.FC = () => {
  const navigate = useNavigate();

  const [algorithms, setAlgorithms] = useState<AlgorithmMeta[]>(ALGORITHM_METADATA);
  const [selectedAlgo, setSelectedAlgo] = useState<AlgorithmId>('dsatur');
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

  // Run solver automatically when algorithm or preset changes
  useEffect(() => {
    runSolver(selectedAlgo, nodes, edges, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAlgo]);

  // Playback timer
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

  // Retro 8-bit sound cues on step advance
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
        setErrorMsg('Max 18 ornaments reached for clear visualization & O(k^V) backtracking.');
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
    const ids: AlgorithmId[] = ['welsh_powell', 'dsatur', 'backtracking'];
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
          <h1 className="retro-title">★ SANTA&apos;S GRAPH COLORING ARCADE ★</h1>
          <span className="retro-badge">/color</span>
          <span className={`retro-badge ${backendOnline ? 'online' : 'fallback'}`}>
            {backendOnline ? 'C++17 ENGINE ONLINE' : 'LOCAL FALLBACK'}
          </span>
        </div>

        <div className="retro-header-actions">
          <button
            type="button"
            className={`pixel-btn ${sfxEnabled ? 'green' : ''}`}
            onClick={() => setSfxEnabled((s) => !s)}
          >
            SFX: {sfxEnabled ? 'ON' : 'OFF'}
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
        {/* Top 3 Most Used Graph Coloring Algorithms + Big-O */}
        <section className="algo-deck" aria-label="Graph Coloring Algorithms">
          {algorithms.map((algo) => {
            const isSelected = algo.id === selectedAlgo;
            return (
              <button
                key={algo.id}
                type="button"
                className={`algo-cartridge ${isSelected ? 'selected' : ''}`}
                onClick={() => setSelectedAlgo(algo.id)}
              >
                <div className="cartridge-top">
                  <span className="cartridge-name">{algo.name}</span>
                  <span className="cartridge-cat">{algo.category}</span>
                </div>
                <div className="complexity-pills">
                  <span className="big-o-pill">Time: {algo.timeComplexity}</span>
                  <span className="big-o-pill space">Space: {algo.spaceComplexity}</span>
                </div>
                <p className="cartridge-desc">{algo.description}</p>
              </button>
            );
          })}
        </section>

        {errorMsg && <div className="error-banner">{errorMsg}</div>}

        <section className="retro-workbench">
          {/* Left Stage: Presets + Editor + Canvas + Playback + Narration */}
          <div className="arcade-panel">
            <div className="toolbar-row">
              <div className="btn-group">
                <span className="tool-label">MAPS:</span>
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
                  🎲 RANDOM
                </button>
              </div>
            </div>

            <div className="toolbar-row">
              <div className="btn-group">
                <span className="tool-label">TOOLS:</span>
                {(
                  [
                    ['move', '✋ DRAG'],
                    ['add_node', '➕ ORNAMENT'],
                    ['add_edge', '🔗 GARLAND'],
                    ['delete', '✖ ERASE'],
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
                  CLEAR
                </button>
              </div>

              <button
                type="button"
                className="pixel-btn green"
                disabled={isSolving || nodes.length === 0}
                onClick={() => runSolver(selectedAlgo, nodes, edges, true)}
              >
                {isSolving ? 'SOLVING...' : '★ SOLVE & ANIMATE'}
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
                  title="First step"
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
                  title="Previous step"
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
                  {isPlaying ? '⏸ PAUSE' : '▶ PLAY'}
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
                  title="Next step"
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
                  title="Final step"
                >
                  ⏭
                </button>
              </div>

              <div className="scrubber-wrap">
                <span>
                  STEP {result ? stepIndex + 1 : 0}/{result ? result.steps.length : 0}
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
                SPD: {SPEEDS[speedIdx]}x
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
                  {currentStep ? currentStep.action.toUpperCase() : 'READY'}
                </span>
                <span className="vt-font" style={{ color: '#94a3b8', fontSize: 18 }}>
                  {nodes.length} Ornaments · {edges.length} Garlands
                </span>
              </div>
              <p className="rpg-message">
                {currentStep
                  ? currentStep.message
                  : 'Graph modified! Press ★ SOLVE & ANIMATE to run the C++17 solver.'}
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

          {/* Right Sidebar: Live Telemetry + Big-O Details + 3-Way Arcade Leaderboard */}
          <div className="telemetry-column">
            <div className="arcade-panel">
              <h2 className="panel-heading">
                <span>⚡ LIVE TELEMETRY</span>
                <span style={{ color: '#86efac', fontSize: 9 }}>
                  {selectedMeta.timeComplexity}
                </span>
              </h2>

              <div className="hud-stats-grid">
                <div className="hud-stat gold">
                  <span>Colors Used (Now / Final)</span>
                  <strong>
                    {activeColorsUsed} / {result?.chromaticCount ?? '-'}
                  </strong>
                </div>
                <div className="hud-stat">
                  <span>Total Operations</span>
                  <strong>{result?.totalOperations ?? 0}</strong>
                </div>
                <div className="hud-stat red">
                  <span>Conflicts / Backtracks</span>
                  <strong>
                    {result?.conflictCount ?? 0} / {result?.backtrackCount ?? 0}
                  </strong>
                </div>
                <div className="hud-stat">
                  <span>C++ Solve Time</span>
                  <strong>{result ? `${result.elapsedMicros} µs` : '-'}</strong>
                </div>
              </div>

              <div className="pros-cons-box">
                <p>
                  <strong style={{ color: '#86efac' }}>Strength:</strong>{' '}
                  {selectedMeta.pros}
                </p>
                <p>
                  <strong style={{ color: '#fca5a5' }}>Trade-off:</strong>{' '}
                  {selectedMeta.cons}
                </p>
                {result?.stepsTruncated && (
                  <p style={{ color: '#fde047' }}>
                    Note: Trace capped at 500 animation frames; final chromatic count
                    reflects the complete run.
                  </p>
                )}
              </div>

              {currentStep && currentStep.order.length > 0 && (
                <div>
                  <div className="tool-label" style={{ marginBottom: 6 }}>
                    VERTEX ORDERING ({selectedAlgo.toUpperCase()}):
                  </div>
                  <div className="order-strip">
                    {currentStep.order.map((v) => (
                      <span
                        key={v}
                        className={`order-node-chip ${
                          currentStep.node === v ? 'current' : ''
                        }`}
                      >
                        #{v} (d={currentStep.degrees[v] ?? 0}, s=
                        {currentStep.saturation[v] ?? 0})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="arcade-panel">
              <div className="panel-heading">
                <span>🏆 ARCADE SCOREBOARD</span>
                <button
                  type="button"
                  className="pixel-btn gold"
                  disabled={isComparing || nodes.length === 0}
                  onClick={handleCompareAll}
                >
                  {isComparing ? 'RUNNING...' : '⚔ COMPARE ALL 3'}
                </button>
              </div>

              {comparison.length === 0 ? (
                <p className="cartridge-desc">
                  Click <strong>⚔ COMPARE ALL 3</strong> to benchmark Welsh-Powell,
                  DSATUR, and Backtracking side-by-side on the current graph!
                </p>
              ) : (
                <table className="leaderboard-table">
                  <thead>
                    <tr>
                      <th>ALGO</th>
                      <th>BIG-O</th>
                      <th>COLORS</th>
                      <th>OPS</th>
                      <th>BT</th>
                      <th>TIME</th>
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
