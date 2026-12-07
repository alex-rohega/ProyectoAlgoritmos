#include <nlohmann/json.hpp>
#include <arpa/inet.h>
#include <sys/socket.h>
#include <sys/wait.h>
#include <unistd.h>
#include <signal.h>
#include <chrono>
#include <algorithm>
#include <atomic>
#include <iostream>
#include <stdexcept>
#include <thread>
using Json = nlohmann::json;
struct Reply { int status; Json body; };
Reply request(int port, const std::string& path, const std::string& body = "", bool post = false) {
    int fd = socket(AF_INET,SOCK_STREAM,0); if (fd < 0) throw std::runtime_error("socket");
    sockaddr_in address{}; address.sin_family = AF_INET; address.sin_port = htons(port); address.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    if (connect(fd,reinterpret_cast<sockaddr*>(&address),sizeof(address)) != 0) { close(fd); throw std::runtime_error("connect"); }
    timeval timeout{10,0}; setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof(timeout));
    std::string raw = std::string(post ? "POST " : "GET ")+path+" HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: "+std::to_string(body.size())+"\r\nConnection: close\r\n\r\n"+body;
    std::size_t sent = 0;
    while (sent < raw.size()) { auto n = send(fd,raw.data()+sent,raw.size()-sent,MSG_NOSIGNAL); if (n <= 0) { close(fd); throw std::runtime_error("send"); } sent += static_cast<std::size_t>(n); }
    std::string response; char buffer[4096]; ssize_t bytes;
    while ((bytes = recv(fd,buffer,sizeof(buffer),0)) > 0) response.append(buffer,static_cast<std::size_t>(bytes)); close(fd);
    const auto split = response.find("\r\n\r\n"); if (split == std::string::npos) throw std::runtime_error("Invalid HTTP response");
    return {std::stoi(response.substr(9,3)),Json::parse(response.substr(split+4))};
}
void check(bool ok) { if (!ok) throw std::runtime_error("HTTP assertion failed"); }
int main(int argc, char** argv) {
    if (argc != 2) return 1;
    int probe = socket(AF_INET,SOCK_STREAM,0); sockaddr_in address{}; address.sin_family = AF_INET; address.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    if (bind(probe,reinterpret_cast<sockaddr*>(&address),sizeof(address)) != 0) return 1;
    socklen_t size = sizeof(address); getsockname(probe,reinterpret_cast<sockaddr*>(&address),&size); int port = ntohs(address.sin_port); close(probe);
    const auto portText = std::to_string(port); pid_t child = fork();
    if (child == 0) { execl(argv[1],argv[1],"--port",portText.c_str(),nullptr); _exit(127); }
    if (child < 0) return 1;
    int result = 0;
    try {
        bool ready = false;
        for (int i = 0; i < 100; ++i) { try { ready = request(port,"/api/health").status == 200; } catch (...) {} if (ready) break; std::this_thread::sleep_for(std::chrono::milliseconds(30)); }
        check(ready);
        check(request(port,"/api/health").body["version"] == "1.0.0");
        const auto lobby = request(port,"/api/lobby"); check(lobby.body["world"]["width"] == 1200 && lobby.body["portals"].size() == 2);
        check(request(port,"/api/color/status").body["ready"] == false);
        check(request(port,"/api/traveler/status").body["ready"] == true);
        const auto catalog=request(port,"/api/traveler/algorithms").body;check(catalog.size()==2 && catalog[0]["id"]=="held_karp" && catalog[1]["id"]=="kenny_recursive");
        const auto generated = request(port,"/api/traveler/generate",R"({"cityCount":6,"seed":42})",true); check(generated.status == 200);
        Json in = {{"inputMode","coordinates"},{"cities",generated.body["cities"]},{"startCityId",0},{"algorithm","held_karp"}};
        auto solution = request(port,"/api/traveler/solve",in.dump(),true); check(solution.status == 200 && solution.body["isOptimal"] == true && solution.body["isValid"] == true);
        for(const auto* retired:{"brute_force","nearest_neighbor","two_opt"}) {in["algorithm"]=retired;check(request(port,"/api/traveler/solve",in.dump(),true).status==400);in["algorithms"]={"held_karp",retired};check(request(port,"/api/traveler/compare",in.dump(),true).status==400);}in["algorithm"]="held_karp";
        in["algorithms"] = {"held_karp","kenny_recursive"};
        auto compared = request(port,"/api/traveler/compare",in.dump(),true); check(compared.status == 200 && compared.body["results"].size() == 2 && !compared.body["optimalDistance"].is_null());
        in["inputMode"] = "matrix"; in["distances"] = generated.body["distances"];
        check(request(port,"/api/traveler/solve",in.dump(),true).body["isValid"] == true);
        check(request(port,"/api/traveler/solve","{",true).status == 400);
        in["distances"][0][1] = -1; check(request(port,"/api/traveler/solve",in.dump(),true).status == 400);
        check(request(port,"/api/traveler/generate",R"({"cityCount":201})",true).status == 400);
        check(request(port,"/api/traveler/generate",R"({"cityCount":201,"profile":"experimental"})",true).status == 400);
        Json webSafety = {{"inputMode","coordinates"},{"cities",generated.body["cities"]},{"startCityId",0},{"algorithm","held_karp"},{"limits",{{"profile","experimental"},{"heldKarpCities",22}}}};
        check(request(port,"/api/traveler/solve",webSafety.dump(),true).status == 400);
        webSafety["limits"] = {{"timeBudgetMs",30000}}; check(request(port,"/api/traveler/solve",webSafety.dump(),true).status == 400);
        webSafety["limits"] = {{"memoryBudgetBytes",512*1024*1024}}; check(request(port,"/api/traveler/solve",webSafety.dump(),true).status == 400);
        auto bigger = request(port,"/api/traveler/generate",R"({"cityCount":19})",true);
        in["cities"] = bigger.body["cities"]; in["inputMode"] = "coordinates";
        auto skipped = request(port,"/api/traveler/solve",in.dump(),true);
        check(skipped.status == 200 && skipped.body["status"] == "skipped" && skipped.body["isOptimal"] == false);
        check(skipped.body["termination"] == "not_started" && skipped.body["executionTimeMs"].is_null() && skipped.body["started"] == false);
        Json memoryInput = {{"inputMode","coordinates"},{"cities",generated.body["cities"]},{"startCityId",0},{"algorithm","held_karp"},{"limits",{{"totalMemoryBudgetBytes",1}}}};
        auto memorySkip = request(port,"/api/traveler/solve",memoryInput.dump(),true);
        check(memorySkip.status == 200 && memorySkip.body["status"] == "skipped" && memorySkip.body["reasonCode"] == "total_memory_limit" && memorySkip.body["executionTimeMs"].is_null());
        check(memorySkip.body["estimatedTotalMemoryBytes"].get<std::uint64_t>() == memorySkip.body["inputMatrixMemoryBytes"].get<std::uint64_t>()+memorySkip.body["estimatedAuxiliaryMemoryBytes"].get<std::uint64_t>());
        memoryInput["limits"] = {{"totalMemoryBudgetBytes",512*1024*1024}}; check(request(port,"/api/traveler/solve",memoryInput.dump(),true).status == 400);
        auto malformed = request(port,"/api/traveler/solve","{",true); check(malformed.body["termination"] == "invalid_input");
        auto busyInput = request(port,"/api/traveler/generate",R"({"cityCount":18})",true);
        in["cities"] = busyInput.body["cities"]; in["algorithm"] = "held_karp"; in["limits"] = {{"timeBudgetMs",200}};
        std::atomic<int> waiting{0}; std::atomic<bool> go{false};
        std::vector<int> codes(4); std::vector<std::thread> clients;
        const std::string concurrentBody = in.dump();
        for (int i = 0; i < 4; ++i) clients.emplace_back([&,i] {
            ++waiting; while (!go.load()) std::this_thread::yield();
            try { codes[i] = request(port,"/api/traveler/solve",concurrentBody,true).status; } catch (...) { codes[i] = 0; }
        });
        while (waiting.load() != 4) std::this_thread::yield(); go = true;
        for (auto& client : clients) client.join();
        check(std::count(codes.begin(),codes.end(),200) >= 1 && std::count(codes.begin(),codes.end(),429) >= 1);
        check(request(port,"/api/health").status == 200);
        std::cout << "HTTP endpoints and existing modules passed\n";
    } catch (const std::exception& e) { std::cerr << e.what() << '\n'; result = 1; }
    kill(child,SIGTERM); waitpid(child,nullptr,0); return result;
}
