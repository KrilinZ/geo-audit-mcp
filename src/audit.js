// GEO / AI-search readiness checks. Pure functions over fetched text, plus a small fetch layer.
// By simonslead.com (https://simonslead.com) — MIT licence.

export const AI_CRAWLERS = [
  { agent: 'GPTBot', owner: 'OpenAI (training)' },
  { agent: 'OAI-SearchBot', owner: 'OpenAI (ChatGPT search)' },
  { agent: 'ChatGPT-User', owner: 'OpenAI (ChatGPT browsing)' },
  { agent: 'ClaudeBot', owner: 'Anthropic' },
  { agent: 'Claude-SearchBot', owner: 'Anthropic (search)' },
  { agent: 'PerplexityBot', owner: 'Perplexity' },
  { agent: 'Google-Extended', owner: 'Google (Gemini)' },
  { agent: 'Applebot-Extended', owner: 'Apple Intelligence' },
  { agent: 'CCBot', owner: 'Common Crawl' },
];

/** Parses robots.txt into groups: [{ agents: [...lowercase], rules: [{ allow, path }] }] and the sitemaps listed. */
export function parseRobots(text = '') {
  const groups = [];
  const sitemaps = [];
  let cur = null;
  let lastWasAgent = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const field = m[1].toLowerCase();
    const value = m[2].trim();
    if (field === 'user-agent') {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if (field === 'allow' || field === 'disallow') {
      if (cur) cur.rules.push({ allow: field === 'allow', path: value });
      lastWasAgent = false;
    } else if (field === 'sitemap') {
      sitemaps.push(value);
    } else {
      lastWasAgent = false;
    }
  }
  return { groups, sitemaps };
}

const ruleMatches = (rulePath, path) => {
  if (rulePath === '') return false; // "Disallow:" with no value allows everything
  const re = new RegExp('^' + rulePath.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*').replace(/\\\$$/, '$'));
  return re.test(path);
};

/** True when `agent` may fetch `path` according to the parsed robots.txt (longest match wins, Allow wins ties). */
export function isAllowed(robots, agent, path = '/') {
  const a = agent.toLowerCase();
  let group = robots.groups.filter(g => g.agents.includes(a));
  if (!group.length) group = robots.groups.filter(g => g.agents.includes('*'));
  const rules = group.flatMap(g => g.rules).filter(r => ruleMatches(r.path, path));
  if (!rules.length) return true;
  rules.sort((x, y) => y.path.length - x.path.length || Number(y.allow) - Number(x.allow));
  return rules[0].allow;
}

const decode = s => String(s || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? decode(m[2] ?? m[3] ?? m[4] ?? '') : null; };
const metaContent = (html, key, val) => {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) if ((attr(tag, key) || '').toLowerCase() === val) return attr(tag, 'content');
  return null;
};

/** Visible text of the raw HTML (what a crawler that does not run JavaScript sees). */
export function visibleText(html = '') {
  return decode(String(html)
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ').trim();
}

/** Schema.org types found in JSON-LD blocks. */
export function jsonLdTypes(html = '') {
  const types = new Set();
  const walk = n => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    const t = n['@type'];
    if (t) (Array.isArray(t) ? t : [t]).forEach(x => types.add(String(x)));
    Object.values(n).forEach(walk);
  };
  for (const m of String(html).matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1].trim())); } catch { /* invalid block */ }
  }
  return [...types];
}

const ENTITY_TYPES = /^(Organization|LocalBusiness|Corporation|ProfessionalService|Store|OnlineStore|Restaurant|MedicalBusiness|LegalService|Person|WebSite|NewsMediaOrganization|EducationalOrganization)$|Business$|Service$/;

/**
 * Runs every check over already-fetched data.
 * input: { url, finalUrl, status, html, robotsTxt, robotsStatus, llmsStatus, sitemapStatus }
 * → { url, score, passed, total, checks: [{ id, title, ok, detail, fix }] }
 */
