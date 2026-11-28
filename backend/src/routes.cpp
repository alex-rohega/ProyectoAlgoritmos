#include "routes.hpp"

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
      "status": "coming_soon"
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
            R"json({"portal":"color","title":"Graph Coloring","ready":false,"message":"Color portal module is ready to be implemented on its feature branch."})json"
        );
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
