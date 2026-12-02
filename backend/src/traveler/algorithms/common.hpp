#pragma once
#include "traveler/models/tsp.hpp"
#include "traveler/utils/validator.hpp"
#include <algorithm>
#include <numeric>
namespace proyecto::traveler {
inline void timeout(TspResult& r) { r.status = "timeout"; r.completed = false; r.isOptimal = false; r.reason = "Time budget exhausted"; r.reasonCode = "time_limit"; r.termination = "time_limit"; }
inline void skip(TspResult& r, const std::string& code, const std::string& message) {
    r.status = "skipped"; r.completed = false; r.started = false; r.isOptimal = false;
    r.termination = "not_started"; r.reasonCode = code; r.reason = message;
}
inline std::vector<std::size_t> other_indices(const TspInstance& in) {
    std::vector<std::size_t> out;
    out.reserve(in.cities.size()-1);
    const auto s = start_index(in);
    for (std::size_t i = 0; i < in.cities.size(); ++i) if (i != s) out.push_back(i);
    return out;
}
inline double index_distance(const TspInstance& in, const std::vector<std::size_t>& path) {
    long double d = 0;
    for (std::size_t i = 1; i < path.size(); ++i) d += in.distances[path[i-1]][path[i]];
    return static_cast<double>(d);
}
inline void save_path(const TspInstance& in, TspResult& r, const std::vector<std::size_t>& path) {
    r.route.clear(); r.route.reserve(path.size()); for (auto i : path) r.route.push_back(in.cities[i].id);
    r.totalDistance = index_distance(in, path);
}
}
