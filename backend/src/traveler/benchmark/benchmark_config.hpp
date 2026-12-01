#pragma once
#include "traveler/models/tsp.hpp"
#include <filesystem>
namespace proyecto::traveler::benchmark {
struct Config {
    std::string preset = "quick";
    std::vector<std::string> algorithms{"held_karp","brute_force","nearest_neighbor","two_opt"};
    std::vector<int> sizes{5,8,10};
    std::vector<std::string> distributions{"uniform","circular","clusters"};
    std::vector<std::uint32_t> seeds{42,43};
    int repetitions = 3, warmup = 1, batchSize = 1, startIndex = 0;
    double totalBudgetMs = 120000;
    Limits limits = Limits::experimental();
    std::filesystem::path output = "results/traveler";
    bool measureMemory = false;
    Config() { limits.timeBudgetMs = 5000; }
};
Config parse_config(const std::vector<std::string>& arguments);
void validate_config(const Config& config);
std::string help();
}
