// Sewa Niwas PG — Interactive Landing Page Scripts & Live Config Hydration

document.addEventListener('DOMContentLoaded', function () {

  // 1. Mobile navigation toggle
  var menuToggle = document.getElementById('menuToggle');
  var navEl = document.querySelector('nav');
  var headerEl = document.querySelector('header');

  if (menuToggle && navEl) {
    menuToggle.addEventListener('click', function () {
      navEl.classList.toggle('nav-open');
    });
  }

  // 2. Smooth-scroll to in-page sections without mutating URL hash
  var inPageLinks = document.querySelectorAll('a[href^="#"]');

  inPageLinks.forEach(function (link) {
    link.addEventListener('click', function (event) {
      var targetId = link.getAttribute('href').slice(1);
      if (!targetId) {
        event.preventDefault();
        return;
      }

      var targetEl = document.getElementById(targetId);
      if (!targetEl) return;

      event.preventDefault();

      var headerHeight = headerEl ? headerEl.offsetHeight : 0;
      var targetPosition = targetEl.getBoundingClientRect().top + window.pageYOffset - headerHeight - 16;

      window.scrollTo({ top: targetPosition, behavior: 'smooth' });

      if (navEl && navEl.classList.contains('nav-open') && window.innerWidth <= 980) {
        navEl.classList.remove('nav-open');
      }
    });
  });

  // 3. FAQ accordion binder (reusable when FAQs hydrate from /api/config)
  function bindFaqAccordion() {
    var faqItems = document.querySelectorAll('.faq-item');

    faqItems.forEach(function (item) {
      var question = item.querySelector('.faq-q');
      var answer = item.querySelector('.faq-a');
      if (!question || !answer || question.dataset.faqBound) return;
      question.dataset.faqBound = '1';

      question.addEventListener('click', function () {
        var isOpen = item.classList.contains('open');

        document.querySelectorAll('.faq-item').forEach(function (otherItem) {
          otherItem.classList.remove('open');
          var oq = otherItem.querySelector('.faq-q');
          var oa = otherItem.querySelector('.faq-a');
          if (oq) oq.setAttribute('aria-expanded', 'false');
          if (oa) oa.style.maxHeight = null;
        });

        if (!isOpen) {
          item.classList.add('open');
          question.setAttribute('aria-expanded', 'true');
          answer.style.maxHeight = answer.scrollHeight + 'px';
        }
      });
    });
  }

  bindFaqAccordion();

  // 4. Multi-platform Reviews Filter & Show All Toggle
  var reviewItems = Array.prototype.slice.call(document.querySelectorAll('.review-item'));
  var filterTabs = document.querySelectorAll('.filter-tab');
  var ratingPills = document.querySelectorAll('.rating-pill');
  var toggleAllBtn = document.getElementById('toggleAllReviewsBtn');
  var toggleStarOnlyBtn = document.getElementById('toggleStarOnlyBtn');
  var starOnlyDrawer = document.getElementById('starOnlyDrawer');

  var activeSource = 'all';
  var activeRating = 'all';
  var showAll = false;
  var DEFAULT_LIMIT = 9;

  function renderReviews() {
    var matching = reviewItems.filter(function (item) {
      var srcMatch = activeSource === 'all' || item.getAttribute('data-source') === activeSource;
      var rateMatch = activeRating === 'all' || item.getAttribute('data-rating') === activeRating;
      return srcMatch && rateMatch;
    });

    var isFiltered = activeSource !== 'all' || activeRating !== 'all';

    reviewItems.forEach(function (item) {
      item.classList.add('is-hidden');
    });

    matching.forEach(function (item, idx) {
      if (isFiltered || showAll || idx < DEFAULT_LIMIT) {
        item.classList.remove('is-hidden');
      }
    });

    if (toggleAllBtn) {
      if (isFiltered || matching.length <= DEFAULT_LIMIT) {
        toggleAllBtn.style.display = 'none';
      } else {
        toggleAllBtn.style.display = 'inline-flex';
        toggleAllBtn.textContent = showAll
          ? 'Show Fewer Reviews'
          : 'Show All ' + matching.length + ' Written Reviews';
      }
    }
  }

  filterTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      activeSource = tab.getAttribute('data-source') || 'all';
      filterTabs.forEach(function (t) {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      renderReviews();
    });
  });

  ratingPills.forEach(function (pill) {
    pill.addEventListener('click', function () {
      activeRating = pill.getAttribute('data-rating') || 'all';
      ratingPills.forEach(function (p) { p.classList.remove('active'); });
      pill.classList.add('active');
      renderReviews();
    });
  });

  if (toggleAllBtn) {
    toggleAllBtn.addEventListener('click', function () {
      showAll = !showAll;
      renderReviews();
    });
  }

  if (toggleStarOnlyBtn && starOnlyDrawer) {
    toggleStarOnlyBtn.addEventListener('click', function () {
      var isHidden = starOnlyDrawer.hasAttribute('hidden');
      if (isHidden) {
        starOnlyDrawer.removeAttribute('hidden');
        toggleStarOnlyBtn.textContent = 'Hide 15 Star-Only Google Ratings';
      } else {
        starOnlyDrawer.setAttribute('hidden', '');
        toggleStarOnlyBtn.textContent = 'View 15 Star-Only Google Ratings';
      }
    });
  }

  renderReviews();

  // 5. Gallery Lightbox Viewer
  var galleryLinks = Array.prototype.slice.call(document.querySelectorAll('#galleryGrid a'));
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightboxImg');
  var lightboxCaption = document.getElementById('lightboxCaption');
  var lightboxClose = document.getElementById('lightboxClose');
  var lightboxPrev = document.getElementById('lightboxPrev');
  var lightboxNext = document.getElementById('lightboxNext');
  var currentPhotoIdx = 0;

  function openLightbox(idx) {
    if (!lightbox || !lightboxImg || !galleryLinks.length) return;
    currentPhotoIdx = (idx + galleryLinks.length) % galleryLinks.length;
    var link = galleryLinks[currentPhotoIdx];
    var img = link.querySelector('img');
    lightboxImg.src = link.getAttribute('href');
    lightboxImg.alt = img ? img.alt : 'Sewa Niwas PG photo';
    if (lightboxCaption) {
      lightboxCaption.textContent = link.getAttribute('data-caption') || (img ? img.alt : '');
    }
    lightbox.removeAttribute('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.setAttribute('hidden', '');
    document.body.style.overflow = '';
  }

  galleryLinks.forEach(function (link, idx) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      openLightbox(idx);
    });
  });

  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  if (lightboxPrev) lightboxPrev.addEventListener('click', function () { openLightbox(currentPhotoIdx - 1); });
  if (lightboxNext) lightboxNext.addEventListener('click', function () { openLightbox(currentPhotoIdx + 1); });

  if (lightbox) {
    lightbox.addEventListener('click', function (event) {
      if (event.target === lightbox) closeLightbox();
    });
  }

  document.addEventListener('keydown', function (event) {
    if (!lightbox || lightbox.hasAttribute('hidden')) return;
    if (event.key === 'Escape') closeLightbox();
    if (event.key === 'ArrowLeft') openLightbox(currentPhotoIdx - 1);
    if (event.key === 'ArrowRight') openLightbox(currentPhotoIdx + 1);
  });

  // 6. Enquiry form submission (saved to /api/enquiries -> Supabase)
  var enquiryForm = document.getElementById('enquiryForm');
  var formNote = document.getElementById('formNote');
  var formError = document.getElementById('formError');
  var submitButton = document.getElementById('enquirySubmit');

  if (enquiryForm && formNote && formError && submitButton) {
    var defaultErrorText = formError.textContent;

    enquiryForm.addEventListener('submit', function (event) {
      event.preventDefault();

      formNote.classList.remove('visible');
      formError.classList.remove('visible');
      formError.textContent = defaultErrorText;

      var originalButtonText = submitButton.textContent;
      submitButton.disabled = true;
      submitButton.textContent = 'Sending...';

      var formData = new FormData(enquiryForm);
      var payload = {
        fullName: String(formData.get('fullName') || ''),
        phone: String(formData.get('phone') || ''),
        email: String(formData.get('email') || ''),
        roomType: String(formData.get('roomType') || ''),
        message: String(formData.get('message') || ''),
        botcheck: formData.get('botcheck') ? true : false
      };

      fetch(enquiryForm.action, {
        method: 'POST',
        body: JSON.stringify(payload),
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        }
      })
        .then(function (response) {
          return response.json().then(function (data) {
            return { ok: response.ok, status: response.status, data: data };
          });
        })
        .then(function (res) {
          if (res.ok && res.data && (res.data.success || res.data.ok)) {
            enquiryForm.reset();
            formNote.classList.add('visible');
          } else {
            if (res.status === 400 && res.data && res.data.error) {
              formError.textContent = res.data.error;
            }
            formError.classList.add('visible');
          }
        })
        .catch(function () {
          formError.classList.add('visible');
        })
        .finally(function () {
          submitButton.disabled = false;
          submitButton.textContent = originalButtonText;
        });
    });
  }

  // 7. Live Admin Config Hydration (/api/config)
  function setText(id, value) {
    if (value === undefined || value === null) return;
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function setPhoneLink(id, phoneText, prefix) {
    if (!phoneText) return;
    var el = document.getElementById(id);
    if (!el) return;
    var digits = phoneText.replace(/[^\d+]/g, '');
    el.setAttribute('href', 'tel:' + digits);
    el.textContent = (prefix || '') + phoneText;
  }

  function availClass(status) {
    var lower = (status || 'Available').toLowerCase();
    if (lower.indexOf('limit') !== -1) return 'avail-limited';
    if (lower.indexOf('wait') !== -1) return 'avail-waitlist';
    if (lower.indexOf('full') !== -1) return 'avail-full';
    return '';
  }

  function applyConfig(cfg) {
    if (!cfg || typeof cfg !== 'object') return;

    // Announcement banner
    var bannerEl = document.getElementById('announcementBanner');
    var bannerText = document.getElementById('announcementText');
    if (bannerEl && bannerText && cfg.banner) {
      if (cfg.banner.enabled && cfg.banner.text) {
        bannerText.textContent = cfg.banner.text;
        bannerEl.removeAttribute('hidden');
      } else {
        bannerEl.setAttribute('hidden', '');
      }
    }

    // Contact & Timings
    var contact = cfg.contact || {};
    var timings = cfg.timings || {};
    var waDigits = (contact.whatsappNumber || '917837273372').replace(/[^\d]/g, '');

    if (contact.shortAddress) setText('topBarAddress', '📍 ' + contact.shortAddress);
    if (timings.visitHours || timings.residentAccess) {
      setText('topBarHours', '🕒 Visits: ' + (timings.visitHours || '9 AM – 5 PM Daily') + ' (' + (timings.residentAccess || '24/7 Resident Access') + ')');
    }

    setPhoneLink('topBarPhone1', contact.primaryPhone, '📞 ');
    setPhoneLink('topBarPhone2', contact.secondaryPhone, '');

    var headerCall = document.getElementById('headerCallBtn');
    if (headerCall && contact.primaryPhone) {
      headerCall.setAttribute('href', 'tel:' + contact.primaryPhone.replace(/[^\d+]/g, ''));
    }

    var waFloat = document.getElementById('whatsappFloat');
    var headerWa = document.getElementById('headerWhatsappBtn');
    var defaultWaUrl = 'https://wa.me/' + waDigits + '?text=' + encodeURIComponent("Hi, I'm interested in a room at Sewa Niwas PG. Could you share more details?");
    if (waFloat) waFloat.setAttribute('href', defaultWaUrl);
    if (headerWa) headerWa.setAttribute('href', defaultWaUrl);

    // Hero & Hero Card
    if (cfg.hero) {
      setText('heroEyebrow', cfg.hero.eyebrow);
      setText('heroVerifiedPill', cfg.hero.verifiedPill);
      setText('heroLead', cfg.hero.lead);
      var heroStatsEl = document.getElementById('heroStats');
      if (heroStatsEl && Array.isArray(cfg.hero.stats) && cfg.hero.stats.length) {
        heroStatsEl.innerHTML = '';
        cfg.hero.stats.forEach(function (st) {
          var div = document.createElement('div');
          div.className = 'hero-stat';
          var b = document.createElement('b');
          b.textContent = st.value || '';
          var span = document.createElement('span');
          span.textContent = st.label || '';
          div.appendChild(b);
          div.appendChild(span);
          heroStatsEl.appendChild(div);
        });
      }
    }

    setText('heroCardAddress', contact.address);
    setText('heroCardManagedBy', contact.managedBy);
    setText('heroCardSuitableFor', contact.suitableFor);
    if (cfg.terms) setText('heroCardDeposit', cfg.terms.depositValue);
    setText('heroCardVisitHours', timings.visitHoursDetailed);
    setPhoneLink('heroCardCallBtn', contact.primaryPhone, 'Call ');
    setPhoneLink('heroCardAltPhone', contact.secondaryPhone, 'Alternate Desk: ');

    if (Array.isArray(cfg.rooms) && cfg.rooms.length) {
      setText('heroCardRooms', cfg.rooms.map(function (r) { return r.title; }).join(' · '));
    }

    // Rooms Grid
    var roomsGrid = document.getElementById('roomsGrid');
    if (roomsGrid && Array.isArray(cfg.rooms) && cfg.rooms.length) {
      roomsGrid.innerHTML = '';
      var roomSelect = document.getElementById('roomType');
      if (roomSelect) roomSelect.innerHTML = '';

      cfg.rooms.forEach(function (room) {
        var card = document.createElement('div');
        card.className = 'room-card';

        var imgWrap = document.createElement('div');
        imgWrap.className = 'room-img';

        if (room.tag) {
          var tagSpan = document.createElement('span');
          tagSpan.className = 'room-tag';
          tagSpan.textContent = room.tag;
          imgWrap.appendChild(tagSpan);
        }

        if (room.availability) {
          var availSpan = document.createElement('span');
          availSpan.className = 'room-avail ' + availClass(room.availability);
          availSpan.textContent = room.availability;
          imgWrap.appendChild(availSpan);
        }

        var img = document.createElement('img');
        img.src = room.image || 'img/rooms/room-single-desk.jpg';
        img.alt = (room.title || 'PG Room') + ' at Sewa Niwas PG';
        img.loading = 'lazy';
        imgWrap.appendChild(img);
        card.appendChild(imgWrap);

        var body = document.createElement('div');
        body.className = 'room-body';

        var h3 = document.createElement('h3');
        h3.textContent = room.title || '';
        body.appendChild(h3);

        var desc = document.createElement('p');
        desc.className = 'desc';
        desc.textContent = room.description || '';
        body.appendChild(desc);

        var meta = document.createElement('div');
        meta.className = 'room-meta';
        (room.features || []).forEach(function (feat) {
          var sp = document.createElement('span');
          sp.textContent = feat;
          meta.appendChild(sp);
        });
        body.appendChild(meta);

        var footer = document.createElement('div');
        footer.className = 'room-footer';

        var priceBox = document.createElement('div');
        priceBox.className = 'room-price';
        var bPrice = document.createElement('b');
        bPrice.textContent = room.price || '';
        var spanUnit = document.createElement('span');
        spanUnit.textContent = room.priceUnit || '';
        priceBox.appendChild(bPrice);
        priceBox.appendChild(spanUnit);
        footer.appendChild(priceBox);

        var enqLink = document.createElement('a');
        enqLink.className = 'room-link';
        enqLink.target = '_blank';
        enqLink.rel = 'noopener';
        enqLink.href = 'https://wa.me/' + waDigits + '?text=' + encodeURIComponent(room.whatsappMessage || ('Hi, I am interested in ' + (room.title || 'a room') + ' at Sewa Niwas PG.'));
        enqLink.textContent = 'Enquire →';
        footer.appendChild(enqLink);

        body.appendChild(footer);
        card.appendChild(body);
        roomsGrid.appendChild(card);

        if (roomSelect) {
          var opt = document.createElement('option');
          opt.textContent = room.title || '';
          roomSelect.appendChild(opt);
        }
      });

      if (roomSelect) {
        var unsureOpt = document.createElement('option');
        unsureOpt.textContent = 'Not sure yet — tell me availability';
        roomSelect.appendChild(unsureOpt);
      }
    }

    // Terms Panel
    var termsPanel = document.getElementById('termsPanel');
    if (termsPanel && cfg.terms) {
      var termCards = [
        { label: cfg.terms.portalRatesLabel, value: cfg.terms.portalRatesValue, note: cfg.terms.portalRatesNote },
        { label: cfg.terms.depositLabel, value: cfg.terms.depositValue, note: cfg.terms.depositNote },
        { label: cfg.terms.noticeLabel, value: cfg.terms.noticeValue, note: cfg.terms.noticeNote },
        { label: cfg.terms.policyLabel, value: cfg.terms.policyValue, note: cfg.terms.policyNote }
      ];
      termsPanel.innerHTML = '';
      termCards.forEach(function (tc) {
        var item = document.createElement('div');
        item.className = 'terms-item';
        var lbl = document.createElement('span');
        lbl.className = 'terms-label';
        lbl.textContent = tc.label || '';
        var val = document.createElement('strong');
        val.textContent = tc.value || '';
        var note = document.createElement('p');
        note.textContent = tc.note || '';
        item.appendChild(lbl);
        item.appendChild(val);
        item.appendChild(note);
        termsPanel.appendChild(item);
      });
    }

    // FAQs
    var faqWrap = document.getElementById('faqWrap');
    if (faqWrap && Array.isArray(cfg.faqs) && cfg.faqs.length) {
      faqWrap.innerHTML = '';
      cfg.faqs.forEach(function (f) {
        var item = document.createElement('div');
        item.className = 'faq-item';

        var h3 = document.createElement('h3');
        h3.className = 'faq-heading';

        var btn = document.createElement('button');
        btn.className = 'faq-q';
        btn.setAttribute('aria-expanded', 'false');

        var qText = document.createElement('span');
        qText.className = 'faq-q-text';
        qText.textContent = f.question || '';

        var plus = document.createElement('span');
        plus.className = 'plus';
        plus.setAttribute('aria-hidden', 'true');
        plus.textContent = '+';

        btn.appendChild(qText);
        btn.appendChild(plus);
        h3.appendChild(btn);

        var ansDiv = document.createElement('div');
        ansDiv.className = 'faq-a';
        var p = document.createElement('p');
        p.textContent = f.answer || '';
        ansDiv.appendChild(p);

        item.appendChild(h3);
        item.appendChild(ansDiv);
        faqWrap.appendChild(item);
      });
      bindFaqAccordion();
    }

    // CTA, Map, Footer Contact
    setPhoneLink('ctaPrimaryPhone', contact.primaryPhone, 'Call ');
    setPhoneLink('ctaSecondaryPhone', contact.secondaryPhone, 'Alt: ');
    if (contact.email) {
      var ctaEmailEl = document.getElementById('ctaEmail');
      if (ctaEmailEl) ctaEmailEl.setAttribute('href', 'mailto:' + contact.email);
      var footerEmailEl = document.getElementById('footerEmail');
      if (footerEmailEl) {
        footerEmailEl.setAttribute('href', 'mailto:' + contact.email);
        footerEmailEl.textContent = contact.email;
      }
    }

    if (contact.address) {
      setText('mapAddressText', contact.address + ' (Plus Code: MR4F+72)');
      setText('footerAddress', contact.address);
    }
    setPhoneLink('mapPhone1', contact.primaryPhone, '📞 ');
    setPhoneLink('mapPhone2', contact.secondaryPhone, '📞 ');
    setPhoneLink('footerPhone1', contact.primaryPhone, '');
    setPhoneLink('footerPhone2', contact.secondaryPhone, '');
    if (contact.managedBy) setText('footerManagedBy', 'Managed by ' + contact.managedBy);
  }

  fetch('/api/config', { cache: 'no-store' })
    .then(function (res) {
      if (!res.ok) throw new Error('Config not available');
      return res.json();
    })
    .then(applyConfig)
    .catch(function () {
      // Static fallback: keep HTML defaults intact
    });

});
