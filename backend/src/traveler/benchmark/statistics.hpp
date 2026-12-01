#pragma once
#include <optional>
#include <vector>
namespace proyecto::traveler::benchmark {
struct Statistics { std::size_t count = 0; std::optional<double> min,max,mean,median,stddev,p95; };
Statistics statistics(std::vector<double> values);
}
