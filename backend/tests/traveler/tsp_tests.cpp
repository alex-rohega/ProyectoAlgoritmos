#include "oracle.hpp"
#include "traveler/services/tsp_service.hpp"
#include "traveler/services/json_api.hpp"
#include "traveler/utils/generator.hpp"
#include "traveler/utils/distance_matrix.hpp"
#include "traveler/utils/validator.hpp"
#include <cmath>
#include <functional>
#include <iostream>
#include <limits>
#include <stdexcept>
using namespace proyecto::traveler;
namespace {
int checks = 0;
void check(bool ok, const char* message) { ++checks; if (!ok) throw std::runtime_error(message); }
void rejects(const std::function<void()>& fn) { bool rejected = false; try { fn(); } catch (const std::exception&) { rejected = true; } check(rejected,"Invalid input accepted"); }
bool close(double a, double b) { return std::abs(a-b) <= 1e-8*std::max(1.0,std::abs(a)); }
}
int main() {
    try {
        TspInstance known{{{10,"A"},{30,"B"},{-5,"C"},{99,"D"}},{{0,10,15,20},{10,0,35,25},{15,35,0,30},{20,25,30,0}},30};
        for (const auto& id : {"held_karp","kenny_recursive"}) {
            auto r = solve(known,id); check(r.isValid && r.completed,"Known route invalid");
            if (r.isOptimal) check(close(r.totalDistance,80),"Known optimum differs");
        }
        TspInstance square{{{0,"A",0,0},{1,"B",10,0},{2,"C",10,10},{3,"D",0,10}}, {},0}; build_distances(square);
        check(close(solve(square,"held_karp").totalDistance,40),"Square optimum");
        TspInstance two{{{7,"A",0,0},{42,"B",3,4}}, {},42}; build_distances(two);
        for (const auto& id : {"held_karp","kenny_recursive"}) { auto r = solve(two,id); check(r.isValid && close(r.totalDistance,10),"Two city round trip"); }
        for (std::uint32_t seed = 0; seed < 25; ++seed) {
            Generation p; p.cityCount = 7; p.seed = seed; auto in = generate(p);
            auto hk = solve(in,"held_karp"), own = solve(in,"kenny_recursive");
            check(hk.isValid && close(hk.totalDistance,enumerated_optimum(in)),"DP disagrees with independent test oracle");
            check(own.isValid && !own.isOptimal && own.totalDistance >= hk.totalDistance-1e-8,"Recursive heuristic result invalid");
            check(generate(p).distances == in.distances,"Generation not reproducible");
        }
        TspInstance zero{{{9,"Z"},{2,"Y"},{7,"X"}},{{0,0,0},{0,0,0},{0,0,0}},9};
        auto tied = solve(zero,"kenny_recursive");
        check(tied.isValid && tied.route[1] == 2 && tied.totalDistance == 0,"Deterministic ties and zero distances");
        check(solve(zero,"held_karp").isOptimal,"Zero optimal tour");
        Generation maxSize; maxSize.cityCount = 200;
        auto largeHeuristic = generate(maxSize);
        check(solve(largeHeuristic,"kenny_recursive").isValid,"200 city NN");
        for (const auto& distribution : {"uniform","circular","clusters"}) {
            Generation p; p.distribution = distribution;
            const auto a = generate(p), b = generate(p);
            check(a.distances == b.distances && a.cities[0].x == b.cities[0].x,"Distribution reproduction");
        }
        auto bad = known; bad.distances.pop_back(); rejects([&]{validate_instance(bad);});
        bad = known; bad.distances[0].pop_back(); rejects([&]{validate_instance(bad);});
        bad = known; bad.cities[0].id = bad.cities[1].id; rejects([&]{validate_instance(bad);});
        bad = known; bad.startCityId = 500; rejects([&]{validate_instance(bad);});
        for (double value : {-1.0,std::numeric_limits<double>::infinity(),std::numeric_limits<double>::quiet_NaN(),1e13}) {
            bad = known; bad.distances[0][1] = bad.distances[1][0] = value; rejects([&]{validate_instance(bad);});
        }
        bad = known; bad.distances[0][1] = 11; rejects([&]{validate_instance(bad);});
        bad = known; bad.distances[0][0] = 1; rejects([&]{validate_instance(bad);});
        bad = known; bad.cities[0].x = 1e10; rejects([&]{validate_instance(bad);});
        rejects([]{ Generation p; p.cityCount = 201; generate(p); });
        rejects([]{ Generation p; p.cityCount = 1; generate(p); });
        rejects([]{ auto j = Json::parse("{bad"); (void)j; });
        rejects([]{ process_request("solve",Json::object()); });
        rejects([]{ process_request("generate",Json{{"cityCount",2.5}}); });
        rejects([]{ process_request("generate",Json{{"seed",-1}}); });
        rejects([]{ process_request("generate",Json{{"seed",4294967296ULL}}); });
        Generation p; p.cityCount = 19; auto big = generate(p);
        check(solve(big,"held_karp").status == "skipped","Held-Karp size limit");
        Limits low; low.memoryBudgetBytes = 1;
        check(solve(known,"held_karp",low).status == "skipped","Memory budget");
        low = {}; low.heldKarpCities = 3;
        check(solve(known,"held_karp",low).status == "skipped","Configured city limits");
        low = {}; low.timeBudgetMs = 0.000001;
        p.cityCount = 18; big = generate(p); auto expired = solve(big,"held_karp",low);
        check(expired.status == "timeout" && !expired.isOptimal,"HK timeout");
        expired = solve(big,"kenny_recursive",low); check(expired.status == "timeout" && !expired.isOptimal,"Recursive timeout");
        for(const auto* retired:{"brute_force","nearest_neighbor","two_opt"}) rejects([&]{solve(known,retired);});
        const auto catalog=algorithms_json();check(catalog.size()==2 && catalog[0]["id"]=="held_karp" && catalog[1]["id"]=="kenny_recursive","Active catalog/order");
        auto invalidRoute = solve(known,"held_karp"); invalidRoute.route[1] = 123456;
        check(!validate_result(known,invalidRoute),"Unknown route ID accepted");
        invalidRoute = solve(known,"held_karp"); invalidRoute.totalDistance += 1;
        check(!validate_result(known,invalidRoute),"Wrong distance accepted");
        Json request = {{"inputMode","matrix"},{"startCityId",10},{"cities",Json::array({{{"id",10}},{{"id",30}},{{"id",-5}},{{"id",99}}})},{"distances",known.distances},{"algorithms",{"kenny_recursive"}}};
        auto comparison = process_request("compare",request);
        check(comparison["optimalDistance"].is_null() && comparison["results"][0]["errorPercent"].is_null(),"Heuristic treated as optimal");
        request["algorithms"] = {"held_karp","kenny_recursive"}; comparison = process_request("compare",request);
        check(close(comparison["optimalDistance"].get<double>(),80),"Comparison optimum");
        for(const auto* retired:{"brute_force","nearest_neighbor","two_opt"}) {request["algorithms"]={"held_karp",retired};rejects([&]{process_request("compare",request);});}
        request["algorithms"]={"held_karp","kenny_recursive"};
        auto limitedComparison=request;limitedComparison["limits"]={{"heldKarpCities",3}};
        auto withoutOptimum=process_request("compare",limitedComparison);
        check(withoutOptimum["results"][0]["status"]=="skipped" && withoutOptimum["results"][1]["completed"]==true && withoutOptimum["results"][1]["isValid"]==true,"Kenny blocked by omitted Held-Karp");
        check(withoutOptimum["optimalDistance"].is_null() && withoutOptimum["results"][1]["errorPercent"].is_null() && withoutOptimum["results"][1]["isOptimal"]==false,"Missing optimum fabricated");
        request["startCityId"] = 10.5; rejects([&]{process_request("compare",request);});
        std::cout << checks << " checks passed\n"; return 0;
    } catch (const std::exception& e) { std::cerr << "FAILED: " << e.what() << '\n'; return 1; }
}
