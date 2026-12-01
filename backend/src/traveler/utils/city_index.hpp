#pragma once
#include "traveler/models/tsp.hpp"
#include <unordered_map>
#include <stdexcept>
namespace proyecto::traveler {
using CityIndex = std::unordered_map<int,std::size_t>;
inline CityIndex city_index(const TspInstance& in) {
    CityIndex indices; indices.reserve(in.cities.size());
    for (std::size_t i = 0; i < in.cities.size(); ++i)
        if (!indices.emplace(in.cities[i].id,i).second) throw std::invalid_argument("Duplicate city ID");
    return indices;
}
}
