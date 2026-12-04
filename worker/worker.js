/**
 * ListGlow API — Cloudflare Worker (single file, no build step).
 *
 * Paste this whole file into a Cloudflare Worker, then add these under
 * Settings → Variables and Secrets:
 *   DFS_LOGIN          (secret)  DataForSEO API login (email)
 *   DFS_PASSWORD       (secret)  DataForSEO API password (from app.dataforseo.com/api-access)
 *   ACCESS_KEY         (secret, recommended) any long random text; the site must send it
 *   ALLOWED_ORIGINS    (text, optional) e.g. https://akshaymohanhere.github.io
 *   ANTHROPIC_API_KEY  (secret, optional) enables AI listing rewrites
 *   AI_MODEL           (text, optional) defaults to claude-sonnet-5-5
 *
 * Endpoints
 *   GET  /health                      → which services are configured
 *   GET  /analyze?asin=B0...&mk=us    → product + keywords + competitors (cached 12 h)
 *   POST /rewrite  {product,keywords} → AI draft listing (needs ANTHROPIC_API_KEY)
 */

const MARKETS = {
  us: { loc: 2840, lang: 'en_US', labsLang: 'en', domain: 'amazon.com' },
  uk: { loc: 2826, lang: 'en_GB', labsLang: 'en', domain: 'amazon.co.uk' },
  ca: { loc: 2124, lang: 'en_US', labsLang: 'en', domain: 'amazon.ca' },
};
const DFS = 'https://api.dataforseo.com/v3/';
const CACHE_SECONDS = 12 * 3600;
const RATE = { windowMs: 3600_000, max: 30 }; // per IP, per worker instance (best effort)
const hits = new Map();

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get('Origin') || '';
    const cors = corsHeaders(origin, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(req.url);
    try {
      if (url.pathname === '/health') {
        return json({ ok: true, dataforseo: !!(env.DFS_LOGIN && env.DFS_PASSWORD), ai: !!env.ANTHROPIC_API_KEY, accessKeyRequired: !!env.ACCESS_KEY }, 200, cors);
      }
      if (cors['Access-Control-Allow-Origin'] === 'null') return json({ error: 'This site is not allowed to use the API (ALLOWED_ORIGINS).' }, 403, cors);
      if (env.ACCESS_KEY && req.headers.get('x-listglow-key') !== env.ACCESS_KEY) return json({ error: 'Missing or wrong access key. Add it in ListGlow → Setup.' }, 401, cors);
      if (!limit(req)) return json({ error: 'Too many requests. Try again in a few minutes.' }, 429, cors);

      if (url.pathname === '/analyze' && req.method === 'GET') return await analyze(url, env, ctx, cors);
      if (url.pathname === '/rewrite' && req.method === 'POST') return await rewrite(req, env, cors);
      return json({ error: 'Not found' }, 404, cors);
    } catch (e) {
      console.log('error', e && e.stack || e);
      return json({ error: e.publicMessage || 'Something went wrong fetching data. Please try again.' }, e.status || 500, cors);
    }
  },
};

