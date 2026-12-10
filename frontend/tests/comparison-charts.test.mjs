import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";
const source = await readFile(
  new URL("../src/components/traveler/comparisonMetrics.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const { comparisonValue, comparisonBarFraction } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);
const row = {
  status: "completed",
  isValid: true,
  executionTimeMs: 2,
  totalDistance: 100,
  errorPercent: 0,
  estimatedTotalMemoryBytes: 2048,
};
const comparison = { results: [row], optimalDistance: null, experimentalInconsistency: false };
test("charts retain real zeros and never convert missing values to zero", () => {
  assert.equal(comparisonValue(row, "gap", comparison), 0);
  assert.equal(
    comparisonValue({ ...row, totalDistance: null }, "gap", comparison),
    null,
  );
  assert.equal(
    comparisonValue(
      { ...row, estimatedTotalMemoryBytes: undefined },
      "memory",
      comparison,
    ),
    null,
  );
  assert.equal(comparisonBarFraction(0, 0), 0);
  assert.equal(comparisonBarFraction(null, 100), null);
  assert.equal(comparisonBarFraction(25, 100), 0.25);
});
test("timeouts retain valid incumbent costs but do not compete on completion time", () => {
  const timed = { ...row, status: "timeout" };
  assert.equal(comparisonValue(timed, "time", comparison), null);
  assert.equal(comparisonValue(timed, "distance", comparison), 100);
  const skipped = { ...row, status: "skipped", isValid: false };
  assert.equal(comparisonValue(skipped, "time", comparison), null);
  assert.equal(comparisonValue(skipped, "distance", comparison), null);
  assert.equal(comparisonValue(skipped, "memory", comparison), 2048);
});
test("relative differences do not require a certified optimum", () => {
  assert.equal(
    comparisonValue(row, "gap", { ...comparison, optimalDistance: null }),
    0,
  );
  assert.equal(
    comparisonValue(row, "gap", {
      ...comparison,
      experimentalInconsistency: true,
    }),
    0,
  );
});
test("invalid numeric inputs are not drawable observations", () => {
  for (const value of [-1, NaN, Infinity]) {
    assert.equal(
      comparisonValue({ ...row, totalDistance: value }, "gap", comparison),
      null,
    );
    assert.equal(comparisonBarFraction(value, 10), null);
  }
});

test("compares each distance with the best valid route in the same comparison", () => {
  const other = { ...row, totalDistance: 120 };
  const data = { ...comparison, results: [row, other] };
  assert.equal(comparisonValue(row, "gap", data), 0);
  assert.equal(comparisonValue(other, "gap", data), 20);
  const invalid = { ...row, totalDistance: 1, isValid: false };
  assert.equal(comparisonValue(other, "gap", { ...data, results: [...data.results, invalid] }), 20);
  const tied = { ...row, totalDistance: 100.00000000000001 };
  assert.equal(comparisonValue(tied, "gap", { ...comparison, results: [row, tied] }), 0);
});

test("zero references and missing routes never invent a percentage", () => {
  const zero = { ...row, totalDistance: 0 };
  const data = { ...comparison, results: [zero, row] };
  assert.equal(comparisonValue(zero, "gap", data), 0);
  assert.equal(comparisonValue(row, "gap", data), null);
  assert.equal(comparisonValue(row, "gap", { ...comparison, results: [] }), null);
  assert.equal(comparisonValue(row, "gap", { ...comparison, results: [{ ...row, isValid: false }] }), null);
});

test("valid timeout incumbents participate in the distance baseline", () => {
  const timed = { ...row, totalDistance: 80, status: "timeout" };
  const data = { ...comparison, results: [row, timed] };
  assert.equal(comparisonValue(timed, "gap", data), 0);
  assert.equal(comparisonValue(row, "gap", data), 25);
  assert.equal(comparisonValue(timed, "time", data), null);
  const skipped = { ...row, totalDistance: 1, status: "skipped" };
  assert.equal(comparisonValue(skipped, "gap", { ...data, results: [...data.results, skipped] }), null);
});
