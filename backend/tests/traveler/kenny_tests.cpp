#include "traveler/algorithms/kenny_recursive.hpp"
#include "traveler/services/json_api.hpp"
#include <limits>
#include <iostream>
#include <set>
using namespace proyecto::traveler;
int main(){int checks=0;auto check=[&](bool ok){++checks;if(!ok)throw std::runtime_error("Kenny regression failed at "+std::to_string(checks));};
 TspInstance in;in.distances={{0,10,15,20},{10,0,35,25},{15,35,0,30},{20,25,30,0}};for(int i=0;i<4;i++)in.cities.push_back({i,std::to_string(i)});
 auto run=[&]{return kenny_recursive(in,Limits{},Clock::now()+std::chrono::seconds(5));};
 auto r=run();check(r.isValid&&r.totalDistance==80&&r.route==std::vector<int>({0,1,3,2,0})&&!r.isOptimal);
 in.startCityId=2;r=run();check(r.route.front()==2&&r.route.back()==2);
 in.startCityId=0;in.cities.push_back({99,"Fifth"});in.distances.assign(5,std::vector<double>(5,1));for(int i=0;i<5;i++)in.distances[i][i]=0;
 r=run();check(r.isValid&&r.route==std::vector<int>({0,1,2,3,99,0}));check(std::set<int>(r.route.begin(),r.route.end()).size()==5);
 in.cities[1].id=30;in.cities[2].id=10;r=run();check(r.route[1]==30);
 in.distances[1].pop_back();check(!run().isValid);in.distances[1].push_back(1);
 in.distances[0][1]=-1;check(!run().isValid);in.distances[0][1]=std::numeric_limits<double>::quiet_NaN();check(!run().isValid);
 in.distances.assign(5,std::vector<double>(5,std::numeric_limits<double>::infinity()));check(!run().isValid);
 in.distances.assign(5,std::vector<double>(5,1));in.distances[4][0]=std::numeric_limits<double>::infinity();check(!run().isValid);
 in.cities={{77,"Single"}};in.startCityId=77;in.distances={{0}};r=run();check(r.isValid&&r.route==std::vector<int>({77,77})&&r.totalDistance==0);
 r=kenny_recursive(in,Limits{},Clock::now());check(r.status=="timeout"&&!r.isOptimal&&r.route.empty());
 Json request={{"algorithms",{"held_karp","brute_force","nearest_neighbor","two_opt","kenny_recursive"}},{"inputMode","matrix"},{"startCityId",7},{"cities",{{{"id",7}},{{"id",42}}}},{"distances",{{0,5},{5,0}}}};
 auto comparison=process_request("compare",request);check(comparison["results"].size()==5);for(const auto& row:comparison["results"]){check(row["isValid"]==true&&row["totalDistance"]==10);if(row["algorithm"]=="kenny_recursive")check(row["isOptimal"]==false&&row["errorPercent"]==0);}
 std::cout<<checks<<" Kenny checks passed\n";
}
