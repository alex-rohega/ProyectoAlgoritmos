#include "traveler/services/tsp_service.hpp"
#include "traveler/services/json_api.hpp"
#include "traveler/utils/generator.hpp"
#include "traveler/utils/validator.hpp"
#include "traveler/utils/numeric.hpp"
#include "oracle.hpp"
#include <algorithm>
#include <iostream>
#include <stdexcept>
using namespace proyecto::traveler;
int main() {
    try {
        int improved = 0;
        for (int seed = 0; seed < 40; ++seed) {
            Generation g; g.cityCount = 8; g.seed = seed;
            auto in = generate(g); in.startCityId = seed % 8;
            auto r = solve(in,"two_opt"), nn = solve(in,"kenny_recursive");
            if (!r.completed || !validate_result(in,r) || r.isOptimal) throw std::runtime_error("Invalid heuristic result");
            if (!r.metrics.initialDistance || r.totalDistance > *r.metrics.initialDistance || !numeric::close(*r.metrics.initialDistance,nn.totalDistance,8)) throw std::runtime_error("Initial tour mismatch or worsened route");
            if (r.totalDistance < nn.totalDistance) ++improved;
            if (r.totalDistance < enumerated_optimum(in)-1e-8) throw std::runtime_error("Below independent optimum");
            for (std::size_t i=1;i+1<in.cities.size();++i) for (std::size_t k=i+1;k<in.cities.size();++k) {
                auto alternative = r.route; std::reverse(alternative.begin()+i,alternative.begin()+k+1);
                if (numeric::improves(r.totalDistance,route_distance(in,alternative),in.cities.size())) throw std::runtime_error("Unfinished local search");
            }
            if (solve(in,"two_opt").route != r.route) throw std::runtime_error("Nondeterministic ties");
        }
        if (!improved) throw std::runtime_error("No improvement over greedy construction");
        TspInstance two{{{7,"A"},{42,"B"}},{{0,5},{5,0}},42};
        auto r=solve(two,"two_opt");
        if (!r.isValid || r.totalDistance!=10 || r.route!=std::vector<int>({42,7,42}) || r.isOptimal) throw std::runtime_error("Two-city route");
        TspInstance zero{{{8,"A"},{-3,"B"},{42,"C"}},{{0,0,0},{0,0,0},{0,0,0}},8};
        r=solve(zero,"two_opt"); if (!r.isValid || r.totalDistance!=0 || r.isOptimal) throw std::runtime_error("Zero-cost ties");
        Generation g; g.cityCount=200; auto large=generate(g);
        if (!solve(large,"two_opt").isValid) throw std::runtime_error("200-city route");
        Limits tiny; tiny.timeBudgetMs=0.000001;
        r=solve(large,"two_opt",tiny); if (r.status!="timeout" || r.isOptimal) throw std::runtime_error("Deadline");
        Limits memory; memory.totalMemoryBudgetBytes=1;
        if (solve(two,"two_opt",memory).reasonCode!="total_memory_limit") throw std::runtime_error("Memory cap");
        for (const auto& item:algorithms_json()) if (item["category"]!="heuristic") throw std::runtime_error("Nonheuristic active catalog");
        std::cout << "2-opt: 40 seeds, local optimality, independent oracle, ties, origin, limits and 200 cities passed\n";
        return 0;
    } catch(const std::exception& e) { std::cerr<<e.what()<<'\n'; return 1; }
}
