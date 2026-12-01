#include "brute_force.hpp"
#include "common.hpp"
#include <limits>
namespace proyecto::traveler {
TspResult brute_force(const TspInstance& in, const Limits& limits, Deadline deadline) {
    TspResult r; r.algorithm = "brute_force"; validate_limits(limits);
    if (in.cities.size() < 2 || in.cities.size() > static_cast<std::size_t>(limits.bruteForceCities)) {
        r.status = "skipped"; r.completed = false; r.reason = "Brute Force city limit"; return r;
    }
    auto order = other_indices(in); const auto start = start_index(in);
    r.route.reserve(in.cities.size()+1);
    r.metrics.theoreticalPermutations = 1;
    for (std::size_t i = 2; i < in.cities.size(); ++i) r.metrics.theoreticalPermutations *= i; // n<=13: 12! fits uint64.
    double best = std::numeric_limits<double>::infinity();
    // Deliberately exhaustive: no bounds, symmetry pruning or early cost cuts.
    do {
        if (Clock::now() >= deadline) { timeout(r); return r; }
        double distance = in.distances[start][order.front()];
        for (std::size_t i = 1; i < order.size(); ++i) distance += in.distances[order[i-1]][order[i]];
        distance += in.distances[order.back()][start]; ++r.metrics.permutationsEvaluated;
        if (distance < best) {
            best = distance; r.route = {in.cities[start].id};
            for (auto i : order) r.route.push_back(in.cities[i].id);
            r.route.push_back(in.cities[start].id); r.totalDistance = distance;
        }
    } while (std::next_permutation(order.begin(), order.end()));
    r.isOptimal = true; return r;
}
}
