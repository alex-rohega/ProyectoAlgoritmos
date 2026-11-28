#include "http_server.hpp"

#include <arpa/inet.h>
#include <netinet/in.h>
#include <poll.h>
#include <signal.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <unistd.h>

#include <algorithm>
#include <cctype>
#include <cerrno>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <sstream>
#include <thread>

namespace fs = std::filesystem;

namespace proyecto {

namespace {

constexpr size_t kMaxHeaderBytes = 64 * 1024;
constexpr size_t kMaxBodyBytes = 1024 * 1024;

std::string to_lower(std::string s) {
    std::transform(s.begin(), s.end(), s.begin(), [](unsigned char c) {
        return static_cast<char>(std::tolower(c));
    });
    return s;
}

std::string trim(const std::string& s) {
    size_t start = 0;
    while (start < s.size() && (s[start] == ' ' || s[start] == '\t' || s[start] == '\r')) {
        ++start;
    }
    size_t end = s.size();
    while (end > start && (s[end - 1] == ' ' || s[end - 1] == '\t' || s[end - 1] == '\r')) {
        --end;
    }
    return s.substr(start, end - start);
}

bool send_all(int fd, const char* data, size_t len) {
    size_t total_sent = 0;
    while (total_sent < len) {
        ssize_t n = ::send(fd, data + total_sent, len - total_sent, 0);
        if (n < 0) {
            if (errno == EINTR) {
                continue;
            }
            return false;
        }
        if (n == 0) {
            return false;
        }
        total_sent += static_cast<size_t>(n);
    }
    return true;
}

bool is_safe_relative_path(const std::string& path) {
    if (path.find("..") != std::string::npos || path.find('\\') != std::string::npos) {
        return false;
    }
    if (path.find('\0') != std::string::npos) {
        return false;
    }
    return true;
}

bool read_file_bytes(const fs::path& file_path, std::string& out_content) {
    std::error_code ec;
    if (!fs::is_regular_file(file_path, ec)) {
        return false;
    }
    std::ifstream ifs(file_path, std::ios::binary | std::ios::ate);
    if (!ifs.is_open()) {
        return false;
    }
    std::ifstream::pos_type size = ifs.tellg();
    if (size < 0) {
        return false;
    }
    out_content.resize(static_cast<size_t>(size));
    ifs.seekg(0, std::ios::beg);
    if (size > 0 && !ifs.read(&out_content[0], size)) {
        return false;
    }
    return true;
}

}  // namespace

HttpResponse HttpResponse::json(int code, const std::string& status, const std::string& json_body) {
    HttpResponse resp;
    resp.status_code = code;
    resp.status_text = status;
    resp.content_type = "application/json; charset=utf-8";
    resp.body = json_body;
    return resp;
}

HttpResponse HttpResponse::text(int code, const std::string& status, const std::string& text_body) {
    HttpResponse resp;
    resp.status_code = code;
    resp.status_text = status;
    resp.content_type = "text/plain; charset=utf-8";
    resp.body = text_body;
    return resp;
}

HttpServer::~HttpServer() {
    stop();
}

void HttpServer::get(const std::string& path, RouteHandler handler) {
    get_routes_[path] = std::move(handler);
}

void HttpServer::post(const std::string& path, RouteHandler handler) {
    post_routes_[path] = std::move(handler);
}

void HttpServer::set_static_dir(const std::string& dir) {
    static_dir_ = dir;
}

void HttpServer::stop() {
    running_.store(false);
    int fd = listen_fd_;
    if (fd >= 0) {
        listen_fd_ = -1;
        ::shutdown(fd, SHUT_RDWR);
        ::close(fd);
    }
}

bool HttpServer::listen(const std::string& host, int port) {
    ::signal(SIGPIPE, SIG_IGN);

    int fd = ::socket(AF_INET, SOCK_STREAM, 0);
    if (fd < 0) {
        std::cerr << "[http_server] socket() failed: " << std::strerror(errno) << '\n';
        return false;
    }

    int opt = 1;
    if (::setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &opt, sizeof(opt)) < 0) {
        std::cerr << "[http_server] setsockopt(SO_REUSEADDR) failed: " << std::strerror(errno) << '\n';
        ::close(fd);
        return false;
    }

    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(static_cast<uint16_t>(port));
    if (host.empty() || host == "0.0.0.0") {
        addr.sin_addr.s_addr = INADDR_ANY;
    } else if (::inet_pton(AF_INET, host.c_str(), &addr.sin_addr) <= 0) {
        std::cerr << "[http_server] invalid bind host: " << host << '\n';
        ::close(fd);
        return false;
    }

