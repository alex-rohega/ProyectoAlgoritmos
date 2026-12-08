#pragma once
#include <nlohmann/json.hpp>
#include "traveler/models/tsp.hpp"
namespace proyecto::traveler {
using Json = nlohmann::json;
Json algorithms_json();
Json process_request(const std::string& operation, const Json& request);
}
