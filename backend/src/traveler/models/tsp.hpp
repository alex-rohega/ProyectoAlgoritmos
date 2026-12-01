#pragma once
#include <chrono>
#include <cstdint>
#include <string>
#include <vector>

namespace proyecto::traveler {
struct City { int id; std::string name; double x = 0, y = 0; };
struct TspInstance {
    std::vector<City> cities;
    std::vector<std::vector<double>> distances;
    int startCityId = 0;
};
enum class ExecutionProfile { Web, Experimental };
struct Limits {
    int heldKarpCities = 18, bruteForceCities = 11, maxPasses = 100;
    double timeBudgetMs = 5000;
    std::size_t memoryBudgetBytes = 64 * 1024 * 1024;
    ExecutionProfile profile = ExecutionProfile::Web;
    static Limits experimental() {
        Limits l; l.profile = ExecutionProfile::Experimental; l.heldKarpCities = 22;
        l.bruteForceCities = 13; l.timeBudgetMs = 30000; l.memoryBudgetBytes = 512 * 1024 * 1024; return l;
    }
};
struct Metrics {
    std::uint64_t statesEvaluated = 0, permutationsEvaluated = 0, candidateEvaluations = 0;
    std::uint64_t passes = 0, swapsEvaluated = 0, swapsAccepted = 0;
    double initialDistance = 0, initialTimeMs = 0, optimizationTimeMs = 0;
    std::uint64_t transitionsEvaluated = 0, theoreticalPermutations = 0, numericalRestorations = 0;
    std::size_t subsets = 0, dpBytes = 0, predecessorBytes = 0;
    double improvementAbsolute = 0;
};
struct TspResult {
    std::string algorithm, status = "completed", reason, termination = "finished";
    std::vector<int> route;
    double totalDistance = 0, executionTimeMs = 0;
    bool isOptimal = false, completed = true, isValid = false;
    Metrics metrics;
};
using Clock = std::chrono::steady_clock;
using Deadline = Clock::time_point;
inline double milliseconds(Clock::time_point from, Clock::time_point to) {
    return std::chrono::duration<double, std::milli>(to - from).count();
}
}
