import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import resourcesLoader from '../_data/resources.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('every resource card links somewhere real', () => {
  const resources = resourcesLoader();
  assert.ok(resources.length > 0);
  for (const resource of resources) assert.match(resource.href, /^https?:\/\//, resource.id);
});

test('the homepage carries no recording-only prompter', () => {
  for (const path of ['index.html', 'js/recipes/concierge.js', 'css/components/_adaptive.scss']) {
    assert.doesNotMatch(read(path), /prompter|click to copy/i, path);
  }
});

test('pages are canonical on the resources domain, not the course site', () => {
  const head = read('_includes/head.njk');
  assert.match(head, /canonicalUrl = "https:\/\/resources\.aianddesign\.systems" \+ page\.url/);
  assert.match(head, /<link rel="canonical" href="\{\{ canonicalUrl \}\}"/);
  assert.doesNotMatch(head, /Tokens Course/);
});

test('the homepage banner carries the AI & Design Systems visualization behind a scrim', () => {
  const page = read('index.html');
  assert.match(page, /<ed-band id="concierge" scrim>/);
  assert.match(page, /<ed-r-visualzzz slot="background"[^>]*anim=aiDesignSystems/);
});

test('all three engines are offered', () => {
  const concierge = read('js/recipes/concierge.js');
  for (const engine of ['device', 'claude', 'jev']) assert.match(concierge, new RegExp(`value:"${engine}"`));
});
