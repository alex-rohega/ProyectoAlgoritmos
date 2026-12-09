#include "distance_matrix.hpp"
#include <cmath>
namespace proyecto::traveler {
void build_distances(TspInstance& in) {
    const auto n = in.cities.size();
    in.distances.assign(n, std::vector<double>(n));
    for (std::size_t i = 0; i < n; ++i) for (std::size_t j = i+1; j < n; ++j)
        in.distances[i][j] = in.distances[j][i] = std::hypot(in.cities[i].x-in.cities[j].x, in.cities[i].y-in.cities[j].y);
}
}
