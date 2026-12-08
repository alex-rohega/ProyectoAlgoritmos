#include "memory_tracker.hpp"
#include "traveler/services/tsp_service.hpp"
#ifdef __linux__
#include <sys/resource.h>
#include <sys/wait.h>
#include <unistd.h>
#endif
namespace proyecto::traveler::benchmark {
std::optional<std::uint64_t> isolated_peak_memory(const TspInstance& in, const std::string& algorithm, const Limits& limits) {
#ifdef __linux__
    const auto pid = fork();
    if (pid == 0) { try { auto r = solve(in,algorithm,limits); _exit(r.completed && r.isValid ? 0 : 2); } catch (...) { _exit(3); } }
    if (pid < 0) return std::nullopt;
    int status = 0; rusage usage{};
    if (wait4(pid,&status,0,&usage) != pid || !WIFEXITED(status) || WEXITSTATUS(status) != 0 || usage.ru_maxrss <= 0) return std::nullopt;
    return static_cast<std::uint64_t>(usage.ru_maxrss)*1024;
#else
    (void)in; (void)algorithm; (void)limits; return std::nullopt;
#endif
}
}
