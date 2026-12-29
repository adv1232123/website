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

  var enquiriesList = document.getElementById('enquiriesList');
  var enquiryFilters = document.getElementById('enquiryFilters');
  var enquirySearchInput = document.getElementById('enquirySearchInput');
  var refreshEnquiriesBtn = document.getElementById('refreshEnquiriesBtn');
  var enquiryStorageWarning = document.getElementById('enquiryStorageWarning');
  var enquiryStorageModeLabel = document.getElementById('enquiryStorageModeLabel');
  var enquiriesPendingBadge = document.getElementById('enquiriesPendingBadge');

  var currentConfig = null;
  var enquiriesData = [];
  var activeEnquiryFilter = 'all';
  var enquirySearchTerm = '';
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
      if (tabId === 'enquiries') loadEnquiries(false);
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

  var STATUS_LABELS = {
    new: 'New',
    waiting: 'Waiting',
    completed: 'Completed',
    finalized: 'Finalized'
  };

  function formatDateTime(isoStr) {
    if (!isoStr) return '';
    var d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function toWhatsAppDigits(phone) {
    var digits = String(phone || '').replace(/[^\d]/g, '');
    if (digits.length === 10) return '91' + digits;
    return digits;
  }

  function updateEnquiryStorageBanner(storage) {
    if (!enquiryStorageWarning) return;
    if (storage && storage.mode !== 'supabase') {
      if (enquiryStorageModeLabel) {
        enquiryStorageModeLabel.textContent =
          storage.mode === 'file' ? 'local JSON file (data/enquiries.json)' : 'temporary Vercel /tmp storage';
      }
      enquiryStorageWarning.hidden = false;
    } else {
      enquiryStorageWarning.hidden = true;
    }
  }

  function updateEnquirySummary() {
    var counts = { total: enquiriesData.length, new: 0, waiting: 0, completed: 0, finalized: 0 };
    enquiriesData.forEach(function (item) {
      var st = item.status || 'new';
      if (counts[st] !== undefined) counts[st] += 1;
    });

    var setStat = function (id, val) {
      var el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    setStat('statTotal', counts.total);
    setStat('statNew', counts.new);
    setStat('statWaiting', counts.waiting);
    setStat('statCompleted', counts.completed);
    setStat('statFinalized', counts.finalized);

    if (enquiriesPendingBadge) {
      var openCount = counts.new + counts.waiting;
      if (openCount > 0) {
        enquiriesPendingBadge.textContent = String(openCount);
        enquiriesPendingBadge.hidden = false;
      } else {
        enquiriesPendingBadge.hidden = true;
      }
    }
  }

  function renderEnquiries() {
    if (!enquiriesList) return;
    updateEnquirySummary();
    enquiriesList.innerHTML = '';

    var query = enquirySearchTerm.trim().toLowerCase();
    var filtered = enquiriesData.filter(function (item) {
      if (activeEnquiryFilter !== 'all' && item.status !== activeEnquiryFilter) {
        return false;
      }
      if (!query) return true;
      var haystack = [
        item.full_name,
        item.phone,
        item.email,
        item.room_type,
        item.message,
        item.admin_notes
      ].join(' ').toLowerCase();
      return haystack.indexOf(query) !== -1;
    });

    if (filtered.length === 0) {
      var emptyCard = document.createElement('div');
      emptyCard.className = 'editor-card enquiry-empty';
      emptyCard.textContent = enquiriesData.length === 0
        ? 'No enquiries received yet. Submissions from the website form will appear here.'
        : 'No enquiries match the selected filter or search.';
      enquiriesList.appendChild(emptyCard);
      return;
    }

    filtered.forEach(function (item) {
      var card = document.createElement('div');
      card.className = 'editor-card enquiry-card';

      // Top bar
      var top = document.createElement('div');
      top.className = 'enquiry-card-top';

      var titleGroup = document.createElement('div');
      titleGroup.className = 'enquiry-title-group';

      var nameRow = document.createElement('div');
      nameRow.className = 'enquiry-name-row';
      var nameH3 = document.createElement('h3');
      nameH3.textContent = item.full_name || 'Unnamed Visitor';
      nameRow.appendChild(nameH3);

      if (item.room_type) {
        var roomPill = document.createElement('span');
        roomPill.className = 'enquiry-room-pill';
        roomPill.textContent = item.room_type;
        nameRow.appendChild(roomPill);
      }

      titleGroup.appendChild(nameRow);

      var timeEl = document.createElement('span');
      timeEl.className = 'enquiry-time';
      timeEl.textContent = 'Received: ' + formatDateTime(item.created_at) +
        (item.updated_at && item.updated_at !== item.created_at ? ' · Updated: ' + formatDateTime(item.updated_at) : '');
      titleGroup.appendChild(timeEl);

      top.appendChild(titleGroup);

      var badge = document.createElement('span');
      badge.className = 'status-badge status-' + (item.status || 'new');
      badge.textContent = STATUS_LABELS[item.status] || 'New';
      top.appendChild(badge);

      card.appendChild(top);

      // Details grid
      var details = document.createElement('div');
      details.className = 'enquiry-details-grid';

      var phoneBox = document.createElement('div');
      phoneBox.className = 'enquiry-detail-box';
      var phoneLbl = document.createElement('span');
      phoneLbl.className = 'detail-label';
      phoneLbl.textContent = 'Phone / WhatsApp';
      phoneBox.appendChild(phoneLbl);

      var phoneLinks = document.createElement('div');
      phoneLinks.className = 'enquiry-contact-links';
      var telA = document.createElement('a');
      telA.className = 'enquiry-link';
      telA.href = 'tel:' + String(item.phone || '').replace(/[^\d+]/g, '');
      telA.textContent = item.phone || '—';
      phoneLinks.appendChild(telA);

      var waDigits = toWhatsAppDigits(item.phone);
      if (waDigits.length >= 10) {
        var waA = document.createElement('a');
        waA.className = 'btn-wa-mini';
        waA.target = '_blank';
        waA.rel = 'noopener';
        waA.href = 'https://wa.me/' + waDigits + '?text=' + encodeURIComponent(
          'Hi ' + (item.full_name || '') + ', thank you for your enquiry at Sewa Niwas PG, Zirakpur' +
          (item.room_type ? ' regarding ' + item.room_type : '') + '. How can we help you?'
        );
        waA.textContent = 'WhatsApp ↗';
        phoneLinks.appendChild(waA);
      }
      phoneBox.appendChild(phoneLinks);
      details.appendChild(phoneBox);

      var emailBox = document.createElement('div');
      emailBox.className = 'enquiry-detail-box';
      var emailLbl = document.createElement('span');
      emailLbl.className = 'detail-label';
      emailLbl.textContent = 'Email';
      emailBox.appendChild(emailLbl);
      if (item.email) {
        var mailA = document.createElement('a');
        mailA.className = 'enquiry-link';
        mailA.href = 'mailto:' + item.email;
        mailA.textContent = item.email;
        emailBox.appendChild(mailA);
      } else {
        var noEmail = document.createElement('span');
        noEmail.className = 'muted-small';
        noEmail.textContent = 'Not provided';
        emailBox.appendChild(noEmail);
      }
      details.appendChild(emailBox);

      card.appendChild(details);

      // Message
      var msgBox = document.createElement('div');
      msgBox.className = 'enquiry-message-box';
      msgBox.textContent = item.message ? item.message : 'No additional message provided.';
      card.appendChild(msgBox);

      // Status actions + delete
      var actionsBar = document.createElement('div');
      actionsBar.className = 'enquiry-actions-bar';

      var statusGroup = document.createElement('div');
      statusGroup.className = 'status-btn-group';
      var stLabel = document.createElement('span');
      stLabel.className = 'status-btn-label';
      stLabel.textContent = 'Mark as:';
      statusGroup.appendChild(stLabel);

      ['new', 'waiting', 'completed', 'finalized'].forEach(function (statusKey) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'status-action-btn' + (item.status === statusKey ? ' is-active' : '');
        btn.setAttribute('data-next-status', statusKey);
        btn.textContent = STATUS_LABELS[statusKey];
        btn.disabled = item.status === statusKey;
        btn.addEventListener('click', function () {
          patchEnquiry(item.id, { status: statusKey }, btn);
        });
        statusGroup.appendChild(btn);
      });
      actionsBar.appendChild(statusGroup);

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-outline-danger';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', function () {
        if (!window.confirm('Delete enquiry from "' + (item.full_name || 'this visitor') + '"?')) return;
        removeEnquiry(item.id, delBtn);
      });
      actionsBar.appendChild(delBtn);
      card.appendChild(actionsBar);

      // Notes row
      var notesRow = document.createElement('div');
      notesRow.className = 'enquiry-notes-row';
      var notesField = document.createElement('div');
      notesField.className = 'field';
      var notesLbl = document.createElement('label');
      notesLbl.textContent = 'Admin Notes (Internal)';
      var notesIn = document.createElement('input');
      notesIn.type = 'text';
      notesIn.placeholder = 'e.g., Called back, scheduled visit for Sunday 11 AM...';
      notesIn.value = item.admin_notes || '';
      notesField.appendChild(notesLbl);
      notesField.appendChild(notesIn);
      notesRow.appendChild(notesField);

      var saveNoteBtn = document.createElement('button');
      saveNoteBtn.type = 'button';
      saveNoteBtn.className = 'btn btn-outline-navy';
      saveNoteBtn.textContent = 'Save Note';
      saveNoteBtn.addEventListener('click', function () {
        patchEnquiry(item.id, { adminNotes: notesIn.value }, saveNoteBtn);
      });
      notesRow.appendChild(saveNoteBtn);
      card.appendChild(notesRow);

      enquiriesList.appendChild(card);
    });
  }

  async function loadEnquiries(showErrors) {
    if (!enquiriesList) return;
    try {
      var res = await fetch('/api/admin/enquiries', { cache: 'no-store' });
      var data = await parseJsonSafe(res);
      if (res.status === 401) {
        dashboardView.hidden = true;
        loginView.hidden = false;
        return;
      }
      if (!res.ok) {
        enquiriesList.innerHTML = '';
        var errCard = document.createElement('div');
        errCard.className = 'editor-card enquiry-empty';
        errCard.textContent = 'Could not load enquiries: ' + (data.error || ('HTTP ' + res.status));
        enquiriesList.appendChild(errCard);
        if (showErrors) showToast(data.error || 'Failed to load enquiries.', 'error');
        return;
      }
      enquiriesData = Array.isArray(data.enquiries) ? data.enquiries : [];
      updateEnquiryStorageBanner(data.storage);
      renderEnquiries();
    } catch {
      if (showErrors) showToast('Network error loading enquiries.', 'error');
    }
  }

  async function patchEnquiry(id, payload, triggerBtn) {
    if (triggerBtn) triggerBtn.disabled = true;
    try {
      var res = await fetch('/api/admin/enquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({ id: id }, payload))
      });
      var data = await parseJsonSafe(res);
      if (res.status === 401) {
        showToast('Session expired. Please sign in again.', 'error');
        dashboardView.hidden = true;
        loginView.hidden = false;
        return;
      }
      if (!res.ok) {
        showToast(data.error || 'Failed to update enquiry.', 'error');
        return;
      }
      var updated = data.enquiry;
      enquiriesData = enquiriesData.map(function (it) {
        return it.id === id ? updated : it;
      });
      renderEnquiries();
      showToast(
        payload.status ? ('Marked as ' + (STATUS_LABELS[payload.status] || payload.status) + '.') : 'Admin note saved.',
        'success'
      );
    } catch {
      showToast('Network error updating enquiry.', 'error');
    } finally {
      if (triggerBtn) triggerBtn.disabled = false;
    }
  }

  async function removeEnquiry(id, triggerBtn) {
    if (triggerBtn) triggerBtn.disabled = true;
    try {
      var res = await fetch('/api/admin/enquiries?id=' + encodeURIComponent(id), {
        method: 'DELETE'
      });
      var data = await parseJsonSafe(res);
      if (res.status === 401) {
        showToast('Session expired. Please sign in again.', 'error');
        dashboardView.hidden = true;
        loginView.hidden = false;
        return;
      }
      if (!res.ok) {
        showToast(data.error || 'Failed to delete enquiry.', 'error');
        return;
      }
      enquiriesData = enquiriesData.filter(function (it) { return it.id !== id; });
      renderEnquiries();
      showToast('Enquiry deleted.', 'success');
    } catch {
      showToast('Network error deleting enquiry.', 'error');
    } finally {
      if (triggerBtn) triggerBtn.disabled = false;
    }
  }

  if (enquiryFilters) {
    enquiryFilters.addEventListener('click', function (e) {
      var chip = e.target.closest('.filter-chip');
      if (!chip) return;
      activeEnquiryFilter = chip.getAttribute('data-status') || 'all';
      enquiryFilters.querySelectorAll('.filter-chip').forEach(function (c) {
        c.classList.toggle('active', c === chip);
      });
      renderEnquiries();
    });
  }

  if (enquirySearchInput) {
    enquirySearchInput.addEventListener('input', function () {
      enquirySearchTerm = enquirySearchInput.value || '';
      renderEnquiries();
    });
  }

  if (refreshEnquiriesBtn) {
    refreshEnquiriesBtn.addEventListener('click', async function () {
      refreshEnquiriesBtn.disabled = true;
      await loadEnquiries(true);
      refreshEnquiriesBtn.disabled = false;
      showToast('Enquiries refreshed.', 'success');
    });
  }

  async function loadDashboard() {
    var res = await fetch('/api/config', { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to load configuration');
    var config = await res.json();
    populateDashboard(config);
    await loadEnquiries(false);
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
