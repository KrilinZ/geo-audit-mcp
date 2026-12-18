import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRobots, isAllowed, runChecks, jsonLdTypes, visibleText, normaliseUrl, auditUrl } from '../src/audit.js';

test('robots: specific group wins over *, longest rule wins', () => {
  const r = parseRobots('User-agent: *\nDisallow: /private\n\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: PerplexityBot\nDisallow: /\nAllow: /blog\nSitemap: https://x.com/s.xml');
  assert.equal(isAllowed(r, 'GPTBot', '/'), false);
  assert.equal(isAllowed(r, 'ClaudeBot', '/'), true);
  assert.equal(isAllowed(r, 'ClaudeBot', '/private/a'), false);
  assert.equal(isAllowed(r, 'PerplexityBot', '/blog/x'), true);
  assert.deepEqual(r.sitemaps, ['https://x.com/s.xml']);
  assert.equal(isAllowed(parseRobots('User-agent: *\nDisallow:'), 'GPTBot', '/'), true);
});

test('json-ld types and visible text', () => {
  const html = '<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"ProfessionalService","name":"A"},{"@type":"WebSite"}]}</script><p>Hello <b>world</b></p><script>var x="hidden"</script>';
  assert.deepEqual(jsonLdTypes(html).sort(), ['ProfessionalService', 'WebSite']);
  assert.equal(visibleText(html), 'Hello world');
});

test('runChecks scores a good page high and a bad one low', () => {
  const words = Array.from({ length: 200 }, (_, i) => `word${i}`).join(' ');
  const good = `<html lang="en"><head><title>Example agency in Madrid for SEO</title><meta name="description" content="Example is an SEO and GEO agency in Madrid that helps small businesses get found."><link rel="canonical" href="https://ex.com/"><meta property="og:title" content="t"><meta property="og:description" content="d"><script type="application/ld+json">{"@type":"Organization"}</script></head><body><h1>Ex</h1><p>${words}</p></body></html>`;
  const r = runChecks({ url: 'https://ex.com/', finalUrl: 'https://ex.com/', status: 200, html: good, robotsTxt: 'User-agent: *\nAllow: /', robotsStatus: 200, llmsStatus: 200, sitemapStatus: 200 });
  assert.equal(r.score, 100, JSON.stringify(r.checks.filter(c => !c.ok)));
  const bad = runChecks({ url: 'http://ex.com/', finalUrl: 'http://ex.com/', status: 200, html: '<div id=app></div><script src=app.js></script>', robotsTxt: 'User-agent: GPTBot\nDisallow: /', robotsStatus: 200, llmsStatus: 404, sitemapStatus: 404 });
  assert.ok(bad.score < 30);
  assert.match(bad.checks.find(c => c.id === 'ai_crawlers').detail, /GPTBot/);
});

test('normaliseUrl adds https and refuses private hosts', () => {
  assert.equal(normaliseUrl('example.com'), 'https://example.com/');
  assert.throws(() => normaliseUrl('http://127.0.0.1/'));
  assert.throws(() => normaliseUrl('localhost'));
});

test('auditUrl refuses to score a site that does not answer', async () => {
  await assert.rejects(auditUrl('https://no-such-host.invalid/'), /did not answer/);
});
