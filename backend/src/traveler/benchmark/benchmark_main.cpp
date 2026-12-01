#include "benchmark_config.hpp"
#include "benchmark_runner.hpp"
#include <iostream>
#include <algorithm>
int main(int argc, char** argv) {
    using namespace proyecto::traveler::benchmark;
    try {
        std::vector<std::string> arguments(argv+1,argv+argc);
        if (std::find(arguments.begin(),arguments.end(),"--help") != arguments.end()) { std::cout << help(); return 0; }
        const auto result = run(parse_config(arguments)); std::cout << result.dump(2) << '\n'; return 0;
    } catch (const std::exception& e) { std::cerr << "Benchmark error: " << e.what() << "\nUse --help for options.\n"; return 1; }
}