    if (::bind(fd, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) < 0) {
        std::cerr << "[http_server] bind() failed on port " << port << ": " << std::strerror(errno) << '\n';
        ::close(fd);
        return false;
    }

    if (::listen(fd, 64) < 0) {
        std::cerr << "[http_server] listen() failed: " << std::strerror(errno) << '\n';
        ::close(fd);
        return false;
    }

    listen_fd_ = fd;
    running_.store(true);

    while (running_.load()) {
        pollfd pfd{};
        pfd.fd = fd;
        pfd.events = POLLIN;
        int ready = ::poll(&pfd, 1, 200);
        if (ready < 0) {
            if (errno == EINTR) {
                continue;
            }
            break;
        }
        if (ready == 0) {
            continue;
        }

        sockaddr_in client_addr{};
        socklen_t client_len = sizeof(client_addr);
        int client_fd = ::accept(fd, reinterpret_cast<sockaddr*>(&client_addr), &client_len);
        if (client_fd < 0) {
            if (errno == EINTR || errno == EAGAIN || errno == EWOULDBLOCK) {
                continue;
            }
            if (!running_.load()) {
                break;
            }
            continue;
        }

        std::thread(&HttpServer::handle_client, this, client_fd).detach();
    }

    return true;
}

void HttpServer::handle_client(int client_fd) const {
    timeval tv{};
    tv.tv_sec = 5;
    tv.tv_usec = 0;
    ::setsockopt(client_fd, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof(tv));
    ::setsockopt(client_fd, SOL_SOCKET, SO_SNDTIMEO, &tv, sizeof(tv));

    std::string raw;
    char buf[4096];
    size_t header_end = std::string::npos;

    while (raw.size() < kMaxHeaderBytes) {
        ssize_t n = ::recv(client_fd, buf, sizeof(buf), 0);
        if (n <= 0) {
            break;
        }
        raw.append(buf, static_cast<size_t>(n));
        header_end = raw.find("\r\n\r\n");
        if (header_end != std::string::npos) {
            break;
        }
    }

    if (header_end == std::string::npos) {
        HttpResponse bad = HttpResponse::json(400, "Bad Request", R"({"error":"Malformed HTTP request"})");
        std::ostringstream oss;
        oss << "HTTP/1.1 " << bad.status_code << " " << bad.status_text << "\r\n"
            << "Content-Type: " << bad.content_type << "\r\n"
            << "Content-Length: " << bad.body.size() << "\r\n"
            << "Access-Control-Allow-Origin: *\r\n"
            << "Connection: close\r\n\r\n"
            << bad.body;
        const std::string msg = oss.str();
        send_all(client_fd, msg.data(), msg.size());
        ::close(client_fd);
        return;
    }

    const std::string header_block = raw.substr(0, header_end);
    std::istringstream hss(header_block);
    std::string request_line;
    if (!std::getline(hss, request_line)) {
        ::close(client_fd);
        return;
    }
    if (!request_line.empty() && request_line.back() == '\r') {
        request_line.pop_back();
    }

    HttpRequest req;
    std::istringstream rlss(request_line);
    std::string target;
    std::string http_version;
    rlss >> req.method >> target >> http_version;

    size_t qpos = target.find('?');
    if (qpos != std::string::npos) {
        req.path = target.substr(0, qpos);
        req.query = target.substr(qpos + 1);
    } else {
        req.path = target;
    }
    if (req.path.empty()) {
        req.path = "/";
    }

    std::string line;
    while (std::getline(hss, line)) {
        if (!line.empty() && line.back() == '\r') {
            line.pop_back();
        }
        size_t colon = line.find(':');
        if (colon != std::string::npos) {
            std::string key = to_lower(trim(line.substr(0, colon)));
            std::string val = trim(line.substr(colon + 1));
            req.headers[key] = val;
        }
    }

    const size_t body_offset = header_end + 4;
    if (raw.size() > body_offset) {
        req.body = raw.substr(body_offset);
    }

    auto cl_it = req.headers.find("content-length");
    if (cl_it != req.headers.end()) {
        size_t content_len = 0;
        try {
            content_len = static_cast<size_t>(std::stoull(cl_it->second));
        } catch (...) {
            content_len = 0;
        }
        content_len = std::min(content_len, kMaxBodyBytes);
        while (req.body.size() < content_len) {
            ssize_t n = ::recv(client_fd, buf, sizeof(buf), 0);
            if (n <= 0) {
                break;
            }
            req.body.append(buf, static_cast<size_t>(n));
        }
        if (req.body.size() > content_len) {
            req.body.resize(content_len);
        }
    }

    HttpResponse resp = route_request(req);

    std::ostringstream out;
    out << "HTTP/1.1 " << resp.status_code << " " << resp.status_text << "\r\n";
    if (!resp.content_type.empty() && resp.status_code != 204) {
        out << "Content-Type: " << resp.content_type << "\r\n";
    }
    out << "Content-Length: " << resp.body.size() << "\r\n"
        << "Access-Control-Allow-Origin: *\r\n"
        << "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
        << "Access-Control-Allow-Headers: Content-Type\r\n";
    for (const auto& kv : resp.extra_headers) {
        out << kv.first << ": " << kv.second << "\r\n";
    }
    out << "Connection: close\r\n\r\n";
    if (req.method != "HEAD" && resp.status_code != 204) {
        out << resp.body;
    }

    const std::string payload = out.str();
    send_all(client_fd, payload.data(), payload.size());
    ::close(client_fd);
}

