// Feature-detect native Popover API and conditionally load polyfill only when missing
if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js');
}

document.addEventListener('DOMContentLoaded', () => {
  // ================= PAGE LOADER CURTAIN =================
  const pageLoader = document.getElementById('pageLoader');
  const pageLoaderProgress = document.getElementById('pageLoaderProgress');
  const rootEl = document.documentElement;

  if (!pageLoader) {
    rootEl.classList.remove('is-loading');
  } else {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (pageLoaderProgress) pageLoaderProgress.value = 62;

    const heroImg = document.querySelector('.hero-img');
    const heroReady =
      !heroImg || heroImg.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
            heroImg.addEventListener('load', resolve, { once: true });
            heroImg.addEventListener('error', resolve, { once: true });
          });

    const fontsReady =
      document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();

    const minHold = new Promise((resolve) => {
      setTimeout(resolve, prefersReduced ? 180 : 460);
    });

    const hardCap = new Promise((resolve) => {
      setTimeout(resolve, prefersReduced ? 500 : 1500);
    });

    let finished = false;
    const finishLoader = () => {
      if (finished) return;
      finished = true;
      pageLoader.hidden = true;
      rootEl.classList.remove('is-loader-leaving');
    };

    Promise.race([Promise.all([heroReady, fontsReady, minHold]), hardCap]).then(() => {
      if (pageLoaderProgress) pageLoaderProgress.value = 100;

      setTimeout(() => {
        rootEl.classList.remove('is-loading');
        rootEl.classList.add('is-loader-leaving');
        pageLoader.classList.add('is-leaving');
        pageLoader.setAttribute('aria-hidden', 'true');

        pageLoader.addEventListener('transitionend', (event) => {
          if (event.target === pageLoader) finishLoader();
        }, { once: true });

        setTimeout(finishLoader, 750);
      }, prefersReduced ? 80 : 180);
    });
  }

  // ================= TWO-STATE THEME TOGGLE =================
  const themeToggle = document.getElementById('themeToggle');
  const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
  const darkMql = window.matchMedia('(prefers-color-scheme: dark)');

  function getSystemScheme() {
    return darkMql.matches ? 'dark' : 'light';
  }

  function getStoredScheme() {
    try {
      const value = localStorage.getItem('color-scheme');
      return value === 'light' || value === 'dark' ? value : null;
    } catch {
      return null;
    }
  }

  function applyColorScheme(value) {
    if (!colorSchemeMeta) return;
    colorSchemeMeta.content = value === 'light' || value === 'dark' ? value : 'light dark';
  }

  if (themeToggle && colorSchemeMeta) {
    themeToggle.addEventListener('click', () => {
      const system = getSystemScheme();
      const rendered = getStoredScheme() ?? system;
      const target = rendered === 'dark' ? 'light' : 'dark';

      if (target === system) {
        try {
          localStorage.removeItem('color-scheme');
        } catch {}
        applyColorScheme(null);
      } else {
        try {
          localStorage.setItem('color-scheme', target);
        } catch {}
        applyColorScheme(target);
      }
    });

    window.addEventListener('storage', (event) => {
      if (event.key === 'color-scheme') {
        applyColorScheme(event.newValue);
      }
    });
  }

  // ================= STATE-AWARE STICKY HEADER FALLBACK =================
  const siteHeader = document.getElementById('siteHeader');
  const headerSentinel = document.querySelector('.header-sentinel');

  if (siteHeader && headerSentinel && !CSS.supports('container-type: scroll-state')) {
    const stickyObserver = new IntersectionObserver(
      ([entry]) => {
        siteHeader.classList.toggle('is-stuck', !entry.isIntersecting);
      },
      { threshold: 0 }
    );
    stickyObserver.observe(headerSentinel);
  }

  // ================= SINGLE-TREE RESPONSIVE NAVBAR =================
  const navContent = document.getElementById('navContent');
  const siteMenu = document.getElementById('site-menu');
  const menuButton = document.getElementById('menuButton');

  if (siteHeader && navContent && siteMenu && menuButton) {
    let lastHeaderWidth = 0;

    const updateNavLayout = (force = false) => {
      const currentWidth = Math.round(siteHeader.clientWidth);

      // Ignore height-only changes so sticky state or scrolling never triggers layout thrashing
      if (!force && currentWidth === lastHeaderWidth) {
        return;
      }
      lastHeaderWidth = currentWidth;

      const wasOpen =
        siteMenu.hasAttribute('popover') &&
        siteMenu.matches(':popover-open');

      siteHeader.classList.add('is-measuring', 'is-wide');
      siteMenu.removeAttribute('popover');

      const fitsInline = navContent.scrollWidth <= navContent.clientWidth;

      if (fitsInline) {
        siteHeader.classList.add('is-wide');
        siteMenu.removeAttribute('popover');
        menuButton.setAttribute('aria-expanded', 'false');
      } else {
        siteHeader.classList.remove('is-wide');
        siteMenu.setAttribute('popover', 'auto');
        if (wasOpen && typeof siteMenu.showPopover === 'function') {
          try {
            siteMenu.showPopover();
          } catch {}
        }
      }

      requestAnimationFrame(() => {
        siteHeader.classList.remove('is-measuring');
      });
    };

    siteMenu.addEventListener('toggle', (event) => {
      const isOpen = event.newState === 'open';
      menuButton.setAttribute('aria-expanded', String(isOpen));
    });

    siteMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        if (siteMenu.hasAttribute('popover') && typeof siteMenu.hidePopover === 'function') {
          try {
            siteMenu.hidePopover();
          } catch {}
        }
      });
    });

    const navResizeObserver = new ResizeObserver(() => updateNavLayout(false));
    navResizeObserver.observe(siteHeader);

    updateNavLayout(true);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => updateNavLayout(true));
    }
  }

  // ================= SCROLLSPY ACTIVE NAV HIGHLIGHT =================
  const spyLinks = Array.from(document.querySelectorAll('.site-menu a[href^="#"]'));
  if (spyLinks.length > 0) {
    if (CSS.supports('scroll-target-group: auto')) {
      const syncAriaCurrent = () => {
        const currentLink = document.querySelector('.site-menu a:target-current');
        spyLinks.forEach((link) => {
          if (link === currentLink) {
            link.setAttribute('aria-current', 'true');
          } else {
            link.removeAttribute('aria-current');
          }
        });
      };

      syncAriaCurrent();
      document.addEventListener('scrollend', syncAriaCurrent, { passive: true });
      spyLinks.forEach((link) => {
        link.addEventListener('click', () => requestAnimationFrame(syncAriaCurrent));
      });
    } else {
      const spyItems = spyLinks
        .map((link) => {
          const id = link.getAttribute('href').slice(1);
          const target = document.getElementById(id);
          return target ? { id, link, target } : null;
        })
        .filter(Boolean);

      let activeId = null;
      let ticking = false;

      const updateScrollSpy = () => {
        ticking = false;
        if (spyItems.length === 0) return;

        const atBottom =
          window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;

        let nextId = spyItems[0].id;
        if (atBottom) {
          nextId = spyItems[spyItems.length - 1].id;
        } else {
          const headerHeight = siteHeader ? siteHeader.offsetHeight : 80;
          const triggerLine = headerHeight + 120;
          for (const item of spyItems) {
            if (item.target.getBoundingClientRect().top <= triggerLine) {
              nextId = item.id;
            }
          }
        }

        if (nextId === activeId) return;
        activeId = nextId;

        spyItems.forEach(({ id, link }) => {
          const isActive = id === activeId;
          link.classList.toggle('target-current', isActive);
          if (isActive) {
            link.setAttribute('aria-current', 'true');
          } else {
            link.removeAttribute('aria-current');
          }
        });
      };

      const requestSpyUpdate = () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateScrollSpy);
        }
      };

      window.addEventListener('scroll', requestSpyUpdate, { passive: true });
      window.addEventListener('resize', requestSpyUpdate, { passive: true });
      updateScrollSpy();
    }
  }

  // ================= NATIVE <dialog> VIDEO MODAL =================
  const playButtons = document.querySelectorAll('.play-btn, .second-btn, .play-btn2');
  const videoModal = document.getElementById('videoModal');
  const closeVideoBtn = document.getElementById('closeVideo');
  const videoPlayer = document.getElementById('customVideo');

  function openVideo(src) {
    if (!src || !videoPlayer || !videoModal) return;
    videoPlayer.pause();
    videoPlayer.src = src;
    videoPlayer.load();

    if (typeof videoModal.showModal === 'function') {
      videoModal.showModal();
    } else {
      videoModal.setAttribute('open', '');
    }

    const playPromise = videoPlayer.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
  }

  function resetVideoPlayer() {
    if (!videoPlayer) return;
    videoPlayer.pause();
    videoPlayer.currentTime = 0;
    videoPlayer.removeAttribute('src');
    videoPlayer.load();
  }

  playButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      openVideo(btn.dataset.videoSrc);
    });
  });

  if (closeVideoBtn && videoModal) {
    closeVideoBtn.addEventListener('click', () => {
      if (typeof videoModal.close === 'function') {
        videoModal.close();
      } else {
        videoModal.removeAttribute('open');
        resetVideoPlayer();
      }
    });
  }

  // Shared light-dismiss fallback for browsers without <dialog closedby="any">
  function wireDialogBackdropFallback(dialogEl) {
    if (!dialogEl || 'closedBy' in HTMLDialogElement.prototype) return;
    const isOutside = (e) => {
      const rect = dialogEl.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };
    let pressedOutside = false;
    dialogEl.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e);
    });
    dialogEl.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) {
        dialogEl.close();
      }
    });
  }

  if (videoModal) {
    videoModal.addEventListener('close', resetVideoPlayer);
    wireDialogBackdropFallback(videoModal);
  }

  // ================= PROPERTY SEARCH FORM =================
  const searchForm = document.getElementById('property-search-form');
  const searchFeedback = document.getElementById('searchFeedback');
  const areaSelect = document.getElementById('search-area');
  const statusSelect = document.getElementById('search-status');
  const typeSelect = document.getElementById('search-type');
  const featuredSection = document.getElementById('property');

  // ================= ONE-SHOT SCROLL REVEALS (ZERO SCROLL-TICK JANK) =================
  const revealSections = document.querySelectorAll(
    '#about, .about2, .our-services, #property, .mortgage-section, .neighborhood-section, .apartment-sketch-section, .amenities, .feedback-background-image, .faq-section, .news-feed, .property-search2'
  );
  if (
    revealSections.length > 0 &&
    window.matchMedia('(prefers-reduced-motion: no-preference)').matches
  ) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.remove('reveal-pending');
            entry.target.classList.add('is-revealed');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    revealSections.forEach((section) => {
      section.classList.add('reveal-pending');
      revealObserver.observe(section);
    });
  }

  // ================= STATS SECTION COUNTER =================
  const counters = document.querySelectorAll('.counter');

  const runCounter = (counter) => {
    const target = Number(counter.dataset.target) || 0;
    let current = 0;
    const increment = target / 200;

    const updateCounter = () => {
      current += increment;
      if (current < target) {
        counter.innerText = Math.floor(current) + '+';
        requestAnimationFrame(updateCounter);
      } else {
        counter.innerText = target + '+';
      }
    };

    updateCounter();
  };

  if (counters.length > 0) {
    const counterObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            runCounter(entry.target);
            counterObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.5 }
    );
    counters.forEach((counter) => counterObserver.observe(counter));
  }

  // ================= FEATURED SWIPER =================
  const featuredSwiperEl = document.querySelector('.featured-swiper');
  let featuredSwiper = null;

  if (typeof Swiper !== 'undefined' && featuredSwiperEl) {
    featuredSwiper = new Swiper('.featured-swiper', {
      slidesPerView: 1,
      spaceBetween: 26,
      grabCursor: true,
      pagination: {
        el: '.featured-swiper .swiper-pagination',
        clickable: true
      },
      breakpoints: {
        576: { slidesPerView: 1 },
        768: { slidesPerView: 2 },
        1024: { slidesPerView: 3 },
        1280: { slidesPerView: 4 }
      }
    });
  }

  // Wire search form filtering, sorting & jump to featured listings
  const filterChips = Array.from(document.querySelectorAll('.filter-chip'));
  const featuredFilterStatus = document.getElementById('featuredFilterStatus');
  const featuredSort = document.getElementById('featuredSort');
  const featuredWrapper = document.querySelector('.featured-swiper .swiper-wrapper');
  const savedCountEl = document.getElementById('savedCount');
  const allSlides = Array.from(document.querySelectorAll('.featured-swiper .swiper-slide'));
  allSlides.forEach((slide, index) => {
    slide.dataset.originalIndex = String(index);
  });

  // ================= ACCESSIBLE MANUAL POPOVER TOAST =================
  const siteToast = document.getElementById('siteToast');
  const siteToastMessage = document.getElementById('siteToastMessage');
  const toastLiveRegion = document.getElementById('toastLiveRegion');
  let toastTimer = null;
  let toastLastTrigger = null;
  let toastPointerInside = false;
  let toastFocusInside = false;

  function clearToastTimer() {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
  }

  function scheduleToastHide() {
    clearToastTimer();
    if (toastPointerInside || toastFocusInside) return;
    toastTimer = setTimeout(() => {
      if (!siteToast || toastPointerInside || toastFocusInside) return;
      if (typeof siteToast.hidePopover === 'function') {
        try {
          if (siteToast.matches(':popover-open')) siteToast.hidePopover();
        } catch {}
      } else {
        siteToast.classList.remove(':popover-open');
      }
    }, 4000);
  }

  function showToast(message) {
    if (!message || !siteToast || !siteToastMessage) return;
    // Do not surface background toasts while a modal dialog is open
    if (document.querySelector('dialog[open]')) return;

    toastLastTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    siteToastMessage.textContent = message;

    if (typeof document.ariaNotify === 'function') {
      try {
        document.ariaNotify(message);
      } catch {}
    } else if (toastLiveRegion) {
      toastLiveRegion.textContent = '';
      requestAnimationFrame(() => {
        toastLiveRegion.textContent = message;
      });
    }

    if (typeof siteToast.showPopover === 'function') {
      try {
        if (!siteToast.matches(':popover-open')) siteToast.showPopover();
      } catch {}
    } else {
      siteToast.classList.add(':popover-open');
    }

    scheduleToastHide();
  }

  if (siteToast) {
    siteToast.addEventListener('pointerenter', () => {
      toastPointerInside = true;
      clearToastTimer();
    });
    siteToast.addEventListener('pointerleave', () => {
      toastPointerInside = false;
      scheduleToastHide();
    });
    siteToast.addEventListener('focusin', () => {
      toastFocusInside = true;
      clearToastTimer();
    });
    siteToast.addEventListener('focusout', (event) => {
      toastFocusInside = siteToast.contains(event.relatedTarget);
      if (!toastFocusInside) scheduleToastHide();
    });
    siteToast.addEventListener('toggle', (event) => {
      if (event.newState === 'closed') {
        clearToastTimer();
        toastPointerInside = false;
        const hadFocus = toastFocusInside || siteToast.contains(document.activeElement);
        toastFocusInside = false;
        if (hadFocus && toastLastTrigger && toastLastTrigger.isConnected) {
          toastLastTrigger.focus({ preventScroll: true });
        }
      }
    });
  }

  function parseSlideMetrics(slide) {
    const priceText = slide.querySelector('.price')?.textContent || '';
    const sqftText = slide.querySelectorAll('.house-item strong')[2]?.textContent || '';
    return {
      originalIndex: Number(slide.dataset.originalIndex) || 0,
      price: Number(priceText.replace(/[^0-9.]/g, '')) || 0,
      sqft: Number(sqftText.replace(/[^0-9.]/g, '')) || 0
    };
  }

  function applyFeaturedSort(sortMode) {
    if (!featuredWrapper || allSlides.length === 0) return;
    const sorted = [...allSlides].sort((a, b) => {
      const ma = parseSlideMetrics(a);
      const mb = parseSlideMetrics(b);
      if (sortMode === 'price-asc') return ma.price - mb.price;
      if (sortMode === 'price-desc') return mb.price - ma.price;
      if (sortMode === 'sqft-desc') return mb.sqft - ma.sqft;
      return ma.originalIndex - mb.originalIndex;
    });

    sorted.forEach((slide) => featuredWrapper.appendChild(slide));
    if (featuredSwiper) {
      featuredSwiper.update();
      featuredSwiper.slideTo(0);
    }
  }

  if (featuredSort) {
    featuredSort.addEventListener('change', () => {
      applyFeaturedSort(featuredSort.value);
    });
  }

  // ================= FAVORITES (localStorage) + QUICK FILTERS =================
  const SAVED_KEY = 'brickhouse-saved-properties';
  let savedIds = new Set();
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    if (Array.isArray(raw)) savedIds = new Set(raw);
  } catch {}

  function persistSaved() {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify([...savedIds]));
    } catch {}
  }

  function setSavedButtonVisual(btn, isSaved, title) {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(isSaved));
    const icon = btn.querySelector('i');
    if (icon) {
      icon.classList.toggle('fa-solid', isSaved);
      icon.classList.toggle('fa-regular', !isSaved);
    }
    if (title) {
      btn.setAttribute('aria-label', isSaved ? `Remove ${title} from saved homes` : `Save ${title}`);
    }
  }

  function syncAllFavoriteButtons() {
    document.querySelectorAll('.featured-card[data-property-id]').forEach((card) => {
      const id = card.dataset.propertyId;
      const title = card.querySelector('h3')?.textContent.trim() || 'property';
      const btn = card.querySelector('.favorite-btn');
      setSavedButtonVisual(btn, savedIds.has(id), title);
    });
    if (savedCountEl) {
      savedCountEl.textContent = String(savedIds.size);
    }
  }

  let activeChipFilter = 'all';

  function applyChipFilter(filterValue) {
    activeChipFilter = filterValue;
    filterChips.forEach((chip) => {
      chip.setAttribute('aria-pressed', String(chip.dataset.filter === filterValue));
    });

    let matchCount = 0;
    allSlides.forEach((slide) => {
      const card = slide.querySelector('.featured-card');
      const id = card?.dataset.propertyId;
      const tagClass = slide.querySelector('.tag')?.className || '';
      const matched =
        filterValue === 'all' ||
        (filterValue === 'sale' && tagClass.includes('sale')) ||
        (filterValue === 'rent' && tagClass.includes('rent')) ||
        (filterValue === 'saved' && Boolean(id && savedIds.has(id)));

      slide.hidden = !matched;
      slide.style.display = matched ? '' : 'none';
      if (matched) matchCount += 1;
    });

    if (featuredSwiper) {
      featuredSwiper.update();
      featuredSwiper.slideTo(0);
    }

    if (featuredFilterStatus) {
      if (filterValue === 'all') {
        featuredFilterStatus.hidden = true;
      } else if (filterValue === 'saved' && matchCount === 0) {
        featuredFilterStatus.textContent = 'No saved homes yet — click the heart icon on any listing to save it.';
        featuredFilterStatus.hidden = false;
      } else if (matchCount === 0) {
        featuredFilterStatus.textContent = 'No listings match this filter.';
        featuredFilterStatus.hidden = false;
      } else {
        const label =
          filterValue === 'sale' ? 'for sale' : filterValue === 'rent' ? 'for rent' : 'saved';
        featuredFilterStatus.textContent = `Showing ${matchCount} ${label} propert${matchCount === 1 ? 'y' : 'ies'}.`;
        featuredFilterStatus.hidden = false;
      }
    }
  }

  syncAllFavoriteButtons();

  filterChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      applyChipFilter(chip.dataset.filter || 'all');
    });
  });

  // ================= PROPERTY QUICK-VIEW <dialog> =================
  const propertyModal = document.getElementById('propertyModal');
  const closePropertyModalBtn = document.getElementById('closePropertyModal');
  const modalTag = document.getElementById('propertyModalTag');
  const modalTitle = document.getElementById('propertyModalTitle');
  const modalImg = document.getElementById('propertyModalImg');
  const modalPrice = document.getElementById('propertyModalPrice');
  const modalLocation = document.getElementById('propertyModalLocation');
  const modalDesc = document.getElementById('propertyModalDesc');
  const modalBeds = document.getElementById('propertyModalBeds');
  const modalBaths = document.getElementById('propertyModalBaths');
  const modalSqft = document.getElementById('propertyModalSqft');
  const modalAgentImg = document.getElementById('propertyModalAgentImg');
  const modalAgentName = document.getElementById('propertyModalAgentName');
  const modalAgentRole = document.getElementById('propertyModalAgentRole');
  const modalHighlights = document.getElementById('propertyModalHighlights');
  const modalSaveBtn = document.getElementById('propertyModalSaveBtn');
  const modalShareBtn = document.getElementById('propertyModalShareBtn');
  const modalShareStatus = document.getElementById('propertyModalShareStatus');
  const modalCalcBtn = document.getElementById('propertyModalCalcBtn');
  const modalBookBtn = document.getElementById('propertyModalBookBtn');
  let activeModalPropertyId = null;
  let activeModalPropertyTitle = '';
  let activeModalSalePrice = null;
  let shareResetTimer = null;

  function resetShareFeedback() {
    if (shareResetTimer) {
      clearTimeout(shareResetTimer);
      shareResetTimer = null;
    }
    if (modalShareStatus) {
      modalShareStatus.hidden = true;
      modalShareStatus.textContent = '';
    }
    if (modalShareBtn) {
      modalShareBtn.classList.remove('is-copied');
      const icon = modalShareBtn.querySelector('i');
      const label = modalShareBtn.querySelector('span');
      if (icon) {
        icon.classList.remove('fa-check');
        icon.classList.add('fa-share-nodes');
      }
      if (label) label.textContent = 'Share';
    }
  }

  const propertyHighlightsMap = {
    'prop-1': ['Built 2022', '1 Garage Spot', 'Private Balcony', 'Pet Friendly'],
    'prop-2': ['Built 2024', '2-Car Garage', 'Smart Climate', 'Private Yard'],
    'prop-3': ['Built 2021', 'Reserved Parking', 'Near Transit', 'EV Charging'],
    'prop-4': ['Built 2023', '3-Car Garage', 'Garden Courtyard', 'Sunlit Study'],
    'prop-5': ['Built 2025', 'Private Elevator', 'Roof Terrace', 'Walnut Millwork'],
    'prop-6': ['Built 2020', '2-Car Garage', 'Dining Atrium', 'Quiet Block']
  };

  function syncModalSaveButton() {
    if (!modalSaveBtn || !activeModalPropertyId) return;
    const isSaved = savedIds.has(activeModalPropertyId);
    modalSaveBtn.setAttribute('aria-pressed', String(isSaved));
    const icon = modalSaveBtn.querySelector('i');
    const label = modalSaveBtn.querySelector('span');
    if (icon) {
      icon.classList.toggle('fa-solid', isSaved);
      icon.classList.toggle('fa-regular', !isSaved);
    }
    if (label) {
      label.textContent = isSaved ? 'Saved' : 'Save Home';
    }
  }

  function toggleFavorite(propertyId, { announceToast = false } = {}) {
    if (!propertyId) return;
    const isNowSaved = !savedIds.has(propertyId);
    if (isNowSaved) {
      savedIds.add(propertyId);
    } else {
      savedIds.delete(propertyId);
    }
    persistSaved();
    syncAllFavoriteButtons();
    syncModalSaveButton();
    if (activeChipFilter === 'saved') {
      applyChipFilter('saved');
    }
    if (announceToast) {
      const title =
        document.querySelector(`.featured-card[data-property-id="${propertyId}"] h3`)?.textContent.trim() ||
        'Home';
      showToast(isNowSaved ? `Saved ${title}` : `Removed ${title} from saved homes`);
    }
  }

  function openPropertyModal(card) {
    if (!propertyModal || !card) return;
    const id = card.dataset.propertyId;
    activeModalPropertyId = id;

    const imgEl = card.querySelector('.featured-images img');
    const tagEl = card.querySelector('.tag');
    const priceEl = card.querySelector('.price');
    const titleEl = card.querySelector('.house-info h3');
    const locEl = card.querySelector('.location');
    const descEl = card.querySelector('.house-info p');
    const specValues = card.querySelectorAll('.house-item strong');
    const agentImgEl = card.querySelector('.agent img');
    const agentNameEl = card.querySelector('.agent strong');
    const agentRoleEl = card.querySelector('.agent span');

    if (modalImg && imgEl) {
      modalImg.src = imgEl.getAttribute('src') || '';
      modalImg.alt = imgEl.getAttribute('alt') || '';
    }
    if (modalTag && tagEl) {
      modalTag.textContent = tagEl.textContent.trim();
      modalTag.className = 'property-modal-tag';
      if (tagEl.classList.contains('sale')) modalTag.classList.add('sale');
      if (tagEl.classList.contains('rent')) modalTag.classList.add('rent');
    }
    if (modalTitle && titleEl) {
      activeModalPropertyTitle = titleEl.textContent.trim();
      modalTitle.textContent = activeModalPropertyTitle;
    }
    if (modalPrice && priceEl) {
      const priceText = priceEl.textContent.trim();
      modalPrice.textContent = priceText;
      const isSale = Boolean(tagEl && tagEl.classList.contains('sale'));
      const numericPrice = Number(priceText.replace(/[^0-9.]/g, ''));
      activeModalSalePrice = isSale && numericPrice > 0 ? numericPrice : null;
      if (modalCalcBtn) modalCalcBtn.hidden = !activeModalSalePrice;
    }
    if (modalLocation && locEl) modalLocation.textContent = locEl.textContent.trim();
    if (modalDesc && descEl) modalDesc.textContent = descEl.textContent.trim();
    if (modalBeds) modalBeds.textContent = specValues[0]?.textContent.trim() || '-';
    if (modalBaths) modalBaths.textContent = specValues[1]?.textContent.trim() || '-';
    if (modalSqft) modalSqft.textContent = specValues[2]?.textContent.trim() || '-';
    if (modalHighlights) {
      modalHighlights.textContent = '';
      (propertyHighlightsMap[id] || []).forEach((item) => {
        const li = document.createElement('li');
        li.textContent = item;
        modalHighlights.appendChild(li);
      });
    }
    if (modalAgentImg && agentImgEl) {
      modalAgentImg.src = agentImgEl.getAttribute('src') || '';
      modalAgentImg.alt = agentImgEl.getAttribute('alt') || '';
    }
    if (modalAgentName && agentNameEl) modalAgentName.textContent = agentNameEl.textContent.trim();
    if (modalAgentRole && agentRoleEl) modalAgentRole.textContent = agentRoleEl.textContent.trim();

    syncModalSaveButton();
    resetShareFeedback();

    if (typeof propertyModal.showModal === 'function') {
      propertyModal.showModal();
    } else {
      propertyModal.setAttribute('open', '');
    }
  }

  // ================= COMPARE PROPERTIES (UP TO 3) =================
  const compareTray = document.getElementById('compareTray');
  const compareCountText = document.getElementById('compareCountText');
  const openCompareBtn = document.getElementById('openCompareBtn');
  const clearCompareBtn = document.getElementById('clearCompareBtn');
  const compareModal = document.getElementById('compareModal');
  const closeCompareModalBtn = document.getElementById('closeCompareModal');
  const compareTable = document.getElementById('compareTable');
  let compareIds = [];

  function syncCompareUI() {
    document.querySelectorAll('.featured-card[data-property-id]').forEach((card) => {
      const id = card.dataset.propertyId;
      const btn = card.querySelector('.compare-btn');
      const isSelected = compareIds.includes(id);
      if (btn) btn.setAttribute('aria-pressed', String(isSelected));
    });

    if (compareTray && compareCountText) {
      compareTray.hidden = compareIds.length === 0;
      compareCountText.textContent = `${compareIds.length} of 3 selected`;
    }
  }

  function renderCompareTable() {
    if (!compareTable) return;
    compareTable.textContent = '';

    const cards = compareIds
      .map((id) => document.querySelector(`.featured-card[data-property-id="${id}"]`))
      .filter(Boolean);

    if (cards.length === 0) return;

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    const corner = document.createElement('th');
    corner.setAttribute('scope', 'col');
    corner.textContent = 'Feature';
    headRow.appendChild(corner);

    cards.forEach((card) => {
      const id = card.dataset.propertyId;
      const th = document.createElement('th');
      th.setAttribute('scope', 'col');
      const wrap = document.createElement('div');
      wrap.className = 'compare-col-head';
      const imgEl = card.querySelector('.featured-images img');
      const title = card.querySelector('.house-info h3')?.textContent.trim() || '';

      if (imgEl) {
        const img = document.createElement('img');
        img.src = imgEl.getAttribute('src') || '';
        img.alt = title;
        wrap.appendChild(img);
      }

      const strong = document.createElement('strong');
      strong.textContent = title;
      wrap.appendChild(strong);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'compare-remove-btn';
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', () => {
        compareIds = compareIds.filter((item) => item !== id);
        syncCompareUI();
        if (compareIds.length === 0 && compareModal && compareModal.open) {
          compareModal.close();
        } else {
          renderCompareTable();
        }
      });
      wrap.appendChild(removeBtn);

      th.appendChild(wrap);
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    compareTable.appendChild(thead);

    const tbody = document.createElement('tbody');
    const rows = [
      ['Status', (c) => c.querySelector('.tag')?.textContent.trim() || '-'],
      ['Price', (c) => c.querySelector('.price')?.textContent.trim() || '-'],
      ['Location', (c) => c.querySelector('.location')?.textContent.trim() || '-'],
      [
        'Price / Sq Ft',
        (c) => {
          const isSale = c.querySelector('.tag')?.classList.contains('sale');
          const price = Number((c.querySelector('.price')?.textContent || '').replace(/[^0-9.]/g, ''));
          const sqft = Number((c.querySelectorAll('.house-item strong')[2]?.textContent || '').replace(/[^0-9.]/g, ''));
          if (isSale && price > 0 && sqft > 0) {
            return `$${Math.round(price / sqft).toLocaleString()}/sq ft`;
          }
          return 'Rental';
        }
      ],
      ['Bedrooms', (c) => c.querySelectorAll('.house-item strong')[0]?.textContent.trim() || '-'],
      ['Bathrooms', (c) => c.querySelectorAll('.house-item strong')[1]?.textContent.trim() || '-'],
      ['Area (Sq Ft)', (c) => c.querySelectorAll('.house-item strong')[2]?.textContent.trim() || '-'],
      ['Highlights', (c) => (propertyHighlightsMap[c.dataset.propertyId] || []).join(' · ')],
      ['Advisor', (c) => c.querySelector('.agent strong')?.textContent.trim() || '-']
    ];

    rows.forEach(([label, getter]) => {
      const tr = document.createElement('tr');
      const th = document.createElement('th');
      th.setAttribute('scope', 'row');
      th.textContent = label;
      tr.appendChild(th);

      cards.forEach((card) => {
        const td = document.createElement('td');
        td.textContent = getter(card);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    compareTable.appendChild(tbody);
  }

  document.querySelectorAll('.featured-card[data-property-id]').forEach((card) => {
    const id = card.dataset.propertyId;
    const favBtn = card.querySelector('.favorite-btn');
    const compareBtn = card.querySelector('.compare-btn');
    const quickBtn = card.querySelector('.quickview-btn');

    if (favBtn) {
      favBtn.addEventListener('click', () => toggleFavorite(id, { announceToast: true }));
    }

    if (compareBtn) {
      compareBtn.addEventListener('click', () => {
        const cardTitle = card.querySelector('.house-info h3')?.textContent.trim() || 'listing';
        if (compareIds.includes(id)) {
          compareIds = compareIds.filter((item) => item !== id);
          showToast(`Removed ${cardTitle} from compare`);
        } else {
          if (compareIds.length >= 3) {
            compareIds.shift();
          }
          compareIds.push(id);
          showToast(`Added ${cardTitle} to compare (${compareIds.length}/3)`);
        }
        syncCompareUI();
      });
    }

    if (quickBtn && propertyModal) {
      quickBtn.addEventListener('click', () => openPropertyModal(card));
    }

    if (propertyModal) {
      let downX = 0;
      let downY = 0;

      card.addEventListener('pointerdown', (event) => {
        downX = event.clientX;
        downY = event.clientY;
      });

      card.addEventListener('click', (event) => {
        if (event.target.closest('button, a')) return;
        const moved = Math.hypot(event.clientX - downX, event.clientY - downY);
        if (moved > 8) return;
        if (window.getSelection && window.getSelection().toString().trim().length > 0) return;
        openPropertyModal(card);
      });
    }
  });

  if (openCompareBtn && compareModal) {
    openCompareBtn.addEventListener('click', () => {
      renderCompareTable();
      if (typeof compareModal.showModal === 'function') {
        compareModal.showModal();
      } else {
        compareModal.setAttribute('open', '');
      }
    });
  }

  if (clearCompareBtn) {
    clearCompareBtn.addEventListener('click', () => {
      compareIds = [];
      syncCompareUI();
    });
  }

  if (closeCompareModalBtn && compareModal) {
    closeCompareModalBtn.addEventListener('click', () => {
      if (typeof compareModal.close === 'function') compareModal.close();
      else compareModal.removeAttribute('open');
    });
  }
  wireDialogBackdropFallback(compareModal);

  // ================= ENQUIRY / BOOKING <dialog> =================
  const enquiryModal = document.getElementById('enquiryModal');
  const closeEnquiryModalBtn = document.getElementById('closeEnquiryModal');
  const enquiryForm = document.getElementById('enquiryForm');
  const enqName = document.getElementById('enqName');
  const enqEmail = document.getElementById('enqEmail');
  const enqNameError = document.getElementById('enqNameError');
  const enqEmailError = document.getElementById('enqEmailError');
  const enqProperty = document.getElementById('enqProperty');
  const enquiryStatus = document.getElementById('enquiryStatus');
  const enquirySubmitBtn = document.getElementById('enquirySubmitBtn');

  function openEnquiryModal(type = 'viewing', propertyName = '') {
    if (!enquiryModal) return;
    if (enquiryStatus) enquiryStatus.hidden = true;
    if (enquirySubmitBtn) enquirySubmitBtn.disabled = false;
    const targetRadio = enquiryModal.querySelector(`input[name="enquiryType"][value="${type}"]`);
    if (targetRadio) targetRadio.checked = true;
    if (enqProperty) enqProperty.value = propertyName;

    if (typeof enquiryModal.showModal === 'function') {
      enquiryModal.showModal();
    } else {
      enquiryModal.setAttribute('open', '');
    }
  }

  document.querySelectorAll('[data-open-enquiry]').forEach((trigger) => {
    trigger.addEventListener('click', (event) => {
      event.preventDefault();
      openEnquiryModal(trigger.dataset.openEnquiry || 'viewing');
    });
  });

  if (closeEnquiryModalBtn && enquiryModal) {
    closeEnquiryModalBtn.addEventListener('click', () => {
      if (typeof enquiryModal.close === 'function') enquiryModal.close();
      else enquiryModal.removeAttribute('open');
    });
  }
  wireDialogBackdropFallback(enquiryModal);

  if (enquiryForm && enqName && enqEmail) {
    const clearFieldError = (input, errEl) => {
      input.removeAttribute('aria-invalid');
      if (errEl) errEl.hidden = true;
    };

    enqName.addEventListener('input', () => clearFieldError(enqName, enqNameError));
    enqEmail.addEventListener('input', () => clearFieldError(enqEmail, enqEmailError));

    enquiryForm.addEventListener('submit', (event) => {
      event.preventDefault();
      let firstInvalid = null;

      if (!enqName.value.trim()) {
        enqName.setAttribute('aria-invalid', 'true');
        if (enqNameError) enqNameError.hidden = false;
        firstInvalid = firstInvalid || enqName;
      }

      if (!enqEmail.value.trim() || !enqEmail.validity.valid) {
        enqEmail.setAttribute('aria-invalid', 'true');
        if (enqEmailError) enqEmailError.hidden = false;
        firstInvalid = firstInvalid || enqEmail;
      }

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      const name = enqName.value.trim();
      const selectedType =
        enquiryForm.querySelector('input[name="enquiryType"]:checked')?.value || 'viewing';
      const labelMap = {
        viewing: 'private viewing request',
        listing: 'property listing submission',
        valuation: 'valuation request'
      };

      if (enquiryStatus) {
        enquiryStatus.textContent = `Thank you, ${name}! Your ${labelMap[selectedType] || 'enquiry'} has been received. A Brick House advisor will contact you within one business day.`;
        enquiryStatus.hidden = false;
      }
      if (enquirySubmitBtn) enquirySubmitBtn.disabled = true;
      enquiryForm.reset();
    });
  }

  if (modalSaveBtn) {
    modalSaveBtn.addEventListener('click', () => {
      toggleFavorite(activeModalPropertyId);
    });
  }

  function buildPropertyShareUrl(propertyId) {
    try {
      const url = new URL(window.location.href);
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        url.searchParams.set('property', propertyId);
        url.hash = 'property';
        return url.toString();
      }
    } catch {}
    const base = window.location.href.split('#')[0];
    return `${base}#property=${encodeURIComponent(propertyId)}`;
  }

  async function copyTextFallback(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {}
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      textarea.remove();
      return copied;
    } catch {
      return false;
    }
  }

  if (modalShareBtn) {
    modalShareBtn.addEventListener('click', async () => {
      if (!activeModalPropertyId) return;
      const shareUrl = buildPropertyShareUrl(activeModalPropertyId);
      const shareTitle = `${activeModalPropertyTitle} — Brick House Real Estate`;

      let sharedViaNative = false;
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: shareTitle,
            text: `Take a look at ${activeModalPropertyTitle} on Brick House Real Estate.`,
            url: shareUrl
          });
          sharedViaNative = true;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }

      if (!sharedViaNative) {
        const copied = await copyTextFallback(shareUrl);
        if (modalShareStatus) {
          modalShareStatus.textContent = copied
            ? 'Listing link copied to clipboard!'
            : `Share link: ${shareUrl}`;
          modalShareStatus.hidden = false;
        }
      } else if (modalShareStatus) {
        modalShareStatus.textContent = 'Listing shared!';
        modalShareStatus.hidden = false;
      }

      modalShareBtn.classList.add('is-copied');
      const icon = modalShareBtn.querySelector('i');
      const label = modalShareBtn.querySelector('span');
      if (icon) {
        icon.classList.remove('fa-share-nodes');
        icon.classList.add('fa-check');
      }
      if (label) label.textContent = sharedViaNative ? 'Shared' : 'Copied!';

      if (shareResetTimer) clearTimeout(shareResetTimer);
      shareResetTimer = setTimeout(resetShareFeedback, 3500);
    });
  }

  if (propertyModal) {
    propertyModal.addEventListener('close', resetShareFeedback);
  }

  if (closePropertyModalBtn && propertyModal) {
    closePropertyModalBtn.addEventListener('click', () => {
      if (typeof propertyModal.close === 'function') {
        propertyModal.close();
      } else {
        propertyModal.removeAttribute('open');
      }
    });
  }

  if (modalBookBtn && propertyModal) {
    modalBookBtn.addEventListener('click', () => {
      if (typeof propertyModal.close === 'function') {
        propertyModal.close();
      } else {
        propertyModal.removeAttribute('open');
      }
      openEnquiryModal('viewing', activeModalPropertyTitle);
    });
  }

  wireDialogBackdropFallback(propertyModal);

  // ================= DEEP-LINK TO SHARED PROPERTY MODAL =================
  (function openDeepLinkedProperty() {
    let linkedId = null;
    try {
      linkedId = new URLSearchParams(window.location.search).get('property');
    } catch {}
    if (!linkedId && window.location.hash) {
      const match = window.location.hash.match(/^#property=([a-z0-9-]+)$/i);
      if (match) linkedId = match[1];
    }
    if (!linkedId) return;

    const targetCard = document.querySelector(`.featured-card[data-property-id="${CSS.escape(linkedId)}"]`);
    if (!targetCard) return;

    const triggerOpen = () => {
      if (featuredSection) {
        featuredSection.scrollIntoView({ behavior: 'auto' });
      }
      openPropertyModal(targetCard);
    };

    const delay =
      !pageLoader || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 900;
    setTimeout(triggerOpen, delay);
  })();

  // ================= INTERACTIVE MORTGAGE CALCULATOR =================
  const calcPrice = document.getElementById('calcPrice');
  const calcDown = document.getElementById('calcDown');
  const calcRate = document.getElementById('calcRate');
  const calcPriceVal = document.getElementById('calcPriceVal');
  const calcDownVal = document.getElementById('calcDownVal');
  const calcRateVal = document.getElementById('calcRateVal');
  const calcMonthlyTotal = document.getElementById('calcMonthlyTotal');
  const calcLoanAmount = document.getElementById('calcLoanAmount');
  const calcPI = document.getElementById('calcPI');
  const calcTaxIns = document.getElementById('calcTaxIns');
  const calcTotalInterest = document.getElementById('calcTotalInterest');
  const calcBarPrincipal = document.getElementById('calcBarPrincipal');
  const calcPropertyBadge = document.getElementById('calcPropertyBadge');
  const calcTermInputs = document.querySelectorAll('input[name="loanTerm"]');
  const usd = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  });

  function updateMortgage() {
    if (!calcPrice || !calcDown || !calcRate) return;
    const price = Number(calcPrice.value);
    const downPct = Number(calcDown.value);
    const rateAnnual = Number(calcRate.value);
    const termYears = Number(document.querySelector('input[name="loanTerm"]:checked')?.value || 30);

    const downDollars = price * (downPct / 100);
    const loan = Math.max(0, price - downDollars);
    const monthlyRate = rateAnnual / 100 / 12;
    const payments = termYears * 12;

    const piMonthly =
      monthlyRate === 0
        ? loan / payments
        : (loan * (monthlyRate * Math.pow(1 + monthlyRate, payments))) /
          (Math.pow(1 + monthlyRate, payments) - 1);

    const taxInsMonthly = (price * 0.011) / 12;
    const totalMonthly = piMonthly + taxInsMonthly;
    const totalInterest = Math.max(0, piMonthly * payments - loan);
    const principalShare = loan + totalInterest > 0 ? (loan / (loan + totalInterest)) * 100 : 50;

    if (calcPriceVal) calcPriceVal.textContent = usd.format(price);
    if (calcDownVal) calcDownVal.textContent = `${downPct}% (${usd.format(downDollars)})`;
    if (calcRateVal) calcRateVal.textContent = `${rateAnnual.toFixed(1)}%`;
    if (calcMonthlyTotal) calcMonthlyTotal.textContent = usd.format(totalMonthly);
    if (calcLoanAmount) calcLoanAmount.textContent = usd.format(loan);
    if (calcPI) calcPI.textContent = usd.format(piMonthly);
    if (calcTaxIns) calcTaxIns.textContent = usd.format(taxInsMonthly);
    if (calcTotalInterest) calcTotalInterest.textContent = usd.format(totalInterest);
    if (calcBarPrincipal) calcBarPrincipal.style.inlineSize = `${Math.max(10, Math.min(90, principalShare)).toFixed(1)}%`;
  }

  if (calcPrice && calcDown && calcRate) {
    [calcPrice, calcDown, calcRate].forEach((el) => el.addEventListener('input', updateMortgage));
    calcTermInputs.forEach((el) => el.addEventListener('change', updateMortgage));
    updateMortgage();
  }

  if (modalCalcBtn && propertyModal && calcPrice) {
    modalCalcBtn.addEventListener('click', () => {
      if (!activeModalSalePrice) return;
      const clamped = Math.min(5000000, Math.max(250000, Math.round(activeModalSalePrice / 10000) * 10000));
      calcPrice.value = String(clamped);
      if (calcPropertyBadge) {
        calcPropertyBadge.textContent = `Estimating: ${activeModalPropertyTitle}`;
        calcPropertyBadge.hidden = false;
      }
      updateMortgage();

      if (typeof propertyModal.close === 'function') propertyModal.close();
      else propertyModal.removeAttribute('open');

      const calcEl = document.getElementById('calculator');
      if (calcEl) {
        const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        calcEl.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
      }
    });
  }

  // ================= INTERACTIVE SPOTLIGHT GALLERY =================
  const spotlightMain = document.querySelector('.about2-images .img-large');
  const spotlightBtns = Array.from(document.querySelectorAll('.about2-thumb-btn'));
  if (spotlightMain && spotlightBtns.length > 0) {
    spotlightBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const thumbImg = btn.querySelector('img');
        if (!thumbImg) return;

        const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const doSwap = () => {
          const prevSrc = spotlightMain.getAttribute('src');
          const prevAlt = spotlightMain.getAttribute('alt');
          spotlightMain.setAttribute('src', thumbImg.getAttribute('src') || '');
          spotlightMain.setAttribute('alt', thumbImg.getAttribute('alt') || '');
          thumbImg.setAttribute('src', prevSrc || '');
          thumbImg.setAttribute('alt', prevAlt || '');
          btn.setAttribute('aria-label', `View ${prevAlt || 'spotlight photo'}`);
          spotlightBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
          spotlightMain.classList.remove('is-swapping');
        };

        if (prefersReduced) {
          doSwap();
        } else {
          spotlightMain.classList.add('is-swapping');
          setTimeout(doSwap, 140);
        }
      });
    });
  }

  // ================= MARKET JOURNAL ARTICLE READER <dialog> =================
  const articleModal = document.getElementById('articleModal');
  const closeArticleModalBtn = document.getElementById('closeArticleModal');
  const articleModalTag = document.getElementById('articleModalTag');
  const articleModalTitle = document.getElementById('articleModalTitle');
  const articleModalMeta = document.getElementById('articleModalMeta');
  const articleModalImg = document.getElementById('articleModalImg');
  const articleModalBody = document.getElementById('articleModalBody');
  const articleAdvisorBtn = document.getElementById('articleAdvisorBtn');

  const articlesData = {
    'article-1': {
      tag: 'Design',
      title: '7 Architectural Upgrades That Boost Home Resale Value',
      meta: 'By Brick House Editorial · November 14, 2026 · 4 min read',
      img: 'images/newsimage1.jpg',
      alt: 'Bright modern living room showcasing architectural upgrades',
      paragraphs: [
        'Buyers in 2026 consistently pay a premium for homes that feel intentional, bright, and energy-efficient before a single piece of furniture arrives. Simple architectural investments—such as expanded south-facing glazing, acoustic window upgrades, and warm natural oak millwork—routinely outperform short-lived cosmetic trends.',
        'In kitchens and baths, swapping glossy finishes for honed stone, integrated panel appliances, and layered architectural lighting creates timeless visual calm. Smart climate zoning and EV-ready garage conduits have also moved from "nice-to-have" perks to baseline expectations across New York and Chicago.',
        'Before planning any pre-sale renovation, walk through the property with a local advisor to focus your budget on upgrades buyers in your exact neighborhood reward most.'
      ]
    },
    'article-2': {
      tag: 'Interiors',
      title: 'Warm Minimalism: Interior Trends Shaping 2026 Residences',
      meta: 'By Elena Morales · October 28, 2026 · 3 min read',
      img: 'images/newsimage2.jpg',
      alt: 'Minimalist timber and stone apartment interior',
      paragraphs: [
        'The stark, all-white minimalism of the last decade has given way to warmer, more tactile interiors. Homeowners are embracing deep forest greens, burnt terracotta accents, limewash plaster walls, and richly grained walnut cabinetry that invite everyday living.',
        'Open-plan spaces are evolving too: rather than one vast echo-prone room, designers are introducing subtle zoning with partial timber screens, recessed floor transitions, and cozy reading alcoves bathed in natural daylight.',
        'The result is a home that photographs effortlessly on listing day while feeling genuinely restorative once you move in.'
      ]
    },
    'article-3': {
      tag: 'Market',
      title: '2026 Buyers Guide: Navigating Rates & Metro Inventory',
      meta: 'By Marcus Chen · December 4, 2026 · 5 min read',
      img: 'images/newsimage3.jpg',
      alt: 'Modern city skyline representing real estate market trends',
      paragraphs: [
        'With metro inventory gradually expanding in Brooklyn Heights, Westbury, and Belmont Gardens, prepared buyers have more negotiating leverage than they did two years ago. Pre-approval, clear neighborhood priorities, and fast inspection turnarounds remain your strongest competitive advantages.',
        'Rather than waiting indefinitely for the lowest possible rate, many buyers are locking in homes they love today and keeping an eye on refinancing windows—especially when sellers are open to closing credits or rate buydowns.',
        'Use the Brick House mortgage calculator to model different down payment scenarios, then connect with our advisory desk to review off-market and upcoming listings.'
      ]
    }
  };

  document.querySelectorAll('.news-read-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const data = articlesData[btn.dataset.articleId];
      if (!data || !articleModal) return;

      if (articleModalTag) articleModalTag.textContent = data.tag;
      if (articleModalTitle) articleModalTitle.textContent = data.title;
      if (articleModalMeta) articleModalMeta.textContent = data.meta;
      if (articleModalImg) {
        articleModalImg.src = data.img;
        articleModalImg.alt = data.alt;
      }
      if (articleModalBody) {
        articleModalBody.textContent = '';
        data.paragraphs.forEach((text) => {
          const p = document.createElement('p');
          p.textContent = text;
          articleModalBody.appendChild(p);
        });
      }

      if (typeof articleModal.showModal === 'function') articleModal.showModal();
      else articleModal.setAttribute('open', '');
    });
  });

  if (closeArticleModalBtn && articleModal) {
    closeArticleModalBtn.addEventListener('click', () => {
      if (typeof articleModal.close === 'function') articleModal.close();
      else articleModal.removeAttribute('open');
    });
  }

  if (articleAdvisorBtn && articleModal) {
    articleAdvisorBtn.addEventListener('click', () => {
      if (typeof articleModal.close === 'function') articleModal.close();
      else articleModal.removeAttribute('open');
      openEnquiryModal('viewing');
    });
  }
  wireDialogBackdropFallback(articleModal);

  // ================= NEWSLETTER CONFIRMATION & SMOOTH CTA SCROLLS =================
  const newsletterForm = document.getElementById('newsletterForm');
  const newsletterEmail = document.getElementById('newsletterEmail');
  const newsletterStatus = document.getElementById('newsletterStatus');

  if (newsletterForm && newsletterEmail && newsletterStatus) {
    newsletterForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!newsletterEmail.value.trim() || !newsletterEmail.validity.valid) {
        newsletterStatus.textContent = 'Please enter a valid email address.';
        newsletterStatus.classList.add('is-error');
        newsletterStatus.hidden = false;
        newsletterEmail.focus();
        return;
      }
      newsletterStatus.textContent = `You're subscribed! Weekly insights will arrive at ${newsletterEmail.value.trim()}.`;
      newsletterStatus.classList.remove('is-error');
      newsletterStatus.hidden = false;
      newsletterForm.reset();
    });
  }

  const serviceBtn = document.querySelector('.service-btn');
  if (serviceBtn) {
    serviceBtn.addEventListener('click', () => {
      const target = document.querySelector('.our-services');
      if (target) {
        const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
      }
    });
  }

  const exploreBannerBtn = document.querySelector('.property-search2-btn');
  if (exploreBannerBtn) {
    exploreBannerBtn.addEventListener('click', () => {
      const target = document.getElementById('property');
      if (target) {
        const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
      }
    });
  }

  // ================= BACK-TO-TOP FLOATING BUTTON =================
  const backToTopBtn = document.getElementById('backToTop');
  const heroSectionEl = document.getElementById('home');
  if (backToTopBtn && heroSectionEl) {
    const backObserver = new IntersectionObserver(
      ([entry]) => {
        const shouldShow = !entry.isIntersecting;
        backToTopBtn.classList.toggle('is-visible', shouldShow);
      },
      { threshold: 0 }
    );
    backObserver.observe(heroSectionEl);

    backToTopBtn.addEventListener('click', () => {
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
      heroSectionEl.focus({ preventScroll: true });
    });

    backToTopBtn.addEventListener('focusout', (event) => {
      if (!backToTopBtn.classList.contains('is-visible') && !event.relatedTarget) {
        heroSectionEl.focus({ preventScroll: true });
      }
    });
  }

  // ================= INTERACTIVE NEIGHBORHOOD GUIDE / MAP =================
  const mapPins = Array.from(document.querySelectorAll('.map-pin[data-area]'));
  const nbRegion = document.getElementById('nbRegion');
  const nbCount = document.getElementById('nbCount');
  const nbName = document.getElementById('nbName');
  const nbDesc = document.getElementById('nbDesc');
  const nbWalk = document.getElementById('nbWalk');
  const nbTransit = document.getElementById('nbTransit');
  const nbPrice = document.getElementById('nbPrice');
  const nbHighlights = document.getElementById('nbHighlights');
  const nbViewHomesBtn = document.getElementById('nbViewHomesBtn');
  const nbAdvisorBtn = document.getElementById('nbAdvisorBtn');

  const neighborhoodData = {
    'brooklyn-heights': {
      region: 'Brooklyn, NY',
      name: 'Brooklyn Heights, NY',
      searchMatch: 'brooklyn heights',
      desc: 'Historic brownstone blocks meet waterfront promenades and direct subway access to Lower Manhattan, prized for quiet leafy streets and timeless architecture.',
      walk: '96 / 100',
      transit: '12 min to FiDi',
      price: '$1.85M',
      highlights: [
        'Brooklyn Bridge Park Promenade',
        'Direct 2/3, 4/5 & A/C Express Lines',
        'Artisan cafes & local boutiques'
      ]
    },
    'westbury': {
      region: 'Long Island, NY',
      name: 'Westbury, New York',
      searchMatch: 'westbury',
      desc: 'Spacious architectural residences on tree-lined residential blocks with private yards, two-car garages, and express commuter rail directly into Penn Station.',
      walk: '72 / 100',
      transit: '42 min LIRR',
      price: '$1.29M',
      highlights: [
        'Old Westbury Gardens nearby',
        'Express LIRR access to Midtown',
        'Generous lots & private driveways'
      ]
    },
    'rego-park': {
      region: 'Queens, NY',
      name: 'Rego Park, Queens',
      searchMatch: 'rego park',
      desc: 'An energetic residential enclave pairing custom modern villas with green parks, diverse dining corridors, and fast transit into Midtown Manhattan.',
      walk: '89 / 100',
      transit: '28 min M/R Line',
      price: '$1.75M',
      highlights: [
        'Steps from Juniper Valley Park',
        'Vibrant dining & shopping corridor',
        'Quick connection to Grand Central'
      ]
    },
    'belmont-gardens': {
      region: 'Chicago, IL',
      name: 'Belmont Gardens, Chicago',
      searchMatch: 'belmont gardens',
      desc: 'A welcoming Northwest Side neighborhood known for courtyard apartments, independent coffee roasters, tree-lined boulevards, and easy Loop access.',
      walk: '84 / 100',
      transit: '24 min Blue Line',
      price: '$3,600 / mo',
      highlights: [
        'Neighborhood parks & pocket plazas',
        'Independent cafes & local bakeries',
        'Direct transit to the Loop & O’Hare'
      ]
    }
  };

  let activeNeighborhoodKey = 'brooklyn-heights';

  function renderNeighborhood(areaKey) {
    const info = neighborhoodData[areaKey];
    if (!info) return;
    activeNeighborhoodKey = areaKey;

    mapPins.forEach((pin) => {
      pin.setAttribute('aria-pressed', String(pin.dataset.area === areaKey));
    });

    const liveCount = allSlides.filter((slide) =>
      slide.textContent.toLowerCase().includes(info.searchMatch)
    ).length;

    if (nbRegion) nbRegion.textContent = info.region;
    if (nbCount) {
      nbCount.textContent = `${liveCount} Active Listing${liveCount === 1 ? '' : 's'}`;
    }
    if (nbName) nbName.textContent = info.name;
    if (nbDesc) nbDesc.textContent = info.desc;
    if (nbWalk) nbWalk.textContent = info.walk;
    if (nbTransit) nbTransit.textContent = info.transit;
    if (nbPrice) nbPrice.textContent = info.price;
    if (nbHighlights) {
      nbHighlights.textContent = '';
      info.highlights.forEach((item) => {
        const li = document.createElement('li');
        li.textContent = item;
        nbHighlights.appendChild(li);
      });
    }
  }

  if (mapPins.length > 0) {
    mapPins.forEach((pin) => {
      pin.addEventListener('click', () => renderNeighborhood(pin.dataset.area));
    });
    renderNeighborhood(activeNeighborhoodKey);
  }

  if (nbViewHomesBtn) {
    nbViewHomesBtn.addEventListener('click', () => {
      const info = neighborhoodData[activeNeighborhoodKey];
      if (!info) return;

      if (areaSelect) areaSelect.value = activeNeighborhoodKey;
      if (statusSelect) statusSelect.value = 'all';
      if (typeSelect) typeSelect.value = 'all';

      activeChipFilter = 'all';
      filterChips.forEach((chip) => {
        chip.setAttribute('aria-pressed', String(chip.dataset.filter === 'all'));
      });

      let matchCount = 0;
      allSlides.forEach((slide) => {
        const matched = slide.textContent.toLowerCase().includes(info.searchMatch);
        slide.hidden = !matched;
        slide.style.display = matched ? '' : 'none';
        if (matched) matchCount += 1;
      });

      if (featuredSwiper) {
        featuredSwiper.update();
        featuredSwiper.slideTo(0);
      }

      if (featuredFilterStatus) {
        featuredFilterStatus.textContent = `Showing ${matchCount} listing${matchCount === 1 ? '' : 's'} in ${info.name}.`;
        featuredFilterStatus.hidden = false;
      }

      if (featuredSection) {
        const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        featuredSection.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
      }
      showToast(`Filtered listings to ${info.name} (${matchCount})`);
    });
  }

  if (nbAdvisorBtn) {
    nbAdvisorBtn.addEventListener('click', () => {
      const info = neighborhoodData[activeNeighborhoodKey];
      openEnquiryModal('viewing', info ? `${info.name} Neighborhood Tour` : '');
    });
  }

  // ================= FLOOR PLAN ZOOM LIGHTBOX & PRINT SPEC SHEET =================
  const floorplanModal = document.getElementById('floorplanModal');
  const closeFloorplanModalBtn = document.getElementById('closeFloorplanModal');
  const floorplanModalTitle = document.getElementById('floorplanModalTitle');
  const floorplanModalImg = document.getElementById('floorplanModalImg');
  const floorplanModalSpecs = document.getElementById('floorplanModalSpecs');
  const fpZoomInBtn = document.getElementById('fpZoomInBtn');
  const fpZoomOutBtn = document.getElementById('fpZoomOutBtn');
  const fpZoomResetBtn = document.getElementById('fpZoomResetBtn');
  const fpZoomReadout = document.getElementById('fpZoomReadout');
  const fpPrintBtn = document.getElementById('fpPrintBtn');
  let fpZoomLevel = 1;

  function applyFloorPlanZoom(nextZoom) {
    fpZoomLevel = Math.min(2.5, Math.max(1, Math.round(nextZoom * 100) / 100));
    if (floorplanModalImg) {
      floorplanModalImg.style.setProperty('--fp-zoom', String(fpZoomLevel));
    }
    if (fpZoomReadout) {
      fpZoomReadout.textContent = `${Math.round(fpZoomLevel * 100)}%`;
    }
    if (fpZoomOutBtn) fpZoomOutBtn.disabled = fpZoomLevel <= 1;
    if (fpZoomInBtn) fpZoomInBtn.disabled = fpZoomLevel >= 2.5;
  }

  function openFloorPlanModal(panel) {
    if (!floorplanModal || !panel) return;
    const title = panel.querySelector('.plan-infos h3')?.textContent.trim() || 'Floor Plan';
    const imgEl = panel.querySelector('.floorplan-image img');
    const detailItems = Array.from(panel.querySelectorAll('.plan-details li'));

    if (floorplanModalTitle) floorplanModalTitle.textContent = `${title} — Floor Plan`;
    if (floorplanModalImg && imgEl) {
      floorplanModalImg.src = imgEl.getAttribute('src') || '';
      floorplanModalImg.alt = imgEl.getAttribute('alt') || `${title} floor plan`;
    }
    if (floorplanModalSpecs) {
      floorplanModalSpecs.textContent = '';
      detailItems.forEach((item) => {
        const li = document.createElement('li');
        li.textContent = item.textContent.replace(/-{3,}/g, ': ').trim();
        floorplanModalSpecs.appendChild(li);
      });
    }

    applyFloorPlanZoom(1);
    if (typeof floorplanModal.showModal === 'function') floorplanModal.showModal();
    else floorplanModal.setAttribute('open', '');
  }

  function printFloorPlanSpec() {
    if (floorplanModal && floorplanModal.open) {
      floorplanModal.close();
    }
    document.body.classList.add('printing-floorplan');
    const cleanup = () => {
      document.body.classList.remove('printing-floorplan');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1200);
  }

  document.querySelectorAll('.floorplan-zoom-trigger, .plan-zoom-btn').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const panel = trigger.closest('.plan-panel');
      openFloorPlanModal(panel);
    });
  });

  document.querySelectorAll('.plan-print-btn').forEach((btn) => {
    btn.addEventListener('click', printFloorPlanSpec);
  });

  if (fpZoomInBtn) fpZoomInBtn.addEventListener('click', () => applyFloorPlanZoom(fpZoomLevel + 0.25));
  if (fpZoomOutBtn) fpZoomOutBtn.addEventListener('click', () => applyFloorPlanZoom(fpZoomLevel - 0.25));
  if (fpZoomResetBtn) fpZoomResetBtn.addEventListener('click', () => applyFloorPlanZoom(1));
  if (fpPrintBtn) fpPrintBtn.addEventListener('click', printFloorPlanSpec);

  if (closeFloorplanModalBtn && floorplanModal) {
    closeFloorplanModalBtn.addEventListener('click', () => {
      if (typeof floorplanModal.close === 'function') floorplanModal.close();
      else floorplanModal.removeAttribute('open');
    });
  }
  wireDialogBackdropFallback(floorplanModal);

  // ================= CLICKABLE BUILDING AMENITIES <dialog> =================
  const amenityModal = document.getElementById('amenityModal');
  const closeAmenityModalBtn = document.getElementById('closeAmenityModal');
  const amenityModalIcon = document.getElementById('amenityModalIcon');
  const amenityModalHours = document.getElementById('amenityModalHours');
  const amenityModalTitle = document.getElementById('amenityModalTitle');
  const amenityModalDesc = document.getElementById('amenityModalDesc');
  const amenityModalPerks = document.getElementById('amenityModalPerks');
  const amenityTourBtn = document.getElementById('amenityTourBtn');
  let activeAmenityTitle = '';

  const amenitiesData = {
    parking: {
      title: 'EV-Ready Parking',
      icon: 'fa-solid fa-car',
      hours: '24/7 Keyless Access',
      desc: 'Climate-shielded underground parking with dedicated Level-2 EV charging stalls, wide SUV spaces, and direct elevator access straight to your residential floor.',
      perks: ['Level-2 EV Chargers', 'License-Plate Entry', 'Bike Storage Vault', '24/7 Camera Coverage']
    },
    pool: {
      title: 'Swimming Pool',
      icon: 'fa-solid fa-swimming-pool',
      hours: '6:00 AM – 10:00 PM',
      desc: 'A sunlit 60-foot heated saltwater lap pool paired with private poolside cabanas, towel service, and heated limestone decks for year-round relaxation.',
      perks: ['Heated Saltwater Lap Pool', 'Complimentary Towel Service', 'Loungers & Cabanas', 'Dedicated Changing Suites']
    },
    security: {
      title: 'Private Security',
      icon: 'fa-solid fa-shield-halved',
      hours: '24/7 Concierge Desk',
      desc: 'Discreet around-the-clock door staff, encrypted mobile key access, smart visitor check-in, and refrigerated package lockers safeguard every arrival.',
      perks: ['24/7 Attended Lobby', 'Mobile Key Entry', 'Guest Pre-Registration', 'Cold Package Room']
    },
    medical: {
      title: 'Wellness & Medical',
      icon: 'fa-solid fa-stethoscope',
      hours: '7:00 AM – 8:00 PM',
      desc: 'On-site concierge wellness studio featuring recovery suites, infrared sauna, telehealth booths, and same-day coordination with partner neighborhood clinics.',
      perks: ['Infrared Sauna', 'Private Telehealth Pod', 'On-Call Clinic Partners', 'First-Aid Trained Staff']
    },
    library: {
      title: 'Resident Library',
      icon: 'fa-solid fa-book',
      hours: '6:00 AM – 11:00 PM',
      desc: 'Quiet double-height reading room stocked with architecture and design monographs, acoustic booths for remote calls, and complimentary artisan espresso.',
      perks: ['Fiber Wi-Fi & Power Desks', 'Acoustic Call Booths', 'Curated Design Collection', 'Espresso & Tea Bar']
    },
    suites: {
      title: 'Guest Suites',
      icon: 'fa-solid fa-bed',
      hours: 'Reserve Online',
      desc: 'Two boutique hotel-style guest suites available exclusively for visiting friends and family—complete with queen linens, ensuite baths, and kitchenette.',
      perks: ['Preferred Resident Rates', 'Hotel-Grade Housekeeping', 'Ensuite Rainfall Shower', 'Easy App Booking']
    },
    smart: {
      title: 'Smart Homes',
      icon: 'fa-solid fa-house-signal',
      hours: 'Built-In Standard',
      desc: 'Every residence ships pre-wired with zoned smart climate controls, motorized solar shades, leak detection sensors, and high-speed fiber internet ports.',
      perks: ['Zoned Smart Thermostat', 'Motorized Solar Shades', 'Keyless Front Entry', 'Multi-Gig Fiber Ready']
    },
    playland: {
      title: "Children's Play Area",
      icon: 'fa-solid fa-child-reaching',
      hours: '7:00 AM – 8:00 PM',
      desc: 'Thoughtfully designed indoor-outdoor playroom with natural timber structures, soft flooring, stroller parking, and adjacent parent lounge seating.',
      perks: ['Natural Timber Structures', 'Soft Impact Flooring', 'Adjacent Parent Lounge', 'Stroller Check Area']
    }
  };

  document.querySelectorAll('.amenities-card[data-amenity-id]').forEach((card) => {
    card.addEventListener('click', () => {
      const data = amenitiesData[card.dataset.amenityId];
      if (!data || !amenityModal) return;
      activeAmenityTitle = data.title;

      if (amenityModalIcon) {
        amenityModalIcon.textContent = '';
        const iconEl = document.createElement('i');
        iconEl.className = data.icon;
        iconEl.setAttribute('aria-hidden', 'true');
        amenityModalIcon.appendChild(iconEl);
      }
      if (amenityModalHours) amenityModalHours.textContent = data.hours;
      if (amenityModalTitle) amenityModalTitle.textContent = data.title;
      if (amenityModalDesc) amenityModalDesc.textContent = data.desc;
      if (amenityModalPerks) {
        amenityModalPerks.textContent = '';
        data.perks.forEach((perk) => {
          const li = document.createElement('li');
          li.textContent = perk;
          amenityModalPerks.appendChild(li);
        });
      }

      if (typeof amenityModal.showModal === 'function') amenityModal.showModal();
      else amenityModal.setAttribute('open', '');
    });
  });

  if (closeAmenityModalBtn && amenityModal) {
    closeAmenityModalBtn.addEventListener('click', () => {
      if (typeof amenityModal.close === 'function') amenityModal.close();
      else amenityModal.removeAttribute('open');
    });
  }

  if (amenityTourBtn && amenityModal) {
    amenityTourBtn.addEventListener('click', () => {
      if (typeof amenityModal.close === 'function') amenityModal.close();
      else amenityModal.removeAttribute('open');
      openEnquiryModal('viewing', `Building Tour — ${activeAmenityTitle}`);
    });
  }
  wireDialogBackdropFallback(amenityModal);

  // ================= EXCLUSIVE <details name="..."> FALLBACK =================
  if (!Object.hasOwn(HTMLDetailsElement.prototype, 'name')) {
    document.addEventListener(
      'toggle',
      (event) => {
        const details = event.target;
        if (
          !(details instanceof HTMLDetailsElement) ||
          !details.open ||
          !details.hasAttribute('name')
        ) {
          return;
        }
        const name = CSS.escape(details.getAttribute('name'));
        document.querySelectorAll(`details[name="${name}"]`).forEach((other) => {
          if (other !== details) other.open = false;
        });
      },
      { capture: true }
    );
  }

  // ================= ACCESSIBLE FLOOR PLAN TABS =================
  const planTabs = Array.from(document.querySelectorAll('.plan-tabs [role="tab"]'));
  const planPanels = Array.from(document.querySelectorAll('.plan-panels [role="tabpanel"]'));

  function selectPlanTab(selectedTab, { moveFocus = false } = {}) {
    planTabs.forEach((tab) => {
      const isSelected = tab === selectedTab;
      tab.setAttribute('aria-selected', String(isSelected));
      tab.setAttribute('tabindex', isSelected ? '0' : '-1');
      if (isSelected) {
        tab.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
        if (moveFocus) tab.focus();
      }
    });

    planPanels.forEach((panel) => {
      const isMatch = panel.getAttribute('aria-labelledby') === selectedTab.id;
      if (isMatch) {
        panel.hidden = false;
        panel.setAttribute('tabindex', '0');
      } else {
        panel.hidden = 'until-found';
        panel.removeAttribute('tabindex');
      }
    });
  }

  if (planTabs.length > 0 && planPanels.length > 0) {
    planTabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectPlanTab(tab));

      tab.addEventListener('keydown', (event) => {
        let nextIndex = null;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % planTabs.length;
        else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + planTabs.length) % planTabs.length;
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = planTabs.length - 1;

        if (nextIndex !== null) {
          event.preventDefault();
          selectPlanTab(planTabs[nextIndex], { moveFocus: true });
        }
      });
    });

    planPanels.forEach((panel) => {
      panel.addEventListener('beforematch', () => {
        const matchingTab = document.getElementById(panel.getAttribute('aria-labelledby'));
        if (matchingTab) selectPlanTab(matchingTab);
      });
    });
  }

  if (searchForm && searchFeedback && areaSelect && statusSelect && typeSelect) {
    const showFeedback = (message, showReset) => {
      searchFeedback.textContent = '';
      const span = document.createElement('span');
      span.textContent = message;
      searchFeedback.appendChild(span);

      if (showReset) {
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'search-reset-btn';
        resetBtn.textContent = 'Reset filters';
        resetBtn.addEventListener('click', () => {
          searchForm.reset();
          if (featuredSort) {
            featuredSort.value = 'featured';
            applyFeaturedSort('featured');
          }
          applyChipFilter('all');
          searchFeedback.hidden = true;
        });
        searchFeedback.appendChild(resetBtn);
      }

      searchFeedback.hidden = false;
    };

    searchForm.addEventListener('submit', (event) => {
      event.preventDefault();

      const area = areaSelect.value;
      const status = statusSelect.value;
      const type = typeSelect.value;

      activeChipFilter = 'all';
      filterChips.forEach((chip) => {
        chip.setAttribute('aria-pressed', String(chip.dataset.filter === 'all'));
      });
      if (featuredFilterStatus) featuredFilterStatus.hidden = true;

      const isUnfiltered = area === 'all' && status === 'all' && type === 'all';
      let matchCount = 0;

      allSlides.forEach((slide) => {
        const text = slide.textContent.toLowerCase();
        const tagEl = slide.querySelector('.tag');
        const tagClass = tagEl ? tagEl.className : '';

        const matchArea =
          area === 'all' ||
          text.includes(area.replace('-', ' '));
        const matchStatus =
          status === 'all' ||
          (status === 'rent' && tagClass.includes('rent')) ||
          (status === 'sale' && tagClass.includes('sale'));
        const matchType =
          type === 'all' ||
          text.includes(type);

        const matched = isUnfiltered || (matchArea && matchStatus && matchType);
        slide.hidden = !matched;
        slide.style.display = matched ? '' : 'none';
        if (matched) matchCount += 1;
      });

      if (featuredSwiper) {
        featuredSwiper.update();
        featuredSwiper.slideTo(0);
      }

      if (isUnfiltered) {
        showFeedback(`Showing all ${matchCount} featured properties below.`, false);
      } else if (matchCount > 0) {
        showFeedback(`Found ${matchCount} matching featured propert${matchCount === 1 ? 'y' : 'ies'}.`, true);
      } else {
        showFeedback('No featured listings matched every filter — try broadening your search.', true);
      }

      if (featuredSection && matchCount > 0) {
        const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        featuredSection.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
      }
    });
  }
});
