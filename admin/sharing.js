// Dashboard tabs (dock on the left) and the Sharing tab, which manages the links
// behind link.iamjerryhu.org. Loaded as a module to share the id logic with it.
import { extractUrl, linkKey, shareId, shortLink } from '../assets/js/share-key.mjs';

const $ = (id) => document.getElementById(id);
const form = $('share-form');
const fromInput = $('share-from');
const toInput = $('share-to');
const statusEl = $('share-status');
const tbody = $('share-table-body');
const PLATFORMS = { x: 'X', instagram: 'Instagram', linkedin: 'LinkedIn', reddit: 'Reddit', youtube: 'YouTube' };

let links = [];
let editing = null;
let blogDrawnHidden = location.hash === '#sharing';

// ---------- tabs ----------
function showView() {
  const view = location.hash === '#sharing' ? 'sharing' : 'blog';
  $('view-blog').hidden = view !== 'blog';
  $('view-sharing').hidden = view !== 'sharing';
  document.querySelectorAll('.admin-dock a').forEach((a) => {
    if (a.dataset.view === view) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  // The traffic chart measures its width when drawn, so redraw it if it loaded hidden.
  if (view === 'blog' && blogDrawnHidden) { blogDrawnHidden = false; window.loadTraffic(); }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', showView);
showView();

// ---------- list ----------
function platformOf(url) {
  const key = linkKey(url) || '';
  return PLATFORMS[key.split(':')[0]] || 'Other';
}

function cell(text, href, className) {
  const td = document.createElement('td');
  if (className) td.className = className;
  if (href && /^https?:\/\//i.test(href)) {
    const a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.textContent = text; a.title = href;
    td.appendChild(a);
  } else {
    td.textContent = text;
  }
  return td;
}

const short = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

function emptyRow(message) {
  tbody.innerHTML = '<tr><td colspan="4" class="empty-state"></td></tr>';
  tbody.querySelector('td').textContent = message;
}

function render() {
  if (!links.length) return emptyRow('No links yet. Add your first one above.');
  tbody.replaceChildren(...links.map((link) => {
    const tr = document.createElement('tr');
    const actions = document.createElement('td');
    const wrap = document.createElement('div');
    wrap.className = 'post-row-actions';
    for (const [label, cls, handler] of [['Edit', 'btn btn-sm', startEdit], ['Delete', 'btn btn-sm btn-danger', remove]]) {
      const button = document.createElement('button');
      button.type = 'button'; button.className = cls; button.textContent = label;
      button.addEventListener('click', () => handler(link));
      wrap.appendChild(button);
    }
    actions.appendChild(wrap);
    tr.append(cell(platformOf(link.from)), cell(short(link.from), link.from, 'post-title-cell'), cell(short(link.to), link.to), actions);
    return tr;
  }));
}

async function load() {
  try {
    links = await window.__firestoreLite.listShareLinks();
    render();
  } catch (e) {
    emptyRow("Couldn't load your links. Reload to try again.");
  }
}

// ---------- add / edit / delete ----------
function normalise(value) {
  const url = extractUrl(value);
  return url ? url.href : null;
}

function resetForm() {
  editing = null;
  form.reset();
  $('share-form-title').textContent = 'New link';
  $('share-submit').textContent = '+ Add link';
  $('share-cancel').hidden = true;
}

function startEdit(link) {
  editing = link;
  fromInput.value = link.from;
  toInput.value = link.to;
  statusEl.textContent = '';
  $('share-form-title').textContent = 'Edit link';
  $('share-submit').textContent = 'Save link';
  $('share-cancel').hidden = false;
  form.scrollIntoView({ block: 'nearest' });
  toInput.focus();
}

async function remove(link) {
  const ok = await window.glassConfirm('Delete the link for ' + short(link.from) + '?', { okLabel: 'Delete', danger: true });
  if (!ok) return;
  try {
    await window.__firestoreLite.deleteShareLink(link.id);
    if (editing && editing.id === link.id) resetForm();
    statusEl.textContent = 'Deleted.';
    await load();
  } catch (e) {
    window.glassAlert('Delete failed.');
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  let from = normalise(fromInput.value);
  // The destination must be one whole address, not text with a link somewhere in it.
  const rawTo = toInput.value.trim();
  const to = /\s/.test(rawTo) ? null : normalise(rawTo);
  if (!from) { statusEl.textContent = 'Paste the whole link of your post.'; return; }
  if (!to) { statusEl.textContent = 'Enter the address to send visitors to.'; return; }

  // Save the real post link, so every visitor's copy of it matches.
  if (shortLink(from)) {
    statusEl.textContent = 'Opening the short link…';
    from = await fetch('https://link.iamjerryhu.org/resolve?url=' + encodeURIComponent(shortLink(from)))
      .then((r) => r.json()).then((d) => d.url).catch(() => null);
    if (!from) { statusEl.textContent = "Couldn't open that short link. Paste the full post link instead."; return; }
  }

  const id = shareId(from);
  const clash = links.find((l) => l.id === id && (!editing || editing.id !== id));
  if (clash && !(await window.glassConfirm('That post already sends visitors to ' + short(clash.to) + '. Replace it?', { okLabel: 'Replace' }))) return;

  const submit = $('share-submit');
  submit.disabled = true;
  statusEl.textContent = 'Saving…';
  try {
    const previous = editing;
    await window.__firestoreLite.saveShareLink(id, { from, to, createdAt: previous ? previous.createdAt : new Date().toISOString() });
    if (previous && previous.id !== id) await window.__firestoreLite.deleteShareLink(previous.id);
    resetForm();
    statusEl.textContent = 'Saved. It works on link.iamjerryhu.org now.';
    await load();
  } catch (e) {
    statusEl.textContent = "Couldn't save. Check you're still signed in and try again.";
  } finally {
    submit.disabled = false;
  }
});

$('share-cancel').addEventListener('click', () => { resetForm(); statusEl.textContent = ''; });

$('share-copy').addEventListener('click', () => {
  navigator.clipboard.writeText('https://link.iamjerryhu.org').then(
    () => { statusEl.textContent = 'Copied https://link.iamjerryhu.org'; },
    () => { statusEl.textContent = "Couldn't copy."; });
});

window.requireAdmin().then(load);
