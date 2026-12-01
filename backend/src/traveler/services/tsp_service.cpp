#include "tsp_service.hpp"
#include "traveler/algorithms/common.hpp"
#include "traveler/algorithms/held_karp.hpp"
#include "traveler/algorithms/brute_force.hpp"
#include "traveler/algorithms/nearest_neighbor.hpp"
#include "traveler/algorithms/two_opt.hpp"
#include "traveler/utils/validator.hpp"
#include "traveler/utils/resources.hpp"
#include <stdexcept>
namespace proyecto::traveler {
TspResult solve(const TspInstance& in, const std::string& algorithm, const Limits& limits) {
    validate_instance(in,limits.profile); validate_limits(limits);
    if (estimate_resources(in.cities.size(),"nearest_neighbor").matrixBytes > limits.memoryBudgetBytes) {
        TspResult r; r.algorithm = algorithm; r.status = "skipped"; r.completed = false;
        r.reason = "Input matrix exceeds memory budget"; return r;
    }
    using Solver = TspResult (*)(const TspInstance&, const Limits&, Deadline);
    Solver solver = nullptr;
    if (algorithm == "held_karp") solver = held_karp;
    else if (algorithm == "brute_force") solver = brute_force;
    else if (algorithm == "nearest_neighbor") solver = nearest_neighbor;
    else if (algorithm == "two_opt") solver = two_opt;
    else throw std::invalid_argument("Unknown algorithm");
    const auto begin = Clock::now();
    const auto deadline = begin+std::chrono::duration_cast<Clock::duration>(std::chrono::duration<double, std::milli>(limits.timeBudgetMs));
    auto r = solver(in, limits, deadline);
    r.executionTimeMs = milliseconds(begin, Clock::now());
    if (r.status == "completed" && Clock::now() >= deadline) timeout(r);
    r.isValid = validate_result(in, r);
    if (r.completed && !r.isValid) { r.status = "error"; r.completed = false; r.isOptimal = false; r.reason = "Independent route validation failed"; }
    return r;
}
}
