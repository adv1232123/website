// Sewa Niwas PG — Admin Panel Client Script

(function () {
  'use strict';

  var loginView = document.getElementById('loginView');
  var dashboardView = document.getElementById('dashboardView');
  var loginForm = document.getElementById('loginForm');
  var loginUsername = document.getElementById('loginUsername');
  var loginPassword = document.getElementById('loginPassword');
  var loginError = document.getElementById('loginError');
  var loginSubmitBtn = document.getElementById('loginSubmitBtn');
  var togglePasswordBtn = document.getElementById('togglePasswordBtn');

  var sessionUsername = document.getElementById('sessionUsername');
  var storageWarning = document.getElementById('storageWarning');
  var unsavedPill = document.getElementById('unsavedPill');
  var saveAllBtn = document.getElementById('saveAllBtn');
  var resetBtn = document.getElementById('resetBtn');
  var logoutBtn = document.getElementById('logoutBtn');
  var toastEl = document.getElementById('toast');

  var roomsEditor = document.getElementById('roomsEditor');
  var heroStatsEditor = document.getElementById('heroStatsEditor');
  var faqsEditor = document.getElementById('faqsEditor');
  var addRoomBtn = document.getElementById('addRoomBtn');
  var addFaqBtn = document.getElementById('addFaqBtn');

  var currentConfig = null;
  var toastTimer = null;

  function showToast(message, type) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.className = 'toast ' + (type === 'error' ? 'toast-error' : 'toast-success');
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 3500);
  }

  function markDirty() {
    if (unsavedPill) unsavedPill.hidden = false;
  }

  function clearDirty() {
    if (unsavedPill) unsavedPill.hidden = true;
  }

  function getByPath(obj, pathStr) {
    return pathStr.split('.').reduce(function (acc, k) {
      return acc && acc[k] !== undefined ? acc[k] : '';
    }, obj);
  }

  function setByPath(obj, pathStr, val) {
    var parts = pathStr.split('.');
    var ref = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      if (!ref[parts[i]] || typeof ref[parts[i]] !== 'object') {
        ref[parts[i]] = {};
      }
      ref = ref[parts[i]];
    }
    ref[parts[parts.length - 1]] = val;
  }

  // Toggle password visibility
  if (togglePasswordBtn && loginPassword) {
    togglePasswordBtn.addEventListener('click', function () {
      var isHidden = loginPassword.type === 'password';
      loginPassword.type = isHidden ? 'text' : 'password';
      togglePasswordBtn.textContent = isHidden ? 'Hide' : 'Show';
    });
  }

  // Tab switching
  var tabButtons = document.querySelectorAll('.admin-tab');
  var tabPanels = document.querySelectorAll('.tab-panel');
  tabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var tabId = btn.getAttribute('data-tab');
      tabButtons.forEach(function (b) { b.classList.remove('active'); });
      tabPanels.forEach(function (p) { p.classList.remove('active'); });
      btn.classList.add('active');
      var target = document.getElementById('panel-' + tabId);
      if (target) target.classList.add('active');
    });
  });

  function createField(labelText, inputEl) {
    var wrap = document.createElement('div');
    wrap.className = 'field';
    var lbl = document.createElement('label');
    lbl.textContent = labelText;
    wrap.appendChild(lbl);
    wrap.appendChild(inputEl);
    return wrap;
  }

  function renderRooms() {
    roomsEditor.innerHTML = '';
    (currentConfig.rooms || []).forEach(function (room, idx) {
      var card = document.createElement('div');
      card.className = 'editor-card';

      var head = document.createElement('div');
      head.className = 'editor-card-head';
      var title = document.createElement('h3');
      title.textContent = 'Room Plan #' + (idx + 1) + ' — ' + (room.title || 'Untitled');
      head.appendChild(title);

      if (currentConfig.rooms.length > 1) {
        var delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-outline-danger';
        delBtn.textContent = 'Remove';
        delBtn.addEventListener('click', function () {
          currentConfig.rooms.splice(idx, 1);
          markDirty();
          renderRooms();
        });
        head.appendChild(delBtn);
      }
      card.appendChild(head);

      var grid = document.createElement('div');
      grid.className = 'grid-3';

      var titleIn = document.createElement('input');
      titleIn.type = 'text';
      titleIn.value = room.title || '';
      titleIn.addEventListener('input', function () {
        room.title = titleIn.value;
        title.textContent = 'Room Plan #' + (idx + 1) + ' — ' + (room.title || 'Untitled');
        markDirty();
      });
      grid.appendChild(createField('Room Title', titleIn));

      var tagIn = document.createElement('input');
      tagIn.type = 'text';
      tagIn.value = room.tag || '';
      tagIn.addEventListener('input', function () { room.tag = tagIn.value; markDirty(); });
      grid.appendChild(createField('Top Badge Tag', tagIn));

      var availSel = document.createElement('select');
      ['Available', 'Limited Beds', 'Waitlist', 'Full'].forEach(function (opt) {
        var o = document.createElement('option');
        o.value = opt;
        o.textContent = opt;
        if ((room.availability || 'Available') === opt) o.selected = true;
        availSel.appendChild(o);
      });
      availSel.addEventListener('change', function () { room.availability = availSel.value; markDirty(); });
      grid.appendChild(createField('Availability Status', availSel));

      var priceIn = document.createElement('input');
      priceIn.type = 'text';
      priceIn.value = room.price || '';
      priceIn.addEventListener('input', function () { room.price = priceIn.value; markDirty(); });
      grid.appendChild(createField('Monthly Rent (e.g. ₹9,000)', priceIn));

      var unitIn = document.createElement('input');
      unitIn.type = 'text';
      unitIn.value = room.priceUnit || '';
      unitIn.addEventListener('input', function () { room.priceUnit = unitIn.value; markDirty(); });
      grid.appendChild(createField('Price Unit / Note', unitIn));

      var imgIn = document.createElement('input');
      imgIn.type = 'text';
      imgIn.value = room.image || 'img/rooms/room-single-desk.jpg';
      imgIn.addEventListener('input', function () { room.image = imgIn.value; markDirty(); });
      grid.appendChild(createField('Image Path', imgIn));

      card.appendChild(grid);

      var grid2 = document.createElement('div');
      grid2.className = 'grid-2';

      var featIn = document.createElement('input');
      featIn.type = 'text';
      featIn.value = (room.features || []).join(', ');
      featIn.addEventListener('input', function () {
        room.features = featIn.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        markDirty();
      });
      grid2.appendChild(createField('Feature Pills (comma-separated)', featIn));

      var waIn = document.createElement('input');
      waIn.type = 'text';
      waIn.value = room.whatsappMessage || '';
      waIn.addEventListener('input', function () { room.whatsappMessage = waIn.value; markDirty(); });
      grid2.appendChild(createField('WhatsApp Enquiry Message', waIn));

      card.appendChild(grid2);

      var descIn = document.createElement('textarea');
      descIn.rows = 2;
      descIn.value = room.description || '';
      descIn.addEventListener('input', function () { room.description = descIn.value; markDirty(); });
      card.appendChild(createField('Room Description', descIn));

      roomsEditor.appendChild(card);
    });
  }

  function renderHeroStats() {
    heroStatsEditor.innerHTML = '';
    (currentConfig.hero && currentConfig.hero.stats || []).forEach(function (stat, idx) {
      var box = document.createElement('div');
      box.className = 'sub-box';
      var h = document.createElement('h4');
      h.textContent = 'Hero Stat #' + (idx + 1);
      box.appendChild(h);

      var valIn = document.createElement('input');
      valIn.type = 'text';
      valIn.value = stat.value || '';
      valIn.addEventListener('input', function () { stat.value = valIn.value; markDirty(); });
      box.appendChild(createField('Value', valIn));

      var lblIn = document.createElement('input');
      lblIn.type = 'text';
      lblIn.value = stat.label || '';
      lblIn.addEventListener('input', function () { stat.label = lblIn.value; markDirty(); });
      box.appendChild(createField('Subtitle Label', lblIn));

      heroStatsEditor.appendChild(box);
    });
  }

  function renderFaqs() {
    faqsEditor.innerHTML = '';
    (currentConfig.faqs || []).forEach(function (faq, idx) {
      var card = document.createElement('div');
      card.className = 'editor-card';

      var head = document.createElement('div');
      head.className = 'editor-card-head';
      var h = document.createElement('h3');
      h.textContent = 'FAQ #' + (idx + 1);
      head.appendChild(h);

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-outline-danger';
      delBtn.textContent = 'Delete FAQ';
      delBtn.addEventListener('click', function () {
        currentConfig.faqs.splice(idx, 1);
        markDirty();
        renderFaqs();
      });
      head.appendChild(delBtn);
      card.appendChild(head);

      var qIn = document.createElement('input');
      qIn.type = 'text';
      qIn.value = faq.question || '';
      qIn.addEventListener('input', function () { faq.question = qIn.value; markDirty(); });
      card.appendChild(createField('Question', qIn));

      var aIn = document.createElement('textarea');
      aIn.rows = 3;
      aIn.value = faq.answer || '';
      aIn.addEventListener('input', function () { faq.answer = aIn.value; markDirty(); });
      card.appendChild(createField('Answer', aIn));

      faqsEditor.appendChild(card);
    });
  }

  function bindStaticFields() {
    var boundEls = document.querySelectorAll('[data-path]');
    boundEls.forEach(function (el) {
      var pathStr = el.getAttribute('data-path');
      var val = getByPath(currentConfig, pathStr);
      if (el.type === 'checkbox') {
        el.checked = Boolean(val);
      } else {
        el.value = val !== undefined && val !== null ? String(val) : '';
      }

      if (!el.dataset.boundListener) {
        var evtName = el.type === 'checkbox' ? 'change' : 'input';
        el.addEventListener(evtName, function () {
          var nextVal = el.type === 'checkbox' ? el.checked : el.value;
          setByPath(currentConfig, pathStr, nextVal);
          markDirty();
        });
        el.dataset.boundListener = '1';
      }
    });
  }

  function updateStorageBanner(storage) {
    if (!storageWarning) return;
    if (storage && storage.persistent === false) {
      storageWarning.hidden = false;
    } else {
      storageWarning.hidden = true;
    }
  }

  function populateDashboard(config) {
    currentConfig = JSON.parse(JSON.stringify(config));
    bindStaticFields();
    renderRooms();
    renderHeroStats();
    renderFaqs();
    clearDirty();
  }

  async function loadDashboard() {
    var res = await fetch('/api/config', { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to load configuration');
    var config = await res.json();
    populateDashboard(config);
  }

  async function checkSession() {
    try {
      var res = await fetch('/api/admin/session', { cache: 'no-store' });
      if (res.ok) {
        var data = await res.json();
        if (data.authenticated) {
          sessionUsername.textContent = data.username || 'admin';
          updateStorageBanner(data.storage);
          loginView.hidden = true;
          dashboardView.hidden = false;
          await loadDashboard();
          return;
        }
      }
    } catch {
      // fall through to login screen
    }
    loginView.hidden = false;
    dashboardView.hidden = true;
  }

  async function parseJsonSafe(res) {
    var text = await res.text();
    try {
      return text ? JSON.parse(text) : {};
    } catch {
      return { error: 'Server returned HTTP ' + res.status + ' (non-JSON response).' };
    }
  }

  // Login submit
  if (loginForm) {
    loginForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      loginError.hidden = true;
      loginSubmitBtn.disabled = true;
      loginSubmitBtn.textContent = 'Signing in...';

      try {
        var res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: loginUsername.value.trim(),
            password: loginPassword.value
          })
        });
        var data = await parseJsonSafe(res);
        if (!res.ok) {
          loginError.textContent = data.error || ('Login failed (HTTP ' + res.status + ').');
          loginError.hidden = false;
        } else {
          loginPassword.value = '';
          sessionUsername.textContent = data.username || 'admin';
          updateStorageBanner(data.storage);
          loginView.hidden = true;
          dashboardView.hidden = false;
          await loadDashboard();
          showToast('Signed in! You can now edit live site content.', 'success');
        }
      } catch (err) {
        loginError.textContent = 'Cannot reach server: ' + (err && err.message ? err.message : 'Make sure Node server is running.');
        loginError.hidden = false;
      } finally {
        loginSubmitBtn.disabled = false;
        loginSubmitBtn.textContent = 'Sign In';
      }
    });
  }

  // Add Room
  if (addRoomBtn) {
    addRoomBtn.addEventListener('click', function () {
      currentConfig.rooms.push({
        id: 'room-' + Date.now(),
        title: 'New Room Plan',
        tag: 'New',
        availability: 'Available',
        price: '₹5,000',
        priceUnit: '/month',
        description: 'Fully furnished room with WiFi, housekeeping, and kitchen access.',
        features: ['🛏️ Furnished Bed', '📶 WiFi'],
        image: 'img/rooms/room-single-alt.jpg',
        whatsappMessage: "Hi, I'm interested in this room at Sewa Niwas PG."
      });
      markDirty();
      renderRooms();
    });
  }

  // Add FAQ
  if (addFaqBtn) {
    addFaqBtn.addEventListener('click', function () {
      currentConfig.faqs.push({
        question: 'New question?',
        answer: 'Write your answer here.'
      });
      markDirty();
      renderFaqs();
    });
  }

  // Save All Changes
  if (saveAllBtn) {
    saveAllBtn.addEventListener('click', async function () {
      saveAllBtn.disabled = true;
      saveAllBtn.textContent = 'Saving...';
      try {
        var res = await fetch('/api/admin/config', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(currentConfig)
        });
        var data = await parseJsonSafe(res);
        if (res.status === 401) {
          showToast('Session expired. Please sign in again.', 'error');
          dashboardView.hidden = true;
          loginView.hidden = false;
          return;
        }
        if (!res.ok) {
          showToast(data.error || 'Failed to save changes.', 'error');
          return;
        }
        populateDashboard(data.config);
        updateStorageBanner(data.storage);
        showToast('Changes saved! Live website updated.', 'success');
      } catch {
        showToast('Network error while saving.', 'error');
      } finally {
        saveAllBtn.disabled = false;
        saveAllBtn.textContent = 'Save Changes';
      }
    });
  }

  // Reset Defaults
  if (resetBtn) {
    resetBtn.addEventListener('click', async function () {
      if (!window.confirm('Restore all pricing, timings, contact info, and FAQs back to defaults?')) {
        return;
      }
      resetBtn.disabled = true;
      try {
        var res = await fetch('/api/admin/reset', { method: 'POST' });
        var data = await parseJsonSafe(res);
        if (!res.ok) {
          showToast(data.error || 'Failed to reset.', 'error');
          return;
        }
        populateDashboard(data.config);
        showToast('Restored default configuration.', 'success');
      } catch {
        showToast('Network error during reset.', 'error');
      } finally {
        resetBtn.disabled = false;
      }
    });
  }

  // Logout
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async function () {
      await fetch('/api/admin/logout', { method: 'POST' });
      dashboardView.hidden = true;
      loginView.hidden = false;
      showToast('Logged out.', 'success');
    });
  }

  checkSession();
})();
