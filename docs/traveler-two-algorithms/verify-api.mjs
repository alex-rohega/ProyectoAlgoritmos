// Functional integration inputs, not experimental measurements or fabricated API results.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const base=process.argv[2]??'http://localhost:18080';
const ids=['held_karp','kenny_recursive'],checks=[];
async function call(path,body,status=200){
 const response=await fetch(base+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined);
 const result=await response.json();assert.equal(response.status,status,path);return result;
}
const matrix=(n,kind='equal')=>({inputMode:'matrix',startCityId:10,cities:Array.from({length:n},(_,i)=>({id:10+i*7,name:String(i)})),distances:Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?0:kind==='zero'?0:kind==='chain'?Math.abs(i-j)===1?1:i+j===n-1&&(i===0||j===0)?n*n+10:2:1))});
function valid(instance,result){
 assert.equal(result.isValid,true);assert.equal(result.route.length,instance.cities.length+1);
 assert.equal(result.route[0],instance.startCityId);assert.equal(result.route.at(-1),instance.startCityId);
 assert.equal(new Set(result.route.slice(0,-1)).size,instance.cities.length);
 const indices=new Map(instance.cities.map((c,i)=>[c.id,i]));
 const total=result.route.slice(1).reduce((sum,id,i)=>sum+instance.distances[indices.get(result.route[i])][indices.get(id)],0);
 assert.ok(Math.abs(total-result.totalDistance)<1e-7*Math.max(1,total));assert.ok(result.executionTimeMs>=0);
}
const catalog=await call('/api/traveler/algorithms');assert.deepEqual(catalog.map(a=>a.id),ids);
assert.equal(catalog[0].maxCities,18);assert.equal(catalog[1].maxCities,200);
const small=matrix(8,'chain');
for(const algorithm of ids){const result=await call('/api/traveler/solve',{...small,algorithm});valid(small,result);checks.push({test:'solve',algorithm,result});}
for(const algorithm of ['brute_force','nearest_neighbor','two_opt']){
 const solve=await call('/api/traveler/solve',{...small,algorithm},400);
 const compare=await call('/api/traveler/compare',{...small,algorithms:['held_karp',algorithm]},400);
 assert.equal(solve.reasonCode,'invalid_input');checks.push({test:'retired-rejected',algorithm,solve,compare});
}
for(const [name,input,limits]of [
 ['compare-real-gap',small,undefined],['zero-reference',matrix(4,'zero'),undefined],
 ['held-karp-city-omission',matrix(19),undefined],['held-karp-memory-omission',matrix(10),{memoryBudgetBytes:4000}],
 ['held-karp-timeout',matrix(18),{timeBudgetMs:5}],['kenny-web-capacity',matrix(200),undefined]
]){
 const result=await call('/api/traveler/compare',{...input,limits,algorithms:ids});
 assert.deepEqual(result.results.map(r=>r.algorithm),ids);const [hk,kenny]=result.results;valid(input,kenny);assert.equal(kenny.completed,true);assert.equal(kenny.isOptimal,false);
 if(name==='compare-real-gap'){valid(input,hk);assert.ok(kenny.totalDistance>hk.totalDistance);assert.ok(Math.abs(kenny.errorPercent-(kenny.totalDistance-hk.totalDistance)/hk.totalDistance*100)<1e-7);}
 else if(name==='zero-reference'){assert.equal(result.optimalDistance,0);assert.equal(kenny.errorPercent,0);}
 else {assert.equal(hk.completed,false);assert.equal(result.optimalDistance,null);assert.equal(kenny.errorPercent,null);assert.equal(hk.status,name==='held-karp-timeout'?'timeout':'skipped');}
 checks.push({test:name,cityCount:input.cities.length,result});
}
const lobby=await call('/api/lobby'),color=await call('/api/color/status');assert.equal(lobby.portals.length,2);assert.equal(color.ready,false);
const report={base,checkedAt:new Date().toISOString(),catalog,checks,lobbyAndColorPreserved:true};
await writeFile(new URL('./api-verification.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:checks.length,catalog:catalog.map(a=>a.id),cases:checks.map(c=>c.test)}));
