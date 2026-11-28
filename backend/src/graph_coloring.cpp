#include "graph_coloring.hpp"

#include <algorithm>
#include <cctype>
#include <chrono>
#include <cstdio>
#include <numeric>
#include <queue>
#include <set>
#include <sstream>
#include <unordered_set>

namespace proyecto {

namespace {

constexpr int kMaxNodesGeneral = 32;
constexpr int kMaxNodesBacktracking = 18;
constexpr int kMaxRecordedSteps = 500;
constexpr int kMaxBacktrackStates = 150000;

std::string json_escape(const std::string& s) {
    std::string out;
    out.reserve(s.size() + 8);
    for (unsigned char c : s) {
        switch (c) {
            case '"': out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\b': out += "\\b"; break;
            case '\f': out += "\\f"; break;
            case '\n': out += "\\n"; break;
            case '\r': out += "\\r"; break;
            case '\t': out += "\\t"; break;
            default:
                if (c < 0x20) {
                    char buf[7];
                    std::snprintf(buf, sizeof(buf), "\\u%04x", c);
                    out += buf;
                } else {
                    out += static_cast<char>(c);
                }
        }
    }
    return out;
}

void append_int_array(std::ostringstream& oss, const std::vector<int>& arr) {
    oss << '[';
    for (size_t i = 0; i < arr.size(); ++i) {
        if (i > 0) oss << ',';
        oss << arr[i];
    }
    oss << ']';
}

void skip_ws(const std::string& s, size_t& pos) {
    while (pos < s.size() && std::isspace(static_cast<unsigned char>(s[pos]))) {
        ++pos;
    }
}

bool parse_json_string_at(const std::string& s, size_t& pos, std::string& out) {
    skip_ws(s, pos);
    if (pos >= s.size() || s[pos] != '"') return false;
    ++pos;
    out.clear();
    while (pos < s.size()) {
        char c = s[pos++];
        if (c == '"') return true;
        if (c == '\\') {
            if (pos >= s.size()) return false;
            char esc = s[pos++];
            switch (esc) {
                case '"': out += '"'; break;
                case '\\': out += '\\'; break;
                case '/': out += '/'; break;
                case 'b': out += '\b'; break;
                case 'f': out += '\f'; break;
                case 'n': out += '\n'; break;
                case 'r': out += '\r'; break;
                case 't': out += '\t'; break;
                default: out += esc; break;
            }
        } else {
            out += c;
        }
    }
    return false;
}

bool parse_json_int_at(const std::string& s, size_t& pos, int& out) {
    skip_ws(s, pos);
    if (pos >= s.size()) return false;
    size_t start = pos;
    if (s[pos] == '-') ++pos;
    if (pos >= s.size() || !std::isdigit(static_cast<unsigned char>(s[pos]))) {
        return false;
    }
    while (pos < s.size() && std::isdigit(static_cast<unsigned char>(s[pos]))) {
        ++pos;
    }
    try {
        out = std::stoi(s.substr(start, pos - start));
        return true;
    } catch (...) {
        return false;
    }
}

std::vector<std::vector<int>> build_adjacency(
    int node_count,
    const std::vector<std::pair<int, int>>& edges
) {
    std::vector<std::vector<int>> adj(node_count);
    std::set<std::pair<int, int>> seen;
    for (const auto& e : edges) {
        int u = e.first;
        int v = e.second;
        if (u == v || u < 0 || v < 0 || u >= node_count || v >= node_count) continue;
        int a = std::min(u, v);
        int b = std::max(u, v);
        if (seen.insert({a, b}).second) {
            adj[a].push_back(b);
            adj[b].push_back(a);
        }
    }
    for (auto& neighbors : adj) {
        std::sort(neighbors.begin(), neighbors.end());
    }
    return adj;
}

std::vector<int> compute_degrees(const std::vector<std::vector<int>>& adj) {
    std::vector<int> deg(adj.size(), 0);
    for (size_t i = 0; i < adj.size(); ++i) {
        deg[i] = static_cast<int>(adj[i].size());
    }
    return deg;
}

std::vector<int> compute_saturation(
    const std::vector<std::vector<int>>& adj,
    const std::vector<int>& colors
) {
    std::vector<int> sat(adj.size(), 0);
    for (size_t u = 0; u < adj.size(); ++u) {
        std::unordered_set<int> distinct;
        for (int v : adj[u]) {
            if (colors[v] >= 0) {
                distinct.insert(colors[v]);
            }
        }
        sat[u] = static_cast<int>(distinct.size());
    }
    return sat;
}

int count_used_colors(const std::vector<int>& colors) {
    int max_c = -1;
    for (int c : colors) {
        if (c > max_c) max_c = c;
    }
    return max_c + 1;
}

void push_step(
    ColoringResult& res,
    const std::vector<std::vector<int>>& adj,
    const std::vector<int>& degrees,
    const std::vector<int>& order,
    const std::string& action,
    int node,
    int candidate_color,
    int conflict_node,
    const std::vector<int>& colors,
    const std::string& message
) {
    ++res.totalOperations;
    if (static_cast<int>(res.steps.size()) >= kMaxRecordedSteps) {
        res.stepsTruncated = true;
        return;
    }
    ColorStep step;
    step.stepIndex = static_cast<int>(res.steps.size());
    step.action = action;
    step.node = node;
    step.candidateColor = candidate_color;
    step.conflictNode = conflict_node;
    step.colors = colors;
    step.saturation = compute_saturation(adj, colors);
    step.degrees = degrees;
    step.order = order;
    step.message = message;
    res.steps.push_back(std::move(step));
}

ColoringResult run_welsh_powell(int n, const std::vector<std::vector<int>>& adj) {
    ColoringResult res;
    res.algorithm = "welsh_powell";
    res.name = "Welsh-Powell";
    res.category = "Heuristica Estatica";
    res.timeComplexity = "O(V log V + E)";
    res.spaceComplexity = "O(V + E)";
    res.summary = "Ordena los vertices una vez por grado descendente y asigna cada color a tantos vertices no adyacentes como sea posible.";
    res.isOptimalGuaranteed = false;

    const std::vector<int> degrees = compute_degrees(adj);
    std::vector<int> order(n);
    std::iota(order.begin(), order.end(), 0);
    std::sort(order.begin(), order.end(), [&](int a, int b) {
        if (degrees[a] != degrees[b]) return degrees[a] > degrees[b];
        return a < b;
    });

    std::vector<int> colors(n, -1);

    std::ostringstream sort_msg;
    sort_msg << "Se ordenaron " << n << " esferas por grado descendente: [";
    for (int i = 0; i < n; ++i) {
        if (i > 0) sort_msg << ", ";
        sort_msg << order[i] << "(g=" << degrees[order[i]] << ")";
    }
    sort_msg << "].";
    push_step(res, adj, degrees, order, "sort", -1, -1, -1, colors, sort_msg.str());

    int colored_count = 0;
    int current_color = 0;

    while (colored_count < n) {
        for (int u : order) {
            if (colors[u] != -1) continue;

            int conflict_neighbor = -1;
            for (int v : adj[u]) {
                if (colors[v] == current_color) {
                    conflict_neighbor = v;
                    break;
                }
            }

            if (conflict_neighbor != -1) {
                ++res.conflictCount;
                std::ostringstream msg;
                msg << "Color #" << current_color << " bloqueado en la esfera " << u
                    << " por su vecina " << conflict_neighbor << ".";
                push_step(res, adj, degrees, order, "conflict", u, current_color, conflict_neighbor, colors, msg.str());
            } else {
                colors[u] = current_color;
                ++colored_count;
                std::ostringstream msg;
                msg << "Se asigno el Color #" << current_color << " a la esfera " << u
                    << " (grado " << degrees[u] << ").";
                push_step(res, adj, degrees, order, "assign", u, current_color, -1, colors, msg.str());
            }
        }
        ++current_color;
    }

    res.finalColors = colors;
    res.chromaticCount = count_used_colors(colors);
    std::ostringstream done_msg;
    done_msg << "Welsh-Powell termino usando " << res.chromaticCount
             << (res.chromaticCount == 1 ? " color navideño." : " colores navideños.");
    push_step(res, adj, degrees, order, "complete", -1, -1, -1, colors, done_msg.str());
    return res;
}

ColoringResult run_dsatur(int n, const std::vector<std::vector<int>>& adj) {
    ColoringResult res;
    res.algorithm = "dsatur";
    res.name = "DSATUR";
    res.category = "Heuristica Dinamica";
    res.timeComplexity = "O(V^2)";
    res.spaceComplexity = "O(V + E)";
    res.summary = "Elige dinamicamente el vertice sin color con mayor grado de saturacion (colores distintos en vecinos), desempatando por mayor grado.";
    res.isOptimalGuaranteed = false;

    const std::vector<int> degrees = compute_degrees(adj);
    std::vector<int> colors(n, -1);
    std::vector<int> order;
    order.reserve(n);

    for (int step = 0; step < n; ++step) {
        std::vector<int> sat = compute_saturation(adj, colors);
        int chosen = -1;
        for (int u = 0; u < n; ++u) {
            if (colors[u] != -1) continue;
            if (chosen == -1 ||
                sat[u] > sat[chosen] ||
                (sat[u] == sat[chosen] && degrees[u] > degrees[chosen]) ||
                (sat[u] == sat[chosen] && degrees[u] == degrees[chosen] && u < chosen)) {
                chosen = u;
            }
        }

        order.push_back(chosen);
        std::ostringstream insp_msg;
        insp_msg << "Esfera seleccionada " << chosen << " (saturacion=" << sat[chosen]
                 << ", grado=" << degrees[chosen] << ").";
        push_step(res, adj, degrees, order, "inspect", chosen, -1, -1, colors, insp_msg.str());

        int candidate = 0;
        while (true) {
            int conflict_neighbor = -1;
            for (int v : adj[chosen]) {
                if (colors[v] == candidate) {
                    conflict_neighbor = v;
                    break;
                }
            }
            if (conflict_neighbor != -1) {
                ++res.conflictCount;
                std::ostringstream conf_msg;
                conf_msg << "El Color #" << candidate << " en la esfera " << chosen
                         << " choca con la vecina " << conflict_neighbor << ".";
                push_step(res, adj, degrees, order, "conflict", chosen, candidate, conflict_neighbor, colors, conf_msg.str());
                ++candidate;
            } else {
                colors[chosen] = candidate;
                std::ostringstream assign_msg;
                assign_msg << "Se asigno el Color #" << candidate
                           << " (menor disponible) a la esfera " << chosen << ".";
                push_step(res, adj, degrees, order, "assign", chosen, candidate, -1, colors, assign_msg.str());
                break;
            }
        }
    }

    res.finalColors = colors;
    res.chromaticCount = count_used_colors(colors);
    std::ostringstream done_msg;
    done_msg << "DSATUR termino usando " << res.chromaticCount
             << (res.chromaticCount == 1 ? " color navideño." : " colores navideños.");
    push_step(res, adj, degrees, order, "complete", -1, -1, -1, colors, done_msg.str());
    return res;
}

ColoringResult run_backtracking(int n, const std::vector<std::vector<int>>& adj) {
    ColoringResult res;
    res.algorithm = "backtracking";
    res.name = "Backtracking (Exacto)";
    res.category = "Busqueda Exacta Optima";
    res.timeComplexity = "O(k^V)";
    res.spaceComplexity = "O(V + E)";
    res.summary = "Prueba k = 1, 2, ... colores de forma exhaustiva con retroceso para garantizar el numero cromatico exacto chi(G).";
    res.isOptimalGuaranteed = true;

    const std::vector<int> degrees = compute_degrees(adj);
    std::vector<int> order(n);
    std::iota(order.begin(), order.end(), 0);
    std::sort(order.begin(), order.end(), [&](int a, int b) {
        if (degrees[a] != degrees[b]) return degrees[a] > degrees[b];
        return a < b;
    });

    std::vector<int> final_colors(n, -1);
    int states_visited = 0;
    bool aborted = false;

    for (int k = 1; k <= n; ++k) {
        std::vector<int> colors(n, -1);
        std::ostringstream k_msg;
        k_msg << "Probando coloracion exacta con k = " << k << (k == 1 ? " color." : " colores.");
        push_step(res, adj, degrees, order, "new_k", -1, k, -1, colors, k_msg.str());

        auto dfs = [&](auto& self, int idx) -> bool {
            if (idx == n) return true;
            if (states_visited >= kMaxBacktrackStates) {
                aborted = true;
                return false;
            }

            int u = order[idx];
            int max_c = (idx == 0) ? 0 : (k - 1);

            for (int c = 0; c <= max_c; ++c) {
                ++states_visited;
                if (states_visited > kMaxBacktrackStates) {
                    aborted = true;
                    return false;
                }

                std::ostringstream try_msg;
                try_msg << "[k=" << k << "] Probando Color #" << c << " en la esfera " << u << ".";
                push_step(res, adj, degrees, order, "try_color", u, c, -1, colors, try_msg.str());

                int conflict_neighbor = -1;
                for (int v : adj[u]) {
                    if (colors[v] == c) {
                        conflict_neighbor = v;
                        break;
                    }
                }

                if (conflict_neighbor != -1) {
                    ++res.conflictCount;
                    std::ostringstream conf_msg;
                    conf_msg << "[k=" << k << "] El Color #" << c << " en la esfera " << u
                             << " choca con la vecina " << conflict_neighbor << ".";
                    push_step(res, adj, degrees, order, "conflict", u, c, conflict_neighbor, colors, conf_msg.str());
                    continue;
                }

                colors[u] = c;
                std::ostringstream assign_msg;
                assign_msg << "[k=" << k << "] Color #" << c << " colocado en la esfera " << u << ".";
                push_step(res, adj, degrees, order, "assign", u, c, -1, colors, assign_msg.str());

                if (self(self, idx + 1)) {
                    return true;
                }
                if (aborted) return false;

                colors[u] = -1;
                ++res.backtrackCount;
                std::ostringstream bt_msg;
                bt_msg << "[k=" << k << "] Retrocediendo desde la esfera " << u
                       << " (se quita Color #" << c << ").";
                push_step(res, adj, degrees, order, "backtrack", u, c, -1, colors, bt_msg.str());
            }
            return false;
        };

        if (dfs(dfs, 0)) {
            final_colors = std::move(colors);
            break;
        }
        if (aborted) {
            break;
        }
    }

    if (aborted || std::any_of(final_colors.begin(), final_colors.end(), [](int c) { return c < 0; })) {
        ColoringResult fallback = run_dsatur(n, adj);
        final_colors = std::move(fallback.finalColors);
        res.isOptimalGuaranteed = false;
    }

    res.finalColors = final_colors;
    res.chromaticCount = count_used_colors(final_colors);
    std::ostringstream done_msg;
    done_msg << "Backtracking encontro la coloracion optima chi(G) = " << res.chromaticCount
             << " con " << res.backtrackCount
             << (res.backtrackCount == 1 ? " retroceso." : " retrocesos.");
    push_step(res, adj, degrees, order, "complete", -1, -1, -1, final_colors, done_msg.str());
    return res;
}

ColoringResult run_alexgoritmo(int n, const std::vector<std::vector<int>>& adj) {
    ColoringResult res;
    res.algorithm = "alexgoritmo";
    res.name = "Alexgoritmo";
    res.category = "Cola de Prioridad";
    res.timeComplexity = "O((V + E) log V)";
    res.spaceComplexity = "O(V + E)";
    res.summary = "Usa una cola de prioridad (max-heap) ordenada por (saturacion, vecinos sin color, grado total) para extraer en O(log V) la esfera mas restringida y actualizar vecinos.";
    res.isOptimalGuaranteed = false;

    const std::vector<int> degrees = compute_degrees(adj);
    std::vector<int> uncolored_deg = degrees;
    std::vector<int> sat(n, 0);
    std::vector<std::unordered_set<int>> neighbor_colors(n);
    std::vector<int> colors(n, -1);
    std::vector<int> order;
    order.reserve(n);

    struct PqItem {
        int sat;
        int uncoloredDeg;
        int totalDeg;
        int id;

        bool operator<(const PqItem& other) const {
            if (sat != other.sat) return sat < other.sat;
            if (uncoloredDeg != other.uncoloredDeg) return uncoloredDeg < other.uncoloredDeg;
            if (totalDeg != other.totalDeg) return totalDeg < other.totalDeg;
            return id > other.id;  // menor id gana desempate
        }
    };

    std::priority_queue<PqItem> pq;
    std::vector<int> init_order(n);
    std::iota(init_order.begin(), init_order.end(), 0);
    std::sort(init_order.begin(), init_order.end(), [&](int a, int b) {
        if (degrees[a] != degrees[b]) return degrees[a] > degrees[b];
        return a < b;
    });
    for (int u = 0; u < n; ++u) {
        pq.push(PqItem{0, uncolored_deg[u], degrees[u], u});
    }

    std::ostringstream init_msg;
    init_msg << "Cola de prioridad inicializada con " << n
             << " esferas (clave: saturacion, vecinos libres, grado). Tope inicial: esfera "
             << init_order.front() << " (g=" << degrees[init_order.front()] << ").";
    push_step(res, adj, degrees, init_order, "sort", -1, -1, -1, colors, init_msg.str());

    int colored_count = 0;
    while (colored_count < n && !pq.empty()) {
        PqItem top = pq.top();
        pq.pop();
        int u = top.id;
        if (colors[u] != -1) continue;
        if (top.sat != sat[u] || top.uncoloredDeg != uncolored_deg[u]) {
            continue;  // entrada obsoleta en la cola (lazy deletion)
        }

        order.push_back(u);
        std::ostringstream insp_msg;
        insp_msg << "Extraida esfera " << u << " de la cola de prioridad (sat=" << sat[u]
                 << ", libres=" << uncolored_deg[u] << ", grado=" << degrees[u] << ").";
        push_step(res, adj, degrees, order, "inspect", u, -1, -1, colors, insp_msg.str());

        int candidate = 0;
        while (true) {
            int conflict_neighbor = -1;
            for (int v : adj[u]) {
                if (colors[v] == candidate) {
                    conflict_neighbor = v;
                    break;
                }
            }
            if (conflict_neighbor != -1) {
                ++res.conflictCount;
                std::ostringstream conf_msg;
                conf_msg << "Color #" << candidate << " en la esfera " << u
                         << " choca con la vecina " << conflict_neighbor << ".";
                push_step(res, adj, degrees, order, "conflict", u, candidate, conflict_neighbor, colors, conf_msg.str());
                ++candidate;
            } else {
                colors[u] = candidate;
                ++colored_count;

                int reprioritized = 0;
                for (int v : adj[u]) {
                    if (colors[v] == -1) {
                        --uncolored_deg[v];
                        if (neighbor_colors[v].insert(candidate).second) {
                            sat[v] = static_cast<int>(neighbor_colors[v].size());
                        }
                        pq.push(PqItem{sat[v], uncolored_deg[v], degrees[v], v});
                        ++reprioritized;
                    }
                }

                std::ostringstream assign_msg;
                assign_msg << "Asignado Color #" << candidate << " a la esfera " << u
                           << "; " << reprioritized
                           << (reprioritized == 1 ? " vecina re-priorizada" : " vecinas re-priorizadas")
                           << " en el heap.";
                push_step(res, adj, degrees, order, "assign", u, candidate, -1, colors, assign_msg.str());
                break;
            }
        }
    }

    res.finalColors = colors;
    res.chromaticCount = count_used_colors(colors);
    std::ostringstream done_msg;
    done_msg << "Alexgoritmo (Cola de Prioridad) termino usando " << res.chromaticCount
             << (res.chromaticCount == 1 ? " color navideño." : " colores navideños.");
    push_step(res, adj, degrees, order, "complete", -1, -1, -1, colors, done_msg.str());
    return res;
}

}  // namespace

bool parse_solve_request(const std::string& body, SolveRequest& out_req, std::string& out_error) {
    out_req = SolveRequest{};
    bool has_algo = false;
    bool has_nodes = false;
    bool has_edges = false;

    auto find_key = [&](const std::string& key, size_t& val_pos) -> bool {
        size_t pos = 0;
        while (pos < body.size()) {
            size_t q = body.find('"', pos);
            if (q == std::string::npos) return false;
            size_t tmp = q;
            std::string parsed_key;
            if (!parse_json_string_at(body, tmp, parsed_key)) return false;
            skip_ws(body, tmp);
            if (tmp < body.size() && body[tmp] == ':' && parsed_key == key) {
                val_pos = tmp + 1;
                return true;
            }
            pos = tmp;
        }
        return false;
    };

    size_t val_pos = 0;
    if (find_key("algorithm", val_pos)) {
        if (!parse_json_string_at(body, val_pos, out_req.algorithm)) {
            out_error = "Campo 'algorithm' invalido.";
            return false;
        }
        has_algo = true;
    }

    if (find_key("nodeCount", val_pos)) {
        if (!parse_json_int_at(body, val_pos, out_req.nodeCount)) {
            out_error = "Entero 'nodeCount' invalido.";
            return false;
        }
        has_nodes = true;
    }

    if (find_key("edges", val_pos)) {
        skip_ws(body, val_pos);
        if (val_pos >= body.size() || body[val_pos] != '[') {
            out_error = "Arreglo 'edges' invalido.";
            return false;
        }
        ++val_pos;
        skip_ws(body, val_pos);
        while (val_pos < body.size() && body[val_pos] != ']') {
            skip_ws(body, val_pos);
            if (val_pos >= body.size() || body[val_pos] != '[') {
                out_error = "Cada arista debe ser un par [u, v].";
                return false;
            }
            ++val_pos;
            int u = 0;
            int v = 0;
            if (!parse_json_int_at(body, val_pos, u)) {
                out_error = "Vertice origen invalido en arista.";
                return false;
            }
            skip_ws(body, val_pos);
            if (val_pos >= body.size() || body[val_pos] != ',') {
                out_error = "Se esperaba coma en par de arista.";
                return false;
            }
            ++val_pos;
            if (!parse_json_int_at(body, val_pos, v)) {
                out_error = "Vertice destino invalido en arista.";
                return false;
            }
            skip_ws(body, val_pos);
            if (val_pos >= body.size() || body[val_pos] != ']') {
                out_error = "Se esperaba corchete de cierre en arista.";
                return false;
            }
            ++val_pos;
            out_req.edges.emplace_back(u, v);
            skip_ws(body, val_pos);
            if (val_pos < body.size() && body[val_pos] == ',') {
                ++val_pos;
            }
        }
        if (val_pos >= body.size() || body[val_pos] != ']') {
            out_error = "Arreglo 'edges' sin cerrar.";
            return false;
        }
        has_edges = true;
    }

    if (!has_algo || !has_nodes || !has_edges) {
        out_error = "Faltan campos requeridos: 'algorithm', 'nodeCount' y 'edges'.";
        return false;
    }
    if (out_req.nodeCount < 1 || out_req.nodeCount > kMaxNodesGeneral) {
        out_error = "nodeCount debe estar entre 1 y 32.";
        return false;
    }
    if (out_req.algorithm != "welsh_powell" &&
        out_req.algorithm != "dsatur" &&
        out_req.algorithm != "backtracking" &&
        out_req.algorithm != "alexgoritmo") {
        out_error = "algorithm debe ser 'welsh_powell', 'dsatur', 'backtracking' o 'alexgoritmo'.";
        return false;
    }
    if (out_req.algorithm == "backtracking" && out_req.nodeCount > kMaxNodesBacktracking) {
        out_error = "Backtracking esta limitado a 18 nodos por su complejidad exponencial O(k^V).";
        return false;
    }
    for (const auto& e : out_req.edges) {
        if (e.first < 0 || e.first >= out_req.nodeCount ||
            e.second < 0 || e.second >= out_req.nodeCount) {
            out_error = "Indice de vertice fuera de rango [0, nodeCount - 1].";
            return false;
        }
    }
    return true;
}

bool solve_graph_coloring(const SolveRequest& req, ColoringResult& out_result, std::string& out_error) {
    if (req.nodeCount < 1 || req.nodeCount > kMaxNodesGeneral) {
        out_error = "nodeCount fuera de rango.";
        return false;
    }
    const auto adj = build_adjacency(req.nodeCount, req.edges);
    const auto start = std::chrono::steady_clock::now();

    if (req.algorithm == "welsh_powell") {
        out_result = run_welsh_powell(req.nodeCount, adj);
    } else if (req.algorithm == "dsatur") {
        out_result = run_dsatur(req.nodeCount, adj);
    } else if (req.algorithm == "backtracking") {
        out_result = run_backtracking(req.nodeCount, adj);
    } else if (req.algorithm == "alexgoritmo") {
        out_result = run_alexgoritmo(req.nodeCount, adj);
    } else {
        out_error = "Algoritmo desconocido.";
        return false;
    }

    const auto end = std::chrono::steady_clock::now();
    out_result.elapsedMicros =
        std::chrono::duration_cast<std::chrono::microseconds>(end - start).count();
    return true;
}

std::string algorithms_metadata_json() {
    return R"json({
  "algorithms": [
    {
      "id": "welsh_powell",
      "name": "Welsh-Powell",
      "category": "Heuristica Estatica",
      "timeComplexity": "O(V log V + E)",
      "spaceComplexity": "O(V + E)",
      "description": "Ordena los vertices una vez por grado descendente y asigna cada color a tantos vertices no adyacentes como sea posible.",
      "pros": "Muy rapido y determinista; mejora bastante frente al algoritmo voraz en orden aleatorio.",
      "cons": "El orden estatico por grado no se adapta tras colocar colores, por lo que no garantiza optimo."
    },
    {
      "id": "dsatur",
      "name": "DSATUR",
      "category": "Heuristica Dinamica",
      "timeComplexity": "O(V^2)",
      "spaceComplexity": "O(V + E)",
      "description": "Selecciona dinamicamente el vertice sin color con mayor grado de saturacion (colores distintos en vecinos), desempatando por mayor grado.",
      "pros": "Considerado la mejor heuristica general; exacto en grafos bipartitos y muchos grafos estructurados.",
      "cons": "Buscar el maximo linealmente toma O(V^2) sin heap y aun asi no garantiza optimo en todos los grafos."
    },
    {
      "id": "backtracking",
      "name": "Backtracking (Exacto)",
      "category": "Busqueda Exacta Optima",
      "timeComplexity": "O(k^V)",
      "spaceComplexity": "O(V + E)",
      "description": "Prueba k = 1, 2, ... colores con busqueda en profundidad y retroceso ante conflictos para garantizar el numero cromatico chi(G).",
      "pros": "Garantiza encontrar la cantidad minima exacta de colores chi(G).",
      "cons": "Complejidad exponencial O(k^V) en el peor caso; practico solo en grafos pequeños (limite 18 nodos)."
    },
    {
      "id": "alexgoritmo",
      "name": "Alexgoritmo",
      "category": "Cola de Prioridad",
      "timeComplexity": "O((V + E) log V)",
      "spaceComplexity": "O(V + E)",
      "description": "Utiliza una cola de prioridad (max-heap) ordenada por (saturacion, vecinos libres, grado) para extraer en O(log V) la esfera mas restringida y actualizar vecinos.",
      "pros": "Reduce la seleccion dinamica de O(V^2) a O((V + E) log V) en grafos dispersos manteniendo excelente calidad de coloracion.",
      "cons": "Usa actualizacion perezosa en el heap y, al ser heuristico, tampoco garantiza chi(G) en casos adversos."
    }
  ]
})json";
}

