import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";
import plugin, {
  readAlgorithmSources,
  sourceFiles,
} from "../algorithm-source-plugin.mjs";
const source = await readFile(
  new URL("../src/components/traveler/cppHighlight.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const { cppTokens, highlightedLines } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);
test("all five source bundles exactly match the authorized files", async () => {
  const sources = await readAlgorithmSources();
  assert.equal(Object.keys(sources).length, 5);
  for (const [id, files] of Object.entries(sources)) {
    assert.deepEqual(
      files.map((f) => f.name),
      sourceFiles[id],
    );
    for (const file of files) {
      assert.match(file.name, /^[a-z_]+\.(cpp|hpp)$/);
      assert.equal(
        file.content,
        await readFile(
          new URL(
            `../../backend/src/traveler/algorithms/${file.name}`,
            import.meta.url,
          ),
          "utf8",
        ),
      );
      assert.equal(
        highlightedLines(file.content).length,
        file.content.split("\n").length,
      );
      assert.equal(
        cppTokens(file.content)
          .map((t) => t.text)
          .join(""),
        file.content,
      );
    }
  }
  assert.ok(sources.two_opt.some((f) => f.name === "nearest_neighbor.cpp"));
  const k = sources.kenny_recursive[0].content;
  assert.ok(
    k.includes("void visit(") && k.includes("TspResult kenny_recursive("),
  );
});
test("source generation reads fresh files each time and rejects arbitrary module requests", async () => {
  assert.deepEqual(await readAlgorithmSources(), await readAlgorithmSources());
  const instance = plugin();
  assert.equal(instance.resolveId("../../.env"), undefined);
  assert.equal(
    await instance.load.call(
      { addWatchFile() {} },
      "virtual:traveler-algorithm-sources/../../.env",
    ),
    undefined,
  );
  let watched = [];
  const code = await instance.load.call(
    {
      addWatchFile(path) {
        watched.push(path);
      },
    },
    "\0virtual:traveler-algorithm-sources",
  );
  assert.ok(code.startsWith("export default "));
  assert.equal(watched.length, 11);
  const invalidated = [], messages = [], module = {};
  const server = {moduleGraph:{getModuleById(){return module;},invalidateModule(value){invalidated.push(value);}},ws:{send(message){messages.push(message);}}};
  assert.deepEqual(instance.handleHotUpdate({file:watched[0],server}),[]);
  assert.deepEqual(invalidated,[module]);
  assert.deepEqual(messages,[{type:'full-reload'}]);
  assert.equal(instance.handleHotUpdate({file:'not-an-authorized-source.env',server}),undefined);
  assert.equal(messages.length,1);
});
test("highlighting preserves comments, indentation, unsafe HTML strings and multiline state as text", () => {
  const code =
    '/* hello\ncontinued */\n  const char* s = "<script>alert(1)</script>"; // comment\nreturn 42;\n';
  const tokens = cppTokens(code);
  assert.equal(tokens.map((t) => t.text).join(""), code);
  assert.ok(
    tokens.some((t) => t.kind === "comment" && t.text.includes("continued")),
  );
  assert.ok(
    tokens.some((t) => t.kind === "string" && t.text.includes("<script>")),
  );
  assert.ok(tokens.some((t) => t.kind === "keyword" && t.text === "return"));
  assert.ok(tokens.some((t) => t.kind === "number" && t.text === "42"));
  assert.equal(highlightedLines(code).length, 5);
});
