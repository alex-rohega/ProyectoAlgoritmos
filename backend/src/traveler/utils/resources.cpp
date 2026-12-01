#include "resources.hpp"
#include <limits>
#include <stdexcept>
#include <unordered_map>
namespace proyecto::traveler {
namespace {
std::size_t multiply(std::size_t a, std::size_t b) {
    if (b && a > std::numeric_limits<std::size_t>::max()/b) throw std::invalid_argument("Resource size overflow");
    return a*b;
}
std::size_t add(std::size_t a, std::size_t b) {
    if (a > std::numeric_limits<std::size_t>::max()-b) throw std::invalid_argument("Resource size overflow");
    return a+b;
}
}
std::size_t maximum_cities(ExecutionProfile profile) { return profile == ExecutionProfile::Web ? 200 : 2000; }
ResourceEstimate estimate_resources(std::size_t n, const std::string& algorithm) {
    ResourceEstimate e;
    if (n < 2 || n > 2000) throw std::invalid_argument("Resource estimate requires 2..2000 cities");
    e.matrixBytes = add(add(multiply(multiply(n,n),sizeof(double)),multiply(n,sizeof(std::vector<double>))),sizeof(std::vector<std::vector<double>>));
    // Element payload and container headers; allocator bookkeeping is excluded.
    // Explicit reserves in the algorithms make their nominal vector capacities predictable.
    const auto route = multiply(n+1,sizeof(int));
    const auto path = multiply(n+1,sizeof(std::size_t));
    if (algorithm == "held_karp") {
        if (n > 22 || n-1 >= std::numeric_limits<std::size_t>::digits) throw std::invalid_argument("Unsafe subset mask");
        e.subsets = std::size_t{1} << (n-1); e.states = multiply(e.subsets,n-1);
        e.dpBytes = multiply(e.states,sizeof(double)); e.predecessorBytes = multiply(e.states,sizeof(std::int8_t));
        e.auxiliaryBytes = add(add(e.dpBytes,e.predecessorBytes),add(add(multiply(n-1,sizeof(std::size_t)),path),add(route,5*sizeof(std::vector<double>))));
    } else if (algorithm == "brute_force") e.auxiliaryBytes = add(multiply(n-1,sizeof(std::size_t)),add(route,2*sizeof(std::vector<double>)));
    else if (algorithm == "nearest_neighbor") {
        const auto bits = sizeof(unsigned long)*8;
        const auto visited = multiply((n+bits-1)/bits,sizeof(unsigned long));
        e.auxiliaryBytes = add(add(path,route),add(visited,sizeof(std::vector<bool>)+2*sizeof(std::vector<double>)));
    } else if (algorithm == "two_opt") {
        // Nominal hash estimate: key/value, one next pointer and cached hash per
        // node, plus <=2*n bucket pointers on the documented libstdc++ build.
        const auto hash = multiply(n,sizeof(std::pair<const int,std::size_t>)+3*sizeof(void*)+sizeof(std::size_t));
        e.auxiliaryBytes = add(add(multiply(2,route),multiply(2,path)),add(hash,4*sizeof(std::vector<double>)+sizeof(std::unordered_map<int,std::size_t>)));
    }
    else throw std::invalid_argument("Unknown algorithm");
    return e;
}
}
