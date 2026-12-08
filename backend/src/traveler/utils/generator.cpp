#include "generator.hpp"
#include "distance_matrix.hpp"
#include "validator.hpp"
#include "resources.hpp"
#include <algorithm>
#include <cmath>
#include <random>
#include <stdexcept>
namespace proyecto::traveler {
TspInstance generate(const Generation& p, ExecutionProfile profile) {
    if (p.cityCount < 2 || p.cityCount > static_cast<int>(maximum_cities(profile)) || !std::isfinite(p.coordinateMin) || !std::isfinite(p.coordinateMax) ||
        p.coordinateMin >= p.coordinateMax || std::abs(p.coordinateMin) > 1e9 || std::abs(p.coordinateMax) > 1e9)
        throw std::invalid_argument("Invalid generation range or cityCount");
    if (p.distribution != "uniform" && p.distribution != "circular" && p.distribution != "clusters")
        throw std::invalid_argument("Unknown distribution");
    std::mt19937 rng(p.seed);
    // Explicit conversion avoids implementation-dependent standard distribution mappings.
    auto unit = [&]() { return static_cast<double>(rng()) / 4294967296.0; };
    const double span = p.coordinateMax-p.coordinateMin, mid = p.coordinateMin+span/2;
    const double phase = unit()*6.283185307179586;
    double centers[3][2];
    for (auto& center : centers) { center[0] = p.coordinateMin+span*unit(); center[1] = p.coordinateMin+span*unit(); }
    TspInstance in;
    for (int i = 0; i < p.cityCount; ++i) {
        double x, y;
        if (p.distribution == "circular") {
            const double a = phase+6.283185307179586*i/p.cityCount;
            x = mid+span*0.45*std::cos(a); y = mid+span*0.45*std::sin(a);
        } else if (p.distribution == "clusters") {
            x = std::clamp(centers[i%3][0]+span*0.16*(unit()-0.5), p.coordinateMin, p.coordinateMax);
            y = std::clamp(centers[i%3][1]+span*0.16*(unit()-0.5), p.coordinateMin, p.coordinateMax);
        } else { x = p.coordinateMin+span*unit(); y = p.coordinateMin+span*unit(); }
        in.cities.push_back({i, "C"+std::to_string(i), x, y});
    }
    build_distances(in); validate_instance(in,profile); return in;
}
}
