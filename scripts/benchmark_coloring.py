#!/usr/bin/env python3
"""
Script independiente de pruebas y graficación para los 2 algoritmos de coloración
del backend C++17 (Backtracking y Alexgoritmo).
"""

import argparse
import json
import math
import os
import random
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

os.environ.setdefault("MPLCONFIGDIR", "/tmp/mpl_cache")

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import networkx as nx
import numpy as np


ALGORITHMS = [
    ("backtracking", "Backtracking", "#ef4444", "^"),
    ("alexgoritmo", "Alexgoritmo", "#facc15", "D"),
]

ORNAMENT_COLORS = [
    "#ef4444",  # 0 Rojo Caramelo
    "#22c55e",  # 1 Verde Pino
    "#facc15",  # 2 Oro Estrella
    "#38bdf8",  # 3 Cian Escarcha
    "#c084fc",  # 4 Ciruela Dulce
    "#fb923c",  # 5 Naranja Jengibre
    "#f472b6",  # 6 Rosa Menta
    "#e2e8f0",  # 7 Plata Nieve
    "#2dd4bf",  # 8 Turquesa
    "#a3e635",  # 9 Lima
]


def build_classic_graphs():
    # 1. Arbol Navideno (10 nodos)
    tree_edges = [
        [0, 1], [0, 2], [1, 2],
        [1, 3], [1, 4], [2, 4], [2, 5],
        [3, 4], [4, 5],
        [3, 6], [3, 7], [4, 7], [4, 8], [5, 8], [5, 9],
        [6, 7], [7, 8], [8, 9],
    ]
    tree_pos = {
        0: (0.0, 2.0),
        1: (-0.8, 1.2), 2: (0.8, 1.2),
        3: (-1.4, 0.3), 4: (0.0, 0.3), 5: (1.4, 0.3),
        6: (-2.0, -0.7), 7: (-0.6, -0.7), 8: (0.6, -0.7), 9: (2.0, -0.7),
    }

    # 2. Estrella de Nieve (9 nodos)
    snow_edges = [
        [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8],
        [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 1],
        [1, 3], [5, 7],
    ]

    # 3. Muneco de Nieve (12 nodos)
    snowman_edges = [
        [0, 1], [0, 2], [1, 2], [1, 3], [2, 3],
        [3, 4], [3, 5], [4, 5], [4, 8], [5, 8],
        [4, 6], [5, 7],
        [8, 9], [8, 10], [9, 10], [9, 11], [10, 11],
    ]
    snowman_pos = {
        0: (0.0, 2.2), 1: (-0.6, 1.7), 2: (0.6, 1.7), 3: (0.0, 1.2),
        4: (-0.9, 0.5), 5: (0.9, 0.5), 6: (-1.9, 0.9), 7: (1.9, 0.9), 8: (0.0, -0.1),
        9: (-1.0, -0.9), 10: (1.0, -0.9), 11: (0.0, -1.5),
    }

    # 4. Estrella Polar de 5 puntas (10 nodos)
    star_edges = [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5],
        [5, 6], [6, 7], [7, 8], [8, 9], [9, 0],
        [1, 3], [3, 5], [5, 7], [7, 9], [9, 1],
    ]
    star_pos = {}
    for i in range(10):
        ang = math.pi / 2 - i * math.pi / 5
        r = 1.9 if i % 2 == 0 else 0.8
        star_pos[i] = (r * math.cos(ang), r * math.sin(ang))

    # 5. Caja de Regalo (Cubo 8 nodos)
    cube_edges = [
        [0, 1], [1, 2], [2, 3], [3, 0],
        [4, 5], [5, 6], [6, 7], [7, 4],
        [0, 4], [1, 5], [2, 6], [3, 7],
    ]

    # 6. Petersen (10 nodos)
    petersen_edges = [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 0],
        [0, 5], [1, 6], [2, 7], [3, 8], [4, 9],
        [5, 7], [7, 9], [9, 6], [6, 8], [8, 5],
    ]

    # 7. Grotzsch M4 (11 nodos, libre de triangulos, chi=4)
    grotzsch_g = nx.mycielski_graph(4)
    grotzsch_edges = [[int(u), int(v)] for u, v in grotzsch_g.edges()]
    grotzsch_pos = nx.spring_layout(grotzsch_g, seed=42)

    # 8. Corona S6 (12 nodos, bipartito chi=2)
    crown_edges = []
    for i in range(6):
        for j in range(6):
            if i != j:
                crown_edges.append([i, 6 + j])

    # 9. Completo K8 (8 nodos, chi=8)
    k8_edges = [[i, j] for i in range(8) for j in range(i + 1, 8)]

    return [
        {"name": "Árbol Navideño", "n": 10, "edges": tree_edges, "pos": tree_pos},
        {"name": "Estrella de Nieve", "n": 9, "edges": snow_edges, "pos": None},
        {"name": "Muñeco de Nieve", "n": 12, "edges": snowman_edges, "pos": snowman_pos},
        {"name": "Estrella Polar", "n": 10, "edges": star_edges, "pos": star_pos},
        {"name": "Caja de Regalo", "n": 8, "edges": cube_edges, "pos": None},
        {"name": "Petersen", "n": 10, "edges": petersen_edges, "pos": None},
        {"name": "Grötzsch M4", "n": 11, "edges": grotzsch_edges, "pos": grotzsch_pos},
        {"name": "Corona S6", "n": 12, "edges": crown_edges, "pos": None},
        {"name": "Completo K8", "n": 8, "edges": k8_edges, "pos": None},
    ]