/* ---------------- analyze ---------------- */
async function analyze(url, env, ctx, cors) {
  const asin = (url.searchParams.get('asin') || '').trim().toUpperCase();
  const mk = (url.searchParams.get('mk') || 'us').toLowerCase();
  if (!/^(B0[A-Z0-9]{8}|\d{9}[\dX])$/.test(asin)) throw pub('That is not a valid ASIN.', 400);
  if (!MARKETS[mk]) throw pub('Marketplace must be us, uk or ca.', 400);
  if (!env.DFS_LOGIN || !env.DFS_PASSWORD) throw pub('DataForSEO login is not set on the server.', 503);

  const cache = caches.default;
  const cacheKey = new Request(`https://cache.listglow/analyze/${mk}/${asin}`);
  const hit = await cache.match(cacheKey);
  if (hit) { const body = await hit.json(); body.cached = true; return json(body, 200, cors); }

  const M = MARKETS[mk];
  let cost = 0;
  const call = async (path, task) => {
    const r = await fetch(DFS + path, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + btoa(env.DFS_LOGIN + ':' + env.DFS_PASSWORD), 'Content-Type': 'application/json' },
      body: JSON.stringify([task]),
    });
    const d = await r.json().catch(() => ({}));
    if (d.status_code === 40100 || r.status === 401) throw pub('DataForSEO rejected the login. Check DFS_LOGIN and DFS_PASSWORD.', 502);
    if (d.status_code === 40200 || d.status_code === 40210) throw pub('DataForSEO balance is too low. Top up your account.', 402);
    const t = d.tasks && d.tasks[0];
    if (t) cost += t.cost || 0;
    if (!t || (t.status_code !== 20000 && t.status_code !== 40102)) {
      console.log('dfs task error', path, t && t.status_code, t && t.status_message);
      return null;
    }
    return (t.result && t.result[0]) || null;
  };

  // 1) Product page data
  const pr = await call('merchant/amazon/asin/live/advanced', { asin, location_code: M.loc, language_code: M.lang, se_domain: M.domain });
  const item = pr && (pr.items || []).find(i => i.type === 'amazon_product_info');
  if (!item) throw pub('No product found for this ASIN on ' + M.domain + '. Check the ASIN and marketplace.', 404);
  const product = normProduct(item, asin, mk);

  // 2) Competitors from the search results for a seed keyword built from the title
  const seed = seedKeyword(product.title, product.brand);
  const serp = await call('merchant/amazon/products/live/advanced', { keyword: seed, location_code: M.loc, language_code: M.lang, se_domain: M.domain, depth: 40 });
  const organic = (serp && serp.items || []).filter(i => i.type === 'amazon_serp');
  const own = organic.find(i => i.data_asin === asin);
  const competitors = organic.filter(i => i.data_asin && i.data_asin !== asin).slice(0, 5).map(i => ({
    asin: i.data_asin, title: i.title || '', price: num(i.price_from), currency: i.currency || product.currency,
    rating: num(i.rating && i.rating.value), reviews: num(i.rating && i.rating.votes_count), image: i.image_url || null,
    boughtPastMonth: num(i.bought_past_month), bestSeller: !!i.is_best_seller, amazonChoice: !!i.is_amazon_choice, rank: i.rank_group || null,
  }));

  // 3) Keywords: US → keywords this ASIN already ranks for; UK/CA → candidates + search volume
  let keywords = [];
  if (mk === 'us') {
    const rk = await call('dataforseo_labs/amazon/ranked_keywords/live', {
      asin, location_code: M.loc, language_code: M.labsLang, limit: 60,
      order_by: ['keyword_data.keyword_info.search_volume,desc'],
    });
    keywords = (rk && rk.items || []).map(i => {
      const si = (i.ranked_serp_element && i.ranked_serp_element.serp_item) || {};
      const pos = si.rank_group ?? (si.amazon_serp && si.amazon_serp.rank_group) ?? null;
      return { kw: i.keyword_data && i.keyword_data.keyword, vol: num(i.keyword_data && i.keyword_data.keyword_info && i.keyword_data.keyword_info.search_volume), rank: num(pos) };
    }).filter(k => k.kw);
  }
  if (keywords.length < 10) {
    const cands = candidates(product, competitors, seed).filter(c => !keywords.some(k => k.kw === c)).slice(0, 120);
    if (cands.length) {
      const sv = await call('dataforseo_labs/amazon/bulk_search_volume/live', { keywords: cands, location_code: M.loc, language_code: M.labsLang });
      const vols = (sv && sv.items || []).map(i => ({ kw: i.keyword, vol: num(i.search_volume ?? (i.keyword_info && i.keyword_info.search_volume)), rank: null })).filter(k => k.kw && k.vol);
      keywords = keywords.concat(vols);
    }
  }
  keywords.sort((a, b) => (b.vol || 0) - (a.vol || 0));
  keywords = keywords.slice(0, 40);

  const body = {
    ok: true, mk, asin, seed, product, competitors, keywords,
    ownSearchRank: own ? own.rank_group : null,
    ownBoughtPastMonth: own ? num(own.bought_past_month) : null,
    keywordSource: mk === 'us' ? 'ranked_keywords' : 'bulk_search_volume',
    cost: Math.round(cost * 10000) / 10000,
    fetchedAt: new Date().toISOString(),
  };
  ctx.waitUntil(cache.put(cacheKey, new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=' + CACHE_SECONDS } })));
  return json(body, 200, cors);
}

function normProduct(i, asin, mk) {
  const desc = typeof i.description === 'string' ? i.description : '';
  let bullets = [];
  const about = desc.replace(/^\s*About this item\s*/i, '');
  if (about !== desc || desc.length) {
    bullets = about.split(/\s{2,}|\n+|(?=【)|(?<=[.!])\s+(?=[A-Z][A-Z ]{3,}[:–-])/).map(s => s.trim()).filter(s => s.length > 3).slice(0, 10);
  }
  const details = [];
  let longDesc = '';
  for (const sec of i.product_information || []) {
    if (sec.body && typeof sec.body === 'object') {
      for (const [k, v] of Object.entries(sec.body)) if (typeof v === 'string' && details.length < 30) details.push([k, v]);
    }
    if (/description/i.test(sec.section_name || '') && sec.contents) {
      for (const c of sec.contents) for (const r of c.rows || []) if (r.text) longDesc += r.text + '\n';
    }
    if (sec.contents && !/description/i.test(sec.section_name || '')) {
      for (const c of sec.contents) for (const r of c.rows || []) if (r.text && c.title && details.length < 30) details.push([c.title, r.text]);
    }
  }
  const images = (i.product_images_list || []).filter(Boolean);
  if (!images.length && i.image_url) images.push(i.image_url);
  return {
    asin, mk,
    title: i.title || '',
    brand: i.author || '',
    price: num(i.price_from), currency: i.currency || null,
    rating: num(i.rating && i.rating.value), reviews: num(i.rating && i.rating.votes_count),
    images, videos: (i.product_videos_list || []).length,
    bullets, description: longDesc.trim(),
    rawDescription: desc,
    categories: (i.categories || []).map(c => c.category).filter(Boolean),
    details,
    variations: (i.product_asins || []).length,
    available: i.is_available !== false,
    amazonChoice: !!i.is_amazon_choice,
  };
}

const STOP = new Set('a an and the for with of to in on by at from or your you our new pack set pcs piece pieces count size color colour black white silver grey gray blue red green pink large small medium inch inches oz ml l cm mm ft lb lbs kg g x 1 2 3 4 5 6 7 8 9 10 premium best quality'.split(' '));
function words(t) { return (t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean); }
function seedKeyword(title, brand) {
  const b = new Set(words(brand));
  const w = words(title).filter(x => !b.has(x) && !STOP.has(x) && !/^\d/.test(x));
  return w.slice(0, 3).join(' ') || words(title).slice(0, 3).join(' ');
}
function candidates(p, comps, seed) {
  const brands = new Set([...words(p.brand), ...comps.map(c => words(c.title)[0]).filter(Boolean)]);
  const texts = [p.title, ...p.bullets.slice(0, 5), ...comps.map(c => c.title)];
  const out = new Map();
  out.set(seed, 99);
  for (const t of texts) {
    const w = words(t).filter(x => !brands.has(x));
    for (let n = 2; n <= 4; n++) for (let i = 0; i + n <= w.length; i++) {
      const g = w.slice(i, i + n);
      if (STOP.has(g[0]) || STOP.has(g[n - 1]) || g.some(x => x.length < 2)) continue;
      const k = g.join(' ');
      out.set(k, (out.get(k) || 0) + 1);
    }
  }
  return [...out.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]).slice(0, 150);
}

