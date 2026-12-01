#include "experiment_generator.hpp"
#include "traveler/utils/generator.hpp"
#include "traveler/utils/validator.hpp"
#include <algorithm>
namespace proyecto::traveler::benchmark {
std::vector<Scenario> scenarios(const std::vector<std::string>& distributions) {
    std::vector<Scenario> out;
    for (const auto& d : distributions) {
        if (d == "scaled") for (double factor : {1e-15,1e-12,1e-9,1e-6,1.0,1e6}) out.push_back({"scaled",factor});
        else out.push_back({d,1});
    }
    return out;
}
TspInstance experiment_instance(int n, std::uint32_t seed, const Scenario& scenario, ExecutionProfile profile, int startIndex) {
    TspInstance in;
    if (scenario.name == "uniform" || scenario.name == "circular" || scenario.name == "clusters") {
        Generation p; p.cityCount = n; p.seed = seed; p.distribution = scenario.name; in = generate(p,profile);
    } else {
        for (int i = 0; i < n; ++i) in.cities.push_back({10+7*i,"C"+std::to_string(i)});
        in.distances.assign(n,std::vector<double>(n,2));
        for (int i = 0; i < n; ++i) {
            in.distances[i][i] = 0;
            for (int j = i+1; j < n; ++j) {
                double d = scenario.name == "equal" ? 1 : (j == i+1 ? 1 : 2);
                if (scenario.name != "equal" && n >= 4 && i == 0 && j == n-1)
                    d = std::min(100000.0,scenario.name == "two_opt_favorable" ? 10.0*n : static_cast<double>(n)*n+10);
                in.distances[i][j] = in.distances[j][i] = d*scenario.scale;
            }
        }
    }
    in.startCityId = in.cities.at(static_cast<std::size_t>(startIndex)).id;
    validate_instance(in,profile); return in;
}
}
