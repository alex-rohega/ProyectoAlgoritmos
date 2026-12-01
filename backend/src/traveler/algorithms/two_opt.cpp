#include "two_opt.hpp"
#include "nearest_neighbor.hpp"
#include "common.hpp"
#include "traveler/utils/numeric.hpp"
#include "traveler/utils/city_index.hpp"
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
    const auto indices = city_index(in);
    std::vector<std::size_t> path; path.reserve(r.route.size());
    for (int id : r.route) path.push_back(indices.at(id));
    const auto n = in.cities.size();
    r.termination = "iteration_limit"; r.reason = "Pass limit reached; local convergence not established";
    for (int pass = 0; pass < limits.maxPasses; ++pass) {
        ++r.metrics.passes;
        long double bestDelta = 0; std::size_t bestI = 0, bestJ = 0;
        bool expired = false;
        // O(1) per candidate: four edges, promoted before addition/subtraction.
        for (std::size_t i = 0; i+2 < n && !expired; ++i) for (std::size_t j = i+2; j < n; ++j) {
            if (i == 0 && j == n-1) continue;
            if (Clock::now() >= deadline) { expired = true; break; }
            ++r.metrics.swapsEvaluated;
            const long double removed = static_cast<long double>(in.distances[path[i]][path[i+1]])+in.distances[path[j]][path[j+1]];
            const long double added = static_cast<long double>(in.distances[path[i]][path[j]])+in.distances[path[i+1]][path[j+1]];
            const long double delta = added-removed;
            if (delta < bestDelta && numeric::improves(removed,added)) { bestDelta = delta; bestI = i; bestJ = j; }
        }
        if (expired) { timeout(r); break; }
        if (bestDelta == 0) { r.termination = "local_optimum"; r.reason.clear(); break; }
        // One full-cost verification per accepted move, never per candidate.
        const auto previousPath = path;
        const double previousCost = index_distance(in,path);
        std::reverse(path.begin()+bestI+1, path.begin()+bestJ+1);
        const double nextCost = index_distance(in,path);
        if (!(nextCost < previousCost)) {
            path = previousPath; ++r.metrics.numericalRestorations;
            r.termination = "numerical_guard"; r.reason = "Candidate reverted: full route cost did not strictly decrease"; break;
        }
        ++r.metrics.swapsAccepted;
    }
    save_path(in, r, path);
    if (r.totalDistance > r.metrics.initialDistance) {
        r.route = initialRoute; r.totalDistance = r.metrics.initialDistance;
        r.metrics.swapsAccepted = 0; ++r.metrics.numericalRestorations;
        r.termination = "numerical_guard"; r.reason = "Initial route restored by final numerical guard";
    }
    r.metrics.improvementAbsolute = r.metrics.initialDistance-r.totalDistance;
    r.metrics.optimizationTimeMs = milliseconds(optimizationStart, Clock::now()); return r;
}
}
