// Turns a pasted post link into a stable key, so the share-sheet variants of one
// post (x.com vs twitter.com, ?s=20, ?igsh=, mobile hosts...) all match.

const TRACKING = /^(utm_.*|s|t|si|igsh|igshid|fbclid|gclid|ref|ref_src|ref_url|rcm|trk|share_id|context|feature)$/i;

export function extractUrl(text) {
  const found = String(text).match(/(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"']*)?/i);
  if (!found) return null;
  try {
    return new URL(/^https?:\/\//i.test(found[0]) ? found[0] : 'https://' + found[0]);
  } catch {
    return null;
  }
}

// Share-sheet short links that don't contain the post id; the link hub's server
// follows them to the real post (link/worker.js). Returns the clean URL or null.
export function shortLink(text) {
  const url = extractUrl(text);
  if (!url) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const path = url.pathname.replace(/\/+$/, '');
  if (host === 'reddit.com' && /^\/(r|u|user)\/[\w-]+\/s\/\w+$/.test(path)) return 'https://www.reddit.com' + path;
  if (host === 'lnkd.in' && /^(\/p)?\/[\w-]+$/.test(path)) return 'https://lnkd.in' + path;
  return null;
}

export function linkKey(text) {
  const url = extractUrl(text);
  if (!url) return null;
  const host = url.hostname.toLowerCase().replace(/^(www|mobile|m|old|new)\./, '');
  const path = url.pathname.replace(/\/+$/, '');
  let m;

  if (/^(x|twitter|fxtwitter|vxtwitter)\.com$/.test(host) && (m = path.match(/\/status\/(\d+)/))) return 'x:' + m[1];
  if (host === 'instagram.com' && (m = path.match(/\/(?:p|reel|reels|tv)\/([\w-]+)/))) return 'instagram:' + m[1];
  if (host === 'linkedin.com' && (m = decodeURIComponent(path).match(/(?:activity|share|ugcPost)[-:](\d{15,})/i))) return 'linkedin:' + m[1];
  if (host === 'reddit.com' && (m = path.match(/\/comments\/([a-z0-9]+)/i))) return 'reddit:' + m[1].toLowerCase();
  if (host === 'redd.it' && (m = path.match(/^\/([a-z0-9]+)$/i))) return 'reddit:' + m[1].toLowerCase();
  if (host === 'youtu.be' && (m = path.match(/^\/([\w-]+)/))) return 'youtube:' + m[1];
  if (host === 'youtube.com') {
    const id = url.searchParams.get('v') || (path.match(/^\/(?:shorts|live)\/([\w-]+)/) || [])[1];
    if (id) return 'youtube:' + id;
  }

  const query = [...url.searchParams].filter(([k]) => !TRACKING.test(k)).sort();
  return host + path + (query.length ? '?' + new URLSearchParams(query) : '');
}

// Anything shaped like an address is treated as one (and must then be valid);
// everything else is a code word.
export function looksLikeUrl(text) {
  return /:\/\/|\bwww\.|\/|(?:[a-z0-9-]+\.)+[a-z]{2,}/i.test(String(text));
}

export function isValidUrl(text) {
  const t = String(text).trim();
  if (/(^|\s)https?:\/\/(?:[\w-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]|\s|$)/i.test(t)) return true;
  if (/:\/\/|^https?:/i.test(t)) return false;
  return /(^|\s)(?:[\w-]+\.)+[a-z]{2,}(?:[/?#]\S*)?(\s|$)/i.test(t);
}

// "Ice-Donuts", "ice donuts" and "icedonuts" are the same code word.
function wordKey(text) {
  const word = String(text).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return word ? 'word:' + word : null;
}

// Database document id for a post link or code word (base64url, so it never contains "/").
export function shareId(text) {
  const key = looksLikeUrl(text) ? (isValidUrl(text) ? linkKey(text) : null) : wordKey(text);
  if (!key) return null;
  const bytes = new TextEncoder().encode(key);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
