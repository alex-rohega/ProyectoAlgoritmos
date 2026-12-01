#pragma once
#include "traveler/models/tsp.hpp"
namespace proyecto::traveler::benchmark {
struct Scenario { std::string name; double scale = 1; };
std::vector<Scenario> scenarios(const std::vector<std::string>& distributions);
TspInstance experiment_instance(int n, std::uint32_t seed, const Scenario& scenario, ExecutionProfile profile, int startIndex = 0);
}
