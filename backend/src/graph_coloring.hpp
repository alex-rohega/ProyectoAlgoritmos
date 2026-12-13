#pragma once

#include <string>
#include <utility>
#include <vector>

namespace proyecto {

struct ColorStep {
    int stepIndex = 0;
    std::string action;  // sort | inspect | try_color | assign | conflict | backtrack | new_k | complete
    int node = -1;
    int candidateColor = -1;
    int conflictNode = -1;
    std::vector<int> colors;
    std::vector<int> saturation;
    std::vector<int> degrees;
    std::vector<int> order;
    std::string message;
};

struct ColoringResult {
    std::string algorithm;
    std::string name;
    std::string category;
    std::string timeComplexity;
    std::string spaceComplexity;
    std::string summary;
    int chromaticCount = 0;
    bool isOptimalGuaranteed = false;
    int totalOperations = 0;
    int conflictCount = 0;
    int backtrackCount = 0;
    long long elapsedMicros = 0;
    bool stepsTruncated = false;
    std::vector<int> finalColors;
    std::vector<ColorStep> steps;
};

struct SolveRequest {
    std::string algorithm;
    int nodeCount = 0;
    std::vector<std::pair<int, int>> edges;
};

bool parse_solve_request(const std::string& body, SolveRequest& out_req, std::string& out_error);

bool solve_graph_coloring(const SolveRequest& req, ColoringResult& out_result, std::string& out_error);

std::string algorithms_metadata_json();
std::string serialize_coloring_result(const ColoringResult& res);

}  // namespace proyecto
