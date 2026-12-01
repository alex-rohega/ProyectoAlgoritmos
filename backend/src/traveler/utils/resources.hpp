#pragma once
#include "traveler/models/tsp.hpp"
namespace proyecto::traveler {
struct ResourceEstimate {
    std::size_t subsets = 0, states = 0, dpBytes = 0, predecessorBytes = 0, auxiliaryBytes = 0, matrixBytes = 0;
};
std::size_t maximum_cities(ExecutionProfile profile);
ResourceEstimate estimate_resources(std::size_t n, const std::string& algorithm);
}
