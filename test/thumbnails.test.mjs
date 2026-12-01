import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {hydrate} from '../js/intent-engine.js';
const require = createRequire(import.meta.url);
const loadLessons = require('../_data/lessons.js');
const loadIntel = require('../_data/intel.js');
const mapping = require('../_data/lessonThumbnails.json');

test('published thumbnail coverage matches every synced lesson by stable identity', () => {
  const lessons = loadLessons();
  assert.equal(lessons.length, 185);
  assert.equal(Object.keys(mapping.lessons).length, lessons.length);
  for (const lesson of lessons) {
    const entry = mapping.lessons[lesson.notionId.replace(/-/g, '')];
    assert.ok(entry, `Missing thumbnail decision: ${lesson.title}`);
    assert.equal(lesson.thumbnail, entry.thumbnail);
    if (lesson.thumbnail) assert.match(lesson.thumbnail, /^https:\/\/media\.bradfrost\.com\/objects\/[a-f0-9]{64}\.jpg$/);
  }
  assert.deepEqual(lessons.filter(l => !l.thumbnail).map(l => l.number), ['4.50']);
});

test('the intelligence index and both card shapes retain trusted thumbnails', () => {
  const intel = loadIntel();
  assert.equal(intel.lessons.filter(l => l.thumbnail).length, 184);
  const ids = intel.lessons.map(l => l.id);
  for (const node of [
    {component:'videoGrid',props:{items:ids}},
    {component:'tabs',props:{groups:[{items:ids}]}}
  ]) {
    const spec = {messages:[{surfaceUpdate:{components:[node]}},
      {dataModelUpdate:{contents:{lessons:{[ids[0]]:{thumbnail:'https://untrusted.example/image.jpg'}}}}}]};
    const hydrated = hydrate(spec, intel).messages.find(m => m.dataModelUpdate).dataModelUpdate.contents.lessons;
    for (const lesson of intel.lessons) assert.equal(hydrated[lesson.id].thumbnail, lesson.thumbnail);
  }
});

test('image failures fall back once to the original, then a linked-card placeholder', async () => {
  const {EdRCAdaptiveStage} = await import('../js/recipes/adaptive-stage.js');
  const stage = new EdRCAdaptiveStage();
  stage.requestUpdate = () => {};
  const lesson = loadLessons().find(l => l.thumbnail);
  const template = stage._lessonThumbnail(lesson).values[1];
  const onError = template.values.find(value => typeof value === 'function');
  let hasSrcset = true;
  const image = {src:'',hasAttribute: () => hasSrcset,removeAttribute: () => {hasSrcset=false;}};
  onError({currentTarget:image});
  assert.equal(image.src, lesson.thumbnail);
  assert.equal(hasSrcset, false);
  assert.equal(stage._failedThumbnails.has(lesson.thumbnail), false);
  onError({currentTarget:image});
  assert.match(stage._lessonThumbnail(lesson).strings.join(''), /Preview coming soon/);
  stage._data.lessons.fixture = lesson;
  assert.ok(stage._lessonCard('fixture').values.includes(lesson.url));
  assert.match(stage._lessonThumbnail({thumbnail:null}).strings.join(''), /Preview coming soon/);
});
