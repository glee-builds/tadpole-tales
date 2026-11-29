// Tests for src/scenes.js: the background scenes, and the styles that color them.
// Run all tests with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENES, SCENE_IDS, isScene, sceneLabel } from '../src/scenes.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const stickersCss = read('src/stickers.css');
const styles = read('styles.css');

test('10 to 12 scenes, each with a short id, a plain label and some shapes', () => {
  assert.ok(SCENES.length >= 10 && SCENES.length <= 12, `${SCENES.length} scenes`);
  assert.equal(SCENE_IDS.size, SCENES.length, 'ids are unique');
  for (const scene of SCENES) {
    assert.match(scene.id, /^[a-z]{2,12}$/);
    assert.match(scene.label, /^[A-Z][a-z ]+$/);
    assert.ok(scene.shapes.length > 3, scene.id);
  }
});

test('isScene knows only the scene ids, never other values or inherited names', () => {
  for (const id of SCENE_IDS) assert.equal(isScene(id), true);
  for (const bad of ['', 'Forest', ' forest', 'forest ', 'lava', '__proto__', 'constructor', 'toString', 'hasOwnProperty', null, undefined, 7, {}, ['forest'], { id: 'forest' }]) {
    assert.equal(isScene(bad), false, JSON.stringify(bad));
  }
  assert.equal(sceneLabel('sea'), 'Under the sea');
  assert.equal(sceneLabel('lava'), '');
});

test('every shape is a plain SVG shape with a class and finite numbers', () => {
  const allowed = { rect: ['x', 'y', 'width', 'height', 'rx'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], path: ['d'], polygon: ['points'] };
  for (const scene of SCENES) {
    for (const [tag, cls, attributes] of scene.shapes) {
      assert.ok(allowed[tag], `${scene.id}: ${tag}`);
      assert.match(cls, /^sc-[a-z-]+$/);
      for (const [name, value] of Object.entries(attributes)) {
        assert.ok(allowed[tag].includes(name), `${scene.id}: ${tag} ${name}`);
        if (typeof value === 'number') assert.ok(Number.isFinite(value), `${scene.id}: ${tag} ${name} is ${value}`);
        else assert.match(value, /^[-\d., MLHVQTACZmlhvqtacz]+$/, `${scene.id}: ${tag} ${name}`);
      }
    }
  }
});

test('every scene has a background and every shape class has a color', () => {
  for (const scene of SCENES) assert.ok(stickersCss.includes(`.scene-${scene.id}`), `no .scene-${scene.id} in src/stickers.css`);
  const classes = new Set(SCENES.flatMap((scene) => scene.shapes.map(([, cls]) => cls)));
  for (const cls of classes) assert.match(stickersCss, new RegExp(`\\.${cls}[\\s,{]`), `no style for .${cls}`);
});

test('every scene color is a variable at the top of styles.css', () => {
  const sceneCss = stickersCss.slice(stickersCss.indexOf('---------- Scenes'));
  const used = new Set([...sceneCss.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]));
  const root = styles.slice(0, styles.indexOf('}'));
  for (const name of used) assert.ok(root.includes(`${name}:`), `${name} is not set in :root`);
  assert.ok(!/#[0-9a-f]{3,6}\b/i.test(sceneCss), 'a scene color is written out instead of a variable');
});
