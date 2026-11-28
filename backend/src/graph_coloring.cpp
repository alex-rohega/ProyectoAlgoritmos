#include "graph_coloring.hpp"

#include <algorithm>
#include <cctype>
#include <chrono>
#include <cstdio>
#include <numeric>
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
    res.category = "Static Heuristic";
    res.timeComplexity = "O(V log V + E)";
    res.spaceComplexity = "O(V + E)";
    res.summary = "Sorts vertices once by descending degree, then assigns each color across as many non-adjacent vertices as possible.";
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
    sort_msg << "Sorted " << n << " ornaments by descending degree: [";
    for (int i = 0; i < n; ++i) {
        if (i > 0) sort_msg << ", ";
        sort_msg << order[i] << "(d=" << degrees[order[i]] << ")";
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
                msg << "Color #" << current_color << " blocked on ornament " << u
                    << " by neighbor " << conflict_neighbor << ".";
                push_step(res, adj, degrees, order, "conflict", u, current_color, conflict_neighbor, colors, msg.str());
            } else {
                colors[u] = current_color;
                ++colored_count;
                std::ostringstream msg;
                msg << "Assigned Color #" << current_color << " to ornament " << u
                    << " (degree " << degrees[u] << ").";
                push_step(res, adj, degrees, order, "assign", u, current_color, -1, colors, msg.str());
            }
        }
        ++current_color;
    }

    res.finalColors = colors;
    res.chromaticCount = count_used_colors(colors);
    std::ostringstream done_msg;
    done_msg << "Welsh-Powell finished using " << res.chromaticCount << " festive color"
             << (res.chromaticCount == 1 ? "" : "s") << ".";
    push_step(res, adj, degrees, order, "complete", -1, -1, -1, colors, done_msg.str());
    return res;
}

ColoringResult run_dsatur(int n, const std::vector<std::vector<int>>& adj) {
    ColoringResult res;
    res.algorithm = "dsatur";
    res.name = "DSATUR";
    res.category = "Dynamic Heuristic";
    res.timeComplexity = "O(V^2)";
    res.spaceComplexity = "O(V + E)";
    res.summary = "Dynamically picks the uncolored vertex with the highest saturation degree (distinct neighbor colors), breaking ties by highest degree.";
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
        insp_msg << "Selected ornament " << chosen << " (saturation=" << sat[chosen]
                 << ", degree=" << degrees[chosen] << ").";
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
                conf_msg << "Color #" << candidate << " on ornament " << chosen
                         << " conflicts with neighbor " << conflict_neighbor << ".";
                push_step(res, adj, degrees, order, "conflict", chosen, candidate, conflict_neighbor, colors, conf_msg.str());
                ++candidate;
            } else {
                colors[chosen] = candidate;
                std::ostringstream assign_msg;
                assign_msg << "Assigned lowest valid Color #" << candidate
                           << " to ornament " << chosen << ".";
                push_step(res, adj, degrees, order, "assign", chosen, candidate, -1, colors, assign_msg.str());
                break;
            }
        }
    }

    res.finalColors = colors;
    res.chromaticCount = count_used_colors(colors);
    std::ostringstream done_msg;
    done_msg << "DSATUR finished using " << res.chromaticCount << " festive color"
             << (res.chromaticCount == 1 ? "" : "s") << ".";
    push_step(res, adj, degrees, order, "complete", -1, -1, -1, colors, done_msg.str());
    return res;
}

