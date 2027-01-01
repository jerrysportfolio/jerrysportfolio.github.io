// Dashboard tabs (dock on the left) and the Sharing tab, which manages the links
// behind links.iamjerryhu.org. Loaded as a module to share the id logic with it.
import { extractUrl, isValidUrl, linkKey, looksLikeUrl, shareId, shortLink } from '../assets/js/share-key.mjs?v=3';
import { WORDS } from './words.js';

const $ = (id) => document.getElementById(id);
const form = $('share-form');
const fromInput = $('share-from');
const toInput = $('share-to');
const statusEl = $('share-status');
const listEl = $('share-list');
const labelMenu = $('share-label-menu');
const labelTrigger = $('share-label-trigger');
const labelPanel = $('share-label-panel');
const labelSearch = $('share-label-search');
const filterEl = $('share-filter');
const PLATFORMS = { x: 'X', instagram: 'Instagram', linkedin: 'LinkedIn', reddit: 'Reddit', youtube: 'YouTube' };

let links = [];
let editing = null;
let type = 'link';
let picked = []; // labels on the entry being edited
let filter = null; // label being shown, or null for all
let dirty = false; // unsaved changes to a Markdown page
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

// ---------- editor ----------
const editor = window.createMarkdownEditor({
  textarea: $('share-markdown'),
  preview: $('share-preview'),
  toolbar: $('share-toolbar'),
  imageList: $('share-image-list'),
  fileInput: $('share-file-input'),
  uploadBtn: $('share-upload-btn'),
  urlBtn: $('share-url-btn'),
  onChange: () => { dirty = true; },
  onStatus: (text) => { statusEl.textContent = text; }
});
window.addEventListener('beforeunload', (e) => {
  if (!dirty) return;
  e.preventDefault();
  e.returnValue = '';
});
const mayDiscard = async () => !dirty || window.glassConfirm('Discard your unsaved Markdown?', { okLabel: 'Discard', danger: true });

function setType(next) {
  type = next;
  document.querySelectorAll('#share-type .pill').forEach((b) => {
    b.classList.toggle('active', b.dataset.type === type);
    b.setAttribute('aria-pressed', String(b.dataset.type === type));
  });
  $('share-link-pane').hidden = type !== 'link';
  $('share-markdown-pane').hidden = type !== 'markdown';
}
document.querySelectorAll('#share-type .pill').forEach((b) => b.addEventListener('click', () => setType(b.dataset.type)));

// ---------- labels ----------
// Older entries have a single `label` string.
const labelsOf = (link) => link.labels || (link.label ? [link.label] : []);
const labels = () => [...new Set(links.flatMap(labelsOf))].sort((a, b) => a.localeCompare(b));
const sameLabel = (a, b) => a.toLowerCase() === b.toLowerCase();

function setLabels(values) {
  picked = [...values];
  labelTrigger.textContent = picked.join(', ') || 'Labels';
  labelTrigger.title = picked.join(', ');
}

function closeMenu() {
  labelPanel.hidden = true;
  labelTrigger.setAttribute('aria-expanded', 'false');
}

// Ticks or unticks a label; the list stays open so several can be chosen.
function toggle(value) {
  setLabels(picked.includes(value) ? picked.filter((l) => l !== value) : [...picked, value]);
  labelSearch.value = '';
  renderOptions();
  labelSearch.focus();
}

// Existing labels, narrowed by what's typed; "Create" is the last row when nothing is an exact match.
function renderOptions() {
  const typed = labelSearch.value.trim();
  // Labels made for this entry aren't in the saved list yet.
  const all = [...new Set([...labels(), ...picked])].sort((a, b) => a.localeCompare(b));
  const options = all
    .filter((l) => l.toLowerCase().includes(typed.toLowerCase()))
    .map((l) => ({ text: l, value: l }));
  if (typed && !all.some((l) => sameLabel(l, typed))) options.push({ text: 'Create "' + typed + '"', value: typed, isNew: true });
  labelMenu.replaceChildren(...options.map((o) => {
    const li = document.createElement('li');
    const on = !o.isNew && picked.includes(o.value);
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(on));
    const box = el('span', o.isNew ? 'share-check share-check-new' : 'share-check');
    box.setAttribute('aria-hidden', 'true');
    li.append(box, el('span', 'share-option-text', o.text));
    li.dataset.value = o.value;
    li.classList.toggle('active', on);
    li.addEventListener('click', (e) => { e.stopPropagation(); toggle(o.value); });
    return li;
  }));
}

