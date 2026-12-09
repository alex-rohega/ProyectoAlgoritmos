#pragma once
#include <nlohmann/json.hpp>
#include <filesystem>
#include <fstream>
namespace proyecto::traveler::benchmark {
using Json = nlohmann::json;
std::string csv_cell(const Json& value);
void csv_row(std::ostream&, const std::vector<std::string>& columns, const Json& row);
class Exporter {
public:
    std::filesystem::path directory;
    std::string experimentId;
    explicit Exporter(const std::filesystem::path& output);
    void document(const std::string& file, const Json& value);
    void instance(const Json& value);
    void sample(const Json& value);
    void log(const std::string& value);
    Json finalize(const Json& configuration, const Json& metadata);
private:
    std::ofstream journal_, raw_, log_, instanceJournal_;
    bool hasInstances_ = false;
};
const std::vector<std::string>& raw_columns();
}
