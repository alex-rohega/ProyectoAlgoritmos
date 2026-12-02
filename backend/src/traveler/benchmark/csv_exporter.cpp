#include "csv_exporter.hpp"
#include "statistics.hpp"
#include "traveler/utils/numeric.hpp"
#include <chrono>
#include <cmath>
#include <iomanip>
#include <locale>
#include <map>
#include <random>
#include <sstream>
#include <stdexcept>
namespace proyecto::traveler::benchmark {
namespace {
void checked(const std::ios& stream) { if (!stream) throw std::runtime_error("Cannot write experimental output"); }
struct Reference { std::optional<double> optimum; bool inconsistent = false; Json firstExact; Json evidence = Json::array(); };
struct Group {
    Json identity;
    std::size_t count = 0, completed = 0, skipped = 0, timeouts = 0, errors = 0, valid = 0, optimal = 0, inconsistent = 0;
    std::vector<double> times;
    std::map<std::string,std::vector<double>> distance, gap, improvement;
};
Json optional(std::optional<double> value) { return value ? Json(*value) : Json(nullptr); }
Json stats_json(const Statistics& s) {
    return {{"sample_count",s.count},{"time_min_ms",optional(s.min)},{"time_max_ms",optional(s.max)},
        {"time_mean_ms",optional(s.mean)},{"time_median_ms",optional(s.median)},{"time_stddev_ms",optional(s.stddev)},{"time_p95_ms",optional(s.p95)}};
}
std::optional<double> balanced_mean(const std::map<std::string,std::vector<double>>& byInstance) {
    std::vector<double> means; for (const auto& pair : byInstance) if (auto mean = statistics(pair.second).mean) means.push_back(*mean);
    return statistics(means).mean;
}
void append(std::map<std::string,std::vector<double>>& groups, const Json& row, const char* field) {
    if (row.contains(field) && row[field].is_number()) groups[row.at("instance_id").get<std::string>()].push_back(row[field].get<double>());
}
}
const std::vector<std::string>& raw_columns() {
    static const std::vector<std::string> columns{
        "experiment_id","instance_id","algorithm","city_count","distribution","scale","seed","start_city_id","repetition",
        "execution_time_ms","total_distance","optimal_distance","optimality_gap_percent","optimality_gap_reason","initial_distance","improvement_absolute","improvement_percent",
        "states_evaluated","transitions_evaluated","subsets","dp_table_bytes","predecessor_table_bytes","permutations_evaluated","theoretical_permutations","exploration_percent",
        "candidate_evaluations","passes","swaps_evaluated","swaps_accepted","numerical_restorations","nearest_neighbor_time_ms","optimization_time_ms","estimated_auxiliary_memory_bytes","matrix_memory_bytes","peak_process_memory_bytes",
        "memory_measurement_status","time_budget_ms","memory_budget_bytes","internal_executions","measurement_kind","is_valid","is_optimal","status","termination","reason","experimental_inconsistency","route",
        "optimality_gap_status","reference_distance","quality_valid","input_matrix_memory_bytes","estimated_total_memory_bytes","total_memory_budget_bytes","started","reason_code"};
    return columns;
}
std::string csv_cell(const Json& value) {
    if (value.is_null()) return "";
    std::string text = value.is_string() ? value.get<std::string>() : value.dump();
    if (text.find_first_of(",\"\r\n") == std::string::npos) return text;
    std::string escaped = "\""; for (char c : text) { if (c == '"') escaped += '"'; escaped += c; } return escaped+'"';
}
void csv_row(std::ostream& out, const std::vector<std::string>& columns, const Json& row) {
    for (std::size_t i = 0; i < columns.size(); ++i) { if (i) out << ','; out << csv_cell(row.contains(columns[i]) ? row[columns[i]] : Json(nullptr)); }
    out << '\n'; checked(out);
}
Exporter::Exporter(const std::filesystem::path& output) {
    std::filesystem::create_directories(output);
    const auto stamp = std::chrono::duration_cast<std::chrono::microseconds>(std::chrono::system_clock::now().time_since_epoch()).count();
    for (int attempt = 0; attempt < 100; ++attempt) {
        experimentId = "experiment_"+std::to_string(stamp)+"_"+std::to_string(std::random_device{}());
        directory = output/experimentId; if (std::filesystem::create_directory(directory)) break;
        if (attempt == 99) throw std::runtime_error("Cannot create unique experiment directory");
    }
    journal_.open(directory/"raw_results.jsonl"); instanceJournal_.open(directory/"instances.jsonl");
    raw_.open(directory/"raw_results.csv"); log_.open(directory/"experiment.log");
    checked(journal_); checked(instanceJournal_); checked(raw_); checked(log_);
    Json header; for (const auto& col : raw_columns()) header[col] = col; csv_row(raw_,raw_columns(),header); raw_.flush();
    document("instances.json",Json::array());
}
void Exporter::document(const std::string& file, const Json& value) {
    std::ofstream out(directory/file); out.imbue(std::locale::classic()); out << value.dump(2) << '\n'; out.flush(); checked(out);
}
void Exporter::instance(const Json& value) {
    instanceJournal_ << value.dump() << '\n'; instanceJournal_.flush(); checked(instanceJournal_);
    // Keep a readable JSON array after each completed append; JSONL is the recovery journal.
    std::fstream out(directory/"instances.json",std::ios::in|std::ios::out|std::ios::binary);
    out.seekp(-2,std::ios::end); if (hasInstances_) out << ',';
    out << value.dump() << "\n]"; out.flush(); checked(out); hasInstances_ = true;
}
void Exporter::sample(const Json& value) {
    journal_ << value.dump() << '\n'; journal_.flush(); checked(journal_);
    csv_row(raw_,raw_columns(),value); raw_.flush(); checked(raw_);
    log(value.at("instance_id").get<std::string>()+" "+value.at("algorithm").get<std::string>()+" repetition="+value.at("repetition").dump()+" "+value.at("status").get<std::string>()+" "+value.value("reason",std::string{}));
}
void Exporter::log(const std::string& value) { log_ << value << '\n'; log_.flush(); checked(log_); }
Json Exporter::finalize(const Json& config, const Json& metadata) {
    journal_.flush(); raw_.close();
    std::map<std::string,Reference> references;
    std::ifstream first(directory/"raw_results.jsonl"); std::string line;
    while (std::getline(first,line)) {
        const auto row = Json::parse(line); if (row["is_optimal"] != true || row["is_valid"] != true || row["status"] != "completed") continue;
        auto& ref = references[row.at("instance_id").get<std::string>()]; const double distance = row.at("total_distance").get<double>();
        if (ref.optimum && !numeric::close(*ref.optimum,distance,row.at("city_count").get<std::size_t>())) {
            ref.inconsistent = true;
            ref.evidence.push_back({{"kind","exact_disagreement"},{"reference",ref.firstExact},{"observation",row}});
            log("WARNING exact algorithms inconsistent: "+row.at("instance_id").get<std::string>());
        } else if (!ref.optimum) { ref.optimum = distance; ref.firstExact = row; }
    }
    // Inspect every valid incumbent (including heuristics/timeouts), even if it
    // appeared before the exact reference in the rotated execution order.
    std::ifstream audit(directory/"raw_results.jsonl");
    while (std::getline(audit,line)) {
        const auto row = Json::parse(line); if (row["is_valid"] != true) continue;
        auto& ref = references[row.at("instance_id").get<std::string>()]; if (!ref.optimum) continue;
        auto gap = numeric::calculate_optimality_gap(row.at("total_distance").get<double>(),ref.optimum,row.at("city_count").get<std::size_t>());
        if (gap.status == numeric::GapStatus::Inconsistent || gap.status == numeric::GapStatus::InvalidInput) {
            ref.inconsistent = true;
            ref.evidence.push_back({{"kind",numeric::gap_status_name(gap.status)},{"reason",gap.reason},{"reference",ref.firstExact},{"observation",row}});
        }
    }
    for (const auto& entry : references) if (entry.second.inconsistent) {
        const auto& ref = entry.second;
        document("inconsistency_"+entry.first+".json",{{"first",ref.firstExact},{"other",ref.evidence.back().at("observation")},{"evidence",ref.evidence},{"instance_file","instances.json"}});
        log("WARNING reference withdrawn: "+entry.first);
    }
    std::ofstream raw(directory/"raw_results.csv"), quality(directory/"quality_results.csv"), memory(directory/"memory_results.csv"), complexity(directory/"complexity_results.csv");
    Json header; for (const auto& c : raw_columns()) header[c] = c; csv_row(raw,raw_columns(),header);
    const std::vector<std::string> memoryColumns{"instance_id","algorithm","repetition","estimated_auxiliary_memory_bytes","matrix_memory_bytes","peak_process_memory_bytes","memory_measurement_status","status","input_matrix_memory_bytes","estimated_total_memory_bytes","memory_budget_bytes","total_memory_budget_bytes","reason_code"};
    const std::vector<std::string> complexityColumns{"instance_id","algorithm","city_count","repetition","states_evaluated","transitions_evaluated","permutations_evaluated","candidate_evaluations","swaps_evaluated","passes","n_squared","log_n_squared_times_two_power_n","log_n_factorial","observed_passes_plus_one_times_n_squared","status"};
    for (const auto& c : memoryColumns) header[c] = c; csv_row(memory,memoryColumns,header);
    for (const auto& c : complexityColumns) header[c] = c; csv_row(complexity,complexityColumns,header);
    std::ofstream package(directory/"results.json"); package << "{\"schemaVersion\":1,\"configuration\":" << config.dump() << ",\"metadata\":" << metadata.dump() << ",\"results\":[";
    std::map<std::string,Group> groups, instanceGroups;
    std::ifstream replay(directory/"raw_results.jsonl"); bool comma = false; std::size_t total = 0;
    while (std::getline(replay,line)) {
        Json row = Json::parse(line); ++total; auto& ref = references[row.at("instance_id").get<std::string>()];
        if (row["status"] == "skipped") { row["termination"] = "not_started"; row["execution_time_ms"] = nullptr; row["started"] = false; row["is_optimal"] = false; row["internal_executions"] = 0; }
        if (row["status"] == "timeout") { row["termination"] = "time_limit"; row["is_optimal"] = false; }
        row["experimental_inconsistency"] = ref.inconsistent;
        row["quality_valid"] = !ref.inconsistent && row["is_valid"] == true;
        if (ref.inconsistent) { row["reported_is_optimal"] = row["is_optimal"]; row["is_optimal"] = false; }
        row["optimal_distance"] = ref.optimum && !ref.inconsistent ? Json(*ref.optimum) : Json(nullptr);
        row["optimality_gap_percent"] = nullptr;
        row["reference_distance"] = ref.inconsistent && ref.optimum ? Json(*ref.optimum) : Json(nullptr);
        row["optimality_gap_status"] = ref.inconsistent ? "inconsistent_reference" : "no_valid_route";
        row["optimality_gap_reason"] = ref.inconsistent ? "Reference withdrawn; see inconsistency evidence and original costs" : "No valid tour";
        if (!ref.inconsistent && row["is_valid"] == true) {
            auto gap = numeric::calculate_optimality_gap(row.at("total_distance").get<double>(),ref.optimum,row.at("city_count").get<std::size_t>());
            row["optimality_gap_percent"] = gap.value ? Json(*gap.value) : Json(nullptr);
            row["optimality_gap_status"] = numeric::gap_status_name(gap.status);
            row["optimality_gap_reason"] = gap.reason;
        }
        csv_row(raw,raw_columns(),row); csv_row(memory,memoryColumns,row);
        const double n = row["city_count"].get<double>(); row["n_squared"] = n*n;
        row["log_n_squared_times_two_power_n"] = 2*std::log(n)+n*std::log(2.0); row["log_n_factorial"] = std::lgamma(n+1);
        row["observed_passes_plus_one_times_n_squared"] = row["passes"].is_number() ? Json((row["passes"].get<double>()+1)*n*n) : Json(nullptr);
        csv_row(complexity,complexityColumns,row);
        if (comma) package << ','; package << row.dump(); comma = true;
        const auto groupKey = row["algorithm"].dump()+row["city_count"].dump()+row["distribution"].dump()+row["scale"].dump();
        const auto instanceKey = row["instance_id"].get<std::string>()+row["algorithm"].get<std::string>();
        for (auto* group : {&groups[groupKey],&instanceGroups[instanceKey]}) {
            if (group->identity.is_null()) group->identity = {{"algorithm",row["algorithm"]},{"city_count",row["city_count"]},{"distribution",row["distribution"]},{"scale",row["scale"]},{"seed",row["seed"]},{"instance_id",row["instance_id"]}};
            ++group->count; const auto status = row["status"].get<std::string>();
            if (status == "completed") ++group->completed; else if (status == "skipped") ++group->skipped; else if (status == "timeout") ++group->timeouts; else ++group->errors;
            if (row["is_valid"] == true) ++group->valid;
            if (ref.inconsistent) ++group->inconsistent;
            if (row["is_optimal"] == true && !ref.inconsistent) ++group->optimal;
            if (status == "completed" && row["is_valid"] == true && row["execution_time_ms"].is_number()) {
                group->times.push_back(row["execution_time_ms"].get<double>());
                if (!ref.inconsistent) { append(group->distance,row,"total_distance"); append(group->gap,row,"optimality_gap_percent"); append(group->improvement,row,"improvement_percent"); }
            }
        }
    }
    const std::vector<std::string> summaryColumns{"algorithm","city_count","distribution","scale","executions","completed","skipped","timeouts","errors","sample_count","time_min_ms","time_max_ms","time_mean_ms","time_median_ms","time_stddev_ms","time_p95_ms","distance_mean","optimality_gap_mean_percent","improvement_mean_percent","valid_rate","proven_optimal_rate","instance_count","inconsistent_results"};
    const std::vector<std::string> qualityColumns{"instance_id","seed","algorithm","city_count","distribution","scale","executions","completed","skipped","timeouts","errors","time_mean_ms","time_median_ms","time_stddev_ms","distance_mean","optimality_gap_mean_percent","improvement_mean_percent","valid_rate","proven_optimal_rate","inconsistent_results"};
    for (const auto& c : summaryColumns) header[c] = c;
    std::ofstream summary(directory/"summary_results.csv"); csv_row(summary,summaryColumns,header);
    for (const auto& c : qualityColumns) header[c] = c; csv_row(quality,qualityColumns,header);
    Json summaryRows = Json::array();
    for (auto* collection : {&groups,&instanceGroups}) for (auto& pair : *collection) {
        auto& g = pair.second; Json row = g.identity; row.update(stats_json(statistics(g.times)));
        row.update({{"executions",g.count},{"completed",g.completed},{"skipped",g.skipped},{"timeouts",g.timeouts},{"errors",g.errors},
            {"distance_mean",optional(balanced_mean(g.distance))},{"optimality_gap_mean_percent",optional(balanced_mean(g.gap))},
            {"improvement_mean_percent",optional(balanced_mean(g.improvement))},{"valid_rate",static_cast<double>(g.valid)/g.count},
            {"proven_optimal_rate",static_cast<double>(g.optimal)/g.count},{"instance_count",g.distance.size()},{"inconsistent_results",g.inconsistent}});
        if (collection == &groups) { csv_row(summary,summaryColumns,row); summaryRows.push_back(row); }
        else csv_row(quality,qualityColumns,row);
    }
    package << "],\"summary\":" << summaryRows.dump() << '}'; package.flush(); checked(package);
    for (auto* stream : {&raw,&summary,&quality,&memory,&complexity}) { stream->flush(); checked(*stream); }
    document("summary.json",summaryRows);
    return {{"rows",total},{"groups",summaryRows.size()},{"directory",directory.string()}};
}
}
