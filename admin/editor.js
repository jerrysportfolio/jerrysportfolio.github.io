document.addEventListener('DOMContentLoaded', function () {
  requireAdmin().then(function () {
    initEditor();
  });
});

function slugify(s) {
  return (s || '').toLowerCase().trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function initEditor() {
  var params = new URLSearchParams(location.search);
  var editingSlug = params.get('slug');
  var isEditMode = !!editingSlug;

  var titleEl = document.getElementById('title');
  var slugEl = document.getElementById('slug');
  var dateEl = document.getElementById('date');
  var dekEl = document.getElementById('dek');
  var publishedEl = document.getElementById('published');
  var markdownEl = document.getElementById('markdown');
  var previewEl = document.getElementById('preview');
  var saveBtn = document.getElementById('save-btn');
  var deleteBtn = document.getElementById('delete-btn');
  var cancelBtn = document.getElementById('cancel-btn');
  var saveStatus = document.getElementById('save-status');
  var heading = document.getElementById('editor-heading');

  var slugManuallyEdited = false;
  var existingCreatedAt = null;
  var isDirty = false;
  var isSaving = false;
  var postExistsRemotely = isEditMode; // becomes true after the first successful save of a new post
  var suppressDirty = true; // true while we're populating fields programmatically (initial load)

  function markDirty() {
    if (suppressDirty) return;
    isDirty = true;
    setStatus('Unsaved changes', 'dirty');
  }

  function setStatus(text, kind) {
    saveStatus.textContent = text;
    saveStatus.className = 'save-status' + (kind ? ' save-status-' + kind : '');
  }

  // ---------- tag glass-dropdown ----------
  var tagInput = document.getElementById('tag');
  var tagTrigger = document.getElementById('tag-trigger');
  var tagMenu = document.getElementById('tag-menu');
  function setTag(value, label) {
    tagInput.value = value;
    tagTrigger.textContent = label;
    tagMenu.querySelectorAll('li').forEach(function (li) {
      li.classList.toggle('active', li.dataset.value === value);
    });
  }
  tagTrigger.addEventListener('click', function (e) {
    e.stopPropagation();
    tagMenu.hidden = !tagMenu.hidden;
  });
  tagMenu.querySelectorAll('li').forEach(function (li) {
    li.addEventListener('click', function () {
      setTag(li.dataset.value, li.textContent);
      tagMenu.hidden = true;
      markDirty();
    });
  });
  document.addEventListener('click', function () { tagMenu.hidden = true; });

  var editor = createMarkdownEditor({
    textarea: markdownEl,
    preview: previewEl,
    toolbar: document.getElementById('editor-toolbar'),
    imageList: document.getElementById('image-list'),
    fileInput: document.getElementById('image-file-input'),
    uploadBtn: document.getElementById('upload-image-btn'),
    urlBtn: document.getElementById('add-image-url-btn'),
    onChange: markDirty,
    onStatus: setStatus
  });
  titleEl.addEventListener('input', markDirty);
  slugEl.addEventListener('input', markDirty);
  dateEl.addEventListener('input', markDirty);
  dekEl.addEventListener('input', markDirty);
  publishedEl.addEventListener('change', markDirty);

  // ---------- slug auto-suggest ----------
  titleEl.addEventListener('input', function () {
    if (!isEditMode && !slugManuallyEdited) slugEl.value = slugify(titleEl.value);
  });
  slugEl.addEventListener('input', function () { slugManuallyEdited = true; });

  // ---------- load existing post (edit mode) ----------
  if (isEditMode) {
    heading.textContent = 'Edit post';
    slugEl.disabled = true;
    deleteBtn.hidden = false;
    window.__firestoreLite.getPost(editingSlug).then(function (post) {
      if (!post) { glassAlert('Post not found.').then(function () { location.href = 'dashboard.html'; }); return; }
      titleEl.value = post.title || '';
      slugEl.value = post.slug;
      dateEl.value = post.date || '';
      dekEl.value = post.dek || '';
      publishedEl.checked = !!post.published;
      editor.load(post.markdown, post.images);
      existingCreatedAt = post.createdAt || null;
      var tagLabel = { misc: 'Misc', tech: 'Tech', music: 'Music', life: 'Life', literature: 'Literature' }[post.tag] || post.tag || 'Misc';
      setTag(post.tag || 'misc', tagLabel);
      setStatus('All changes saved');
      suppressDirty = false;
    });
  } else {
    setTag('misc', 'Misc');
    dateEl.value = new Date().toISOString().slice(0, 10);
    setStatus('Not yet saved');
    suppressDirty = false;
  }

  // ---------- save (shared by the Save button, autosave, and the leave-guard) ----------
  var currentSlug = editingSlug; // locked in once a new post has been saved for the first time

  function validationError() {
    if (!titleEl.value.trim()) return 'Title is required.';
    if (!(currentSlug || slugEl.value || titleEl.value).trim()) return 'Slug is required.';
    if (!markdownEl.value.trim()) return 'Post body is required.';
    return null;
  }

  // opts.silent: skip alerts and the new-slug overwrite confirm (used by
  // autosave — a silent autosave should never interrupt with a dialog).
  // opts.navigateAway: where to go after a successful save, if anywhere.
  function performSave(opts) {
    opts = opts || {};
    var err = validationError();
    if (err) {
      if (!opts.silent) glassAlert(err);
      return Promise.reject(new Error(err));
    }
    var slug = currentSlug || slugify(slugEl.value || titleEl.value);

    var data = {
      title: titleEl.value.trim(),
      tag: tagInput.value,
      date: dateEl.value,
      dek: dekEl.value.trim(),
      published: publishedEl.checked,
      images: editor.getImages(),
      markdown: markdownEl.value,
      updatedAt: new Date().toISOString()
    };

    var proceed = postExistsRemotely || opts.silent
      ? Promise.resolve(true)
      : window.__firestoreLite.postExists(slug).then(function (exists) {
        if (!exists) return true;
        return glassConfirm('A post with slug "' + slug + '" already exists. Overwrite it?', { okLabel: 'Overwrite' });
      });

    isSaving = true;
    saveBtn.disabled = true;
    setStatus('Saving…', 'saving');

    return proceed.then(function (ok) {
      if (!ok) { isSaving = false; saveBtn.disabled = false; setStatus('Unsaved changes', 'dirty'); return Promise.reject(new Error('cancelled')); }
      data.createdAt = postExistsRemotely ? (existingCreatedAt || data.updatedAt) : data.updatedAt;
      return window.__firestoreLite.savePost(slug, data).then(function () {
        currentSlug = slug;
        postExistsRemotely = true;
        existingCreatedAt = data.createdAt;
        slugEl.disabled = true;
        deleteBtn.hidden = false;
        isDirty = false;
        isSaving = false;
        saveBtn.disabled = false;
        setStatus(opts.silent ? 'Autosaved just now' : 'All changes saved', 'saved');
        if (opts.navigateAway) location.href = opts.navigateAway;
      });
    }).catch(function (err2) {
      isSaving = false;
      saveBtn.disabled = false;
      if (err2.message !== 'cancelled') {
        setStatus('Save failed — check the console.', 'error');
        console.error(err2);
      }
      throw err2;
    });
  }

  // ---------- autosave ----------
  // Every 5s, if there's something to save and nothing's in flight. Skipped
  // entirely if the post doesn't yet have a title+body (nothing meaningful
  // to autosave), same bar as manual save's own validation.
  setInterval(function () {
    if (isDirty && !isSaving && !validationError()) performSave({ silent: true });
  }, 5000);

  // ---------- leaving the page with unsaved changes ----------
  // "Save and leave" / "Discard and leave" / "Stay" via two chained glass
  // confirms — consistent with the rest of this editor's dialog-based UX.
  function confirmLeave(destination) {
    if (!isDirty) { location.href = destination; return; }
    glassConfirm('You have unsaved changes. Save before leaving?', { okLabel: 'Save' }).then(function (saveFirst) {
      if (saveFirst) {
        performSave({}).then(function () { location.href = destination; }).catch(function () { /* stay so they can fix/retry */ });
        return;
      }
      return glassConfirm('Discard unsaved changes and leave?', { okLabel: 'Discard', danger: true }).then(function (discard) {
        if (discard) location.href = destination;
      });
    });
  }

  window.addEventListener('beforeunload', function (e) {
    if (!isDirty) return;
    e.preventDefault();
    e.returnValue = '';
  });

  // ---------- save / delete / cancel ----------
  var backLink = document.querySelector('.admin-topbar-actions a.contact-link');
  if (backLink) {
    backLink.addEventListener('click', function (e) {
      e.preventDefault();
      confirmLeave(backLink.getAttribute('href'));
    });
  }

  cancelBtn.addEventListener('click', function () { confirmLeave('dashboard.html'); });

  saveBtn.addEventListener('click', function () {
    performSave({ navigateAway: 'dashboard.html' }).catch(function () { /* error already shown */ });
  });

  deleteBtn.addEventListener('click', function () {
    glassConfirm('Delete "' + (titleEl.value || currentSlug) + '"? This cannot be undone.', { okLabel: 'Delete', danger: true }).then(function (ok) {
      if (!ok) return;
      deleteBtn.disabled = true;
      window.__firestoreLite.deletePost(currentSlug).then(function () {
        isDirty = false; // it's gone; don't let beforeunload/back-link second-guess this
        location.href = 'dashboard.html';
      }).catch(function () {
        deleteBtn.disabled = false;
        glassAlert('Delete failed.');
      });
    });
  });
}