labelTrigger.addEventListener('click', () => {
  if (!labelPanel.hidden) return closeMenu();
  labelSearch.value = '';
  renderOptions();
  labelPanel.hidden = false;
  labelTrigger.setAttribute('aria-expanded', 'true');
  labelSearch.focus();
});
labelSearch.addEventListener('input', renderOptions);
labelSearch.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeMenu(); labelTrigger.focus(); }
  if (e.key !== 'Enter') return;
  e.preventDefault(); // Enter ticks the top row rather than saving the form
  const first = labelMenu.querySelector('li');
  if (first && labelSearch.value.trim()) toggle(first.dataset.value);
});
document.addEventListener('pointerdown', (e) => {
  if (!$('share-label-select').contains(e.target)) closeMenu();
});
$('share-label-select').addEventListener('focusout', (e) => {
  if (e.relatedTarget && !$('share-label-select').contains(e.relatedTarget)) closeMenu();
});

function renderFilter() {
  const all = labels();
  if (filter && !all.includes(filter)) filter = null;
  filterEl.hidden = !all.length;
  filterEl.replaceChildren(...[null, ...all].map((label) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pill' + (label === filter ? ' active' : '');
    button.setAttribute('aria-pressed', String(label === filter));
    button.textContent = label || 'All';
    button.addEventListener('click', () => { filter = label; render(); });
    return button;
  }));
}

// ---------- list ----------
function platformOf(url) {
  if (!looksLikeUrl(url)) return 'Code word';
  const key = linkKey(url) || '';
  return PLATFORMS[key.split(':')[0]] || 'Other';
}

const short = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

