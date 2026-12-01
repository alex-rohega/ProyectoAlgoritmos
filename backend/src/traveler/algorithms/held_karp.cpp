#include "held_karp.hpp"
#include "common.hpp"
#include "traveler/utils/resources.hpp"
#include <limits>
namespace proyecto::traveler {
TspResult held_karp(const TspInstance& in, const Limits& limits, Deadline deadline) {
    TspResult r; r.algorithm = "held_karp";
    validate_limits(limits);
    const auto n = in.cities.size();
    if (n < 2 || n > static_cast<std::size_t>(limits.heldKarpCities)) {
        r.status = "skipped"; r.completed = false; r.reason = "Held-Karp city limit"; return r;
    }
    const auto vertices = other_indices(in); const auto m = vertices.size(), start = start_index(in);
    // Only non-origin vertices appear in masks. dp[mask*m+j] is the cheapest
    // path from start visiting exactly mask and ending at vertices[j].
    const auto resources = estimate_resources(n,"held_karp");
    r.metrics.subsets = resources.subsets; r.metrics.dpBytes = resources.dpBytes;
    r.metrics.predecessorBytes = resources.predecessorBytes;
    const std::size_t subsets = resources.subsets, entries = resources.states;
    if (resources.auxiliaryBytes > limits.memoryBudgetBytes) {
        r.status = "skipped"; r.completed = false; r.reason = "Held-Karp memory budget"; return r;
    }
    std::vector<double> dp(entries, std::numeric_limits<double>::infinity());
    std::vector<std::int8_t> parent(entries, -1);
    for (std::size_t j = 0; j < m; ++j) dp[(std::size_t{1}<<j)*m+j] = in.distances[start][vertices[j]];
    for (std::size_t mask = 1; mask < subsets; ++mask) {
        if (Clock::now() >= deadline) { timeout(r); return r; }
        for (std::size_t j = 0; j < m; ++j) if (mask & (std::size_t{1}<<j)) {
            ++r.metrics.statesEvaluated;
            const auto previous = mask ^ (std::size_t{1}<<j);
            if (!previous) continue;
            for (std::size_t k = 0; k < m; ++k) if (previous & (std::size_t{1}<<k)) {
                ++r.metrics.transitionsEvaluated;
                const double cost = dp[previous*m+k]+in.distances[vertices[k]][vertices[j]];
                if (cost < dp[mask*m+j]) { dp[mask*m+j] = cost; parent[mask*m+j] = static_cast<std::int8_t>(k); }
            }
        }
    }
    double best = std::numeric_limits<double>::infinity(); std::size_t last = 0, mask = subsets-1;
    // Closing the cycle is separate from the subset recurrence.
    for (std::size_t j = 0; j < m; ++j) {
        const double cost = dp[mask*m+j]+in.distances[vertices[j]][start];
        if (cost < best) { best = cost; last = j; }
    }
    std::vector<std::size_t> path;
    path.reserve(n+1);
    // Follow predecessor indices backward, then restore forward city order.
    while (mask) {
        path.push_back(vertices[last]); const int p = parent[mask*m+last];
        mask ^= std::size_t{1}<<last;
        if (mask) last = static_cast<std::size_t>(p);
    }
    std::reverse(path.begin(), path.end()); path.insert(path.begin(), start); path.push_back(start);
    save_path(in, r, path); r.isOptimal = true; return r;
}
}
