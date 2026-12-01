#include "two_opt.hpp"
#include "nearest_neighbor.hpp"
#include "common.hpp"
#include <cmath>
namespace proyecto::traveler {
TspResult two_opt(const TspInstance& in, const Limits& limits, Deadline deadline) {
    validate_limits(limits);
    const auto initialStart = Clock::now();
    TspResult r = nearest_neighbor(in, limits, deadline); r.algorithm = "two_opt";
    const auto optimizationStart = Clock::now();
    r.metrics.initialTimeMs = milliseconds(initialStart, optimizationStart);
    r.metrics.initialDistance = r.totalDistance;
    if (!r.completed) return r;
    const auto initialRoute = r.route;
    std::vector<std::size_t> path;
    for (int id : r.route) for (std::size_t i = 0; i < in.cities.size(); ++i) if (in.cities[i].id == id) { path.push_back(i); break; }
    const auto n = in.cities.size();
    r.termination = "iteration_limit"; r.reason = "Pass limit reached; local convergence not established";
    for (int pass = 0; pass < limits.maxPasses; ++pass) {
        ++r.metrics.passes;
        double bestDelta = 0; std::size_t bestI = 0, bestJ = 0;
        // Inspect the entire neighborhood before accepting one best move.
        bool expired = false;
        for (std::size_t i = 0; i+2 < n && !expired; ++i) for (std::size_t j = i+2; j < n; ++j) {
            if (i == 0 && j == n-1) continue; // Adjacent across the closing edge.
            if (Clock::now() >= deadline) { expired = true; break; }
            ++r.metrics.swapsEvaluated;
            const double removed = in.distances[path[i]][path[i+1]]+in.distances[path[j]][path[j+1]];
            const double added = in.distances[path[i]][path[j]]+in.distances[path[i+1]][path[j+1]];
            const double delta = added-removed;
            const double tolerance = 1e-12*std::max({1.0, std::abs(added), std::abs(removed)});
            if (delta < bestDelta && delta < -tolerance) { bestDelta = delta; bestI = i; bestJ = j; }
        }
        if (expired) { timeout(r); break; }
        if (bestDelta == 0) { r.termination = "local_optimum"; r.reason.clear(); break; }
        std::reverse(path.begin()+bestI+1, path.begin()+bestJ+1); ++r.metrics.swapsAccepted;
    }
    save_path(in, r, path);
    if (r.totalDistance > r.metrics.initialDistance) { r.route = initialRoute; r.totalDistance = r.metrics.initialDistance; }
    r.metrics.optimizationTimeMs = milliseconds(optimizationStart, Clock::now()); return r;
}
}
