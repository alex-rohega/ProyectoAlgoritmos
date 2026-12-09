#include "statistics.hpp"
#include <algorithm>
#include <cmath>
#include <stdexcept>
namespace proyecto::traveler::benchmark {
Statistics statistics(std::vector<double> values) {
    Statistics s; s.count = values.size(); if (values.empty()) return s;
    long double sum = 0; for (double x : values) { if (!std::isfinite(x)) throw std::invalid_argument("Non-finite sample"); sum += x; }
    std::sort(values.begin(),values.end()); s.min = values.front(); s.max = values.back(); s.mean = static_cast<double>(sum/values.size());
    const auto n = values.size(); s.median = n%2 ? values[n/2] : static_cast<double>((static_cast<long double>(values[n/2-1])+values[n/2])/2);
    long double squares = 0; for (double x : values) { const long double delta = x-*s.mean; squares += delta*delta; }
    if (n > 1) s.stddev = static_cast<double>(std::sqrt(squares/(n-1))); // Sample SD, undefined for one observation.
    s.p95 = values[static_cast<std::size_t>(std::ceil(0.95*n))-1]; // Nearest rank.
    return s;
}
}
