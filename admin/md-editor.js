// The Markdown editor shared by the blog post editor and the Sharing tab:
// toolbar, shortcuts, undo/redo, live preview and the image list.
//
// createMarkdownEditor({ textarea, preview, toolbar, imageList, fileInput,
//   uploadBtn, urlBtn, onChange, onStatus }) -> { getValue, getImages, load }
window.createMarkdownEditor = function (opts) {
  var markdownEl = opts.textarea;
  var previewEl = opts.preview;
  var imageListEl = opts.imageList;
  var fileInput = opts.fileInput;
  var markDirty = opts.onChange || function () {};
  var setStatus = opts.onStatus || function () {};
  var images = []; // array of {url}

  // ---------- live preview ----------
  var previewTimer = null;
  function renderNow() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(function () {
      previewEl.innerHTML = window.renderPostMarkdown(markdownEl.value);
    }, 150);
  }
  // Toolbar actions set .value directly, which fires no input event.
  function renderPreview() { renderNow(); markDirty(); }
  markdownEl.addEventListener('input', renderPreview);

  // Keep the preview pane's height matched to the textarea's, including
  // when the user drags the textarea's native resize handle.
  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      previewEl.style.height = markdownEl.offsetHeight + 'px';
    }).observe(markdownEl);
  }

  // ---------- image list (drag to reorder — first image is the cover) ----------
  var dragFromIndex = null;

  function renderImageList() {
    imageListEl.innerHTML = '';
    images.forEach(function (img, idx) {
      var item = document.createElement('div');
      item.className = 'image-list-item';
      item.draggable = true;
      item.dataset.index = idx;
      item.innerHTML = '<img src="' + img.url + '" alt="">' +
        (idx === 0 ? '<span class="image-list-cover-badge">Cover</span>' : '') +
        '<button type="button" aria-label="Remove image">✕</button>';
      item.querySelector('button').addEventListener('click', function () {
        images.splice(idx, 1);
        renderImageList();
        markDirty();
      });

      item.addEventListener('dragstart', function (e) {
        dragFromIndex = idx;
        item.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', String(idx)); } catch (err) { /* Firefox needs this set */ }
      });
      item.addEventListener('dragend', function () {
        item.classList.remove('dragging');
        imageListEl.querySelectorAll('.image-list-item').forEach(function (el) { el.classList.remove('drag-over'); });
        dragFromIndex = null;
      });
      item.addEventListener('dragover', function (e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        item.classList.add('drag-over');
      });
      item.addEventListener('dragleave', function () { item.classList.remove('drag-over'); });
      item.addEventListener('drop', function (e) {
        e.preventDefault();
        item.classList.remove('drag-over');
        if (dragFromIndex === null || dragFromIndex === idx) return;
        var moved = images.splice(dragFromIndex, 1)[0];
        images.splice(idx, 0, moved);
        renderImageList();
        markDirty();
      });

      imageListEl.appendChild(item);
    });
  }

  var pendingInsertInline = false;
  function triggerUpload(insertInline) {
    pendingInsertInline = insertInline;
    fileInput.value = '';
    fileInput.click();
  }
  opts.uploadBtn.addEventListener('click', function () { triggerUpload(false); });
  opts.urlBtn.addEventListener('click', function () {
    glassPrompt('Image URL or path (e.g. assets/img/blogs/my-post/1.jpeg):').then(function (url) {
      if (!url) return;
      images.push({ url: url.trim() });
      renderImageList();
      markDirty();
    });
  });
  fileInput.addEventListener('change', function () {
    var file = fileInput.files[0];
    if (!file) return;
    setStatus('Uploading image…');
    window.__storageLite.uploadBlogImage(file).then(function (url) {
      images.push({ url: url });
      renderImageList();
      markDirty();
      if (pendingInsertInline) insertAtCursor('![' + file.name.replace(/\.[a-z0-9]+$/i, '') + '](' + url + ')\n');
    }).catch(function () {
      setStatus('Image upload failed.', 'error');
    });
  });

  // ---------- toolbar ----------
  function insertAtCursor(text) {
    var start = markdownEl.selectionStart, end = markdownEl.selectionEnd;
    var value = markdownEl.value;
    markdownEl.value = value.slice(0, start) + text + value.slice(end);
    var pos = start + text.length;
    markdownEl.focus();
    markdownEl.setSelectionRange(pos, pos);
    renderPreview();
  }

  function wrapSelection(before, after) {
    after = after == null ? before : after;
    var start = markdownEl.selectionStart, end = markdownEl.selectionEnd;
    var value = markdownEl.value;
    var selected = value.slice(start, end);
    markdownEl.value = value.slice(0, start) + before + selected + after + value.slice(end);
    markdownEl.focus();
    markdownEl.setSelectionRange(start + before.length, start + before.length + selected.length);
    renderPreview();
  }

  function prefixLines(prefix) {
    var start = markdownEl.selectionStart, end = markdownEl.selectionEnd;
    var value = markdownEl.value;
    var selected = value.slice(start, end) || 'Text';
    var prefixed = selected.split('\n').map(function (line) { return prefix + line; }).join('\n');
    markdownEl.value = value.slice(0, start) + prefixed + value.slice(end);
    markdownEl.focus();
    markdownEl.setSelectionRange(start, start + prefixed.length);
    renderPreview();
  }

  function nextFootnoteNumber() {
    var matches = markdownEl.value.match(/\[\^(\d+)\]/g) || [];
    var max = 0;
    matches.forEach(function (m) {
      var n = parseInt(m.replace(/\D/g, ''), 10);
      if (n > max) max = n;
    });
    return max + 1;
  }

  function insertBlock(block, selectFrom, selectLen) {
    var start = markdownEl.selectionStart, end = markdownEl.selectionEnd;
    var value = markdownEl.value;
    markdownEl.value = value.slice(0, start) + block + value.slice(end);
    markdownEl.focus();
    var from = start + (selectFrom || 0);
    markdownEl.setSelectionRange(from, from + (selectLen || 0));
    renderPreview();
  }

  var TOOLBAR_ACTIONS = {
    bold: function () { wrapSelection('**'); },
    italic: function () { wrapSelection('*'); },
    underline: function () { wrapSelection('<u>', '</u>'); },
    strike: function () { wrapSelection('~~'); },
    quote: function () { prefixLines('> '); },
    callout: function () {
      var selected = markdownEl.value.slice(markdownEl.selectionStart, markdownEl.selectionEnd) || 'Callout text';
      insertBlock('> [!NOTE]\n> ' + selected.split('\n').join('\n> ') + '\n');
    },
    code: function () { wrapSelection('`'); },
    codeblock: function () {
      var selected = markdownEl.value.slice(markdownEl.selectionStart, markdownEl.selectionEnd) || 'code here';
      insertBlock('```\n' + selected + '\n```\n', 4, selected.length);
    },
    link: function () {
      var selected = markdownEl.value.slice(markdownEl.selectionStart, markdownEl.selectionEnd) || 'link text';
      glassPrompt('Link URL:', 'https://').then(function (url) {
        if (!url) return;
        var text = '[' + selected + '](' + url + ')';
        insertBlock(text, 1, selected.length);
      });
    },
    footnote: function () {
      var n = nextFootnoteNumber();
      insertAtCursor('[^' + n + ']');
      markdownEl.value += '\n\n[^' + n + ']: ';
      markdownEl.focus();
      markdownEl.setSelectionRange(markdownEl.value.length, markdownEl.value.length);
      renderPreview();
    },
    youtube: function () {
      glassPrompt('YouTube video URL or ID:').then(function (url) {
        if (!url) return;
        insertAtCursor('\n[[youtube:' + url.trim() + ']]\n');
      });
    },
    linkedin: function () {
      glassPrompt('LinkedIn post URL (from the post\'s "Embed this post" menu, or just paste the share link):').then(function (url) {
        if (!url) return;
        insertAtCursor('\n[[linkedin:' + url.trim() + ']]\n');
      });
    },
    'toolbar-image': function () { triggerUpload(true); }
  };

  // Every action below ends by calling markdownEl.focus(), which some
  // browsers treat as "scroll this element into view" — on a long post
  // that visibly yanks the pane down to wherever the caret landed instead
  // of leaving the reader's current scroll position alone. Pin scrollTop
  // across the call (sync + a rAF safety net for anything that scrolls on
  // the next frame) so clicking a toolbar button never moves the viewport.
  function runToolbarAction(action) {
    var scrollTop = markdownEl.scrollTop;
    action();
    markdownEl.scrollTop = scrollTop;
    requestAnimationFrame(function () { markdownEl.scrollTop = scrollTop; });
  }

  opts.toolbar.addEventListener('click', function (e) {
    var btn = e.target.closest('.toolbar-btn');
    if (!btn) return;
    var action = TOOLBAR_ACTIONS[btn.dataset.cmd];
    if (action) { pushUndo(); runToolbarAction(action); }
  });

  // ---------- undo/redo + keyboard shortcuts (Cmd on Mac, Ctrl on Windows/Linux) ----------
  // Toolbar actions and shortcuts below all mutate markdownEl.value directly
  // (see wrapSelection/insertBlock/etc. above), which resets the browser's
  // native per-keystroke undo history — so undo/redo here is a small stack
  // of our own instead of relying on the browser's Cmd/Ctrl+Z.
  var undoStack = [];
  var redoStack = [];
  var typingBurstTimer = null;

  function snapshotState() {
    return { value: markdownEl.value, start: markdownEl.selectionStart, end: markdownEl.selectionEnd };
  }
  function pushUndo() {
    undoStack.push(snapshotState());
    if (undoStack.length > 100) undoStack.shift();
    redoStack.length = 0;
  }
  function restoreState(state) {
    markdownEl.value = state.value;
    markdownEl.focus();
    markdownEl.setSelectionRange(state.start, state.end);
    renderPreview();
  }
  function doUndo() {
    if (!undoStack.length) return;
    redoStack.push(snapshotState());
    restoreState(undoStack.pop());
  }
  function doRedo() {
    if (!redoStack.length) return;
    undoStack.push(snapshotState());
    restoreState(redoStack.pop());
  }

  markdownEl.addEventListener('keydown', function (e) {
    var mod = e.metaKey || e.ctrlKey;
    if (!mod) {
      // Plain typing: snapshot once at the start of a burst (before this
      // keystroke lands), so a whole word/sentence undoes in one step
      // instead of one undo per character.
      if (typingBurstTimer === null) pushUndo();
      clearTimeout(typingBurstTimer);
      typingBurstTimer = setTimeout(function () { typingBurstTimer = null; }, 700);
      return;
    }
    var key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); return; }
    if ((key === 'z' && e.shiftKey) || key === 'y') { e.preventDefault(); doRedo(); return; }
    if (key === 'b') { e.preventDefault(); pushUndo(); runToolbarAction(TOOLBAR_ACTIONS.bold); return; }
    if (key === 'i') { e.preventDefault(); pushUndo(); runToolbarAction(TOOLBAR_ACTIONS.italic); return; }
    if (key === 'u') { e.preventDefault(); pushUndo(); runToolbarAction(TOOLBAR_ACTIONS.underline); return; }
  });

  return {
    getValue: function () { return markdownEl.value; },
    getImages: function () { return images.map(function (i) { return i.url; }); },
    // Replace the whole document (does not count as a change).
    load: function (markdown, urls) {
      markdownEl.value = markdown || '';
      images = (urls || []).map(function (url) { return { url: url }; });
      undoStack.length = 0;
      redoStack.length = 0;
      renderImageList();
      renderNow();
    }
  };
};