export function runChecks(input) {
  const { url, finalUrl = url, status, html = '', robotsTxt = '', robotsStatus, llmsStatus, sitemapStatus } = input;
  const checks = [];
  const add = (id, title, ok, detail, fix) => checks.push({ id, title, ok: !!ok, detail, fix: ok ? null : fix });

  add('reachable', 'Page answers with HTTP 200', status === 200, `HTTP ${status ?? 'no answer'} at ${finalUrl}`,
    'AI crawlers skip pages that error or need login. Make the page public and return 200.');
  add('https', 'Served over HTTPS', /^https:/i.test(finalUrl), finalUrl, 'Serve the site over HTTPS and redirect http to https.');

  const robots = parseRobots(robotsStatus === 200 ? robotsTxt : '');
  const blocked = AI_CRAWLERS.filter(c => !isAllowed(robots, c.agent, new URL(finalUrl).pathname || '/'));
  add('ai_crawlers', 'robots.txt lets AI crawlers in', blocked.length === 0,
    blocked.length ? `Blocked: ${blocked.map(c => `${c.agent} (${c.owner})`).join(', ')}` : `All ${AI_CRAWLERS.length} AI crawlers allowed${robotsStatus === 200 ? '' : ' (no robots.txt found)'}`,
    'Remove the Disallow rules for the AI crawlers you want to be cited by (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended…). Check also your CDN or security plugin "block AI bots" switch.');

  add('llms_txt', '/llms.txt is published', llmsStatus === 200, llmsStatus === 200 ? 'Found' : `HTTP ${llmsStatus ?? 'no answer'}`,
    'Publish /llms.txt: a short Markdown summary of who you are, what you offer and links to your key pages, so language models get the facts right.');

  const hasSitemap = sitemapStatus === 200 || robots.sitemaps.length > 0;
  add('sitemap', 'XML sitemap is available', hasSitemap, robots.sitemaps.length ? `Listed in robots.txt: ${robots.sitemaps[0]}` : `/sitemap.xml: HTTP ${sitemapStatus ?? 'no answer'}`,
    'Publish /sitemap.xml and list it in robots.txt with a "Sitemap:" line.');

  const robotsMeta = (metaContent(html, 'name', 'robots') || '').toLowerCase();
  add('indexable', 'Page is indexable (no noindex)', !/noindex/.test(robotsMeta), robotsMeta ? `meta robots: ${robotsMeta}` : 'No meta robots tag (indexable)',
    'Remove "noindex" from the meta robots tag of pages you want to appear in AI answers.');

  const words = visibleText(html).split(' ').filter(w => /\p{L}/u.test(w)).length;
  add('server_text', 'Main text is in the HTML (not only JavaScript)', words >= 150, `${words} words visible without running JavaScript`,
    'Many AI crawlers do not run JavaScript. Render the main content on the server (SSR or static HTML) so the text you want quoted is in the HTML.');

  const title = decode((html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim();
  add('title', 'Clear <title>', title.length >= 10 && title.length <= 70, title ? `"${title}" (${title.length} chars)` : 'Missing',
    'Write a 10-70 character title that says what you offer and where.');

  const desc = (metaContent(html, 'name', 'description') || '').trim();
  add('description', 'Meta description', desc.length >= 50 && desc.length <= 170, desc ? `${desc.length} chars` : 'Missing',
    'Add a 50-170 character meta description that answers "what is this business and who is it for".');

  const h1 = (html.match(/<h1\b/gi) || []).length;
  add('h1', 'One H1 heading', h1 === 1, `${h1} H1 found`, 'Use exactly one H1 that states the main topic of the page.');

  const types = jsonLdTypes(html);
  add('entity_schema', 'Structured data describes the business (JSON-LD)', types.some(t => ENTITY_TYPES.test(t)),
    types.length ? `Types: ${types.slice(0, 8).join(', ')}` : 'No JSON-LD found',
    'Add schema.org Organization or LocalBusiness JSON-LD with name, url, logo, sameAs (your real profiles) and areaServed.');

  const lang = attr((html.match(/<html\b[^>]*>/i) || [''])[0], 'lang');
  add('lang', '<html lang> is set', !!lang, lang ? `lang="${lang}"` : 'Missing', 'Set <html lang="…"> so models know the language and market of the page.');

  const canonical = ((html.match(/<link\b[^>]*rel\s*=\s*["']?canonical["']?[^>]*>/i) || [])[0]);
  add('canonical', 'Canonical URL', !!canonical, canonical ? attr(canonical, 'href') : 'Missing', 'Add <link rel="canonical"> pointing to the preferred URL of the page.');

  const og = metaContent(html, 'property', 'og:title') && metaContent(html, 'property', 'og:description');
  add('open_graph', 'Open Graph title and description', !!og, og ? 'Present' : 'Missing og:title or og:description',
    'Add og:title, og:description and og:image so links to you look right when shared and quoted.');

  const passed = checks.filter(c => c.ok).length;
  return { url, finalUrl, score: Math.round((passed / checks.length) * 100), passed, total: checks.length, checks };
}

const UA = 'Mozilla/5.0 (compatible; geo-audit-mcp/1.0; +https://simonslead.com/)';

async function get(url, { timeoutMs = 15000, max = 3_000_000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { redirect: 'follow', signal: ctrl.signal, headers: { 'user-agent': UA, accept: 'text/html,text/plain,application/xml;q=0.9,*/*;q=0.8' } });
    const text = (await res.text()).slice(0, max);
    return { status: res.status, url: res.url || url, text };
  } catch (e) {
    return { status: null, url, text: '', error: e.name === 'AbortError' ? 'timeout' : e.message };
  } finally { clearTimeout(t); }
}

/** Normalises user input into an absolute http(s) URL. */
export function normaliseUrl(input) {
  let s = String(input || '').trim();
  if (!s) throw new Error('Give a URL or a domain, for example example.com');
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  const u = new URL(s);
  if (!/^https?:$/.test(u.protocol)) throw new Error('Only http and https URLs');
  const h = u.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || h === '[::1]') {
    throw new Error('Private and local addresses are not audited');
  }
  return u.toString();
}

/** Fetches the page, robots.txt, llms.txt and sitemap.xml and runs the checks. */
export async function auditUrl(input) {
  const url = normaliseUrl(input);
  const page = await get(url);
  if (page.status == null) {
    // No answer at all: a score here would be misleading (checks like HTTPS or robots.txt would pass by default).
    throw new Error(`the site did not answer (${page.error || 'no response'}). Check the address and try again.`);
  }
  const origin = new URL(page.url || url).origin;
  const [robots, llms, sitemap] = await Promise.all([
    get(`${origin}/robots.txt`, { max: 500_000 }),
    get(`${origin}/llms.txt`, { max: 200_000 }),
    get(`${origin}/sitemap.xml`, { max: 200_000 }),
  ]);
  return runChecks({
    url, finalUrl: page.url || url, status: page.status, html: page.text,
    robotsTxt: robots.text, robotsStatus: robots.status, llmsStatus: llms.status, sitemapStatus: sitemap.status,
  });
}

/** Human-readable report (Markdown). */
export function toMarkdown(r) {
  const lines = [
    `# AI search readiness: ${r.finalUrl}`,
    '',
    `**Score: ${r.score}/100** (${r.passed} of ${r.total} checks passed)`,
    '',
    ...r.checks.map(c => `- ${c.ok ? '✅' : '❌'} **${c.title}**: ${c.detail}${c.fix ? `\n  - Fix: ${c.fix}` : ''}`),
    '',
    'These are quick technical checks. Being cited by ChatGPT, Gemini or Perplexity also depends on mentions in media and sites the models trust.',
    'Full SEO/GEO/AIO audit by simonslead.com: https://simonslead.com/',
  ];
  return lines.join('\n');
}
