#pragma once
#include "traveler/models/tsp.hpp"
namespace proyecto::traveler {
struct ResourceEstimate {
    std::size_t subsets = 0, states = 0, dpBytes = 0, predecessorBytes = 0, auxiliaryBytes = 0, matrixBytes = 0, totalBytes = 0;
};
std::size_t checked_size_add(std::size_t a, std::size_t b);
std::size_t checked_size_multiply(std::size_t a, std::size_t b);
const char* memory_limit_reason(const ResourceEstimate& estimate, const Limits& limits);
std::size_t maximum_cities(ExecutionProfile profile);
ResourceEstimate estimate_resources(std::size_t n, const std::string& algorithm);
}
