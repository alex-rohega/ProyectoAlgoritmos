// Live integration smoke check. This does not write benchmark results or modify the backend.
import assert from 'node:assert/strict';
const base = process.argv[2] ?? 'http://localhost:18080';
const ids = ['held_karp', 'kenny_recursive'];
const call = async (endpoint, body) => {
  const response = await fetch(`${base}/api/traveler/${endpoint}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  assert.equal(response.ok, true, `${endpoint}: HTTP ${response.status}`); return response.json();
};
assert.equal((await call('status')).ready, true);
const algorithms = await call('algorithms');
assert.deepEqual(algorithms.map(a=>a.id),ids);
const instance = { cities: [{id:0,name:'A',x:0,y:0},{id:1,name:'B',x:1,y:0},{id:2,name:'C',x:1,y:1},{id:3,name:'D',x:0,y:1}], inputMode: 'coordinates', startCityId: 0, limits: {timeBudgetMs:1000} };
const report = [];
for (const algorithm of ids) {
  const result = await call('solve', { ...instance, algorithm });
  assert.equal(result.isValid, true, algorithm);
  report.push({ algorithm, status: result.status, isValid: result.isValid, result });
}
const compared = await call('compare', { ...instance, algorithms: ids });
assert.equal(compared.results.length, 2);
assert.ok(compared.results.every(r => r.isValid));
console.log(JSON.stringify({base, checkedAt: new Date().toISOString(), algorithms: report, comparison: compared}, null, 2));