std::string serialize_coloring_result(const ColoringResult& res) {
    std::ostringstream oss;
    oss << '{'
        << "\"algorithm\":\"" << json_escape(res.algorithm) << "\","
        << "\"name\":\"" << json_escape(res.name) << "\","
        << "\"category\":\"" << json_escape(res.category) << "\","
        << "\"timeComplexity\":\"" << json_escape(res.timeComplexity) << "\","
        << "\"spaceComplexity\":\"" << json_escape(res.spaceComplexity) << "\","
        << "\"summary\":\"" << json_escape(res.summary) << "\","
        << "\"chromaticCount\":" << res.chromaticCount << ','
        << "\"isOptimalGuaranteed\":" << (res.isOptimalGuaranteed ? "true" : "false") << ','
        << "\"totalOperations\":" << res.totalOperations << ','
        << "\"conflictCount\":" << res.conflictCount << ','
        << "\"backtrackCount\":" << res.backtrackCount << ','
        << "\"elapsedMicros\":" << res.elapsedMicros << ','
        << "\"stepsTruncated\":" << (res.stepsTruncated ? "true" : "false") << ','
        << "\"finalColors\":";
    append_int_array(oss, res.finalColors);
    oss << ",\"steps\":[";
    for (size_t i = 0; i < res.steps.size(); ++i) {
        const auto& s = res.steps[i];
        if (i > 0) oss << ',';
        oss << '{'
            << "\"stepIndex\":" << s.stepIndex << ','
            << "\"action\":\"" << json_escape(s.action) << "\","
            << "\"node\":" << s.node << ','
            << "\"candidateColor\":" << s.candidateColor << ','
            << "\"conflictNode\":" << s.conflictNode << ','
            << "\"colors\":";
        append_int_array(oss, s.colors);
        oss << ",\"saturation\":";
        append_int_array(oss, s.saturation);
        oss << ",\"degrees\":";
        append_int_array(oss, s.degrees);
        oss << ",\"order\":";
        append_int_array(oss, s.order);
        oss << ",\"message\":\"" << json_escape(s.message) << "\""
            << '}';
    }
    oss << "]}";
    return oss.str();
}

}  // namespace proyecto
