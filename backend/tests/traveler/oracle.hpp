#pragma once
#include "traveler/models/tsp.hpp"
#include <algorithm>
#include <limits>
// Independent small-instance oracle, test-only; never registered or linked as a solver.
inline double enumerated_optimum(const proyecto::traveler::TspInstance& in) {
    std::vector<std::size_t> order; std::size_t start=0;
    for(std::size_t i=0;i<in.cities.size();++i) if(in.cities[i].id==in.startCityId) start=i; else order.push_back(i);
    double best=std::numeric_limits<double>::infinity();
    do { long double cost=0;auto previous=start;for(auto next:order){cost+=in.distances[previous][next];previous=next;}cost+=in.distances[previous][start];best=std::min(best,static_cast<double>(cost)); }
    while(std::next_permutation(order.begin(),order.end()));
    return best;
}
