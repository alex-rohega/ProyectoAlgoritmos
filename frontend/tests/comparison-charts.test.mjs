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
const comparison = { optimalDistance: 100, experimentalInconsistency: false };
test("charts retain real zeros and never convert missing values to zero", () => {
  assert.equal(comparisonValue(row, "gap", comparison), 0);
  assert.equal(
    comparisonValue({ ...row, errorPercent: null }, "gap", comparison),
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
test("unknown or inconsistent references cannot produce a quality bar", () => {
  assert.equal(
    comparisonValue(row, "gap", { ...comparison, optimalDistance: null }),
    null,
  );
  assert.equal(
    comparisonValue(row, "gap", {
      ...comparison,
      experimentalInconsistency: true,
    }),
    null,
  );
});
test("invalid numeric inputs are not drawable observations", () => {
  for (const value of [-1, NaN, Infinity]) {
    assert.equal(
      comparisonValue({ ...row, errorPercent: value }, "gap", comparison),
      null,
    );
    assert.equal(comparisonBarFraction(value, 10), null);
  }
});