/* ---------------- AI rewrite ---------------- */
async function rewrite(req, env, cors) {
  if (!env.ANTHROPIC_API_KEY) throw pub('AI rewrites are not set up on the server (ANTHROPIC_API_KEY).', 503);
  const body = await req.json().catch(() => null);
  if (!body || !body.product || !body.product.title) throw pub('Send the product to rewrite.', 400);
  const p = body.product, kws = (body.keywords || []).slice(0, 25);
  const mk = MARKETS[p.mk] ? p.mk : 'us';
  const prompt = `You are an Amazon listing copywriter for ${MARKETS[mk].domain}. Rewrite this listing to rank and convert better while following Amazon listing policy.

Rules:
- Title: up to 200 characters, brand first, most important keyword early, no promotional words (best, #1, sale), no ALL CAPS words except acronyms, no special characters like ! ? * $.
- Exactly 5 bullets, each 150–250 characters, starting with a short benefit lead-in in capitals followed by " – ".
- Description: 3 short paragraphs, plain text, ends with what's in the box if known.
- Backend search terms: under 249 bytes, lowercase, space-separated, no commas, no brand names (own or competitors), no words already in the title, no repetition.
- Use only facts present in the product data. Never invent certifications, materials, sizes, warranties or results. If a fact is unknown, leave it out.
- Spell for ${mk === 'us' ? 'US' : mk === 'uk' ? 'UK' : 'Canadian'} English.

Product data (JSON): ${JSON.stringify({ title: p.title, brand: p.brand, bullets: p.bullets, description: (p.description || '').slice(0, 2000), details: (p.details || []).slice(0, 20), categories: p.categories })}

Keywords with monthly search volume, highest first: ${JSON.stringify(kws.map(k => [k.kw, k.vol]))}

Reply with only a JSON object: {"title": string, "bullets": [5 strings], "description": string, "backend": string}`;
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: env.AI_MODEL || 'claude-sonnet-5-5', max_tokens: 2000, messages: [{ role: 'user', content: prompt }] }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { console.log('ai error', r.status, JSON.stringify(d).slice(0, 500)); throw pub('The AI service returned an error. Check ANTHROPIC_API_KEY and AI_MODEL.', 502); }
  const text = (d.content || []).map(c => c.text || '').join('');
  const m = text.match(/\{[\s\S]*\}/);
  let out; try { out = JSON.parse(m ? m[0] : text); } catch { throw pub('The AI reply could not be read. Try again.', 502); }
  if (!out.title || !Array.isArray(out.bullets)) throw pub('The AI reply was incomplete. Try again.', 502);
  out.bullets = out.bullets.slice(0, 5).map(String);
  while (out.bullets.length < 5) out.bullets.push('');
  return json({ ok: true, draft: { title: String(out.title), bullets: out.bullets, description: String(out.description || ''), backend: String(out.backend || '') } }, 200, cors);
}

/* ---------------- helpers ---------------- */
function corsHeaders(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const ok = !allowed.length || allowed.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? (origin || '*') : 'null',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-listglow-key',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
function limit(req) {
  const ip = req.headers.get('CF-Connecting-IP') || 'x';
  const now = Date.now();
  const h = (hits.get(ip) || []).filter(t => now - t < RATE.windowMs);
  if (h.length >= RATE.max) return false;
  h.push(now); hits.set(ip, h);
  return true;
}
function json(o, status, headers) { return new Response(JSON.stringify(o), { status, headers: { ...headers, 'Content-Type': 'application/json' } }); }
function num(v) { const n = typeof v === 'string' ? parseFloat(v.replace(/[^0-9.]/g, '')) : v; return Number.isFinite(n) ? n : null; }
function pub(msg, status) { const e = new Error(msg); e.publicMessage = msg; e.status = status; return e; }
