#pragma once
#include "traveler/models/tsp.hpp"
namespace proyecto::traveler {
void validate_limits(const Limits& limits);
void validate_instance(const TspInstance& instance, ExecutionProfile profile = ExecutionProfile::Web);
bool validate_result(const TspInstance& instance, const TspResult& result);
std::size_t start_index(const TspInstance& instance);
double route_distance(const TspInstance& instance, const std::vector<int>& route);
}
