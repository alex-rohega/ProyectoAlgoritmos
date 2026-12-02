#include "traveler_routes.hpp"
#include "services/json_api.hpp"
#include <mutex>
#include <stdexcept>
namespace proyecto::traveler {
namespace {
std::mutex executionMutex;
HttpResponse handle(const HttpRequest& request, const std::string& operation) {
    try {
        std::unique_lock<std::mutex> lock(executionMutex,std::try_to_lock);
        if (!lock.owns_lock()) return HttpResponse::json(429,"Too Many Requests",Json({{"status","error"},{"error","Traveler is busy; retry after the current request"}}).dump());
        const auto response = process_request(operation,Json::parse(request.body));
        return HttpResponse::json(200,"OK",response.dump());
    } catch (const Json::exception& e) {
        return HttpResponse::json(400,"Bad Request",Json({{"status","error"},{"termination","invalid_input"},{"reasonCode","invalid_input"},{"error",e.what()}}).dump());
    } catch (const std::invalid_argument& e) {
        return HttpResponse::json(400,"Bad Request",Json({{"status","error"},{"termination","invalid_input"},{"reasonCode","invalid_input"},{"error",e.what()}}).dump());
    } catch (const std::exception&) {
        return HttpResponse::json(500,"Internal Server Error",R"({"status":"error","termination":"internal_error","reasonCode":"internal_error","error":"TSP execution failed"})");
    } catch (...) {
        return HttpResponse::json(500,"Internal Server Error",R"({"status":"error","termination":"internal_error","reasonCode":"internal_error","error":"Unexpected TSP failure"})");
    }
}
}
void register_routes(HttpServer& server) {
    server.get("/api/traveler/status",[](const HttpRequest&) {
        return HttpResponse::json(200,"OK",Json({{"portal","traveler"},{"title","Traveler (TSP)"},
            {"ready",true},{"message","Traveler C++ algorithms available"}}).dump());
    });
    server.get("/api/traveler/algorithms",[](const HttpRequest&) { return HttpResponse::json(200,"OK",algorithms_json().dump()); });
    for (const std::string operation : {"generate","solve","compare"})
        server.post("/api/traveler/"+operation,[operation](const HttpRequest& request) { return handle(request,operation); });
}
}
