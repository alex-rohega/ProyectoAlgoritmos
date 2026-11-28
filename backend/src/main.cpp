#include "http_server.hpp"
#include "routes.hpp"

#include <csignal>
#include <cstdlib>
#include <iostream>
#include <string>

namespace {

proyecto::HttpServer* g_server = nullptr;

void handle_signal(int) {
    if (g_server != nullptr) {
        g_server->stop();
    }
}

void print_usage(const char* prog) {
    std::cout << "Usage: " << prog << " [--port <port>] [--static-dir <path>]\n";
}

}  // namespace

int main(int argc, char* argv[]) {
    int port = 8080;
    if (const char* env_port = std::getenv("PORT")) {
        try {
            int parsed = std::stoi(env_port);
            if (parsed > 0 && parsed <= 65535) {
                port = parsed;
            }
        } catch (...) {
        }
    }

    std::string static_dir;

    for (int i = 1; i < argc; ++i) {
        std::string arg = argv[i];
        if (arg == "--port" && i + 1 < argc) {
            try {
                int parsed = std::stoi(argv[++i]);
                if (parsed > 0 && parsed <= 65535) {
                    port = parsed;
                } else {
                    std::cerr << "Invalid port number: " << argv[i] << '\n';
                    return 1;
                }
            } catch (...) {
                std::cerr << "Invalid port argument: " << argv[i] << '\n';
                return 1;
            }
        } else if (arg == "--static-dir" && i + 1 < argc) {
            static_dir = argv[++i];
        } else if (arg == "--help" || arg == "-h") {
            print_usage(argv[0]);
            return 0;
        } else {
            std::cerr << "Unknown argument: " << arg << '\n';
            print_usage(argv[0]);
            return 1;
        }
    }

    proyecto::HttpServer server;
    g_server = &server;
    std::signal(SIGINT, handle_signal);
    std::signal(SIGTERM, handle_signal);

    proyecto::register_routes(server);
    if (!static_dir.empty()) {
        server.set_static_dir(static_dir);
    }

    std::cout << "==============================================\n"
              << " ProyectoAlgoritmos C++17 Backend\n"
              << " Listening on: http://localhost:" << port << '\n'
              << " Health check: http://localhost:" << port << "/api/health\n"
              << " Lobby API:    http://localhost:" << port << "/api/lobby\n";
    if (!static_dir.empty()) {
        std::cout << " Static dir:   " << static_dir << '\n'
                  << " Lobby UI:     http://localhost:" << port << "/home\n";
    }
    std::cout << "==============================================\n" << std::flush;

    if (!server.listen("0.0.0.0", port)) {
        g_server = nullptr;
        return 1;
    }

    g_server = nullptr;
    std::cout << "Server stopped.\n";
    return 0;
}
