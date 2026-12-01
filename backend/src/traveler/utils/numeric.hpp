#pragma once
#include <cstddef>
#include <optional>
namespace proyecto::traveler::numeric {
// Relative forward-error allowance, with no absolute floor. Inputs are doubles;
// intermediates use long double, including when its precision equals double.
long double tolerance(long double scale, std::size_t additions = 4);
bool close(long double a, long double b, std::size_t additions = 4);
bool improves(long double oldCost, long double newCost, std::size_t additions = 4);
std::optional<double> percent(long double difference, long double reference);
}
