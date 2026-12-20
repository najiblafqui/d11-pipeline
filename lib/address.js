// Is there a published address, and where exactly was it published?
// Verified means: the counterparty published it on its own domain, and we keep the URL,
// the page title and the date we read it. No guessed patterns, no directories, no brokers.

const UA = 'D11-Pipeline-Research/1.0 (+https://d11-pipeline.vercel.app; info@omega7th.com)';
const SECOND_LEVEL = new Set(['co.ma', 'com.ma', 'net.ma', 'org.ma', 'gov.ma', 'ac.ma', 'press.ma', 'co.uk', 'com.tr', 'co.ae']);
const BAD_HOSTS = ['sentry.io', 'wixpress.com', 'example.com', 'domain.com', 'email.com', 'googlemail.com'];
const BAD_LOCAL = ['noreply', 'no-reply', 'donotreply', 'do-not-reply', 'webmaster', 'postmaster', 'abuse', 'privacy'];
const CONTACT_PATHS = ['/contact', '/contact/', '/contact-us', '/contact-us/', '/nous-contacter', '/contactez-nous',
  '/mentions-legales', '/mentions-legales/', '/fr/contact', '/fr/contact/', '/presse', '/press', '/a-propos', '/about'];

function clean(s) {
  return String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}

export function registrable(host) {
  const parts = String(host || '').toLowerCase().replace(/^www\./, '').split('.');
  if (parts.length <= 2) return parts.join('.');
  const lastTwo = parts.slice(-2).join('.');
  if (SECOND_LEVEL.has(lastTwo)) return parts.slice(-3).join('.');
  return lastTwo;
}

export function extractEmails(html) {
  const out = new Set();
  const re = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
  let m;
  while ((m = re.exec(String(html || '')))) out.add(m[0].toLowerCase().replace(/[.,;:]+$/, ''));
  return [...out];
}

function titleOf(html) {
  const m = String(html || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? clean(m[1]).slice(0, 140) : '';
}

async function getPage(url) {
  const res = await fetch(url, {
    headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' },
    signal: AbortSignal.timeout(12000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return await res.text();
}

export function pickAddress(emails, siteHost) {
  const base = registrable(siteHost);
  const own = emails.filter((e) => registrable(e.split('@')[1]) === base);
  const usable = own.filter((e) => !BAD_LOCAL.some((b) => e.split('@')[0].startsWith(b)) &&
    !BAD_HOSTS.some((h) => e.endsWith(h)));
  if (!usable.length) return null;
  const rank = (e) => {
    const l = e.split('@')[0];
    if (['info', 'contact', 'hello', 'bonjour', 'direction', 'sales', 'commercial'].includes(l)) return 0;
    if (/^(contact|info|sales|commercial|invest|ir|presse|press)/.test(l)) return 1;
    return 2;
  };
  return usable.sort((a, b) => rank(a) - rank(b) || a.length - b.length)[0];
}

async function tryPaths(origin, paths) {
  for (const p of paths) {
    const url = origin + p;
    try {
      const html = await getPage(url);
      const found = pickAddress(extractEmails(html), new URL(origin).host);
      if (found) return { email: found, url, title: titleOf(html) };
    } catch (e) {}
  }
  return null;
}

async function sitemapContactUrls(origin) {
  const urls = [];
  for (const p of ['/sitemap.xml', '/sitemap_index.xml', '/sitemap-index.xml']) {
    try {
      const xml = await getPage(origin + p);
      const locs = [...String(xml).matchAll(/<loc>([^<]+)<\/loc>/gi)].map((m) => m[1]);
      for (const l of locs) {
        if (/contact|mentions|legal|presse|press|about|a-propos/i.test(l) && urls.length < 3) urls.push(l);
      }
      if (urls.length) return urls;
    } catch (e) {}
  }
  return urls;
}

export async function verifyAddress(siteUrl) {
  const readAt = new Date().toISOString();
  let origin;
  try { origin = new URL(siteUrl).origin; } catch (e) {
    return { status: 'not published', reason: 'no usable site url', readAt };
  }
  const blocked = [];
  const hit = await tryPaths(origin, ['', ...CONTACT_PATHS]);
  if (hit) return { status: 'verified', email: hit.email, url: hit.url, title: hit.title, readAt };
  const fromMap = await sitemapContactUrls(origin);
  if (fromMap.length) {
    for (const url of fromMap) {
      try {
        const html = await getPage(url);
        const found = pickAddress(extractEmails(html), new URL(origin).host);
        if (found) return { status: 'verified', email: found, url, title: titleOf(html), readAt };
      } catch (e) { blocked.push(url + ' ' + e.message); }
    }
  }
  const reason = blocked.length
    ? 'site refused the read: ' + blocked.slice(0, 2).join('; ')
    : 'no address published on its own pages';
  return { status: 'not published', reason, readAt };
}
