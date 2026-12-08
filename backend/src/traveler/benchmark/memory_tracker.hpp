#pragma once
#include "traveler/models/tsp.hpp"
#include <optional>
namespace proyecto::traveler::benchmark {
std::optional<std::uint64_t> isolated_peak_memory(const TspInstance&, const std::string&, const Limits&);
}
