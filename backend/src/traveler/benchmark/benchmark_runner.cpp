#include "benchmark_runner.hpp"
#include "csv_exporter.hpp"
#include "experiment_generator.hpp"
#include "memory_tracker.hpp"
#include "traveler/services/tsp_service.hpp"
#include "traveler/utils/resources.hpp"
#include "traveler/utils/numeric.hpp"
#include "traveler/algorithms/common.hpp"
#include <algorithm>
#include <cmath>
#include <ctime>
#include <fstream>
#include <iostream>
#include <sstream>
#ifdef __linux__
#include <sys/utsname.h>
#include <unistd.h>
#endif
namespace proyecto::traveler::benchmark {
namespace {
Json metadata() {
    Json j = {{"compiler",__VERSION__},{"cplusplus",__cplusplus},{"build_mode",TRAVELER_BUILD_MODE},{"sanitizers",TRAVELER_SANITIZERS},
        {"implementation_version","traveler-phase2.1-1"},{"numeric_policy","8*gamma_(additions+2)*scale; equivalent optimality gaps are zero; significant lower costs invalidate reference"},
        {"estimated_memory_policy","nominal vector payloads and headers; nominal libstdc++ hash nodes/buckets for 2-Opt; excludes allocator metadata, stack bookkeeping, HTTP, JSON and shared input matrix"},
        {"clock_period_numerator",Clock::period::num},{"clock_period_denominator",Clock::period::den},{"cpu_model",nullptr},{"ram_available_bytes",nullptr},
        {"memory_method","optional separate Linux fork + wait4 ru_maxrss; process RSS including inherited baseline, not exclusive auxiliary memory"}};
    const auto now = std::time(nullptr); char date[64]; std::strftime(date,sizeof(date),"%Y-%m-%dT%H:%M:%SZ",std::gmtime(&now)); j["date_utc"] = date;
#ifdef __linux__
    utsname system{}; if (uname(&system) == 0) { j["os"] = std::string(system.sysname)+" "+system.release; j["architecture"] = system.machine; }
    std::ifstream cpu("/proc/cpuinfo"); std::string line;
    while (std::getline(cpu,line)) if (line.find("model name") == 0) { auto colon = line.find(':'); if (colon != std::string::npos) j["cpu_model"] = line.substr(colon+2); break; }
    std::ifstream memory("/proc/meminfo"); while (std::getline(memory,line)) if (line.find("MemAvailable:") == 0) { std::istringstream s(line.substr(13)); std::uint64_t kib; if (s >> kib) j["ram_available_bytes"] = kib*1024; break; }
    // Container limits may be lower than host /proc/meminfo. Record them separately.
    std::ifstream cgroup("/sys/fs/cgroup/memory.max"); if (std::getline(cgroup,line)) j["container_memory_limit"] = line;
#else
    j["os"] = nullptr; j["architecture"] = nullptr;
#endif
    return j;
}
Json configuration(const Config& c) {
    return {{"schema_version",1},{"preset",c.preset},{"execution_profile",c.limits.profile == ExecutionProfile::Web ? "web" : "experimental"},
        {"algorithms",c.algorithms},{"sizes",c.sizes},{"distributions",c.distributions},{"seeds",c.seeds},{"repetitions",c.repetitions},{"warmup",c.warmup},
        {"batch_size",c.batchSize},{"start_index",c.startIndex},{"time_budget_ms",c.limits.timeBudgetMs},{"memory_budget_bytes",c.limits.memoryBudgetBytes},
        {"total_memory_budget_bytes",c.limits.totalMemoryBudgetBytes ? Json(*c.limits.totalMemoryBudgetBytes) : Json(nullptr)},
        {"memory_budget_semantics","existing per-component cap; optional independent combined matrix+auxiliary cap"},
        {"held_karp_limit",c.limits.heldKarpCities},{"brute_force_limit",c.limits.bruteForceCities},{"max_passes",c.limits.maxPasses},
        {"total_budget_ms",c.totalBudgetMs},{"measure_memory",c.measureMemory},{"output",c.output.string()}};
}
Json sample(const Config& c, const Exporter& out, const TspInstance* in, const Scenario& scenario, int n, std::uint32_t seed, int instanceNumber, int repetition, const TspResult& r, int internal, double timeBudget) {
    Json row = {{"experiment_id",out.experimentId},{"instance_id","instance_"+std::to_string(instanceNumber)},{"algorithm",r.algorithm},{"city_count",n},
        {"distribution",scenario.name},{"scale",scenario.scale},{"seed",seed},{"start_city_id",in ? Json(in->startCityId) : Json(nullptr)},{"repetition",repetition},
        {"execution_time_ms",internal > 0 && r.status != "skipped" ? Json(r.executionTimeMs) : Json(nullptr)},{"total_distance",r.isValid ? Json(r.totalDistance) : Json(nullptr)},
        {"route",r.route},{"status",r.status},{"termination",r.termination},{"reason",r.reason},{"reason_code",r.reasonCode},{"started",r.started},{"is_valid",r.isValid},{"is_optimal",r.isOptimal},
        {"time_budget_ms",timeBudget},{"memory_budget_bytes",c.limits.memoryBudgetBytes},{"internal_executions",internal},{"measurement_kind",c.batchSize > 1 ? "grouped_mean_of_core_timers" : "single"},
        {"optimal_distance",nullptr},{"optimality_gap_percent",nullptr},{"peak_process_memory_bytes",nullptr},{"memory_measurement_status","not_requested"}};
    for (const auto& key : raw_columns()) if (!row.contains(key)) row[key] = nullptr;
    row["total_memory_budget_bytes"] = c.limits.totalMemoryBudgetBytes ? Json(*c.limits.totalMemoryBudgetBytes) : Json(nullptr);
    try { const auto e = estimate_resources(static_cast<std::size_t>(n),r.algorithm); row["estimated_auxiliary_memory_bytes"] = e.auxiliaryBytes; row["matrix_memory_bytes"] = e.matrixBytes;
        row["estimated_total_memory_bytes"] = e.totalBytes;
        if (r.algorithm == "held_karp") { row["subsets"] = e.subsets; row["dp_table_bytes"] = e.dpBytes; row["predecessor_table_bytes"] = e.predecessorBytes; }
    } catch (const std::invalid_argument&) { row["matrix_memory_bytes"] = estimate_resources(static_cast<std::size_t>(n),"nearest_neighbor").matrixBytes; }
    row["input_matrix_memory_bytes"] = row["matrix_memory_bytes"];
    if (internal == 0 || r.status == "skipped") return row;
    if (r.algorithm == "held_karp") { row["states_evaluated"] = r.metrics.statesEvaluated; row["transitions_evaluated"] = r.metrics.transitionsEvaluated; }
    if (r.algorithm == "brute_force") {
        row["permutations_evaluated"] = r.metrics.permutationsEvaluated; row["theoretical_permutations"] = r.metrics.theoreticalPermutations;
        if (r.metrics.theoreticalPermutations) row["exploration_percent"] = 100.0*r.metrics.permutationsEvaluated/r.metrics.theoreticalPermutations;
    }
    if (r.algorithm == "kenny_recursive" || r.algorithm == "nearest_neighbor" || r.algorithm == "two_opt") row["candidate_evaluations"] = r.metrics.candidateEvaluations;
    if (r.algorithm == "two_opt") {
        row["passes"] = r.metrics.passes; row["swaps_evaluated"] = r.metrics.swapsEvaluated; row["swaps_accepted"] = r.metrics.swapsAccepted;
        row["numerical_restorations"] = r.metrics.numericalRestorations;
        row["nearest_neighbor_time_ms"] = r.metrics.initialTimeMs; row["optimization_time_ms"] = r.metrics.optimizationTimeMs;
        if (r.isValid) {
            row["initial_distance"] = r.metrics.initialDistance; row["improvement_absolute"] = r.metrics.improvementAbsolute;
            auto p = numeric::percent(static_cast<long double>(r.metrics.initialDistance)-r.totalDistance,r.metrics.initialDistance);
            row["improvement_percent"] = p ? Json(*p) : Json(nullptr);
        }
    }
    return row;
}
}
Json run(const Config& c) {
    validate_config(c); Exporter exporter(c.output); const auto config = configuration(c), environment = metadata();
    exporter.document("configuration.json",config); exporter.document("metadata.json",environment);
    exporter.log("Experiment started; generation, validation, statistics and export excluded from solver timers");
    const auto begin = Clock::now(); int instanceNumber = 0;
    auto remaining = [&] { return c.totalBudgetMs-milliseconds(begin,Clock::now()); };
    for (int n : c.sizes) for (const auto& scenario : scenarios(c.distributions)) for (auto seed : c.seeds) {
        ++instanceNumber; std::optional<TspInstance> instance; std::string preparationFailure, preparationCode = "experiment_budget";
        const auto matrixBytes = estimate_resources(static_cast<std::size_t>(n),"nearest_neighbor").matrixBytes;
        if (remaining() <= 0) preparationFailure = "Total experiment time budget exhausted";
        else if (matrixBytes > c.limits.memoryBudgetBytes) { preparationFailure = "Input matrix exceeds memory budget before allocation"; preparationCode = "matrix_memory_limit"; }
        else if (c.limits.totalMemoryBudgetBytes && matrixBytes > *c.limits.totalMemoryBudgetBytes) { preparationFailure = "Input matrix exceeds total memory budget before allocation"; preparationCode = "total_memory_limit"; }
        else { instance = experiment_instance(n,seed,scenario,c.limits.profile,c.startIndex); }
        Json cityList = Json::array(); if (instance) for (const auto& city : instance->cities) cityList.push_back({{"id",city.id},{"name",city.name},{"x",city.x},{"y",city.y}});
        exporter.instance({{"instance_id","instance_"+std::to_string(instanceNumber)},{"city_count",n},{"distribution",scenario.name},{"scale",scenario.scale},{"seed",seed},
            {"start_city_id",instance ? Json(instance->startCityId) : Json(nullptr)},{"cities",cityList},{"distances",instance ? Json(instance->distances) : Json(nullptr)},
            {"metric",scenario.name == "uniform" || scenario.name == "circular" || scenario.name == "clusters" || scenario.name == "equal" || n < 4},
            {"generated",instance.has_value()},{"reason",preparationFailure}});
        std::cout << "Instance " << instanceNumber << " n=" << n << " " << scenario.name << " scale=" << scenario.scale << " seed=" << seed << '\n';
        for (int repetition = -c.warmup; repetition < c.repetitions; ++repetition) {
            const auto rotation = static_cast<std::size_t>(repetition+c.warmup)%c.algorithms.size();
            for (std::size_t position = 0; position < c.algorithms.size(); ++position) {
                const auto& algorithm = c.algorithms[(position+rotation)%c.algorithms.size()];
                auto limits = c.limits; limits.timeBudgetMs = std::min(limits.timeBudgetMs,std::max(0.000001,remaining()));
                TspResult result; result.algorithm = algorithm; int executions = 0;
                if (!instance || remaining() <= 0) { skip(result,preparationFailure.empty() ? "experiment_budget" : preparationCode,preparationFailure.empty() ? "Total experiment time budget exhausted" : preparationFailure); }
                else {
                    try {
                        long double times = 0;
                        const int batch = repetition < 0 ? 1 : c.batchSize;
                        for (int b = 0; b < batch; ++b) {
                            if (remaining() <= 0) {
                                if (executions == 0) skip(result,"experiment_budget","Total budget exhausted before grouped sample started");
                                else { timeout(result); result.reason = "Total budget exhausted during grouped sample"; }
                                break;
                            }
                            limits.timeBudgetMs = std::min(c.limits.timeBudgetMs,std::max(0.000001,remaining()));
                            result = solve(*instance,algorithm,limits); if (result.started) ++executions; times += result.executionTimeMs;
                            if (!result.completed || !result.isValid) break;
                        }
                        if (executions) result.executionTimeMs = static_cast<double>(times/executions);
                    } catch (const std::invalid_argument& e) { result.status = "error"; result.completed = false; result.isOptimal = false; result.isValid = false; result.termination = "invalid_input"; result.reasonCode = "invalid_input"; result.reason = e.what(); }
                    catch (const std::exception& e) { result.status = "error"; result.completed = false; result.isOptimal = false; result.isValid = false; result.termination = "internal_error"; result.reasonCode = "internal_error"; result.reason = e.what(); }
                }
                if (repetition < 0) { exporter.log("Warmup "+algorithm+" "+result.status); continue; }
                auto row = sample(c,exporter,instance ? &*instance : nullptr,scenario,n,seed,instanceNumber,repetition,result,executions,limits.timeBudgetMs);
                if (c.measureMemory && instance && result.completed && result.isValid && remaining() > 0) {
                    auto memoryLimits = c.limits; memoryLimits.timeBudgetMs = std::min(c.limits.timeBudgetMs,std::max(0.000001,remaining()));
                    auto peak = isolated_peak_memory(*instance,algorithm,memoryLimits);
                    row["peak_process_memory_bytes"] = peak ? Json(*peak) : Json(nullptr);
                    row["memory_measurement_status"] = peak ? "isolated_rerun_process_peak" : "unavailable_or_rerun_incomplete";
                } else if (c.measureMemory) row["memory_measurement_status"] = "not_measured_for_incomplete_or_budget";
                exporter.sample(row);
            }
        }
    }
    auto report = exporter.finalize(config,environment); report["elapsed_ms"] = milliseconds(begin,Clock::now()); exporter.document("completion.json",report);
    exporter.log("Experiment completed "+report.dump()); return report;
}
}
