// Sewa Niwas PG — Interactive Landing Page Scripts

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

  // 3. FAQ accordion
  var faqItems = document.querySelectorAll('.faq-item');

  faqItems.forEach(function (item) {
    var question = item.querySelector('.faq-q');
    var answer = item.querySelector('.faq-a');

    if (!question || !answer) return;

    question.addEventListener('click', function () {
      var isOpen = item.classList.contains('open');

      faqItems.forEach(function (otherItem) {
        otherItem.classList.remove('open');
        otherItem.querySelector('.faq-q').setAttribute('aria-expanded', 'false');
        otherItem.querySelector('.faq-a').style.maxHeight = null;
      });

      if (!isOpen) {
        item.classList.add('open');
        question.setAttribute('aria-expanded', 'true');
        answer.style.maxHeight = answer.scrollHeight + 'px';
      }
    });
  });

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

  // 6. Enquiry form submission (powered by Web3Forms)
  var enquiryForm = document.getElementById('enquiryForm');
  var formNote = document.getElementById('formNote');
  var formError = document.getElementById('formError');
  var submitButton = document.getElementById('enquirySubmit');

  if (enquiryForm && formNote && formError && submitButton) {
    enquiryForm.addEventListener('submit', function (event) {
      event.preventDefault();

      formNote.classList.remove('visible');
      formError.classList.remove('visible');

      var originalButtonText = submitButton.textContent;
      submitButton.disabled = true;
      submitButton.textContent = 'Sending...';

      var formData = new FormData(enquiryForm);

      fetch(enquiryForm.action, {
        method: 'POST',
        body: formData,
        headers: { Accept: 'application/json' }
      })
        .then(function (response) { return response.json(); })
        .then(function (result) {
          if (result.success) {
            enquiryForm.reset();
            formNote.classList.add('visible');
          } else {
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

});
