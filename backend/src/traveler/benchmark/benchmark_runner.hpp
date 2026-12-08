#pragma once
#include "benchmark_config.hpp"
#include <nlohmann/json.hpp>
namespace proyecto::traveler::benchmark {
nlohmann::json run(const Config& config);
}
