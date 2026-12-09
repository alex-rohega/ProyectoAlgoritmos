import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';
const base = new URL('../src/game/travelerIntro/', import.meta.url);
const compile = async name => ts.transpileModule(await readFile(new URL(name, base), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
const dataUrl = text => `data:text/javascript;base64,${Buffer.from(text).toString('base64')}`;
const configUrl = dataUrl(await compile('introConfig.ts'));
const config = await import(configUrl);
const controllerSource = (await compile('CinematicController.ts')).replace("'./introConfig'", `'${configUrl}'`);
const { CinematicController } = await import(dataUrl(controllerSource));
const tick = (c, seconds) => { for (let i = 0; i < Math.ceil(seconds * 60); i++) c.step(1 / 60); };
const toDialogue = c => { tick(c, config.SCENE_LEAD[c.getFrame().scene] + .2); assert.equal(c.getFrame().dialogueVisible, true); };

test('starts only after interaction, runs the six scenes in order, and waits at every dialog', () => {
  const c = new CinematicController(); tick(c, 60); assert.equal(c.getFrame().sceneTime, 0);
  c.start(); tick(c, config.SCENE_LEAD[0]+.1); assert.equal(c.getFrame().scene, 1);
  for (const scene of [1, 2, 3, 4]) {
    assert.equal(c.getFrame().scene, scene); toDialogue(c);
    for (let i = 0; i < config.DIALOGUES[scene].length; i++) {
      assert.equal(c.getFrame().dialogueIndex, i); assert.equal(c.getFrame().text, config.DIALOGUES[scene][i]);
      tick(c, 20); assert.equal(c.getFrame().scene, scene); assert.equal(c.getFrame().dialogueIndex, i);
      c.advance();
    }
  }
  assert.equal(c.getFrame().leaving, true); tick(c, config.BOARDING.end+.1); assert.equal(c.getFrame().scene, 5);
  tick(c, 12.1); assert.equal(c.getFrame().missionReady, true); assert.equal(c.getSnapshot().missionReady, true);
  const time = c.getFrame().sceneTime; tick(c, 30); assert.equal(c.getFrame().sceneTime, time);
});
test('first interaction completes typing; second advances, and early interactions cannot skip choreography', () => {
  const c = new CinematicController(); c.start(); c.advance(); assert.equal(c.getFrame().scene, 0);
  tick(c, config.SCENE_LEAD[0]+.1); toDialogue(c); assert.equal(c.getFrame().typing, true);
  c.advance(); assert.equal(c.getFrame().typing, false); assert.equal(c.getFrame().visibleCharacters, c.getFrame().text.length); assert.equal(c.getFrame().scene, 1);
  c.advance(); assert.equal(c.getFrame().scene, 2);
});
test('manual pause survives visibility changes; restart resets dialog and departure', () => {
  const c = new CinematicController(); c.start(); tick(c, 2); const time = c.getFrame().sceneTime;
  c.setPaused(true); tick(c, 60); assert.equal(c.getFrame().sceneTime, time);
  c.setHidden(true); c.setHidden(false); assert.equal(c.getFrame().paused, true);
  c.setPaused(false); c.setHidden(true); tick(c, 60); assert.equal(c.getFrame().sceneTime, time);
  c.setHidden(false); tick(c, 1); assert.ok(c.getFrame().sceneTime > time);
  c.restart(); assert.equal(c.getFrame().started, true); assert.equal(c.getFrame().scene, 0); assert.equal(c.getFrame().sceneTime, 0);
});
test('clock is frame-rate independent at normal rates and discards long stalls', () => {
  const a = new CinematicController(), b = new CinematicController(); a.start(); b.start();
  for (let i = 0; i < 60; i++) a.step(1 / 30);
  for (let i = 0; i < 288; i++) b.step(1 / 144);
  assert.ok(Math.abs(a.getFrame().sceneTime - b.getFrame().sceneTime) < 1e-9);
  a.step(300); assert.ok(a.getFrame().sceneTime < 2.11);
});
test('both illustrative tours visit the same destinations exactly once and close at the origin', () => {
  const length = tour => tour.slice(1).reduce((sum, id, i) => {
    const a = config.DEMO_CITIES[tour[i]], b = config.DEMO_CITIES[id];
    return sum + Math.hypot(a.lon - b.lon, a.lat - b.lat);
  }, 0);
  for (const tour of Object.values(config.DEMO_TOURS)) {
    assert.equal(tour[0], tour.at(-1)); assert.equal(tour.length, config.DEMO_CITIES.length + 1);
    assert.equal(new Set(tour.slice(0, -1)).size, config.DEMO_CITIES.length);
  }
  assert.ok(length(config.DEMO_TOURS.short) < length(config.DEMO_TOURS.long));
  assert.deepEqual(config.ALGORITHM_NAMES, ['Held-Karp','Kenny Recursive']);
});
