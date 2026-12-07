#include "tsp_service.hpp"
#include "traveler/algorithms/common.hpp"
#include "traveler/algorithms/held_karp.hpp"
#include "traveler/algorithms/brute_force.hpp"
#include "traveler/algorithms/nearest_neighbor.hpp"
#include "traveler/algorithms/two_opt.hpp"
#include "traveler/algorithms/kenny_recursive.hpp"
#include "traveler/utils/validator.hpp"
#include "traveler/utils/resources.hpp"
#include <stdexcept>
namespace proyecto::traveler {
TspResult solve(const TspInstance& in, const std::string& algorithm, const Limits& limits) {
    validate_instance(in,limits.profile); validate_limits(limits);
    using Solver = TspResult (*)(const TspInstance&, const Limits&, Deadline);
    Solver solver = nullptr;
    if (algorithm == "held_karp") solver = held_karp;
    else if (algorithm == "brute_force") solver = brute_force;
    else if (algorithm == "nearest_neighbor") solver = nearest_neighbor;
    else if (algorithm == "two_opt") solver = two_opt; else if (algorithm == "kenny_recursive") solver = kenny_recursive;
    else throw std::invalid_argument("Unknown algorithm");
    TspResult preflight; preflight.algorithm = algorithm;
    preflight.memoryBudgetBytes = limits.memoryBudgetBytes; preflight.totalMemoryBudgetBytes = limits.totalMemoryBudgetBytes;
    preflight.inputMatrixMemoryBytes = estimate_resources(in.cities.size(),"nearest_neighbor").matrixBytes;
    if ((algorithm == "held_karp" && in.cities.size() > static_cast<std::size_t>(limits.heldKarpCities)) ||
        (algorithm == "brute_force" && in.cities.size() > static_cast<std::size_t>(limits.bruteForceCities))) {
        skip(preflight,"city_limit","Algorithm city limit exceeded"); return preflight;
    }
    const auto estimate = estimate_resources(in.cities.size(),algorithm);
    preflight.estimatedAuxiliaryMemoryBytes = estimate.auxiliaryBytes; preflight.estimatedTotalMemoryBytes = estimate.totalBytes;
    if (const std::string reason = memory_limit_reason(estimate,limits); !reason.empty()) {
        skip(preflight,reason,"Estimated memory exceeds configured "+reason); return preflight;
    }
    const auto begin = Clock::now();
    const auto deadline = begin+std::chrono::duration_cast<Clock::duration>(std::chrono::duration<double, std::milli>(limits.timeBudgetMs));
    auto r = solver(in, limits, deadline);
    r.started = r.status != "skipped";
    r.inputMatrixMemoryBytes = preflight.inputMatrixMemoryBytes;
    r.estimatedAuxiliaryMemoryBytes = preflight.estimatedAuxiliaryMemoryBytes;
    r.estimatedTotalMemoryBytes = preflight.estimatedTotalMemoryBytes;
    r.memoryBudgetBytes = limits.memoryBudgetBytes; r.totalMemoryBudgetBytes = limits.totalMemoryBudgetBytes;
    r.executionTimeMs = milliseconds(begin, Clock::now());
    if (r.status == "completed" && Clock::now() >= deadline) timeout(r);
    r.isValid = validate_result(in, r);
    if (r.completed && !r.isValid) { r.status = "error"; r.completed = false; r.isOptimal = false; r.termination = "numerical_error"; r.reasonCode = "invalid_route"; r.reason = "Independent route validation failed"; }
    return r;
}
}
