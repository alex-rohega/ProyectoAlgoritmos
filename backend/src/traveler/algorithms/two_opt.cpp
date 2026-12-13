#include "two_opt.hpp"
#include "common.hpp"
#include "traveler/utils/numeric.hpp"
#include <limits>

namespace proyecto::traveler {
TspResult two_opt(const TspInstance& in, const Limits&, Deadline deadline) {
    TspResult r; r.algorithm = "two_opt"; r.started = true;
    const auto n = in.cities.size(), origin = start_index(in);
    std::vector<int> visited(n, 0);
    std::vector<std::size_t> path, candidate;
    path.reserve(n+1); candidate.reserve(n+1);
    path.push_back(origin); visited[origin] = 1;
    // Deterministic nearest-neighbor construction, independently of Kenny's recursion.
    while (path.size() < n) {
        if (Clock::now() >= deadline) { timeout(r); return r; }
        std::size_t next = n;
        double best = std::numeric_limits<double>::infinity();
        for (std::size_t j = 0; j < n; ++j) if (!visited[j]) {
            ++r.metrics.candidateEvaluations;
            if (in.distances[path.back()][j] < best) { best = in.distances[path.back()][j]; next = j; }
        }
        visited[next] = 1; path.push_back(next);
    }
    path.push_back(origin);
    save_path(in, r, path); r.isValid = true;
    r.metrics.initialDistance = r.totalDistance;
    for (;;) {
        ++r.metrics.passes;
        bool improved = false;
        // Keep the origin fixed. Reversing a segment replaces two nonadjacent edges.
        for (std::size_t i = 1; i+1 < n && !improved; ++i) {
            for (std::size_t k = i+1; k < n; ++k) {
                if (Clock::now() >= deadline) { timeout(r); return r; }
                ++r.metrics.swapsEvaluated;
                const long double oldEdges = static_cast<long double>(in.distances[path[i-1]][path[i]]) + in.distances[path[k]][path[k+1]];
                const long double newEdges = static_cast<long double>(in.distances[path[i-1]][path[k]]) + in.distances[path[i]][path[k+1]];
                if (!numeric::improves(oldEdges, newEdges)) continue;
                candidate.assign(path.begin(), path.end());
                std::reverse(candidate.begin()+i, candidate.begin()+k+1);
                const double distance = index_distance(in, candidate);
                // Recheck the entire tour to reject floating-point-only improvements.
                if (!numeric::improves(r.totalDistance, distance, n)) continue;
                path.swap(candidate); save_path(in, r, path);
                ++r.metrics.swapsAccepted; improved = true; break;
            }
        }
        if (!improved) return r; // Local optimum; never a certificate of global optimality.
    }
}
}