function emptyRow(text) {
  const li = el('li', 'share-empty', text);
  listEl.replaceChildren(li);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function anchor(url) {
  if (!/^https?:\/\//i.test(url)) return el('span', null, url);
  const a = el('a', null, short(url));
  a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = url;
  return a;
}

// A captioned line: "Goes to  example.com".
function field(caption, ...values) {
  const row = el('div', 'share-field');
  const body = el('div', 'share-value');
  body.append(...values);
  row.append(el('span', 'share-caption', caption), body);
  return row;
}

function render() {
  renderFilter();
  if (!links.length) return emptyRow('No links yet. Add your first one above.');
  // by first label (unlabelled last), newest first within one
  const key = (l) => [...labelsOf(l)].sort((a, b) => a.localeCompare(b))[0] || '';
  const shown = links
    .filter((l) => !filter || labelsOf(l).includes(filter))
    .sort((a, b) => (!key(a) - !key(b)) || key(a).localeCompare(key(b)) ||
      String(b.createdAt).localeCompare(String(a.createdAt)));
  listEl.replaceChildren(...shown.map((link) => {
    const isUrl = looksLikeUrl(link.from);
    const platform = platformOf(link.from);
    const item = el('li', 'admin-card share-item');

    const head = el('div', 'share-item-head');
    // a small logo beside the name; code words keep a plain # (drawn in CSS)
    const badge = el('span', 'share-badge');
    badge.dataset.platform = platform;
    if (platform !== 'Code word') {
      const logo = el('img', 'share-logo');
      logo.src = 'logos/' + platform.toLowerCase() + '.svg';
      logo.alt = '';
      logo.width = logo.height = 14;
      badge.appendChild(logo);
    }
    badge.appendChild(el('span', null, platform));
    const actions = el('div', 'post-row-actions');
    for (const [label, cls, handler] of [['Edit', 'btn btn-sm', startEdit], ['Delete', 'btn btn-sm btn-danger', remove]]) {
      const button = el('button', cls, label);
      button.type = 'button';
      button.addEventListener('click', () => handler(link));
      actions.appendChild(button);
    }
    head.append(badge, actions);

    const source = isUrl ? el('div', 'share-source') : el('div', 'share-source share-word', link.from);
    if (isUrl) source.appendChild(anchor(link.from));

    const names = labelsOf(link);
    item.append(
      head,
      source,
      field('Goes to', link.type === 'markdown' ? el('span', 'share-chip', 'Markdown page') : anchor(link.to)),
      field('Labels', ...(names.length ? names.map((n) => el('span', 'share-chip', n)) : [el('span', 'share-none', 'None')])));
    return item;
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
  const url = isValidUrl(value) ? extractUrl(value) : null;
  return url ? url.href : null;
}

function resetForm() {
  editing = null;
  form.reset();
  setLabels([]);
  closeMenu();
  editor.load('', []);
  setType('link');
  dirty = false;
  $('share-form-title').textContent = 'New link';
  $('share-submit').textContent = '+ Add';
  $('share-cancel').hidden = true;
}

async function startEdit(link) {
  if (!(await mayDiscard())) return;
  resetForm();
  editing = link;
  fromInput.value = link.from;
  toInput.value = link.to || '';
  setLabels(labelsOf(link));
  editor.load(link.markdown, link.images);
  setType(link.type || 'link');
  statusEl.textContent = '';
  $('share-form-title').textContent = 'Edit link';
  $('share-submit').textContent = 'Save';
  $('share-cancel').hidden = false;
  form.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

const name = (from) => (looksLikeUrl(from) ? short(from) : '"' + from + '"');

async function remove(link) {
  const ok = await window.glassConfirm('Delete ' + name(link.from) + '?', { okLabel: 'Delete', danger: true });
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
  const submit = $('share-submit');
  if (submit.disabled) return;

  let from = fromInput.value.trim();
  if (looksLikeUrl(from)) from = normalise(from);
  else if (!shareId(from)) from = '';
  if (from === null) { statusEl.textContent = 'Invalid URL'; return; }
  if (!from) { statusEl.textContent = 'Enter a post link or a code word.'; return; }

  const data = { from, type };
  if (type === 'markdown') {
    if (!editor.getValue().trim()) { statusEl.textContent = 'Write something for the page.'; return; }
    data.markdown = editor.getValue();
    data.images = editor.getImages();
  } else {
    // The destination must be one whole address, not text with a link somewhere in it.
    const rawTo = toInput.value.trim();
    data.to = /\s/.test(rawTo) ? null : normalise(rawTo);
    if (!data.to) { statusEl.textContent = 'Enter the address to send visitors to.'; return; }
  }
  if (picked.length) data.labels = [...picked];

  submit.disabled = true;
  try {
    // Save the real post link, so every visitor's copy of it matches.
    if (shortLink(data.from)) {
      statusEl.textContent = 'Opening the short link…';
      data.from = await fetch('https://links.iamjerryhu.org/resolve?url=' + encodeURIComponent(shortLink(data.from)))
        .then((r) => r.json()).then((d) => d.url).catch(() => null);
      if (!data.from) { statusEl.textContent = "Couldn't open that short link. Paste the full post link instead."; return; }
    }

    const id = shareId(data.from);
    const clash = links.find((l) => l.id === id && (!editing || editing.id !== id));
    if (clash && !(await window.glassConfirm(name(clash.from) + ' is already in your list. Replace it?', { okLabel: 'Replace' }))) return;

    statusEl.textContent = 'Saving…';
    const previous = editing;
    data.createdAt = previous ? previous.createdAt : new Date().toISOString();
    await window.__firestoreLite.saveShareLink(id, data);
    if (previous && previous.id !== id) await window.__firestoreLite.deleteShareLink(previous.id);
    resetForm();
    statusEl.textContent = 'Saved.';
    await load();
  } catch (e) {
    statusEl.textContent = "Couldn't save. Check you're still signed in and try again.";
  } finally {
    submit.disabled = false;
  }
});

$('share-cancel').addEventListener('click', async () => {
  if (!(await mayDiscard())) return;
  resetForm();
  statusEl.textContent = '';
});

// ---------- generated code words ----------
const pick = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;

$('share-generate').addEventListener('click', () => {
  const taken = new Set(links.map((l) => l.id));
  let word;
  do {
    const chosen = new Set();
    const count = 2 + pick(2); // two or three
    while (chosen.size < count) chosen.add(WORDS[pick(WORDS.length)]);
    word = [...chosen].join('-');
  } while (taken.has(shareId(word)));
  fromInput.value = word;
  statusEl.textContent = '';
});

$('share-copy').addEventListener('click', () => {
  navigator.clipboard.writeText('https://links.iamjerryhu.org').then(
    () => { statusEl.textContent = 'Copied https://links.iamjerryhu.org'; },
    () => { statusEl.textContent = "Couldn't copy."; });
});

window.requireAdmin().then(load);
