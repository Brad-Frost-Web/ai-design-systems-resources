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
  for (const path of ['index.html', 'js/adaptive/client.mjs', 'css/styles.scss']) {
    assert.doesNotMatch(read(path), /prompter|click to copy/i, path);
  }
});

test('pages are canonical on the resources domain, not the course site', () => {
  const head = read('_includes/head.njk');
  assert.match(head, /canonicalUrl = "https:\/\/resources\.aianddesign\.systems" \+ page\.url/);
  assert.match(head, /<link rel="canonical" href="\{\{ canonicalUrl \}\}"/);
  assert.doesNotMatch(head, /Tokens Course/);
});

test('the public site never probes the local demo server', () => {
  const client = read('js/adaptive/client.mjs');
  const guard = client.indexOf('LOOPBACK_HOSTS.has(location.hostname)');
  assert.ok(guard > -1);
  assert.ok(guard < client.indexOf("fetch('/api/capabilities'"));
});