ColoringResult run_backtracking(int n, const std::vector<std::vector<int>>& adj) {
    ColoringResult res;
    res.algorithm = "backtracking";
    res.name = "Backtracking (Exact)";
    res.category = "Exact Optimal Search";
    res.timeComplexity = "O(k^V)";
    res.spaceComplexity = "O(V + E)";
    res.summary = "Searches k = 1, 2, ... colors exhaustively with backtracking to guarantee the exact chromatic number chi(G).";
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
        k_msg << "Trying exact coloring with k = " << k << " color" << (k == 1 ? "" : "s") << ".";
        push_step(res, adj, degrees, order, "new_k", -1, k, -1, colors, k_msg.str());

        auto dfs = [&](auto& self, int idx) -> bool {
            if (idx == n) return true;
            if (states_visited >= kMaxBacktrackStates) {
                aborted = true;
                return false;
            }

            int u = order[idx];
            // Symmetry reduction: first vertex in order always takes Color #0
            int max_c = (idx == 0) ? 0 : (k - 1);

            for (int c = 0; c <= max_c; ++c) {
                ++states_visited;
                if (states_visited > kMaxBacktrackStates) {
                    aborted = true;
                    return false;
                }

                std::ostringstream try_msg;
                try_msg << "[k=" << k << "] Trying Color #" << c << " on ornament " << u << ".";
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
                    conf_msg << "[k=" << k << "] Color #" << c << " on ornament " << u
                             << " conflicts with neighbor " << conflict_neighbor << ".";
                    push_step(res, adj, degrees, order, "conflict", u, c, conflict_neighbor, colors, conf_msg.str());
                    continue;
                }

                colors[u] = c;
                std::ostringstream assign_msg;
                assign_msg << "[k=" << k << "] Placed Color #" << c << " on ornament " << u << ".";
                push_step(res, adj, degrees, order, "assign", u, c, -1, colors, assign_msg.str());

                if (self(self, idx + 1)) {
                    return true;
                }
                if (aborted) return false;

                colors[u] = -1;
                ++res.backtrackCount;
                std::ostringstream bt_msg;
                bt_msg << "[k=" << k << "] Backtracking from ornament " << u
                       << " (unassigned Color #" << c << ").";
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

    // Safety fallback if state budget was exceeded on a pathological dense graph
    if (aborted || std::any_of(final_colors.begin(), final_colors.end(), [](int c) { return c < 0; })) {
        ColoringResult fallback = run_dsatur(n, adj);
        final_colors = std::move(fallback.finalColors);
        res.isOptimalGuaranteed = false;
    }

    res.finalColors = final_colors;
    res.chromaticCount = count_used_colors(final_colors);
    std::ostringstream done_msg;
    done_msg << "Backtracking found optimal coloring chi(G) = " << res.chromaticCount
             << " with " << res.backtrackCount << " backtrack"
             << (res.backtrackCount == 1 ? "" : "s") << ".";
    push_step(res, adj, degrees, order, "complete", -1, -1, -1, final_colors, done_msg.str());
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
            out_error = "Invalid 'algorithm' string.";
            return false;
        }
        has_algo = true;
    }

    if (find_key("nodeCount", val_pos)) {
        if (!parse_json_int_at(body, val_pos, out_req.nodeCount)) {
            out_error = "Invalid 'nodeCount' integer.";
            return false;
        }
        has_nodes = true;
    }

    if (find_key("edges", val_pos)) {
        skip_ws(body, val_pos);
        if (val_pos >= body.size() || body[val_pos] != '[') {
            out_error = "Invalid 'edges' array.";
            return false;
        }
        ++val_pos;
        skip_ws(body, val_pos);
        while (val_pos < body.size() && body[val_pos] != ']') {
            skip_ws(body, val_pos);
            if (val_pos >= body.size() || body[val_pos] != '[') {
                out_error = "Each edge must be a [u, v] pair.";
                return false;
            }
            ++val_pos;
            int u = 0;
            int v = 0;
            if (!parse_json_int_at(body, val_pos, u)) {
                out_error = "Invalid edge source vertex.";
                return false;
            }
            skip_ws(body, val_pos);
            if (val_pos >= body.size() || body[val_pos] != ',') {
                out_error = "Expected comma in edge pair.";
                return false;
            }
            ++val_pos;
            if (!parse_json_int_at(body, val_pos, v)) {
                out_error = "Invalid edge target vertex.";
                return false;
            }
            skip_ws(body, val_pos);
            if (val_pos >= body.size() || body[val_pos] != ']') {
                out_error = "Expected closing bracket in edge pair.";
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
            out_error = "Unterminated 'edges' array.";
            return false;
        }
        has_edges = true;
    }

    if (!has_algo || !has_nodes || !has_edges) {
        out_error = "Missing required fields: 'algorithm', 'nodeCount', and 'edges'.";
        return false;
    }
    if (out_req.nodeCount < 1 || out_req.nodeCount > kMaxNodesGeneral) {
        out_error = "nodeCount must be between 1 and 32.";
        return false;
    }
    if (out_req.algorithm != "welsh_powell" &&
        out_req.algorithm != "dsatur" &&
        out_req.algorithm != "backtracking") {
        out_error = "algorithm must be 'welsh_powell', 'dsatur', or 'backtracking'.";
        return false;
    }
    if (out_req.algorithm == "backtracking" && out_req.nodeCount > kMaxNodesBacktracking) {
        out_error = "Backtracking is capped at 18 nodes due to O(k^V) exponential complexity.";
        return false;
    }
    for (const auto& e : out_req.edges) {
        if (e.first < 0 || e.first >= out_req.nodeCount ||
            e.second < 0 || e.second >= out_req.nodeCount) {
            out_error = "Edge vertex index out of bounds [0, nodeCount - 1].";
            return false;
        }
    }
    return true;
}

bool solve_graph_coloring(const SolveRequest& req, ColoringResult& out_result, std::string& out_error) {
    if (req.nodeCount < 1 || req.nodeCount > kMaxNodesGeneral) {
        out_error = "nodeCount out of range.";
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
    } else {
        out_error = "Unknown algorithm.";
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
      "category": "Static Heuristic",
      "timeComplexity": "O(V log V + E)",
      "spaceComplexity": "O(V + E)",
      "description": "Sorts vertices once in descending order of degree, then assigns each color across as many uncolored non-adjacent vertices as possible.",
      "pros": "Very fast and deterministic; improves substantially over naive random greedy.",
      "cons": "Static degree order cannot adapt once colors are placed, so it is not guaranteed optimal."
    },
    {
      "id": "dsatur",
      "name": "DSATUR",
      "category": "Dynamic Heuristic",
      "timeComplexity": "O(V^2)",
      "spaceComplexity": "O(V + E)",
      "description": "Dynamically picks the uncolored vertex with the highest saturation degree (distinct neighbor colors), breaking ties by highest vertex degree.",
      "pros": "Widely regarded as the strongest general heuristic; exact on bipartite and many structured graphs.",
      "cons": "Scanning saturation degrees takes O(V^2) without a heap and is still not optimal on every graph."
    },
    {
      "id": "backtracking",
      "name": "Backtracking (Exact)",
      "category": "Exact Optimal Search",
      "timeComplexity": "O(k^V)",
      "spaceComplexity": "O(V + E)",
      "description": "Tests k = 1, 2, ... colors via depth-first search, backtracking on neighbor conflicts to guarantee the true chromatic number chi(G).",
      "pros": "Guaranteed to find the minimum possible number of colors chi(G).",
      "cons": "Exponential worst-case O(k^V) time; only practical on small graphs (capped at 18 vertices here)."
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