def wait_for_server(base_url: str, timeout_sec: float = 5.0):
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(f"{base_url}/api/health", timeout=1.0) as r:
                if r.status == 200:
                    return
        except Exception:
            time.sleep(0.1)
    raise RuntimeError("El servidor C++ no respondió a tiempo en /api/health.")


def solve_via_backend(base_url: str, algorithm: str, node_count: int, edges):
    payload = json.dumps({
        "algorithm": algorithm,
        "nodeCount": node_count,
        "edges": edges,
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{base_url}/api/color/solve",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        assert resp.status == 200, f"HTTP inesperado: {resp.status}"
        data = json.loads(resp.read().decode("utf-8"))

    colors = data["finalColors"]
    assert len(colors) == node_count, f"Longitud invalida en {algorithm}"
    assert all(c >= 0 for c in colors), f"Vertices sin color en {algorithm}"
    for u, v in edges:
        assert colors[u] != colors[v], (
            f"Conflicto detectado en {algorithm}: arista ({u}, {v}) comparte color {colors[u]}"
        )
    return data


def style_dark_axes(ax):
    ax.set_facecolor("#0c1b33")
    ax.tick_params(colors="#cbd5e1", labelsize=9)
    for spine in ax.spines.values():
        spine.set_color("#334155")
    ax.grid(True, color="#1e293b", linestyle="--", linewidth=0.7, alpha=0.8)


def plot_classic_suite(classic_graphs, results, out_path: Path):
    fig, axes = plt.subplots(3, 1, figsize=(14, 13), facecolor="#071122")
    fig.suptitle(
        "Comparativa en Grafos Clásicos y Navideños (Backend C++17)",
        color="#fef08a",
        fontsize=15,
        fontweight="bold",
        y=0.98,
    )

    graph_names = [g["name"] for g in classic_graphs]
    x = np.arange(len(graph_names))
    width = 0.35

    metrics = [
        ("chromaticCount", "Colores Usados (menor es mejor)", False),
        ("totalOperations", "Operaciones Totales (escala log)", True),
        ("elapsedMicros", "Tiempo de Ejecución C++ (µs)", True),
    ]

    for ax, (field, title, use_log) in zip(axes, metrics):
        style_dark_axes(ax)
        for idx, (algo_id, label, color, _) in enumerate(ALGORITHMS):
            vals = [max(1, results[(g["name"], algo_id)][field]) if use_log else results[(g["name"], algo_id)][field] for g in classic_graphs]
            offset = (idx - (len(ALGORITHMS) - 1) / 2) * width
            bars = ax.bar(x + offset, vals, width=width * 0.92, label=label, color=color, edgecolor="#0f172a", linewidth=0.8)
            if field == "chromaticCount":
                for b in bars:
                    h = b.get_height()
                    ax.text(
                        b.get_x() + b.get_width() / 2,
                        h + 0.12,
                        f"{int(h)}",
                        ha="center",
                        va="bottom",
                        color="#f8fafc",
                        fontsize=8,
                        fontweight="bold",
                    )
        ax.set_title(title, color="#e2e8f0", fontsize=11.5, fontweight="bold", pad=8)
        ax.set_xticks(x)
        ax.set_xticklabels(graph_names, rotation=15, ha="right", color="#f1f5f9")
        if use_log:
            ax.set_yscale("log")
        if field == "chromaticCount":
            ax.set_ylim(0, 9.8)
            ax.legend(loc="upper left", ncol=len(ALGORITHMS), facecolor="#0f172a", edgecolor="#334155", labelcolor="#f8fafc", fontsize=9)

    plt.tight_layout(rect=[0, 0, 1, 0.96])
    fig.savefig(out_path, dpi=160, facecolor=fig.get_facecolor())
    plt.close(fig)


def plot_scaling_suite(scaling_data, out_path: Path):
    fig, axes = plt.subplots(3, 2, figsize=(14, 13), facecolor="#071122")
    fig.suptitle(
        "Escalado Big-O en Grafos Aleatorios (Erdős-Rényi, 5 repeticiones por V)",
        color="#fef08a",
        fontsize=15,
        fontweight="bold",
        y=0.98,
    )

    densities = [
        ("disperso", "Grafos Dispersos (p = 0.25)"),
        ("denso", "Grafos Densos (p = 0.55)"),
    ]
    rows = [
        ("elapsedMicros", "Tiempo C++ promedio (µs)", True),
        ("totalOperations", "Operaciones promedio (escala log)", True),
        ("chromaticCount", "Colores promedio usados", False),
    ]

    for col_idx, (dens_key, dens_title) in enumerate(densities):
        for row_idx, (metric, ylabel, use_log) in enumerate(rows):
            ax = axes[row_idx][col_idx]
            style_dark_axes(ax)
            for algo_id, label, color, marker in ALGORITHMS:
                pts = scaling_data[dens_key][algo_id]
                if not pts:
                    continue
                xs = sorted(pts.keys())
                ys = [np.mean([r[metric] for r in pts[v]]) for v in xs]
                if use_log:
                    ys = [max(0.8, y) for y in ys]
                ax.plot(xs, ys, marker=marker, color=color, linewidth=2.1, markersize=5.5, label=label)

            if row_idx == 0:
                ax.set_title(dens_title, color="#86efac", fontsize=12, fontweight="bold", pad=10)
            ax.set_ylabel(ylabel, color="#cbd5e1", fontsize=9.5)
            if row_idx == 2:
                ax.set_xlabel("Número de vértices (V)", color="#cbd5e1", fontsize=9.5)
            if use_log:
                ax.set_yscale("log")
            if row_idx == 0 and col_idx == 0:
                ax.legend(loc="upper left", facecolor="#0f172a", edgecolor="#334155", labelcolor="#f8fafc", fontsize=8.5)

    plt.tight_layout(rect=[0, 0, 1, 0.96])
    fig.savefig(out_path, dpi=160, facecolor=fig.get_facecolor())
    plt.close(fig)


def plot_colorings(classic_graphs, results, out_path: Path):
    showcase_names = ["Árbol Navideño", "Muñeco de Nieve", "Estrella Polar", "Grötzsch M4"]
    graph_map = {g["name"]: g for g in classic_graphs}

    fig, axes = plt.subplots(2, 2, figsize=(13, 11), facecolor="#071122")
    fig.suptitle(
        "Coloraciones Generadas por Alexgoritmo (Backend C++17 — 0 Conflictos)",
        color="#fef08a",
        fontsize=15,
        fontweight="bold",
        y=0.97,
    )

    for ax, gname in zip(axes.flat, showcase_names):
        g = graph_map[gname]
        res = results[(gname, "alexgoritmo")]
        colors = res["finalColors"]

        ax.set_facecolor("#0c1b33")
        for spine in ax.spines.values():
            spine.set_color("#eab308")
            spine.set_linewidth(1.5)

        G = nx.Graph()
        G.add_nodes_from(range(g["n"]))
        G.add_edges_from(g["edges"])
        pos = g["pos"] if g["pos"] is not None else nx.spring_layout(G, seed=7)

        node_colors = [ORNAMENT_COLORS[c % len(ORNAMENT_COLORS)] for c in colors]
        nx.draw_networkx_edges(G, pos, ax=ax, edge_color="#475569", width=2.0, alpha=0.9)
        nx.draw_networkx_nodes(
            G,
            pos,
            ax=ax,
            node_color=node_colors,
            node_size=540,
            edgecolors="#f8fafc",
            linewidths=1.8,
        )
        labels = {i: f"{i}\n(c{colors[i]})" for i in range(g["n"])}
        nx.draw_networkx_labels(
            G,
            pos,
            labels=labels,
            ax=ax,
            font_color="#090d16",
            font_size=7.5,
            font_weight="bold",
        )

        ax.set_title(
            f"{gname} | Colores: {res['chromaticCount']} | Ops: {res['totalOperations']} | {res['elapsedMicros']} µs",
            color="#f8fafc",
            fontsize=11,
            fontweight="bold",
            pad=8,
        )
        ax.set_xticks([])
        ax.set_yticks([])

    plt.tight_layout(rect=[0, 0, 1, 0.94])
    fig.savefig(out_path, dpi=160, facecolor=fig.get_facecolor())
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser(description="Pruebas y graficas para coloracion de grafos.")
    parser.add_argument("--port", type=int, default=8091, help="Puerto temporal para proyecto_server")
    parser.add_argument("--out-dir", default="scripts/output", help="Directorio de salida para PNGs")
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parent.parent
    server_bin = repo_root / "backend" / "build" / "proyecto_server"
    if not server_bin.exists():
        print(f"ERROR: No se encontro el binario C++ en {server_bin}", file=sys.stderr)
        sys.exit(1)

    out_dir = (repo_root / args.out_dir) if not Path(args.out_dir).is_absolute() else Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    base_url = f"http://127.0.0.1:{args.port}"
    proc = subprocess.Popen(
        [str(server_bin), "--port", str(args.port)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    try:
        wait_for_server(base_url)

        # Suite A: Grafos clasicos y navidenos
        classic_graphs = build_classic_graphs()
        classic_results = {}
        total_runs = 0

        print("\n=== SUITE A: GRAFOS CLÁSICOS Y NAVIDEÑOS ===")
        print(f"{'Grafo':<19} {'Algoritmo':<14} {'Colores':>7} {'Ops':>6} {'Conf':>6} {'BT':>5} {'Tiempo(µs)':>11}")
        print("-" * 74)
        for g in classic_graphs:
            for algo_id, label, _, _ in ALGORITHMS:
                res = solve_via_backend(base_url, algo_id, g["n"], g["edges"])
                classic_results[(g["name"], algo_id)] = res
                total_runs += 1
                print(
                    f"{g['name']:<19} {label:<14} {res['chromaticCount']:>7} "
                    f"{res['totalOperations']:>6} {res['conflictCount']:>6} "
                    f"{res['backtrackCount']:>5} {res['elapsedMicros']:>11}"
                )

        # Suite B: Escalado aleatorio Erdos-Renyi
        rng = random.Random(20261129)
        sizes = [6, 8, 10, 12, 14, 16, 20, 24, 28, 32]
        repeats = 5
        scaling_data = {
            "disperso": {a[0]: {} for a in ALGORITHMS},
            "denso": {a[0]: {} for a in ALGORITHMS},
        }

        for dens_key, p in [("disperso", 0.25), ("denso", 0.55)]:
            bt_limit = 14 if dens_key == "disperso" else 12
            for v in sizes:
                for _ in range(repeats):
                    edges = [
                        [i, j]
                        for i in range(v)
                        for j in range(i + 1, v)
                        if rng.random() < p
                    ]
                    for algo_id, _, _, _ in ALGORITHMS:
                        if algo_id == "backtracking" and v > bt_limit:
                            continue
                        res = solve_via_backend(base_url, algo_id, v, edges)
                        scaling_data[dens_key][algo_id].setdefault(v, []).append(res)
                        total_runs += 1

        print("\n=== SUITE B: RESUMEN DE ESCALADO ALEATORIO (V=6..32) ===")
        for dens_key in ["disperso", "denso"]:
            print(f"\nDensidad: {dens_key}")
            print(f"{'Algoritmo':<14} {'V=12 Colores':>12} {'V=12 Ops':>10} {'V=32 Colores':>12} {'V=32 Ops':>10} {'V=32 µs':>10}")
            for algo_id, label, _, _ in ALGORITHMS:
                r12 = scaling_data[dens_key][algo_id].get(12, [])
                r32 = scaling_data[dens_key][algo_id].get(32, [])
                c12 = f"{np.mean([r['chromaticCount'] for r in r12]):.2f}" if r12 else "-"
                o12 = f"{np.mean([r['totalOperations'] for r in r12]):.1f}" if r12 else "-"
                c32 = f"{np.mean([r['chromaticCount'] for r in r32]):.2f}" if r32 else "-"
                o32 = f"{np.mean([r['totalOperations'] for r in r32]):.1f}" if r32 else "-"
                t32 = f"{np.mean([r['elapsedMicros'] for r in r32]):.1f}" if r32 else "-"
                print(f"{label:<14} {c12:>12} {o12:>10} {c32:>12} {o32:>10} {t32:>10}")

        p1 = out_dir / "benchmark_grafos_clasicos.png"
        p2 = out_dir / "benchmark_escalado_bigo.png"
        p3 = out_dir / "visualizacion_coloraciones.png"
        plot_classic_suite(classic_graphs, classic_results, p1)
        plot_scaling_suite(scaling_data, p2)
        plot_colorings(classic_graphs, classic_results, p3)

        print(f"\nValidación completa: {total_runs} ejecuciones verificadas con 0 conflictos.")
        print(f"Gráficas generadas:\n  - {p1}\n  - {p2}\n  - {p3}")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            proc.kill()


if __name__ == "__main__":
    main()
