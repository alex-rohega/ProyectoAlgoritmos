#include "validator.hpp"
#include <algorithm>
#include <cmath>
#include <stdexcept>
#include <unordered_set>
namespace proyecto::traveler {
void validate_limits(const Limits& l) {
    if (l.heldKarpCities < 2 || l.heldKarpCities > 18 || l.bruteForceCities < 2 || l.bruteForceCities > 11 ||
        l.maxPasses < 1 || l.maxPasses > 10000 || !std::isfinite(l.timeBudgetMs) || l.timeBudgetMs <= 0 ||
        l.timeBudgetMs > 5000 || l.memoryBudgetBytes < 1 || l.memoryBudgetBytes > 64 * 1024 * 1024)
        throw std::invalid_argument("Invalid limits (hard caps: 18/11 cities, 5000 ms, 64 MiB, 10000 passes)");
}
std::size_t start_index(const TspInstance& in) {
    for (std::size_t i = 0; i < in.cities.size(); ++i) if (in.cities[i].id == in.startCityId) return i;
    throw std::invalid_argument("Unknown startCityId");
}
void validate_instance(const TspInstance& in) {
    const auto n = in.cities.size();
    if (n < 2 || n > 200) throw std::invalid_argument("cityCount must be between 2 and 200");
    std::unordered_set<int> ids;
    for (const auto& c : in.cities) {
        if (!ids.insert(c.id).second) throw std::invalid_argument("Duplicate city ID");
        if (c.name.size() > 100 || !std::isfinite(c.x) || !std::isfinite(c.y) || std::abs(c.x) > 1e9 || std::abs(c.y) > 1e9)
            throw std::invalid_argument("Invalid city name or coordinates (absolute maximum 1e9)");
    }
    start_index(in);
    if (in.distances.size() != n) throw std::invalid_argument("Matrix dimensions mismatch");
    for (const auto& row : in.distances) if (row.size() != n) throw std::invalid_argument("Matrix must be square");
    for (std::size_t i = 0; i < n; ++i) for (std::size_t j = 0; j < n; ++j) {
        const double d = in.distances[i][j];
        if (!std::isfinite(d) || d < 0 || d > 1e12) throw std::invalid_argument("Distance must be finite and between 0 and 1e12");
        if (i == j && d != 0) throw std::invalid_argument("Diagonal must be zero");
        if (d != in.distances[j][i]) throw std::invalid_argument("Matrix must be symmetric");
    }
}
double route_distance(const TspInstance& in, const std::vector<int>& route) {
    double sum = 0;
    for (std::size_t k = 1; k < route.size(); ++k) {
        auto index = [&](int id) { for (std::size_t i = 0; i < in.cities.size(); ++i) if (in.cities[i].id == id) return i;
            throw std::invalid_argument("Unknown route city"); };
        sum += in.distances[index(route[k-1])][index(route[k])];
    }
    return sum;
}
bool validate_result(const TspInstance& in, const TspResult& r) {
    if (r.route.size() != in.cities.size() + 1 || r.route.front() != in.startCityId || r.route.back() != in.startCityId ||
        !std::isfinite(r.totalDistance) || r.totalDistance < 0) return false;
    std::unordered_set<int> ids(r.route.begin(), r.route.end()-1);
    if (ids.size() != in.cities.size()) return false;
    for (const auto& c : in.cities) if (!ids.count(c.id)) return false;
    const double sum = route_distance(in, r.route);
    return std::abs(sum-r.totalDistance) <= 1e-9 * std::max(1.0, sum);
}
}