HttpResponse HttpServer::route_request(const HttpRequest& req) const {
    if (req.method == "OPTIONS") {
        HttpResponse resp;
        resp.status_code = 204;
        resp.status_text = "No Content";
        resp.content_type = "";
        return resp;
    }

    if (req.method == "GET" || req.method == "HEAD") {
        auto it = get_routes_.find(req.path);
        if (it != get_routes_.end()) {
            return it->second(req);
        }
    } else if (req.method == "POST") {
        auto it = post_routes_.find(req.path);
        if (it != post_routes_.end()) {
            return it->second(req);
        }
    }

    if ((req.method == "GET" || req.method == "HEAD") && !static_dir_.empty()) {
        HttpResponse static_resp;
        if (try_serve_static(req.path, static_resp)) {
            return static_resp;
        }
    }

    return HttpResponse::json(404, "Not Found", R"({"error":"Route not found"})");
}

bool HttpServer::try_serve_static(const std::string& path, HttpResponse& out_resp) const {
    if (!is_safe_relative_path(path)) {
        out_resp = HttpResponse::json(400, "Bad Request", R"({"error":"Invalid path"})");
        return true;
    }

    std::error_code ec;
    fs::path root = fs::weakly_canonical(fs::path(static_dir_), ec);
    if (ec || !fs::is_directory(root, ec)) {
        return false;
    }

    std::string rel = path;
    if (!rel.empty() && rel.front() == '/') {
        rel.erase(rel.begin());
    }
    if (rel.empty()) {
        rel = "index.html";
    }

    fs::path candidate = root / rel;
    std::string content;
    if (read_file_bytes(candidate, content)) {
        out_resp.status_code = 200;
        out_resp.status_text = "OK";
        out_resp.content_type = mime_type_for(candidate.string());
        out_resp.body = std::move(content);
        return true;
    }

    // SPA fallback for client-side routes (/home, /color, /traveler, etc.)
    if (path.rfind("/api/", 0) != 0 && path != "/api") {
        fs::path index_file = root / "index.html";
        if (read_file_bytes(index_file, content)) {
            out_resp.status_code = 200;
            out_resp.status_text = "OK";
            out_resp.content_type = "text/html; charset=utf-8";
            out_resp.body = std::move(content);
            return true;
        }
    }

    return false;
}

std::string HttpServer::mime_type_for(const std::string& file_path) {
    fs::path p(file_path);
    std::string ext = to_lower(p.extension().string());
    if (ext == ".html") return "text/html; charset=utf-8";
    if (ext == ".js" || ext == ".mjs") return "application/javascript; charset=utf-8";
    if (ext == ".css") return "text/css; charset=utf-8";
    if (ext == ".svg") return "image/svg+xml";
    if (ext == ".png") return "image/png";
    if (ext == ".jpg" || ext == ".jpeg") return "image/jpeg";
    if (ext == ".ico") return "image/x-icon";
    if (ext == ".json") return "application/json; charset=utf-8";
    if (ext == ".woff2") return "font/woff2";
    return "application/octet-stream";
}

}  // namespace proyecto
