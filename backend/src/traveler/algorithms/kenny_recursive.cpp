#include "kenny_recursive.hpp"
#include "common.hpp"
#include "traveler/utils/resources.hpp"
#include <cmath>
#include <limits>
namespace proyecto::traveler {
namespace {
void visit(const TspInstance& in, std::size_t origin, std::size_t current,
           std::vector<int>& visited, std::vector<std::size_t>& path,
           double distance, TspResult& result, Deadline deadline) {
    if (Clock::now() >= deadline) { timeout(result); return; }
    const auto n=in.cities.size();
    if (path.size()==n) {
        const double back=in.distances[current][origin], total=distance+back;
        if (!std::isfinite(back)||!std::isfinite(total)) return;
        for(auto index:path) result.route.push_back(in.cities[index].id);
        result.route.push_back(in.cities[origin].id);result.totalDistance=total;result.isValid=true;
        return;
    }
    std::size_t next=n; double best=std::numeric_limits<double>::infinity();
    for(std::size_t i=0;i<n;++i) if(!visited[i]) {
        ++result.metrics.candidateEvaluations;
        const double edge=in.distances[current][i];
        if(std::isfinite(edge)&&edge>=0&&edge<best){best=edge;next=i;}
    }
    if(next==n||!std::isfinite(distance+best)) return;
    visited[next]=1;path.push_back(next);
    visit(in,origin,next,visited,path,distance+best,result,deadline);
    path.pop_back();visited[next]=0;
}
}
TspResult kenny_recursive(const TspInstance& in,const Limits& limits,Deadline deadline) {
    TspResult r;r.algorithm="kenny_recursive";
    const auto n=in.cities.size();
    auto invalid=[&](const char* reason){r.status="error";r.completed=false;r.termination="invalid_input";r.reasonCode="invalid_input";r.reason=reason;return r;};
    if(n==0||n>2000||in.distances.size()!=n)return invalid("Invalid graph dimensions");
    std::size_t origin=n;
    for(std::size_t i=0;i<n;++i){if(in.cities[i].id==in.startCityId)origin=i;
        if(in.distances[i].size()!=n)return invalid("Matrix must be square");
        for(double weight:in.distances[i])if(std::isnan(weight)||weight<0)return invalid("Invalid edge weight");
        for(std::size_t j=0;j<i;++j)if(in.cities[i].id==in.cities[j].id)return invalid("Duplicate city ID");
    }
    if(origin==n)return invalid("Unknown origin");
    if(n>maximum_cities(limits.profile)){skip(r,"city_limit","Recursive city limit exceeded");return r;}
    std::vector<int> visited(n,0);std::vector<std::size_t> path;path.reserve(n);r.route.reserve(n+1);
    visited[origin]=1;path.push_back(origin);r.started=true;
    visit(in,origin,origin,visited,path,0,r,deadline);
    if(!r.isValid&&r.status!="timeout"){r.status="error";r.completed=false;r.termination="invalid_input";r.reasonCode="no_valid_route";r.reason="Greedy choice cannot complete a finite tour; no alternative searched";}
    return r;
}
}
