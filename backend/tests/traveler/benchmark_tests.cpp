#include "traveler/benchmark/benchmark_config.hpp"
#include "traveler/benchmark/benchmark_runner.hpp"
#include "traveler/benchmark/experiment_generator.hpp"
#include "traveler/benchmark/statistics.hpp"
#include "traveler/benchmark/csv_exporter.hpp"
#include "traveler/benchmark/memory_tracker.hpp"
#include "traveler/services/tsp_service.hpp"
#include "traveler/services/json_api.hpp"
#include "traveler/utils/numeric.hpp"
#include "traveler/utils/resources.hpp"
#include "traveler/utils/validator.hpp"
#include <cmath>
#include <fstream>
#include <functional>
#include <iostream>
#include <limits>
#include <sstream>
using namespace proyecto::traveler;
using namespace proyecto::traveler::benchmark;
namespace {
int checks = 0;
void check(bool b, const char* message) { ++checks; if (!b) throw std::runtime_error(message); }
void rejects(const std::function<void()>& fn) { bool rejected = false; try { fn(); } catch (const std::exception&) { rejected = true; } check(rejected,"Expected rejection"); }
Json read(const std::filesystem::path& file) { std::ifstream in(file); Json j; in >> j; return j; }
}
int main() {
    try {
        check(numeric::close(0,0) && !numeric::close(0,1e-100),"Zero comparison floor");
        check(numeric::improves(2e-15L,1e-15L),"Small improvement lost");
        check(!numeric::improves(1,1-std::numeric_limits<double>::epsilon()),"Rounding-only improvement");
        check(!numeric::close(std::numeric_limits<double>::infinity(),1),"Infinity comparison");
        check(numeric::percent(0,0) == 0 && !numeric::percent(1,0),"Zero percentage reference");
        check(!numeric::percent(std::numeric_limits<double>::infinity(),1),"Infinite percentage");
        auto limits = Limits::experimental();
        for (const auto& scenario : {"uniform","circular","clusters","equal","adversarial","two_opt_favorable"}) for (int start : {0,2,4}) {
            auto in = experiment_instance(5,42,{scenario,1},ExecutionProfile::Experimental,start);
            auto hk = solve(in,"held_karp",limits), bf = solve(in,"brute_force",limits), nn = solve(in,"nearest_neighbor",limits), opt = solve(in,"two_opt",limits);
            check(hk.isValid && bf.isValid && nn.isValid && opt.isValid,"Scenario route invalid");
            check(numeric::close(hk.totalDistance,bf.totalDistance,5),"Exact algorithms disagree");
            check(opt.totalDistance <= nn.totalDistance,"2-Opt worsened route");
        }
        auto base = experiment_instance(8,42,{"adversarial",1},ExecutionProfile::Experimental);
        auto optimum = solve(base,"held_karp",limits), greedy = solve(base,"nearest_neighbor",limits), improved = solve(base,"two_opt",limits);
        check(greedy.totalDistance > optimum.totalDistance*2,"Family is not adversarial at n=8");
        check(improved.totalDistance < greedy.totalDistance,"Family does not improve");
        const auto baselineImprovement = numeric::percent(greedy.totalDistance-improved.totalDistance,greedy.totalDistance);
        for (double scale : {1e-15,1e-12,1e-9,1e-6,1.0,1e6}) {
            auto in = experiment_instance(8,42,{"scaled",scale},ExecutionProfile::Experimental);
            auto nn = solve(in,"nearest_neighbor",limits), opt = solve(in,"two_opt",limits), hk = solve(in,"held_karp",limits), bf = solve(in,"brute_force",limits);
            check(opt.isValid && opt.totalDistance < nn.totalDistance,"Scale-dependent 2-Opt failure");
            check(numeric::close(hk.totalDistance,bf.totalDistance,8),"Scaled exact mismatch");
            const auto percent = numeric::percent(nn.totalDistance-opt.totalDistance,nn.totalDistance);
            check(percent && baselineImprovement && numeric::close(*percent,*baselineImprovement,8),"Relative improvement changed with scale");
            auto corrupted = opt; corrupted.totalDistance *= 1.1;
            check(!validate_result(in,corrupted),"Validator accepted relative error at tiny scale");
            auto repeat = experiment_instance(8,42,{"scaled",scale},ExecutionProfile::Experimental);
            check(repeat.distances == in.distances,"Scenario reproduction");
        }
        auto onePass = limits; onePass.maxPasses = 1;
        auto limited = solve(base,"two_opt",onePass);
        check(limited.termination == "iteration_limit" && limited.metrics.swapsAccepted == 1 && limited.isValid,"Pass limit metrics");
        auto equal = experiment_instance(5,42,{"equal",1},ExecutionProfile::Experimental);
        auto local = solve(equal,"two_opt",limits);
        check(local.termination == "local_optimum" && local.metrics.swapsAccepted == 0,"Equal matrix convergence");
        auto guarded = experiment_instance(5,42,{"equal",1},ExecutionProfile::Experimental);
        for (int i = 0; i < 5; ++i) for (int j = 0; j < 5; ++j) guarded.distances[i][j] = i == j ? 0 : (i == 0 || j == 0 ? 1e12 : 2e-15);
        guarded.distances[1][2] = guarded.distances[2][1] = 1e-15;
        guarded.distances[2][3] = guarded.distances[3][2] = 1e-15;
        guarded.distances[3][4] = guarded.distances[4][3] = 1e-13;
        auto restored = solve(guarded,"two_opt",limits), guardedNN = solve(guarded,"nearest_neighbor",limits);
        check(restored.termination == "numerical_guard" && restored.metrics.numericalRestorations == 1,"Numerical guard was silent");
        check(restored.metrics.swapsAccepted == 0 && restored.route == guardedNN.route && restored.totalDistance == guardedNN.totalDistance && restored.isValid,"Numerical guard metrics inconsistent");
        check(estimate_resources(22,"held_karp").auxiliaryBytes < 512u*1024*1024,"HK 22 memory estimate");
        check(estimate_resources(22,"held_karp").states == (std::size_t{1}<<21)*21,"HK state sizing");
        rejects([]{estimate_resources(2000,"held_karp");});
        auto larger = experiment_instance(201,42,{"equal",1},ExecutionProfile::Experimental);
        rejects([&]{validate_instance(larger);});
        check(solve(larger,"nearest_neighbor",limits).isValid,"Experimental >200 cities rejected");
        rejects([&]{solve(larger,"nearest_neighbor");});
        rejects([]{process_request("generate",{{"cityCount",201},{"profile","experimental"}});});
        rejects([]{process_request("solve",{{"profile","experimental"}});});
        rejects([]{process_request("generate",{{"cityCount",201}});});
        auto stats = statistics({1,2,3,4});
        check(stats.mean == 2.5 && stats.median == 2.5 && stats.p95 == 4 && stats.min == 1 && stats.max == 4,"Statistics values");
        check(numeric::close(*stats.stddev,std::sqrt(5.0/3),4),"Sample standard deviation");
        check(!statistics({}).mean && !statistics({1}).stddev,"Missing observations replaced by zero");
        check(csv_cell("a,\"b\"\nc") == "\"a,\"\"b\"\"\nc\"","CSV escaping");
        check(csv_cell(nullptr).empty(),"Missing CSV field is not empty");
        for (const auto& args : std::vector<std::vector<std::string>>{{"--sizes","0"},{"--seeds","-1"},{"--timeout-ms","nan"},{"--profile","bad"},{"--execution-profile","web","--sizes","201"},{"--algorithms","held_karp,held_karp"},{"--batch-size","0"},{"--warmup","-1"},{"--bogus","1"}}) rejects([&]{parse_config(args);});
        auto standard = parse_config({"--profile","standard"}); check(standard.repetitions >= 10 && standard.seeds.size() >= 5,"Standard scientific sample sizes");
        auto config = parse_config({"--sizes","5","--distributions","adversarial","--seeds","42","--repetitions","2","--warmup","0","--batch-size","2"});
        config.output = std::filesystem::temp_directory_path()/"traveler-benchmark-tests";
        const auto result = run(config); auto dir = std::filesystem::path(result.at("directory").get<std::string>());
        auto package = read(dir/"results.json"); check(package["results"].size() == 8 && package["summary"].size() == 4,"Export row count");
        check(read(dir/"instances.json").size() == 1,"Instance array export");
        for (const auto& row : package["results"]) {
            check(row["is_valid"] == true && row["internal_executions"] == 2,"Grouped sample validity");
            check(!row["optimality_gap_percent"].is_null(),"Late exact reference not propagated");
            if (row["algorithm"] != "held_karp") check(row["states_evaluated"].is_null(),"Invented non-applicable metric");
        }
        for (const auto& row : package["summary"]) {
            check(row["executions"] == 2 && row["sample_count"] == 2,"Individual/aggregate count mismatch");
            std::vector<double> samples;
            for (const auto& raw : package["results"]) if (raw["algorithm"] == row["algorithm"]) samples.push_back(raw["execution_time_ms"].get<double>());
            check(numeric::close(*statistics(samples).mean,row["time_mean_ms"].get<double>()),"Individual/aggregate mean mismatch");
        }
        { Exporter inconsistent(config.output);
            inconsistent.instance(read(dir/"instances.json")[0]);
            Json first = package["results"][0]; first["algorithm"] = "held_karp";
            inconsistent.sample(first);
            Json second = first; second["algorithm"] = "brute_force"; second["total_distance"] = first["total_distance"].get<double>()+1;
            inconsistent.sample(second); inconsistent.finalize(Json::object(),Json::object());
            const auto output = read(inconsistent.directory/"results.json");
            check(output["results"][0]["optimal_distance"].is_null() && output["results"][0]["experimental_inconsistency"] == true,"Exact inconsistency used as reference");
            check(output["results"][0]["is_optimal"] == false && std::filesystem::exists(inconsistent.directory/"inconsistency_instance_1.json"),"Inconsistency evidence missing");
        }
        Config onlyHeuristic = config; onlyHeuristic.algorithms = {"nearest_neighbor"}; onlyHeuristic.repetitions = 1; onlyHeuristic.batchSize = 1;
        auto heuristicRun = run(onlyHeuristic); auto heuristicPackage = read(std::filesystem::path(heuristicRun["directory"].get<std::string>())/"results.json");
        check(heuristicPackage["results"][0]["optimal_distance"].is_null() && heuristicPackage["results"][0]["optimality_gap_percent"].is_null(),"Heuristic used as optimum");
        Config timed = onlyHeuristic; timed.limits.timeBudgetMs = 0.000001;
        auto timeoutRun = run(timed); auto timeoutPackage = read(std::filesystem::path(timeoutRun["directory"].get<std::string>())/"results.json");
        check(timeoutPackage["results"][0]["status"] == "timeout" && timeoutPackage["summary"][0]["time_mean_ms"].is_null(),"Timeout used as completion time");
        Config exhausted = onlyHeuristic; exhausted.totalBudgetMs = 0.000001;
        auto skippedRun = run(exhausted); auto skippedPackage = read(std::filesystem::path(skippedRun["directory"].get<std::string>())/"results.json");
        check(skippedPackage["results"][0]["status"] == "skipped","Total budget did not skip work");
        { Exporter incremental(config.output); incremental.instance({{"id",1}}); incremental.instance({{"id",2}});
            check(read(incremental.directory/"instances.json").size() == 2,"Incremental JSON invalid");
            Json row; for (const auto& key : raw_columns()) row[key] = nullptr;
            row.update({{"instance_id","test"},{"algorithm","nearest_neighbor"},{"repetition",0},{"status","skipped"},{"reason","test only"}});
            incremental.sample(row); std::ifstream journal(incremental.directory/"raw_results.jsonl"); std::string line;
            check(static_cast<bool>(std::getline(journal,line)) && Json::parse(line)["status"] == "skipped","Incremental journal not flushed");
        }
        check(isolated_peak_memory(equal,"nearest_neighbor",limits).value_or(0) > 0,"Linux isolated RSS unavailable");
        std::cout << checks << " benchmark/numeric checks passed\n"; return 0;
    } catch (const std::exception& e) { std::cerr << "FAILED: " << e.what() << '\n'; return 1; }
}
