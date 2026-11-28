#pragma once

#include <atomic>
#include <functional>
#include <map>
#include <string>
#include <unordered_map>

namespace proyecto {

struct HttpRequest {
    std::string method;
    std::string path;
    std::string query;
    std::unordered_map<std::string, std::string> headers;
    std::string body;
};

struct HttpResponse {
    int status_code = 200;
    std::string status_text = "OK";
    std::string content_type = "application/json; charset=utf-8";
    std::string body;
    std::map<std::string, std::string> extra_headers;

    static HttpResponse json(int code, const std::string& status, const std::string& json_body);
    static HttpResponse text(int code, const std::string& status, const std::string& text_body);
};

using RouteHandler = std::function<HttpResponse(const HttpRequest&)>;

class HttpServer {
public:
    HttpServer() = default;
    ~HttpServer();

    HttpServer(const HttpServer&) = delete;
    HttpServer& operator=(const HttpServer&) = delete;

    void get(const std::string& path, RouteHandler handler);
    void post(const std::string& path, RouteHandler handler);
    void set_static_dir(const std::string& dir);

    bool listen(const std::string& host, int port);
    void stop();

private:
    void handle_client(int client_fd) const;
    HttpResponse route_request(const HttpRequest& req) const;
    bool try_serve_static(const std::string& path, HttpResponse& out_resp) const;
    static std::string mime_type_for(const std::string& file_path);

    std::unordered_map<std::string, RouteHandler> get_routes_;
    std::unordered_map<std::string, RouteHandler> post_routes_;
    std::string static_dir_;
    std::atomic<bool> running_{false};
    int listen_fd_{-1};
};

}  // namespace proyecto
