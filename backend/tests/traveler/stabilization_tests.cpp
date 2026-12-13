#include "traveler/utils/numeric.hpp"
#include "traveler/utils/resources.hpp"
#include "traveler/services/tsp_service.hpp"
#include "traveler/services/json_api.hpp"
#include "traveler/benchmark/benchmark_config.hpp"
#include "traveler/benchmark/benchmark_runner.hpp"
#include "traveler/benchmark/csv_exporter.hpp"
#include "traveler/benchmark/experiment_generator.hpp"
#include <algorithm>
#include <cmath>
#include <fstream>
#include <functional>
#include <iostream>
#include <limits>
#include <map>
#include <set>
#include <sstream>
#include <unordered_map>
using namespace proyecto::traveler;
using namespace proyecto::traveler::benchmark;
namespace {
std::size_t checks = 0;
void check(bool ok, const std::string& reason) { ++checks; if (!ok) throw std::runtime_error(reason); }
Json read(const std::filesystem::path& path) { std::ifstream stream(path); if (!stream) throw std::runtime_error("Missing "+path.string()); Json j; stream >> j; return j; }
void rejects(const std::function<void()>& action) { bool threw = false; try { action(); } catch (const std::exception&) { threw = true; } check(threw,"Expected controlled rejection"); }
void unit_tests() {
    using numeric::GapStatus;
    struct Case { double found; std::optional<double> optimum; GapStatus status; std::optional<double> value; };
    const auto nan = std::numeric_limits<double>::quiet_NaN(), inf = std::numeric_limits<double>::infinity();
    for (const auto& c : std::vector<Case>{{100,100,GapStatus::Equivalent,0},{110,100,GapStatus::Valid,10},{150,100,GapStatus::Valid,50},
        {0,0,GapStatus::Equivalent,0},{10,0,GapStatus::ZeroReference,std::nullopt},{90,100,GapStatus::Inconsistent,std::nullopt},
        {99.99999999999999,100,GapStatus::Equivalent,0},{1.1e-15,1e-15,GapStatus::Valid,10},{0,std::nullopt,GapStatus::UnknownOptimum,std::nullopt},
        {-1,100,GapStatus::InvalidInput,std::nullopt},{1,-1,GapStatus::InvalidInput,std::nullopt},{nan,1,GapStatus::InvalidInput,std::nullopt},
        {1,nan,GapStatus::InvalidInput,std::nullopt},{inf,1,GapStatus::InvalidInput,std::nullopt},{1,inf,GapStatus::InvalidInput,std::nullopt},
        {1e-300,0,GapStatus::ZeroReference,std::nullopt},{1e12,1e-300,GapStatus::Unrepresentable,std::nullopt}}) {
        const auto gap = numeric::calculate_optimality_gap(c.found,c.optimum);
        check(gap.status == c.status,"Gap status mismatch"); check(gap.value.has_value() == c.value.has_value(),"Missing gap value");
        if (c.value) check(gap.value && numeric::close(*gap.value,*c.value,4),"Gap percentage mismatch");
    }
    for (double scale : {1e-300,1e-15,1e-12,1e-9,1.0,1e6}) {
        check(numeric::calculate_optimality_gap(std::nextafter(scale,0.0),scale,20).value == 0,"Negative rounding gap not normalized");
        check(numeric::calculate_optimality_gap(.9*scale,scale).status == GapStatus::Inconsistent,"Significant lower cost hidden");
        auto gap = numeric::calculate_optimality_gap(1.1*scale,scale); check(gap.value && numeric::close(*gap.value,10,20),"Gap scale sensitivity");
    }
    rejects([] { checked_size_add(std::numeric_limits<std::size_t>::max(),1); });
    rejects([] { checked_size_multiply(std::numeric_limits<std::size_t>::max(),2); });
    rejects([] { estimate_resources(23,"held_karp"); });
    check(estimate_resources(22,"held_karp").states == (std::size_t{1}<<21)*21,"HK safe state estimate");
    auto in = experiment_instance(5,42,{"equal",1},ExecutionProfile::Web);
    const auto e = estimate_resources(5,"held_karp");
    check(e.totalBytes == e.matrixBytes+e.auxiliaryBytes,"Matrix double-counted or missing");
    Limits limits; limits.memoryBudgetBytes = std::max(e.matrixBytes,e.auxiliaryBytes);
    check(solve(in,"held_karp",limits).completed,"Legacy per-component semantics changed");
    limits.totalMemoryBudgetBytes = e.totalBytes-1;
    auto skipped = solve(in,"held_karp",limits);
    check(skipped.status == "skipped" && skipped.termination == "not_started" && skipped.reasonCode == "total_memory_limit","Combined cap not enforced");
    check(!skipped.started && !skipped.isOptimal && skipped.metrics.statesEvaluated == 0,"Rejected DP search was started");
    limits.totalMemoryBudgetBytes = e.totalBytes; auto exactFit = solve(in,"held_karp",limits);
    check(exactFit.completed && exactFit.started && exactFit.isValid,"Exact combined budget boundary rejected");
    check(exactFit.estimatedTotalMemoryBytes == e.totalBytes && exactFit.inputMatrixMemoryBytes == e.matrixBytes,"Result memory fields mismatch");
    limits.totalMemoryBudgetBytes.reset(); limits.memoryBudgetBytes = e.matrixBytes-1;
    check(solve(in,"held_karp",limits).reasonCode == "matrix_memory_limit","Matrix budget unchecked");
    limits.memoryBudgetBytes = e.auxiliaryBytes-1;
    check(solve(in,"held_karp",limits).reasonCode == "auxiliary_memory_limit","Auxiliary budget unchecked");
    auto large = experiment_instance(19,42,{"equal",1},ExecutionProfile::Web);
    skipped = solve(large,"held_karp"); check(skipped.termination == "not_started" && skipped.reasonCode == "city_limit" && !skipped.started,"City-limit state mismatch");
    auto webLimits = Limits{}; webLimits.totalMemoryBudgetBytes = 65*1024*1024; rejects([&]{solve(in,"held_karp",webLimits);});
    auto experimental = Limits::experimental(); experimental.totalMemoryBudgetBytes = 512u*1024*1024;
    check(solve(in,"held_karp",experimental).completed,"Experimental total budget rejected");
    auto timedInstance = experiment_instance(18,42,{"equal",1},ExecutionProfile::Web);
    Limits timedLimits; timedLimits.timeBudgetMs = 1;
    const auto partial = solve(timedInstance,"held_karp",timedLimits);
    check(partial.status == "timeout" && partial.termination == "time_limit" && !partial.isOptimal && partial.started,"Interrupted exact search claimed completion");
    check(!partial.isValid && partial.route.empty(),"Interrupted DP invented a complete route");
    const auto apiEstimate = estimate_resources(5,"two_opt");
    Json request = {{"algorithm","two_opt"},{"inputMode","matrix"},{"startCityId",in.startCityId},{"distances",in.distances},{"cities",Json::array()}};
    for (const auto& c : in.cities) request["cities"].push_back({{"id",c.id}});
    request["limits"] = {{"totalMemoryBudgetBytes",apiEstimate.totalBytes-1}};
    auto apiSkip = process_request("solve",request);
    check(apiSkip["status"] == "skipped" && apiSkip["termination"] == "not_started" && apiSkip["executionTimeMs"].is_null(),"REST fabricated skipped resolution time");
    request["limits"] = {{"totalMemoryBudgetBytes",apiEstimate.totalBytes}};
    check(process_request("solve",request)["isValid"] == true,"REST exact budget boundary");
    request["limits"] = {{"totalMemoryBudgetBytes",512*1024*1024}}; rejects([&]{process_request("solve",request);});
    request.erase("limits"); request["algorithms"] = {"two_opt","kenny_recursive"};
    const auto comparison = process_request("compare",request);
    for (const auto& row : comparison["results"])
        check(row["errorPercent"].is_null() && row["errorPercentStatus"] == "unknown_optimum","REST and numerical gap policy diverged");
    auto config = parse_config({"--total-memory-mib","1","--sizes","5","--repetitions","1","--warmup","0"});
    check(config.limits.totalMemoryBudgetBytes == 1024*1024,"CLI combined budget parsing");
    rejects([]{parse_config({"--execution-profile","web","--total-memory-mib","65"});});
    rejects([]{parse_config({"--total-memory-mib","0"});});

    // Export fixtures deliberately corrupt observations to test withdrawal;
    // these are unit-test data under /tmp, never published as real benchmarks.
    const auto root = std::filesystem::temp_directory_path()/"traveler-stabilization-tests";
    const auto actual = solve(in,"held_karp");
    auto fixture = [&](const std::string& algorithm, double distance, bool isOptimal) {
        Json row; for (const auto& column : raw_columns()) row[column] = nullptr;
        row.update({{"experiment_id","test_fixture_only"},{"instance_id","instance_1"},{"algorithm",algorithm},{"city_count",5},{"distribution","equal"},{"scale",1},{"seed",42},
            {"start_city_id",in.startCityId},{"repetition",0},{"execution_time_ms",actual.executionTimeMs},{"total_distance",distance},{"route",actual.route},
            {"is_valid",true},{"is_optimal",isOptimal},{"status","completed"},{"termination","finished"},{"reason","deliberate regression fixture"}}); return row;
    };
    for (const auto& mode : {"equivalent","exact_conflict","heuristic_conflict","unknown","states"}) {
        Exporter out(root); Json cities = Json::array(); for (const auto& city : in.cities) cities.push_back({{"id",city.id},{"name",city.name}});
        out.instance({{"instance_id","instance_1"},{"cities",cities},{"distances",in.distances},{"start_city_id",in.startCityId}});
        if (std::string(mode) != "unknown") out.sample(fixture("held_karp",actual.totalDistance,true));
        auto observation = fixture(std::string(mode) == "exact_conflict" ? "held_karp" : "kenny_recursive",
            std::string(mode) == "equivalent" ? std::nextafter(actual.totalDistance,0.0) : std::string(mode) == "exact_conflict" ? actual.totalDistance+1 : std::string(mode) == "heuristic_conflict" ? actual.totalDistance-1 : actual.totalDistance,
            std::string(mode) == "exact_conflict");
        out.sample(observation);
        if (std::string(mode) == "states") {
            auto omitted = fixture("held_karp",actual.totalDistance,false); omitted.update({{"city_count",6},{"status","skipped"},{"is_valid",false},{"route",Json::array()},{"termination","finished"}}); out.sample(omitted);
            auto timed = omitted; timed.update({{"algorithm","kenny_recursive"},{"status","timeout"},{"termination","time_limit"}}); out.sample(timed);
        }
        out.finalize({{"test_fixture",true}},Json::object()); const auto package = read(out.directory/"results.json");
        if (std::string(mode) == "equivalent") check(package["results"][1]["optimality_gap_percent"] == 0,"CSV/JSON rounding normalization missing");
        else if (std::string(mode) == "exact_conflict" || std::string(mode) == "heuristic_conflict") {
            for (const auto& row : package["results"]) check(row["experimental_inconsistency"] == true && row["quality_valid"] == false && row["optimal_distance"].is_null() && row["optimality_gap_percent"].is_null(),"Inconsistent quality retained");
            for (const auto& summary : package["summary"]) check(summary["distance_mean"].is_null() && summary["optimality_gap_mean_percent"].is_null() && summary["proven_optimal_rate"] == 0,"Inconsistent quality entered statistics");
            check(read(out.directory/"inconsistency_instance_1.json")["evidence"].size() >= 1,"Evidence not retained");
            check(package["results"][1]["total_distance"] == observation["total_distance"] && package["results"][1]["route"] == observation["route"],"Original observation altered");
        } else if (std::string(mode) == "unknown") check(package["results"][0]["optimality_gap_percent"].is_null(),"Unknown optimum replaced by zero");
        else {
            check(package["results"][2]["termination"] == "not_started" && package["results"][2]["execution_time_ms"].is_null(),"Exporter skipped state inconsistent");
            for (const auto& summary : package["summary"]) if (summary["city_count"] == 6) check(summary["time_mean_ms"].is_null() && summary["sample_count"] == 0,"Non-completed execution timed as completion");
        }
    }
    std::cout << checks << " stabilization checks passed\n";
}

// Independent CSV reader and reconstruction audit: do not call the exporter,
// route validator, solver or statistics implementation being audited.
std::vector<std::vector<std::string>> read_csv(const std::filesystem::path& path) {
    std::ifstream stream(path,std::ios::binary); if (!stream) throw std::runtime_error("Missing CSV");
    std::vector<std::vector<std::string>> rows; std::vector<std::string> row; std::string cell; bool quoted = false; char c;
    while (stream.get(c)) {
        if (quoted) { if (c == '"') { if (stream.peek() == '"') { stream.get(c); cell += '"'; } else quoted = false; } else cell += c; }
        else if (c == '"') quoted = true;
        else if (c == ',') { row.push_back(cell); cell.clear(); }
        else if (c == '\n') { row.push_back(cell); rows.push_back(row); row.clear(); cell.clear(); }
        else if (c != '\r') cell += c;
    }
    check(!quoted,"CSV quote mismatch"); if (!cell.empty() || !row.empty()) { row.push_back(cell); rows.push_back(row); } return rows;
}
void compare_csv(const std::filesystem::path& path, const Json& rows) {
    const auto csv = read_csv(path); check(csv.size() == rows.size()+1,"CSV/JSON row count mismatch");
    for (std::size_t i = 0; i < rows.size(); ++i) {
        check(csv[i+1].size() == csv[0].size(),"CSV field count mismatch");
        for (std::size_t j = 0; j < csv[0].size(); ++j) {
            const auto& value = rows[i].at(csv[0][j]); const auto& cell = csv[i+1][j];
            if (value.is_null()) check(cell.empty(),"Missing JSON/CSV value mismatch");
            else if (value.is_string()) check(cell == value.get<std::string>(),"CSV string mismatch");
            else if (value.is_number()) check(numeric::close(std::stold(cell),value.get<long double>(),4),"CSV numeric mismatch");
            else check(Json::parse(cell) == value,"CSV structured/boolean value mismatch");
        }
    }
}
Json verify(const std::vector<std::filesystem::path>& directories) {
    std::size_t valid = 0, invalid = 0, unavailable = 0, count = 0, instanceCount = 0, negativeGaps = 0, inconsistencies = 0, exactPairs = 0;
    std::set<std::string> matrices;
    for (const auto& dir : directories) {
        const auto package = read(dir/"results.json"); const auto instances = read(dir/"instances.json"); const auto& rows = package.at("results");
        compare_csv(dir/"raw_results.csv",rows); compare_csv(dir/"summary_results.csv",package.at("summary"));
        std::map<std::string,Json> byId; std::map<std::string,std::vector<double>> exacts;
        for (const auto& instance : instances) { ++instanceCount; byId[instance.at("instance_id").get<std::string>()] = instance; if (instance.value("generated",false)) matrices.insert(instance.at("distances").dump()); }
        for (const auto& row : rows) {
            ++count; const auto status = row.at("status").get<std::string>();
            if (status == "skipped") check(row["termination"] == "not_started" && row["execution_time_ms"].is_null() && row["is_optimal"] == false,"Invalid skipped lifecycle");
            if (status == "timeout") check(row["termination"] == "time_limit" && row["is_optimal"] == false,"Invalid timeout lifecycle");
            if (row.value("experimental_inconsistency",false)) ++inconsistencies;
            if (!row["optimality_gap_percent"].is_null() && row["optimality_gap_percent"].get<double>() < 0) ++negativeGaps;
            if (row["estimated_total_memory_bytes"].is_number()) {
                const auto total = row["estimated_total_memory_bytes"].get<std::uint64_t>();
                check(total == row["input_matrix_memory_bytes"].get<std::uint64_t>()+row["estimated_auxiliary_memory_bytes"].get<std::uint64_t>(),"Memory matrix counted incorrectly");
                if (row.value("started",false) && row["total_memory_budget_bytes"].is_number()) check(total <= row["total_memory_budget_bytes"].get<std::uint64_t>(),"Combined budget exceeded");
            }
            if (row["is_valid"] != true) { ++unavailable; continue; }
            const auto& instance = byId.at(row.at("instance_id").get<std::string>()); const auto& cities = instance.at("cities"); const auto& matrix = instance.at("distances");
            const auto route = row.at("route").get<std::vector<int>>(); std::unordered_map<int,std::size_t> indices;
            for (std::size_t i = 0; i < cities.size(); ++i) indices.emplace(cities[i].at("id").get<int>(),i);
            bool ok = route.size() == cities.size()+1 && !route.empty() && route.front() == instance.at("start_city_id").get<int>() && route.back() == route.front();
            std::set<int> visited; long double sum = 0;
            for (std::size_t i = 0; i+1 < route.size() && ok; ++i) {
                ok = indices.count(route[i]) && indices.count(route[i+1]) && visited.insert(route[i]).second;
                if (ok) sum += matrix.at(indices.at(route[i])).at(indices.at(route[i+1])).get<double>();
            }
            ok = ok && visited.size() == cities.size() && numeric::close(sum,row.at("total_distance").get<double>(),cities.size());
            if (ok) ++valid; else ++invalid;
            check(ok,"Claimed-valid tour failed independent reconstruction");
            if (row["algorithm"] == "two_opt") check(row.at("total_distance").get<double>() <= row.at("initial_distance").get<double>(),"2-Opt worsened initial tour");
            if (row["is_optimal"] == true && status == "completed") exacts[row.at("instance_id").get<std::string>()].push_back(row["total_distance"].get<double>());
        }
        for (const auto& pair : exacts) { if (pair.second.size() > 1) ++exactPairs; for (double d : pair.second) check(numeric::close(d,pair.second.front(),byId.at(pair.first).at("cities").size()),"Exact results inconsistent"); }
        for (const auto& summary : package.at("summary")) {
            std::vector<double> times; std::size_t matched = 0;
            for (const auto& row : rows) if (row["algorithm"] == summary["algorithm"] && row["city_count"] == summary["city_count"] && row["distribution"] == summary["distribution"] && row["scale"] == summary["scale"]) {
                ++matched; if (row["status"] == "completed" && row["is_valid"] == true) times.push_back(row["execution_time_ms"].get<double>());
            }
            check(summary["executions"] == matched && summary["sample_count"] == times.size(),"Statistics included missing or incomplete samples");
            if (times.empty()) check(summary["time_mean_ms"].is_null(),"Missing time replaced by zero");
            else {
                long double sum = 0; for (double t : times) sum += t; std::sort(times.begin(),times.end());
                const long double median = times.size()%2 ? times[times.size()/2] : (static_cast<long double>(times[times.size()/2-1])+times[times.size()/2])/2;
                check(numeric::close(sum/times.size(),summary["time_mean_ms"].get<double>(),times.size()),"Mean cannot be reproduced");
                check(numeric::close(median,summary["time_median_ms"].get<double>(),times.size()),"Median cannot be reproduced");
            }
        }
    }
    check(negativeGaps == 0,"Negative valid optimality gaps persisted");
    return {{"executions",count},{"instances_registered",instanceCount},{"distinct_stored_matrices",matrices.size()},{"valid_routes",valid},{"invalid_routes",invalid},{"unavailable_routes",unavailable},
        {"negative_valid_gaps",negativeGaps},{"inconsistent_results",inconsistencies},{"instances_with_exact_observations",exactPairs},{"checks",checks}};
}
}
int main(int argc, char** argv) {
    try {
        if (argc >= 3 && std::string(argv[1]) == "--verify") {
            std::vector<std::filesystem::path> directories; std::optional<std::filesystem::path> report;
            for (int i = 2; i < argc; ++i) { if (std::string(argv[i]) == "--report") { if (++i >= argc) throw std::invalid_argument("Missing report path"); report = argv[i]; } else directories.emplace_back(argv[i]); }
            const auto result = verify(directories); if (report) { std::ofstream out(*report); out << result.dump(2); } std::cout << result.dump(2) << '\n';
        } else unit_tests();
        return 0;
    } catch (const std::exception& e) { std::cerr << "FAILED: " << e.what() << '\n'; return 1; }
}
