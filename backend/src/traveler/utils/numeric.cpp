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
OptimalityGap calculate_optimality_gap(double distance, std::optional<double> optimum, std::size_t additions) {
    if (!std::isfinite(distance) || distance < 0 || (optimum && (!std::isfinite(*optimum) || *optimum < 0)))
        return {std::nullopt,GapStatus::InvalidInput,"Costs must be finite and non-negative"};
    if (!optimum) return {std::nullopt,GapStatus::UnknownOptimum,"No consistent completed exact reference"};
    if (close(distance,*optimum,additions)) return {0.0,GapStatus::Equivalent,"Costs equivalent within the relative numerical policy"};
    if (distance < *optimum) return {std::nullopt,GapStatus::Inconsistent,"Valid tour is significantly cheaper than the claimed optimum"};
    if (*optimum == 0) return {std::nullopt,GapStatus::ZeroReference,"Positive distance with zero optimum: percentage undefined"};
    auto value = percent(static_cast<long double>(distance)-*optimum,*optimum);
    if (!value) return {std::nullopt,GapStatus::Unrepresentable,"Percentage cannot be represented as a finite double"};
    return {value,GapStatus::Valid,""};
}
const char* gap_status_name(GapStatus status) {
    switch (status) {
        case GapStatus::Valid: return "valid";
        case GapStatus::Equivalent: return "equivalent";
        case GapStatus::UnknownOptimum: return "unknown_optimum";
        case GapStatus::ZeroReference: return "zero_reference";
        case GapStatus::Inconsistent: return "mathematical_inconsistency";
        case GapStatus::InvalidInput: return "invalid_input";
        case GapStatus::Unrepresentable: return "unrepresentable";
    }
    return "invalid_input";
}
}
