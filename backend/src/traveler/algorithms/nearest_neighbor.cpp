#include "nearest_neighbor.hpp"
#include "common.hpp"
#include <limits>
namespace proyecto::traveler {
TspResult nearest_neighbor(const TspInstance& in, const Limits&, Deadline deadline) {
    TspResult r; r.algorithm = "nearest_neighbor";
    const auto n = in.cities.size(), start = start_index(in);
    std::vector<bool> visited(n); visited[start] = true;
    std::vector<std::size_t> path{start};
    path.reserve(n+1);
    while (path.size() < n) {
        if (Clock::now() >= deadline) { timeout(r); return r; }
        std::size_t best = n; double distance = std::numeric_limits<double>::infinity();
        for (std::size_t j = 0; j < n; ++j) if (!visited[j]) {
            ++r.metrics.candidateEvaluations;
            const double d = in.distances[path.back()][j];
            if (d < distance || (d == distance && (best == n || in.cities[j].id < in.cities[best].id))) { best = j; distance = d; }
        }
        path.push_back(best); visited[best] = true;
    }
    path.push_back(start); save_path(in, r, path); return r;
}
}
