#include "benchmark_config.hpp"
#include "traveler/utils/validator.hpp"
#include "traveler/utils/resources.hpp"
#include <algorithm>
#include <cmath>
#include <set>
#include <sstream>
#include <stdexcept>
namespace proyecto::traveler::benchmark {
namespace {
std::vector<std::string> split(const std::string& s) {
    std::vector<std::string> out; std::istringstream stream(s); std::string value;
    while (std::getline(stream,value,',')) { if (value.empty()) throw std::invalid_argument("Empty list element"); out.push_back(value); }
    if (out.empty() || s.back() == ',') throw std::invalid_argument("Empty list"); return out;
}
double number(const std::string& s) {
    std::size_t end; double value = std::stod(s,&end);
    if (end != s.size() || !std::isfinite(value)) throw std::invalid_argument("Invalid finite number: "+s); return value;
}
std::uint64_t integer(const std::string& s, std::uint64_t max) {
    if (s.empty() || s.find_first_not_of("0123456789") != std::string::npos) throw std::invalid_argument("Invalid integer: "+s);
    auto value = std::stoull(s); if (value > max) throw std::invalid_argument("Integer out of range: "+s); return value;
}
template<class T> bool unique(const std::vector<T>& v) { return std::set<T>(v.begin(),v.end()).size() == v.size(); }
}
Config parse_config(const std::vector<std::string>& args) {
    Config c;
    for (std::size_t i = 0; i < args.size(); ++i) if (args[i] == "--profile") {
        if (++i >= args.size()) throw std::invalid_argument("Missing profile"); c.preset = args[i];
    }
    if (c.preset == "standard") {
        c.sizes = {5,8,10,11,12,15,18,50,100,200}; c.seeds = {42,43,44,45,46}; c.repetitions = 10; c.warmup = 2; c.totalBudgetMs = 3600000;
        c.distributions = {"uniform","circular","clusters","equal","adversarial","two_opt_favorable","scaled"};
    } else if (c.preset == "extended") {
        c.sizes = {5,8,10,11,12,15,18,20,22,50,100,200,500,1000,2000}; c.seeds = {42,43,44,45,46,47,48,49,50,51};
        c.repetitions = 20; c.warmup = 2; c.totalBudgetMs = 7200000; c.limits.timeBudgetMs = 30000;
        c.distributions = {"uniform","circular","clusters","equal","adversarial","two_opt_favorable","scaled"};
    } else if (c.preset != "quick") throw std::invalid_argument("Profile must be quick, standard or extended");
    for (std::size_t i = 0; i < args.size(); ++i) if (args[i] == "--execution-profile") {
        if (++i >= args.size()) throw std::invalid_argument("Missing execution profile");
        if (args[i] == "web") c.limits = Limits{};
        else if (args[i] != "experimental") throw std::invalid_argument("Unknown execution profile");
    }
    for (std::size_t i = 0; i < args.size(); ++i) {
        const auto key = args[i];
        if (key == "--measure-memory") { c.measureMemory = true; continue; }
        if (++i >= args.size()) throw std::invalid_argument("Missing value for "+key);
        const auto& value = args[i];
        if (key == "--profile" || key == "--execution-profile") continue;
        else if (key == "--algorithms") c.algorithms = split(value);
        else if (key == "--distributions") c.distributions = split(value);
        else if (key == "--sizes") { c.sizes.clear(); for (const auto& s : split(value)) c.sizes.push_back(static_cast<int>(integer(s,2000))); }
        else if (key == "--seeds") { c.seeds.clear(); for (const auto& s : split(value)) c.seeds.push_back(static_cast<std::uint32_t>(integer(s,4294967295ULL))); }
        else if (key == "--repetitions") c.repetitions = static_cast<int>(integer(value,1000));
        else if (key == "--warmup") c.warmup = static_cast<int>(integer(value,100));
        else if (key == "--batch-size") c.batchSize = static_cast<int>(integer(value,100));
        else if (key == "--start-index") c.startIndex = static_cast<int>(integer(value,1999));
        else if (key == "--timeout-ms") c.limits.timeBudgetMs = number(value);
        else if (key == "--memory-mib") c.limits.memoryBudgetBytes = static_cast<std::size_t>(integer(value,512))*1024*1024;
        else if (key == "--total-memory-mib") c.limits.totalMemoryBudgetBytes = static_cast<std::size_t>(integer(value,512))*1024*1024;
        else if (key == "--max-passes") c.limits.maxPasses = static_cast<int>(integer(value,10000));
        else if (key == "--total-budget-ms") c.totalBudgetMs = number(value);
        else if (key == "--output") c.output = value;
        else throw std::invalid_argument("Unknown argument "+key);
    }
    validate_config(c); return c;
}
void validate_config(const Config& c) {
    validate_limits(c.limits);
    if (c.algorithms.empty() || c.algorithms.size() > 5 || c.sizes.empty() || c.seeds.empty() || c.distributions.empty() ||
        !unique(c.algorithms) || !unique(c.sizes) || !unique(c.seeds) || !unique(c.distributions) || c.repetitions < 1 || c.repetitions > 1000 ||
        c.warmup < 0 || c.warmup > 100 || c.batchSize < 1 || c.batchSize > 100 || !std::isfinite(c.totalBudgetMs) || c.totalBudgetMs <= 0 || c.totalBudgetMs > 86400000 || c.output.empty())
        throw std::invalid_argument("Invalid benchmark configuration");
    for (const auto& a : c.algorithms) if (a != "held_karp" && a != "brute_force" && a != "nearest_neighbor" && a != "two_opt" && a != "kenny_recursive") throw std::invalid_argument("Unknown algorithm");
    for (int n : c.sizes) if (n < 2 || n > static_cast<int>(maximum_cities(c.limits.profile)) || c.startIndex < 0 || c.startIndex >= n) throw std::invalid_argument("Size or start index exceeds profile");
    for (const auto& d : c.distributions) if (d != "uniform" && d != "circular" && d != "clusters" && d != "equal" && d != "adversarial" && d != "two_opt_favorable" && d != "scaled") throw std::invalid_argument("Unknown scenario");
    const long double jobs = static_cast<long double>(c.algorithms.size())*c.sizes.size()*c.seeds.size()*c.distributions.size()*6*(c.repetitions+c.warmup)*c.batchSize;
    if (jobs > 2000000) throw std::invalid_argument("Plan exceeds two million internal executions; split the experiment");
}
std::string help() {
    return "traveler_benchmark (offline C++17)\n"
        "  --profile quick|standard|extended (default quick; extended is never automatic)\n"
        "  --execution-profile experimental|web (CLI only; default experimental)\n"
        "  --algorithms held_karp,brute_force,nearest_neighbor,two_opt,kenny_recursive\n"
        "  --sizes 5,8,10 --distributions uniform,circular,clusters,equal,adversarial,two_opt_favorable,scaled\n"
        "  --seeds 42,43 --repetitions 3 --warmup 1 --batch-size 1 --start-index 0\n"
        "  --timeout-ms 5000 --memory-mib 512 --total-memory-mib 512 (optional combined cap)\n"
        "  --max-passes 100 --total-budget-ms 120000\n"
        "  --measure-memory (separate Linux fork/wait4 rerun; includes process baseline)\n"
        "  --output results/traveler --help\n";
}
}
