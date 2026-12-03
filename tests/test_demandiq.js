'use strict';
const assert = require('assert');

// Deterministic seeded PRNG (LCG) for reproducible synthetic demand evaluation
function makeRng(seed) {
  let s = seed >>> 0;
  return () => { s = (1664525 * s + 1013904223) >>> 0; return s / 4294967296; };
}

const {forecast:wmaForecast,evaluate,dailySeries}=require('../js/demandiq');
const rng = makeRng(2026);
const datasets = {
  stable: Array.from({ length: 30 }, () => Math.max(0, Math.round(10 + (rng() - 0.5) * 4))),
  trending: Array.from({ length: 30 }, (_, i) => Math.max(0, Math.round(5 + i * 0.4 + (rng() - 0.5) * 2))),
  seasonal: Array.from({ length: 30 }, (_, i) => Math.max(0, Math.round(8 + (i % 7 === 5 || i % 7 === 6 ? 6 : 0) + (rng() - 0.5) * 2))),
  intermittent: Array.from({ length: 30 }, () => (rng() < 0.3 ? Math.round(4 + rng() * 4) : 0)),
  zero: Array.from({ length: 30 }, () => 0),
};

for(const [name,series] of Object.entries(datasets)) {const m=evaluate(series);assert(m.n===23&&Number.isFinite(m.mae));assert(wmaForecast(series)>=0);console.log(name,JSON.stringify(m));}
assert.strictEqual(wmaForecast(datasets.zero),0);assert.strictEqual(evaluate(datasets.zero).wape,null);
assert.deepStrictEqual(dailySeries([{pid:'a',ts:1,qty:2},{pid:'a',ts:3,qty:99},{pid:'b',ts:2,qty:8}], 'a',3,x=>x),[2,0]);
assert.throws(()=>wmaForecast([-1]));console.log('PASS production forecasting tests');

assert.deepStrictEqual(dailySeries([{pid:"a",ts:1,qty:2,txId:"t1"},{pid:"a",ts:1,qty:2,txId:"t1"},{pid:"a",ts:3,qty:99,txId:"t2"}],"a",3,x=>x),[2,0]);
assert.throws(()=>evaluate([1,NaN]));
console.log("PASS duplicate exclusion and invalid evaluation data");
