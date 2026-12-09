#pragma once
#include "traveler/models/tsp.hpp"
namespace proyecto::traveler {
TspResult solve(const TspInstance&, const std::string& algorithm, const Limits& = {});
}
