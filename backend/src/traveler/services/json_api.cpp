#include "json_api.hpp"
#include "tsp_service.hpp"
#include "traveler/utils/distance_matrix.hpp"
#include "traveler/utils/generator.hpp"
#include "traveler/utils/validator.hpp"
#include "traveler/utils/numeric.hpp"
#include <cmath>
#include <limits>
#include <set>
#include <stdexcept>
namespace proyecto::traveler {
namespace {
int integer(const Json& j, const char* key, int fallback, int low, int high) {
    if (!j.contains(key)) return fallback;
    const auto& v = j.at(key);
    if (!v.is_number_integer() || (v.is_number_unsigned() && v.get<std::uint64_t>() > static_cast<std::uint64_t>(std::numeric_limits<int>::max())))
        throw std::invalid_argument(std::string(key)+" must be an integer in range");
    const auto n = v.get<std::int64_t>();
    if (n < low || n > high) throw std::invalid_argument(std::string(key)+" out of range");
    return static_cast<int>(n);
}
double number(const Json& j, const char* key, double fallback) {
    if (!j.contains(key)) return fallback;
    if (!j.at(key).is_number()) throw std::invalid_argument(std::string(key)+" must be numeric");
    const double v = j.at(key).get<double>();
    if (!std::isfinite(v)) throw std::invalid_argument("Non-finite number");
    return v;
}
Limits parse_limits(const Json& j) {
    Limits l;
    if (j.contains("profile") && j.at("profile") != "web") throw std::invalid_argument("Experimental profile is CLI-only");
    if (j.contains("limits")) {
        const auto& p = j.at("limits"); if (!p.is_object()) throw std::invalid_argument("limits must be an object");
        if (p.contains("profile") && p.at("profile") != "web") throw std::invalid_argument("Experimental profile is CLI-only");
        l.heldKarpCities = integer(p,"heldKarpCities",18,2,18);
        l.bruteForceCities = integer(p,"bruteForceCities",11,2,11);
        l.maxPasses = integer(p,"maxPasses",100,1,10000);
        l.timeBudgetMs = number(p,"timeBudgetMs",5000);
        l.memoryBudgetBytes = static_cast<std::size_t>(integer(p,"memoryBudgetBytes",64*1024*1024,1,64*1024*1024));
        if (p.contains("totalMemoryBudgetBytes")) l.totalMemoryBudgetBytes = static_cast<std::size_t>(integer(p,"totalMemoryBudgetBytes",64*1024*1024,1,64*1024*1024));
    }
    validate_limits(l); return l;
}
TspInstance parse_instance(const Json& j) {
    TspInstance in;
    const auto mode = j.at("inputMode").get<std::string>();
    if (mode != "coordinates" && mode != "matrix") throw std::invalid_argument("Unknown inputMode");
    const auto& cities = j.at("cities");
    if (!cities.is_array() || cities.size() < 2 || cities.size() > 200) throw std::invalid_argument("Provide 2 to 200 cities");
    for (const auto& c : cities) {
        if (!c.is_object() || !c.contains("id")) throw std::invalid_argument("City needs integer id");
        const int id = integer(c,"id",0,std::numeric_limits<int>::min(),std::numeric_limits<int>::max());
        if (mode == "coordinates" && (!c.contains("x") || !c.contains("y"))) throw std::invalid_argument("Coordinates required");
        in.cities.push_back({id,c.value("name",std::to_string(id)),number(c,"x",0),number(c,"y",0)});
    }
    if (!j.contains("startCityId")) throw std::invalid_argument("startCityId required");
    in.startCityId = integer(j,"startCityId",0,std::numeric_limits<int>::min(),std::numeric_limits<int>::max());
    if (mode == "coordinates") build_distances(in);
    else {
        const auto& matrix = j.at("distances");
        if (!matrix.is_array() || matrix.size() != cities.size()) throw std::invalid_argument("Matrix dimensions mismatch");
        for (const auto& row : matrix) {
            if (!row.is_array() || row.size() != cities.size()) throw std::invalid_argument("Matrix must be square");
            std::vector<double> values;
            for (const auto& v : row) { if (!v.is_number()) throw std::invalid_argument("Matrix must be numeric"); values.push_back(v.get<double>()); }
            in.distances.push_back(std::move(values));
        }
    }
    validate_instance(in); return in;
}
Json result_json(const TspInstance& in, const TspResult& r) {
    Json metrics;
    if (r.algorithm == "held_karp") metrics = {{"statesEvaluated",r.metrics.statesEvaluated}};
    if (r.algorithm == "brute_force") metrics = {{"permutationsEvaluated",r.metrics.permutationsEvaluated}};
    if (r.algorithm == "kenny_recursive" || r.algorithm == "nearest_neighbor" || r.algorithm == "two_opt") metrics = {{"candidateEvaluations",r.metrics.candidateEvaluations}};
    if (r.algorithm == "two_opt") {
        metrics["passes"] = r.metrics.passes; metrics["swapsEvaluated"] = r.metrics.swapsEvaluated;
        metrics["swapsAccepted"] = r.metrics.swapsAccepted; metrics["initialDistance"] = r.metrics.initialDistance;
        metrics["initialTimeMs"] = r.metrics.initialTimeMs; metrics["optimizationTimeMs"] = r.metrics.optimizationTimeMs;
        const auto improvement = numeric::percent(r.metrics.initialDistance-r.totalDistance,r.metrics.initialDistance);
        metrics["improvementPercent"] = improvement ? Json(*improvement) : Json(nullptr);
        metrics["numericalRestorations"] = r.metrics.numericalRestorations;
        metrics["improvementAbsolute"] = r.metrics.improvementAbsolute;
    }
    return {{"algorithm",r.algorithm},{"status",r.status},{"completed",r.completed},{"reason",r.reason},{"termination",r.termination},
        {"cityCount",in.cities.size()},{"route",r.route},{"totalDistance",r.isValid ? Json(r.totalDistance) : Json(nullptr)},
        {"executionTimeMs",r.started ? Json(r.executionTimeMs) : Json(nullptr)},{"started",r.started},{"reasonCode",r.reasonCode},
        {"inputMatrixMemoryBytes",r.inputMatrixMemoryBytes ? Json(*r.inputMatrixMemoryBytes) : Json(nullptr)},
        {"estimatedAuxiliaryMemoryBytes",r.estimatedAuxiliaryMemoryBytes ? Json(*r.estimatedAuxiliaryMemoryBytes) : Json(nullptr)},
        {"estimatedTotalMemoryBytes",r.estimatedTotalMemoryBytes ? Json(*r.estimatedTotalMemoryBytes) : Json(nullptr)},
        {"memoryBudgetBytes",r.memoryBudgetBytes ? Json(*r.memoryBudgetBytes) : Json(nullptr)},
        {"totalMemoryBudgetBytes",r.totalMemoryBudgetBytes ? Json(*r.totalMemoryBudgetBytes) : Json(nullptr)},
        {"isOptimal",r.isOptimal},{"isValid",r.isValid},{"metrics",metrics}};
}
}
Json algorithms_json() {
    auto catalog = Json::array({ {{"id","kenny_recursive"},{"name","Kenny Recursive"},{"category","heuristic"},{"author","project"},{"label","Algoritmo propio"},{"description","Implementación recursiva que selecciona la ciudad no visitada más cercana hasta completar el recorrido y regresar al origen."},{"timeComplexity","O(n²)"},{"spaceComplexity","O(n)"},{"optimalityGuarantee","No global optimality guarantee"},{"maxCities",200}},
        {{"id","held_karp"},{"name","Held-Karp"},{"description","Subset dynamic programming with route reconstruction"},{"category","exact"},{"timeComplexity","O(n² · 2ⁿ)"},{"spaceComplexity","O(n · 2ⁿ)"},{"optimalityGuarantee","Optimal when completed, subject to floating-point precision"},{"maxCities",18}},
        {{"id","brute_force"},{"name","Brute Force"},{"description","Exhaustive permutations with fixed origin, without pruning"},{"category","exact"},{"timeComplexity","O(n · (n-1)!) = O(n!)"},{"spaceComplexity","O(n)"},{"optimalityGuarantee","Optimal only after exhaustive completion"},{"maxCities",11}},
        {{"id","nearest_neighbor"},{"name","Nearest Neighbor"},{"description","Closest unvisited city; ties resolved by city ID"},{"category","heuristic"},{"timeComplexity","O(n²)"},{"spaceComplexity","O(n)"},{"optimalityGuarantee","No global optimality guarantee"},{"maxCities",200}},
        {{"id","two_opt"},{"name","Nearest Neighbor + 2-Opt"},{"description","Best improvement per pass starting from Nearest Neighbor"},{"category","heuristic"},{"timeComplexity","O(n² + k · n²)"},{"spaceComplexity","O(n)"},{"optimalityGuarantee","No global optimality guarantee"},{"maxCities",200}}
    });
    auto own = catalog[0]; catalog.erase(catalog.begin()); catalog.push_back(own); return catalog;
}
Json process_request(const std::string& operation, const Json& j) {
    if (!j.is_object()) throw std::invalid_argument("Request must be an object");
    if (j.contains("profile") && j.at("profile") != "web") throw std::invalid_argument("Experimental profile is CLI-only");
    if (operation == "generate") {
        Generation p; p.cityCount = integer(j,"cityCount",10,2,200);
        if (j.contains("seed")) {
            const auto& s = j.at("seed");
            if (!s.is_number_integer() || (s.is_number_integer() && !s.is_number_unsigned() && s.get<std::int64_t>() < 0) || s.get<std::uint64_t>() > 4294967295ULL)
                throw std::invalid_argument("seed must be a uint32");
            p.seed = s.get<std::uint32_t>();
        }
        p.distribution = j.value("distribution",std::string("uniform"));
        p.coordinateMin = number(j,"coordinateMin",0); p.coordinateMax = number(j,"coordinateMax",1000);
        const auto in = generate(p); Json cities = Json::array();
        for (const auto& c : in.cities) cities.push_back({{"id",c.id},{"name",c.name},{"x",c.x},{"y",c.y}});
        return {{"cities",cities},{"distances",in.distances},{"parameters",{{"cityCount",p.cityCount},{"seed",p.seed},{"distribution",p.distribution},{"coordinateMin",p.coordinateMin},{"coordinateMax",p.coordinateMax}}}};
    }
    const auto in = parse_instance(j); const auto limits = parse_limits(j);
    if (operation == "solve") return result_json(in,solve(in,j.at("algorithm").get<std::string>(),limits));
    if (operation != "compare") throw std::invalid_argument("Unknown operation");
    const auto selected = j.at("algorithms").get<std::vector<std::string>>();
    if (selected.empty() || selected.size() > 5 || std::set<std::string>(selected.begin(),selected.end()).size() != selected.size())
        throw std::invalid_argument("Select 1 to 5 distinct algorithms");
    for (const auto& id : selected)
        if (id != "held_karp" && id != "brute_force" && id != "nearest_neighbor" && id != "two_opt" && id != "kenny_recursive")
            throw std::invalid_argument("Unknown algorithm");
    std::vector<TspResult> results;
    for (const auto& id : selected) results.push_back(solve(in,id,limits));
    Json optimal = nullptr, fastest = nullptr, best = nullptr, improvement = nullptr;
    double fastestTime = std::numeric_limits<double>::infinity(), bestDistance = fastestTime;
    for (const auto& r : results) {
        if (r.completed && r.isValid && r.executionTimeMs < fastestTime) { fastestTime = r.executionTimeMs; fastest = r.algorithm; }
        if (r.isValid && r.totalDistance < bestDistance) { bestDistance = r.totalDistance; best = r.algorithm; }
        if (r.completed && r.isValid && r.isOptimal && optimal.is_null()) optimal = r.totalDistance;
        if (r.algorithm == "two_opt" && r.isValid) { auto p = numeric::percent(r.metrics.initialDistance-r.totalDistance,r.metrics.initialDistance); if (p) improvement = *p; }
    }
    bool inconsistent = false;
    for (const auto& r : results) if (r.completed && r.isValid && r.isOptimal && !optimal.is_null() &&
        !numeric::close(r.totalDistance,optimal.get<double>(),in.cities.size())) inconsistent = true;
    const Json referenceDistance = optimal;
    for (const auto& r : results) if (r.isValid && !optimal.is_null() &&
        numeric::calculate_optimality_gap(r.totalDistance,optimal.get<double>(),in.cities.size()).status == numeric::GapStatus::Inconsistent) inconsistent = true;
    if (inconsistent) optimal = nullptr;
    Json output = Json::array();
    for (const auto& r : results) {
        auto item = result_json(in,r); item["errorPercent"] = nullptr;
        const auto gap = numeric::calculate_optimality_gap(r.totalDistance,optimal.is_null() ? std::nullopt : std::optional<double>(optimal.get<double>()),in.cities.size());
        if (r.isValid && !inconsistent) item["errorPercent"] = gap.value ? Json(*gap.value) : Json(nullptr);
        item["errorPercentStatus"] = inconsistent ? "inconsistent_reference" : (!r.isValid ? "no_valid_route" : numeric::gap_status_name(gap.status));
        item["errorPercentReason"] = inconsistent ? "Reference withdrawn: significant cost inconsistency" : (!r.isValid ? "No valid tour" : gap.reason);
        if (inconsistent) { item["reportedIsOptimal"] = r.isOptimal; item["isOptimal"] = false; }
        output.push_back(std::move(item));
    }
    return {{"results",output},{"fastestAlgorithm",fastest},{"bestAlgorithm",best},{"optimalDistance",optimal},{"twoOptImprovementPercent",improvement},
        {"experimentalInconsistency",inconsistent},{"referenceDistance",inconsistent ? referenceDistance : Json(nullptr)}};
}
}
