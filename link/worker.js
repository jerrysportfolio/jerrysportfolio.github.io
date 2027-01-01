// Serves GET /resolve?url=<short link> for the link hub; everything else is a
// static file from ./public. Only Reddit and LinkedIn short links are fetched.
import { shortLink, linkKey } from '../assets/js/share-key.mjs';

const ALLOWED_ORIGIN = 'https://portfolio.iamjerryhu.org'; // admin dashboard
const POST = /^(reddit|linkedin):/;

async function follow(start) {
  let url = start;
  for (let hop = 0; hop < 4; hop++) {
    const res = await fetch(url, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; link-resolver/1.0)' } });
    const location = res.headers.get('Location');
    if (res.status >= 300 && res.status < 400 && location) {
      const next = new URL(location, url);
      // Never leave these sites, whatever the redirect says.
      if (!/(^|\.)(reddit\.com|linkedin\.com|lnkd\.in)$/.test(next.hostname) || next.protocol !== 'https:') return null;
      url = next.href;
      if (POST.test(linkKey(url))) return url.split('?')[0];
      continue;
    }
    // lnkd.in sometimes shows an in-between page instead of redirecting.
    if (res.ok && new URL(url).hostname === 'lnkd.in') {
      const found = (await res.text()).match(/https:\/\/www\.linkedin\.com\/(?:posts|feed\/update)\/[^"'<>\s?&]+/);
      return found ? found[0] : null;
    }
    return null;
  }
  return null;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname !== '/resolve') return new Response('Not found', { status: 404 });
    const headers = { 'Access-Control-Allow-Origin': ALLOWED_ORIGIN, 'Cache-Control': 'no-store' };
    const short = shortLink(url.searchParams.get('url') || '');
    const target = short ? await follow(short).catch(() => null) : null;
    return target
      ? Response.json({ url: target }, { headers })
      : Response.json({ url: null }, { status: 404, headers });
  },
};
