#pragma once
#include "traveler/models/tsp.hpp"
namespace proyecto::traveler {
struct Generation { int cityCount = 10; std::uint32_t seed = 42; std::string distribution = "uniform"; double coordinateMin = 0, coordinateMax = 1000; };
TspInstance generate(const Generation& parameters, ExecutionProfile profile = ExecutionProfile::Web);
}
