// Feature-detect native Popover API and conditionally load polyfill only when missing
if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js');
}

document.addEventListener('DOMContentLoaded', () => {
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
      const currentWidth = siteHeader.getBoundingClientRect().width;
      const isCurrentlyWide = siteHeader.classList.contains('is-wide');

      // While collapsed, only remeasure when the header grows to avoid thrashing
      if (!force && !isCurrentlyWide && currentWidth <= lastHeaderWidth) {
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
        siteMenu.querySelectorAll('a[aria-current="page"]').forEach((current) => {
          current.removeAttribute('aria-current');
        });
        link.setAttribute('aria-current', 'page');
      });
    });

    const navResizeObserver = new ResizeObserver(() => updateNavLayout(false));
    navResizeObserver.observe(siteHeader);
    navResizeObserver.observe(siteMenu);

    updateNavLayout(true);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => updateNavLayout(true));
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

  if (videoModal) {
    videoModal.addEventListener('close', resetVideoPlayer);

    // Fallback light-dismiss for browsers without <dialog closedby="any">
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutsideDialog = (e) => {
        const rect = videoModal.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };

      let pressedOutside = false;
      videoModal.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutsideDialog(e);
      });
      videoModal.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutsideDialog(e)) {
          videoModal.close();
        }
      });
    }
  }

  // ================= PROPERTY SEARCH FORM =================
  const searchForm = document.getElementById('property-search-form');
  const searchFeedback = document.getElementById('searchFeedback');
  const areaSelect = document.getElementById('search-area');
  const statusSelect = document.getElementById('search-status');
  const typeSelect = document.getElementById('search-type');
  const featuredSection = document.getElementById('property');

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

  // Wire search form filtering & jump to featured listings
  if (searchForm && searchFeedback && areaSelect && statusSelect && typeSelect) {
    const allSlides = Array.from(document.querySelectorAll('.featured-swiper .swiper-slide'));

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
          allSlides.forEach((slide) => {
            slide.hidden = false;
            slide.style.display = '';
          });
          if (featuredSwiper) featuredSwiper.update();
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
