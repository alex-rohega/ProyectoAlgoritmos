#include "routes.hpp"
#include "graph_coloring.hpp"

namespace proyecto {

void register_routes(HttpServer& server) {
    server.get("/api/health", [](const HttpRequest&) {
        return HttpResponse::json(
            200,
            "OK",
            R"({"status":"ok","service":"ProyectoAlgoritmos C++ Backend","version":"1.0.0"})"
        );
    });

    server.get("/api/lobby", [](const HttpRequest&) {
        const std::string payload = R"json({
  "world": {
    "width": 1200,
    "height": 700
  },
  "spawn": {
    "x": 600,
    "y": 470
  },
  "character": {
    "name": "Explorer",
    "description": "Main character wearing eyeglasses and a long sleeve shirt"
  },
  "portals": [
    {
      "id": "color",
      "route": "/color",
      "title": "Graph Coloring",
      "subtitle": "Chromatic Number & Vertex Coloring",
      "accentColor": "#f43f5e",
      "secondaryColor": "#38bdf8",
      "x": 290,
      "y": 265,
      "status": "ready"
    },
    {
      "id": "traveler",
      "route": "/traveler",
      "title": "Traveler (TSP)",
      "subtitle": "Shortest Tour & Route Optimization",
      "accentColor": "#f59e0b",
      "secondaryColor": "#2dd4bf",
      "x": 910,
      "y": 265,
      "status": "coming_soon"
    }
  ]
})json";
        return HttpResponse::json(200, "OK", payload);
    });

    server.get("/api/color/status", [](const HttpRequest&) {
        return HttpResponse::json(
            200,
            "OK",
            R"json({"portal":"color","title":"Graph Coloring","ready":true,"message":"Graph Coloring C++17 solver online (Welsh-Powell, DSATUR, Backtracking)."})json"
        );
    });

    server.get("/api/color/algorithms", [](const HttpRequest&) {
        return HttpResponse::json(200, "OK", algorithms_metadata_json());
    });

    server.post("/api/color/solve", [](const HttpRequest& req) {
        SolveRequest solve_req;
        std::string err;
        if (!parse_solve_request(req.body, solve_req, err)) {
            return HttpResponse::json(
                400,
                "Bad Request",
                std::string(R"json({"error":")json") + err + R"json("})json"
            );
        }
        ColoringResult result;
        if (!solve_graph_coloring(solve_req, result, err)) {
            return HttpResponse::json(
                400,
                "Bad Request",
                std::string(R"json({"error":")json") + err + R"json("})json"
            );
        }
        return HttpResponse::json(200, "OK", serialize_coloring_result(result));
    });

    server.get("/api/traveler/status", [](const HttpRequest&) {
        return HttpResponse::json(
            200,
            "OK",
            R"json({"portal":"traveler","title":"Traveler (TSP)","ready":false,"message":"Traveler portal module is ready to be implemented on its feature branch."})json"
        );
    });
}

}  // namespace proyecto
