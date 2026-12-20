// The researcher's engine. No API key, no paid service: it reads public feeds and
// public pages, and stores what it actually found with the URL and the date.
const UA = 'D11-Pipeline-Research/1.0 (+https://d11-pipeline.vercel.app; info@omega7th.com)';
const MAX_ITEMS_PER_SOURCE = 40;

function clean(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'").replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (m, d) => String.fromCharCode(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\s+/g, ' ')
    .trim();
}

function tag(block, name) {
  const m = block.match(new RegExp('<' + name + '[^>]*>([\\s\\S]*?)</' + name + '>', 'i'));
  return m ? clean(m[1]) : '';
}

function attr(block, name, attribute) {
  const m = block.match(new RegExp('<' + name + '[^>]*' + attribute + '=["\']([^"\']+)["\']', 'i'));
  return m ? m[1] : '';
}

function toDate(s) {
  if (!s) return null;
  const d = new Date(s);
  if (isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

export function parseFeed(xml, fallbackName) {
  const out = [];
  const items = xml.split(/<item[\s>]/i).slice(1).map((b) => b.split(/<\/item>/i)[0]);
  for (const b of items) {
    const title = tag(b, 'title');
    const link = tag(b, 'link') || attr(b, 'link', 'href');
    if (!title || !link) continue;
    out.push({
      title,
      url: link,
      published: toDate(tag(b, 'pubDate') || tag(b, 'date')),
      summary: tag(b, 'description').slice(0, 400),
      source_name: tag(b, 'source') || fallbackName || '',
    });
  }
  const entries = xml.split(/<entry[\s>]/i).slice(1).map((b) => b.split(/<\/entry>/i)[0]);
  for (const b of entries) {
    const title = tag(b, 'title');
    const link = attr(b, 'link', 'href') || tag(b, 'link');
    if (!title || !link) continue;
    out.push({
      title,
      url: link,
      published: toDate(tag(b, 'published') || tag(b, 'updated')),
      summary: tag(b, 'summary').slice(0, 400),
      source_name: fallbackName || '',
    });
  }
  return out;
}

async function get(url) {
  const res = await fetch(url, {
    headers: { 'user-agent': UA, accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.8' },
    signal: AbortSignal.timeout(15000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.text();
}

export function parsePageLinks(html, baseUrl, keywords) {
  const out = [];
  const re = /<a\s[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) && out.length < 40) {
    const href = m[1];
    const text = clean(m[2]);
    if (!text || text.length < 12 || text.length > 220) continue;
    const low = text.toLowerCase();
    if (keywords.length && !keywords.some((k) => low.includes(String(k).toLowerCase()))) continue;
    if (/^(mailto:|tel:|javascript:)/i.test(href)) continue;
    let url;
    try { url = new URL(href, baseUrl).toString(); } catch (e) { continue; }
    out.push({ title: text, url, published: null, summary: '', source_name: new URL(baseUrl).hostname });
  }
  return out;
}

// params: { feeds: [{name,url}], pages: [{name,url,keywords:[]}], keywords: [], max: n }
export async function collect(params = {}) {
  const keywords = (params.keywords || []).filter(Boolean);
  const limit = Math.min(Number(params.max) || 20, 40);
  const items = [];
  const log = [];

  for (const f of params.feeds || []) {
    try {
      const xml = await get(f.url);
      const parsed = parseFeed(xml, f.name || '');
      log.push({ source: f.name || f.url, ok: true, found: parsed.length });
      for (const it of parsed.slice(0, MAX_ITEMS_PER_SOURCE)) items.push({ ...it, source_name: it.source_name || f.name || '' });
    } catch (e) {
      log.push({ source: f.name || f.url, ok: false, error: e.message });
    }
  }

  for (const p of params.pages || []) {
    try {
      const html = await get(p.url);
      const parsed = parsePageLinks(html, p.url, p.keywords || keywords);
      log.push({ source: p.name || p.url, ok: true, found: parsed.length });
      for (const it of parsed.slice(0, MAX_ITEMS_PER_SOURCE)) items.push(it);
    } catch (e) {
      log.push({ source: p.name || p.url, ok: false, error: e.message });
    }
  }

  const maxAgeDays = Number(params.maxAgeDays) || 21;
  const cutoff = new Date(Date.now() - maxAgeDays * 86400000).toISOString().slice(0, 10);
  const seen = new Set();
  const kept = [];
  const esc = (k) => String(k).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const kw = keywords.map((k) => new RegExp('(^|[^a-z0-9\u00c0-\u024f])' + esc(k) + '([^a-z0-9\u00c0-\u024f]|$)', 'i'));
  for (const it of items) {
    if (it.published && it.published < cutoff) continue;
    if (!it.url || seen.has(it.url)) continue;
    if (kw.length) {
      const title = it.title;
      const summary = it.summary || '';
      const inTitle = kw.some((re) => re.test(title));
      const inSummary = kw.filter((re) => re.test(summary)).length >= 2;
      if (!inTitle && !inSummary) continue;
    }
    seen.add(it.url);
    kept.push(it);
  }
  kept.sort((a, b) => (b.published || '').localeCompare(a.published || ''));
  return { items: kept.slice(0, limit), log, scanned: items.length, cutoff };
}

// Lead sources: official pages of named organisations. Each item carries the entity and its
// official address, so a finding is a counterparty, not a headline.
function projectWords(src) {
  if (src.kind === 'directory') return ['membre', 'fonds', 'capital', 'invest'];
  if (src.kind === 'tender') return ['appel', 'avis', 'consultation', 'travaux', 'fourniture', 'services'];
  return ['projet', 'lance', 'residence', 'tour', 'programme', 'immobilier', 'residentiel', 'commercialisation',
    'livraison', 'extension', 'parc', 'zone', 'investissement', 'developpement'];
}

export async function collectSources(sources) {
  const items = [];
  const log = [];
  for (const src of sources) {
    let found = 0;
    const failures = [];
    for (const page of src.pages) {
      try {
        const html = await get(page);
        const links = parsePageLinks(html, page, projectWords(src));
        for (const l of links) {
          if (found >= 8) break;
          found++;
          // A directory lists its members: the member is the entity, its own site is the official address.
          let org = src.name;
          let official = 'https://' + src.official;
          let contact = src.contact || official;
          if (src.kind === 'directory') {
            org = l.title.replace(/\s*[-|–].*$/, '').replace(/\b(site (web|officiel)|accueil|home)\b/gi, '').trim();
            if (org.length < 3) continue;
            try { official = new URL(l.url).origin; contact = l.url; } catch (e2) { continue; }
          }
          items.push({
            title: l.title,
            url: l.url,
            published: null,
            summary: (src.kind === 'directory' ? 'Membre de ' + src.name : src.name) + ' — page officielle : ' + official.replace('https://', ''),
            source_name: official.replace('https://', ''),
            org,
            country: src.country || '',
            sector: src.kind === 'directory' ? 'Fonds / investisseur' : (src.sector || ''),
            official,
            contact,
          });
        }
      } catch (e) {
        failures.push(page + ': ' + e.message);
      }
    }
    log.push({ source: src.name, official: src.official, ok: !failures.length || found > 0, found, failures });
  }
  return { items, log, scanned: items.length };
}

export const SEED_TARGETS = [
  {
    name: 'Gulf real estate & development',
    params: {
      feeds: [
        { name: 'The National — Business', url: 'https://www.thenationalnews.com/arc/outboundfeeds/rss/category/business/?outputType=xml' },
        { name: 'Arab News', url: 'https://www.arabnews.com/rss.xml' },
      ],
      keywords: ['developer', 'development', 'real estate', 'property', 'tower', 'project', 'contract', 'investment', 'giga', 'construction', 'hotel', 'master plan', 'fund', 'billion', 'off-plan', 'mega', 'infrastructure', 'port', 'airport', 'rail', 'tender', 'award'],
      max: 20,
      maxAgeDays: 21,
    },
  },
  {
    name: 'Morocco & Africa business',
    params: {
      feeds: [
        { name: 'Le Site Info (Maroc)', url: 'https://www.lesiteinfo.com/feed' },
        { name: 'African Business', url: 'https://african.business/feed' },
      ],
      keywords: ['investissement', 'investment', 'infrastructure', 'port', 'énergie', 'energy', 'appel d', 'tender', 'financement', 'banque', 'usine', 'industri', 'contrat', 'projet', 'entreprise', 'construction', 'immobilier', 'développement', 'partenariat', 'levée'],
      max: 20,
      maxAgeDays: 21,
    },
  },
];
