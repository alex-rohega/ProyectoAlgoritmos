#include "numeric.hpp"
#include <algorithm>
#include <cmath>
#include <limits>
namespace proyecto::traveler::numeric {
long double tolerance(long double scale, std::size_t additions) {
    const long double u = std::numeric_limits<double>::epsilon();
    const long double nu = static_cast<long double>(additions + 2) * u;
    return 8 * (nu / (1 - nu)) * std::abs(scale);
}
bool close(long double a, long double b, std::size_t additions) {
    if (!std::isfinite(a) || !std::isfinite(b)) return false;
    return a == b || std::abs(a-b) <= tolerance(std::max(std::abs(a),std::abs(b)), additions);
}
bool improves(long double oldCost, long double newCost, std::size_t additions) {
    return std::isfinite(oldCost) && std::isfinite(newCost) &&
        oldCost-newCost > tolerance(std::max(std::abs(oldCost),std::abs(newCost)),additions);
}
std::optional<double> percent(long double difference, long double reference) {
    if (!std::isfinite(difference) || !std::isfinite(reference) || reference < 0) return std::nullopt;
    if (reference == 0) return difference == 0 ? std::optional<double>(0) : std::nullopt;
    const long double value = difference/reference*100;
    if (!std::isfinite(value) || std::abs(value) > std::numeric_limits<double>::max()) return std::nullopt;
    return static_cast<double>(value);
}
}
