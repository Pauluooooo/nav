document.addEventListener('DOMContentLoaded', function() {
  // Let the browser preserve navigation position where possible.
  if ('scrollRestoration' in history) {
      history.scrollRestoration = 'auto';
  }

  // ========== Scroll Helpers ==========
  const appScroll = document.getElementById('app-scroll');
  const scrollContainer = appScroll || window;

  function getCurrentScrollTop() {
    const appScrollTop = appScroll ? (appScroll.scrollTop || 0) : 0;
    const windowScrollTop = window.pageYOffset || document.documentElement.scrollTop || 0;
    return Math.max(appScrollTop, windowScrollTop);
  }

  function getMaxScrollTop() {
    if (appScroll) {
      const scrollHeight = Number(appScroll.scrollHeight || 0);
      const clientHeight = Number(appScroll.clientHeight || 0);
      return Math.max(0, scrollHeight - clientHeight);
    }

    const doc = document.documentElement;
    const body = document.body;
    const scrollHeight = Math.max(
      Number(doc?.scrollHeight || 0),
      Number(body?.scrollHeight || 0)
    );
    const clientHeight = Math.max(
      Number(doc?.clientHeight || 0),
      Number(window.innerHeight || 0)
    );
    return Math.max(0, scrollHeight - clientHeight);
  }

  function forceScrollTopNow() {
    if (appScroll) appScroll.scrollTop = 0;
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }

  function resetScrollToTop() {
    forceScrollTopNow();
    // Run extra passes to override late scroll restoration on mobile browsers.
    requestAnimationFrame(forceScrollTopNow);
    setTimeout(forceScrollTopNow, 120);
  }

  function smoothScrollTo(top) {
    const targetTop = Math.max(0, Number(top) || 0);
    if (appScroll) {
      appScroll.scrollTo({ top: targetTop, behavior: 'smooth' });
      return;
    }
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
  }

  function getElementScrollTop(element) {
    if (!element) return 0;
    const rect = element.getBoundingClientRect();
    if (appScroll) {
      const containerRect = appScroll.getBoundingClientRect();
      return rect.top - containerRect.top + appScroll.scrollTop;
    }
    return rect.top + window.scrollY;
  }

  function isEditableTarget(target) {
    if (!(target instanceof HTMLElement)) return false;
    return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
  }

  function setupViewportStability() {
    const bgContainer = document.getElementById('fixed-background');
    if (!bgContainer) return;

    const root = document.documentElement;
    let stableHeight = Math.max(window.innerHeight || 0, window.visualViewport?.height || 0);

    const applyStableHeight = (height) => {
      const nextHeight = Math.max(320, Math.round(height || window.innerHeight || 0));
      stableHeight = nextHeight;
      root.style.setProperty('--iori-stable-vh', `${nextHeight}px`);
    };

    const isKeyboardLikelyOpen = () => {
      const active = document.activeElement;
      if (!isEditableTarget(active)) return false;
      const vvHeight = window.visualViewport?.height;
      if (!vvHeight) return true;
      return stableHeight - vvHeight > 120;
    };

    const syncStableHeight = () => {
      const keyboardOpen = isKeyboardLikelyOpen();
      document.body.classList.toggle('keyboard-open', keyboardOpen);
      if (keyboardOpen) return;
      const vvHeight = window.visualViewport?.height;
      const currentHeight = Math.max(window.innerHeight || 0, vvHeight || 0);
      if (!currentHeight || Math.abs(currentHeight - stableHeight) < 8) return;
      applyStableHeight(currentHeight);
    };

    const updateKeyboardState = () => {
      const keyboardOpen = isKeyboardLikelyOpen();
      document.body.classList.toggle('keyboard-open', keyboardOpen);
      if (!keyboardOpen) {
        setTimeout(syncStableHeight, 160);
      }
    };

    applyStableHeight(stableHeight);
    window.addEventListener('resize', syncStableHeight, { passive: true });
    window.addEventListener('orientationchange', () => setTimeout(syncStableHeight, 200), { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncStableHeight, { passive: true });
    }
    document.addEventListener('focusin', updateKeyboardState, true);
    document.addEventListener('focusout', () => setTimeout(updateKeyboardState, 0), true);
  }

  setupViewportStability();

  // Wallpapers are purely decorative. Deferring them keeps a multi-megabyte remote image
  // from competing with the initial HTML, CSS, and visible bookmarks.
  function deferWallpaperLoad() {
    const wallpaper = document.querySelector('#fixed-background img[data-src]');
    const src = wallpaper?.dataset.src;
    if (!wallpaper || !src) return;

    const load = () => {
      wallpaper.src = src;
      wallpaper.removeAttribute('data-src');
    };

    const scheduleIdleLoad = () => {
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(load, { timeout: 1200 });
      } else {
        window.setTimeout(load, 300);
      }
    };

    // Decorative remote wallpapers must not compete with critical first-load assets.
    // Start the request only after the page's critical resources have completed.
    if (document.readyState === 'complete') {
      scheduleIdleLoad();
    } else {
      window.addEventListener('load', scheduleIdleLoad, { once: true });
    }
  }

  deferWallpaperLoad();
  
  function closeSidebarMenu() {
    // Unified layout no longer uses mobile sidebar navigation.
  }
  
  // Clean up initial server-side rendered cards animation
  const initialCards = document.querySelectorAll('.site-card.card-anim-enter');
  initialCards.forEach(card => {
      card.addEventListener('animationend', () => {
          card.classList.remove('card-anim-enter');
          // Clean up inline animation-delay style if present
          if (card.style.animationDelay) {
              card.style.removeProperty('animation-delay');
          }
      }, { once: true });
  });
  
  // ========== Copy Link ==========
  document.addEventListener('click', (event) => {
    const btn = event.target.closest('.copy-btn');
    if (!btn) return;

    event.preventDefault();
    event.stopPropagation();
    const url = btn.getAttribute('data-url');
    if (!url) return;

    navigator.clipboard.writeText(url).then(() => {
      showCopySuccess(btn);
    }).catch(() => {
      // Clipboard fallback.
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        showCopySuccess(btn);
      } catch (e) {
        alert('Copy failed. Please copy manually.');
      }
      document.body.removeChild(textarea);
    });
  });
  
  function showCopySuccess(btn) {
    const successMsg = btn.querySelector('.copy-success');
    successMsg.classList.remove('hidden');
    successMsg.classList.add('copy-success-animation');
    setTimeout(() => {
      successMsg.classList.add('hidden');
      successMsg.classList.remove('copy-success-animation');
    }, 2000);
  }
  
  // ========== Back To Top ==========
  const backToTop = document.getElementById('backToTop');

  function setBackToTopVisibility(visible) {
      if (!backToTop) return;
      backToTop.classList.toggle('back-to-top-visible', !!visible);
  }

  function setupBackToTopController() {
      if (!backToTop) return;
      backToTop.classList.remove('opacity-0', 'opacity-100', 'invisible', 'visible');
      backToTop.classList.add('back-to-top-visible');

      const TOP_EPSILON_PX = 2;
      const desktopMediaQuery = window.matchMedia('(min-width: 1024px)');
      let rafId = 0;

      const syncBackToTopState = () => {
          rafId = 0;
          const isDesktop = desktopMediaQuery.matches;
          const currentTop = getCurrentScrollTop();

          // Desktop has its own adaptation: always visible and clickable.
          backToTop.classList.toggle('desktop-mode', isDesktop);
          if (isDesktop) {
              backToTop.classList.remove('is-at-top');
              backToTop.setAttribute('aria-disabled', 'false');
              setBackToTopVisibility(true);
              return;
          }

          const isAtTop = currentTop <= TOP_EPSILON_PX;
          backToTop.classList.toggle('is-at-top', isAtTop);
          backToTop.setAttribute('aria-disabled', isAtTop ? 'true' : 'false');
          setBackToTopVisibility(true);
      };

      const requestSync = () => {
          if (rafId) return;
          rafId = requestAnimationFrame(syncBackToTopState);
      };

      const showOnDownwardIntent = () => {
          requestSync();
      };

      scrollContainer.addEventListener('scroll', requestSync, { passive: true });
      if (appScroll) {
          window.addEventListener('scroll', requestSync, { passive: true });
      }
      window.addEventListener('wheel', (event) => {
          if (event.deltaY > 0) showOnDownwardIntent();
      }, { passive: true });
      window.addEventListener('touchmove', showOnDownwardIntent, { passive: true });
      window.addEventListener('keydown', (event) => {
          if (['PageDown', 'ArrowDown', ' '].includes(event.key)) showOnDownwardIntent();
      }, { passive: true });
      window.addEventListener('resize', requestSync, { passive: true });
      if (typeof desktopMediaQuery.addEventListener === 'function') {
          desktopMediaQuery.addEventListener('change', requestSync);
      } else if (typeof desktopMediaQuery.addListener === 'function') {
          desktopMediaQuery.addListener(requestSync);
      }

      backToTop.addEventListener('click', (event) => {
          event.preventDefault();
          if (backToTop.getAttribute('aria-disabled') === 'true') return;
          smoothScrollTo(0);
      });

      requestSync();
  }

  setupBackToTopController();
  
  // ========== Modal Controls ==========
  const addSiteModal = document.getElementById('addSiteModal');
  const addSiteBtnSidebar = document.getElementById('addSiteBtnSidebar');
  const closeModalBtn = document.getElementById('closeModal');
  const cancelAddSite = document.getElementById('cancelAddSite');
  const addSiteForm = document.getElementById('addSiteForm');
  
  function openModal() {
    addSiteModal?.classList.remove('opacity-0', 'invisible');
    addSiteModal?.querySelector('.max-w-md')?.classList.remove('translate-y-8');
    document.body.style.overflow = 'hidden';
  }
  
  function closeModal() {
    addSiteModal?.classList.add('opacity-0', 'invisible');
    addSiteModal?.querySelector('.max-w-md')?.classList.add('translate-y-8');
    document.body.style.overflow = '';
  }
  
  async function fetchCategoriesForSelect() {
    const selectElement = document.getElementById('addSiteCatelog');
    if (!selectElement) return;

    try {
      const response = await fetch('/api/categories?pageSize=999');
      const data = await response.json();
      if (data.code === 200 && data.data) {
        selectElement.innerHTML = '<option value="" disabled selected>请选择一个分类</option>';
        data.data.forEach(category => {
          const option = document.createElement('option');
          option.value = category.id;
          option.textContent = category.catelog;
          selectElement.appendChild(option);
        });
      } else {
        selectElement.innerHTML = '<option value="" disabled>无法加载分类</option>';
      }
    } catch (error) {
      console.error('Failed to fetch categories:', error);
      selectElement.innerHTML = '<option value="" disabled>加载分类失败</option>';
    }
  }

  addSiteBtnSidebar?.addEventListener('click', (e) => {
    e.preventDefault();
    openModal();
    fetchCategoriesForSelect();
  });
  
  closeModalBtn?.addEventListener('click', closeModal);
  cancelAddSite?.addEventListener('click', closeModal);
  addSiteModal?.addEventListener('click', (e) => {
    if (e.target === addSiteModal) closeModal();
  });
  
  // ========== Form Submit ==========
  addSiteForm?.addEventListener('submit', function(e) {
    e.preventDefault();
    
    const data = {
      name: document.getElementById('addSiteName').value,
      url: document.getElementById('addSiteUrl').value,
      logo: document.getElementById('addSiteLogo').value,
      desc: document.getElementById('addSiteDesc').value,
      catelog_id: document.getElementById('addSiteCatelog').value
    };
    
    fetch('/api/config/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    .then(res => res.json())
    .then(data => {
      if (data.code === 201) {
        showToast('Submitted successfully. Pending admin review.');
        closeModal();
        addSiteForm.reset();
      } else {
        alert(data.message || '提交失败');
      }
    })
    .catch(err => {
      console.error('网络错误:', err);
      alert('Network error. Please try again later.');
    });
  });
  
  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'fixed top-4 right-4 bg-accent-500 text-white px-4 py-2 rounded shadow-lg z-50 transition-opacity duration-300';
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }
  
  // ========== Search ==========
  const searchInputs = document.querySelectorAll('.search-input-target');
  const sitesGrid = document.getElementById('sitesGrid');
  
  const allowedSearchEngines = new Set(['local', 'google', 'baidu', 'bing']);
  const configuredSearchEngine = String(window.IORI_LAYOUT_CONFIG?.searchEngine || 'local').toLowerCase();
  const currentSearchEngine = allowedSearchEngines.has(configuredSearchEngine) ? configuredSearchEngine : 'local';
  const configuredBookmarkSortMode = String(window.IORI_LAYOUT_CONFIG?.bookmarkSortMode || 'local').toLowerCase();
  const useServerBookmarkSortSync = configuredBookmarkSortMode === 'server';
  const groupSortSaveQueue = new Map();
  const migratedLocalSortKeys = new Set();
  window.currentSearchEngine = currentSearchEngine;

  const searchPlaceholderMap = {
      local: '搜索书签...',
      google: 'Google 搜索...',
      baidu: '百度搜索...',
      bing: 'Bing 搜索...'
  };
  let currentSearchKeyword = '';
  const searchPlaceholder = searchPlaceholderMap[currentSearchEngine] || searchPlaceholderMap.local;
  searchInputs.forEach((input) => {
      input.placeholder = searchPlaceholder;
  });

  // Mobile search-first UX: one state model for focus/search and one threshold for sticky mode.
  const mobileSearchMedia = window.matchMedia('(max-width: 768px)');
  const homeSearchBlock = document.querySelector('.home-search-block');
  const homeCategoryBlock = document.querySelector('.home-category-block');
  let mobileSearchRaf = 0;

  function syncMobileSearchSticky() {
      mobileSearchRaf = 0;
      const isSearchActive = document.body.classList.contains('mobile-search-active');
      const threshold = Math.max(180, (window.innerHeight || 0) * 0.32);
      const shouldStick = Boolean(
          mobileSearchMedia.matches &&
          homeSearchBlock &&
          !isSearchActive &&
          getCurrentScrollTop() > threshold
      );
      document.body.classList.toggle('mobile-search-sticky', shouldStick);
  }

  function requestMobileSearchStickySync() {
      if (mobileSearchRaf) return;
      mobileSearchRaf = requestAnimationFrame(syncMobileSearchSticky);
  }

  function syncMobileSearchActiveState() {
      const activeInput = document.activeElement?.classList?.contains('search-input-target');
      const shouldHideCategories = mobileSearchMedia.matches && (activeInput || Boolean(currentSearchKeyword));

      document.body.classList.toggle('mobile-search-active', shouldHideCategories);
      if (shouldHideCategories) {
          document.body.classList.remove('mobile-search-sticky');
      }

      if (homeCategoryBlock) {
          homeCategoryBlock.setAttribute('aria-hidden', shouldHideCategories ? 'true' : 'false');
      }

      if (!shouldHideCategories) {
          requestMobileSearchStickySync();
      }
  }

  scrollContainer.addEventListener('scroll', requestMobileSearchStickySync, { passive: true });
  if (appScroll) window.addEventListener('scroll', requestMobileSearchStickySync, { passive: true });
  window.addEventListener('resize', requestMobileSearchStickySync, { passive: true });

  if (typeof mobileSearchMedia.addEventListener === 'function') {
      mobileSearchMedia.addEventListener('change', () => {
          syncMobileSearchActiveState();
          requestMobileSearchStickySync();
      });
  }

  requestMobileSearchStickySync();

  function clearSearchInputsAfterSubmit() {
    currentSearchKeyword = '';
    searchInputs.forEach((input) => {
      input.value = '';
    });

    const activeSearchInput = document.activeElement;
    if (activeSearchInput?.classList?.contains('search-input-target')) {
      activeSearchInput.blur();
    }

    const visibleCount = filterVisibleCards('');
    updateNavigationState(null);
    updateHeading('', null, visibleCount);

    if (window.searchAutocomplete && typeof window.searchAutocomplete.hideSuggestions === 'function') {
      window.searchAutocomplete.hideSuggestions();
    }

    document.body.classList.remove('mobile-search-active', 'mobile-search-sticky');
    syncMobileSearchActiveState();
  }
  window.clearSearchInputsAfterSubmit = clearSearchInputsAfterSubmit;

  // On mobile, tapping the page background while a query is present exits
  // search mode completely instead of forcing the user to erase the query.
  document.addEventListener('pointerdown', (event) => {
    if (!mobileSearchMedia.matches || !currentSearchKeyword) return;
    if (!document.body.classList.contains('mobile-search-active')) return;

    const target = event.target instanceof Element ? event.target : null;
    if (!target || homeSearchBlock?.contains(target)) return;
    if (target.closest('.suggestion-dropdown, a, button, input, textarea, select, [role="button"]')) return;

    clearSearchInputsAfterSubmit();
    smoothScrollTo(0);
  }, { passive: true });
  
  searchInputs.forEach(input => {
    // Search Input Handler (always filters local cards)
    input.addEventListener('input', function() {
        currentSearchKeyword = this.value.trim();
        // Sync other inputs
        searchInputs.forEach(otherInput => {
            if (otherInput !== this) {
                otherInput.value = this.value;
            }
        });

        const visibleCount = filterVisibleCards(currentSearchKeyword);
        updateHeading(currentSearchKeyword, undefined, visibleCount);
        syncMobileSearchActiveState();
    });

    input.addEventListener('focus', syncMobileSearchActiveState);
    input.addEventListener('blur', () => {
        window.setTimeout(syncMobileSearchActiveState, 140);
    });

    // External Search Enter Handler
    input.addEventListener('keydown', function(e) {
        if (e.defaultPrevented) return;
        if (e.key === 'Enter' && currentSearchEngine !== 'local') {
            e.preventDefault();
            const query = this.value.trim();
            if (query) {
                let url = '';
                switch (currentSearchEngine) {
                    case 'google': url = `https://www.google.com/search?q=${encodeURIComponent(query)}`; break;
                    case 'baidu': url = `https://www.baidu.com/s?wd=${encodeURIComponent(query)}`; break;
                    case 'bing': url = `https://www.bing.com/search?q=${encodeURIComponent(query)}`; break;
                }
                if (url) {
                    window.open(url, '_blank');
                    clearSearchInputsAfterSubmit();
                }
            }
        }
    });
  });
  
  function updateGroupVisibility() {
    const groups = sitesGrid?.querySelectorAll('.bookmark-group');
    groups?.forEach(group => {
      const visibleCards = group.querySelectorAll('.site-card:not(.hidden)').length;
      group.classList.toggle('hidden', visibleCards === 0);
    });
  }

  function filterVisibleCards(keyword) {
    const normalized = String(keyword || '').toLowerCase().trim();
    const cards = sitesGrid?.querySelectorAll('.site-card');

    cards?.forEach(card => {
      const name = (card.dataset.name || '').toLowerCase();
      const url = (card.dataset.url || '').toLowerCase();
      const catalog = (card.dataset.catalog || '').toLowerCase();
      const desc = (card.dataset.desc || '').toLowerCase();
      const matched = !normalized || name.includes(normalized) || url.includes(normalized) || catalog.includes(normalized) || desc.includes(normalized);
      card.classList.toggle('hidden', !matched);
    });

    updateGroupVisibility();

    // Search temporarily reveals matching groups; clearing it collapses all mobile groups again.
    const groups = sitesGrid?.querySelectorAll('.bookmark-group') || [];
    groups.forEach((group) => {
      const keepFavoritesOpen = group.dataset.favoritesGroup === 'true';
      applyGroupCollapsed(group, normalized ? false : !keepFavoritesOpen);
    });

    return sitesGrid?.querySelectorAll('.site-card:not(.hidden)').length || 0;
  }

  function updateHeading(keyword, activeCatalog, count) {
    const heading = document.querySelector('[data-role="list-heading"]');
    if (!heading) return;
    
    const visibleCount = (count !== undefined) ? count : (sitesGrid?.querySelectorAll('.site-card:not(.hidden)').length || 0);
    const isMobile = window.innerWidth < 440;
    
    // Explicitly handle navigation state
    if (activeCatalog !== undefined) {
        if (activeCatalog) {
            heading.dataset.active = activeCatalog;
        } else {
            // Null or empty string means "All Categories"
            delete heading.dataset.active;
        }
    }
    
    if (keyword) {
      heading.textContent = isMobile
        ? `${visibleCount} results`
        : `Search results · ${visibleCount} bookmarks`;
    } else {
      const currentActive = heading.dataset.active;
      if (isMobile) {
        heading.textContent = `${visibleCount} bookmarks`;
      } else if (currentActive) {
        heading.textContent = `${currentActive} · ${visibleCount} bookmarks`;
      } else {
        heading.textContent = `All bookmarks · ${visibleCount} bookmarks`;
      }
    }
  }

  // Ensure heading text is initialized with the current viewport state.
  updateHeading();
  groupRenderedCards();
  initializeFavorites();

  // URL-based category navigation is initialized after all helper functions are defined.

  function findCategoryGroupSection(catalogId, catalogName = '') {
      if (!sitesGrid) return null;
      if (catalogId) {
          const escapedId = (window.CSS && typeof window.CSS.escape === 'function')
              ? window.CSS.escape(String(catalogId))
              : String(catalogId).replace(/"/g, '\\"');
          const byId = sitesGrid.querySelector(`.bookmark-group[data-catalog-id="${escapedId}"]`);
          if (byId) return byId;
      }

      const normalizedName = String(catalogName || '').trim();
      if (normalizedName) {
          const groups = sitesGrid.querySelectorAll('.bookmark-group[data-catalog-name]');
          for (const group of groups) {
              if (String(group.dataset.catalogName || '').trim() === normalizedName) {
                  return group;
              }
          }
      }
      return null;
  }

  function locateCategoryGroup(catalogId, catalogName = '') {
      const targetSection = findCategoryGroupSection(catalogId, catalogName);
      if (!targetSection) return null;

      // Category chips are jump controls: keep other mobile groups collapsed
      // and reveal only the target group.
      collapseAllMobileGroups(targetSection);
      applyGroupCollapsed(targetSection, false);

      const offset = window.innerWidth <= 768 ? 12 : 24;
      const targetTop = getElementScrollTop(targetSection) - offset;
      smoothScrollTo(targetTop);

      document.querySelectorAll('.bookmark-group.group-locate-active').forEach(group => {
          group.classList.remove('group-locate-active');
      });
      targetSection.classList.add('group-locate-active');
      if (targetSection.__locateTimer) {
          clearTimeout(targetSection.__locateTimer);
      }
      targetSection.__locateTimer = setTimeout(() => {
          targetSection.classList.remove('group-locate-active');
      }, 1400);

      return targetSection;
  }

  function ensureAllSitesRenderedForGroupedView() {
      if (!Array.isArray(window.IORI_SITES) || !sitesGrid) return 0;
      const allSites = window.IORI_SITES;
      const renderedCount = sitesGrid.querySelectorAll('.site-card').length;
      const isGrouped = sitesGrid.classList.contains('sites-grid-grouped');

      if (!isGrouped) {
          // Reuse server-rendered cards when possible to avoid full DOM rebuild on first load.
          if (renderedCount === allSites.length && renderedCount > 0) {
              groupRenderedCards();
              if (currentSearchKeyword) {
                  filterVisibleCards(currentSearchKeyword);
              }
          } else {
              renderSites(allSites);
          }
      } else if (renderedCount !== allSites.length) {
          // Keep UI in sync when runtime data differs from DOM.
          renderSites(allSites);
      }

      return sitesGrid.querySelectorAll('.site-card:not(.hidden)').length;
  }

  // ========== Favorites ==========
  const favoritesStorageKey = 'iori_favorites_v1';
  function getFavoritesConfig() {
      const config = window.IORI_LAYOUT_CONFIG || {};
      return {
          enabled: config.favoritesEnabled !== false,
          category: String(config.favoritesCategory || '常用网站').trim() || '常用网站'
      };
  }

  function loadFavoriteIds() {
      try {
          const raw = localStorage.getItem(favoritesStorageKey);
          const parsed = raw ? JSON.parse(raw) : [];
          return new Set(Array.isArray(parsed) ? parsed.map(id => String(id)) : []);
      } catch (_error) {
          return new Set();
      }
  }

  function saveFavoriteIds(ids) {
      localStorage.setItem(favoritesStorageKey, JSON.stringify(Array.from(ids)));
  }

  function isFavoriteId(id) {
      return loadFavoriteIds().has(String(id || ''));
  }

  function syncFavoriteButtons(id, favorite) {
      document.querySelectorAll('.favorite-toggle').forEach((button) => {
          if (String(button.dataset.siteId || '') !== String(id || '')) return;
          button.classList.toggle('is-favorite', favorite);
          button.setAttribute('aria-pressed', favorite ? 'true' : 'false');
          button.setAttribute('title', favorite ? '取消收藏' : '收藏');
          button.setAttribute('aria-label', favorite ? '取消收藏' : '收藏');
      });
  }

  function refreshFavoriteGroups() {
      if (!sitesGrid || !getFavoritesConfig().enabled) return;
      const favorites = loadFavoriteIds();
      const favoriteGroup = sitesGrid.querySelector('.bookmark-group[data-favorites-group="true"]');
      if (!favoriteGroup) return;

      const sourceCards = Array.from(
          sitesGrid.querySelectorAll('.bookmark-group:not([data-favorites-group="true"]) .site-card:not([data-favorite-copy="true"])')
      );
      const groupGrid = favoriteGroup.querySelector('.group-sites-grid');
      if (!groupGrid) return;

      sourceCards.forEach((sourceCard) => {
          const id = String(sourceCard.dataset.id || '');
          if (!id) return;
          const copy = groupGrid.querySelector(`.site-card[data-id="${CSS.escape(id)}"]`);
          if (favorites.has(id)) {
              if (!copy) {
                  const clone = sourceCard.cloneNode(true);
                  clone.dataset.favoriteCopy = 'true';
                  clone.draggable = false;
                  clone.querySelectorAll('.favorite-toggle').forEach(button => {
                      delete button.dataset.bound;
                  });
                  groupGrid.appendChild(clone);
                  attachFavoriteToggle(clone);
              }
          } else if (copy) {
              copy.remove();
          }
      });

      const count = groupGrid.querySelectorAll('.site-card').length;
      favoriteGroup.querySelector('.bookmark-group-count').textContent = String(count);
      // The configured "常用网站" category is the visible favorites section.
      // Never hide it just because the local favorites mirror is empty.
      favoriteGroup.classList.remove('hidden');
      applyGroupCollapsed(favoriteGroup, false);
  }

  function attachFavoriteToggle(card) {
      const button = card.querySelector('.favorite-toggle');
      if (!button || button.dataset.bound === 'true') return;
      button.dataset.bound = 'true';
      button.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();

          const id = String(button.dataset.siteId || card.dataset.id || '');
          if (!id) return;

          const favorites = loadFavoriteIds();
          const nextFavorite = !favorites.has(id);
          if (nextFavorite) favorites.add(id);
          else favorites.delete(id);
          saveFavoriteIds(favorites);

          syncFavoriteButtons(id, nextFavorite);
          refreshFavoriteGroups();
      });
  }

  function attachFavoriteToggles(root = document) {
      root.querySelectorAll('.favorite-toggle').forEach((button) => {
          const card = button.closest('.site-card');
          if (card) attachFavoriteToggle(card);
      });
  }

  function ensureFavoritesGroup() {
      const config = getFavoritesConfig();
      if (!config.enabled || !sitesGrid) return null;

      let group = sitesGrid.querySelector('.bookmark-group[data-favorites-group="true"]');
      if (group) return group;

      group = document.createElement('section');
      group.className = 'bookmark-group favorites-group';
      group.dataset.favoritesGroup = 'true';
      group.dataset.catalogName = config.category;
      group.innerHTML = `
        <div class="bookmark-group-header">
          <div class="bookmark-group-title">
            <svg xmlns="http://www.w3.org/2000/svg" class="bookmark-group-icon" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true">
              <path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
            </svg>
            <span class="bookmark-group-name">${escapeHTML(config.category)}</span>
            <span class="bookmark-group-count">0</span>
          </div>
          <div class="bookmark-group-actions">
            <span class="bookmark-group-sort-hint">我的收藏</span>
            <button type="button" class="bookmark-group-collapse-toggle" aria-expanded="true" aria-label="展开或折叠收藏" title="折叠收藏">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                <path d="m6 9 6 6 6-6"/>
              </svg>
            </button>
          </div>
        </div>
        <div class="${getGroupGridClass((window.IORI_LAYOUT_CONFIG || {}).gridCols || "4")} group-sites-grid"></div>
      `;

      const toggle = group.querySelector('.bookmark-group-collapse-toggle');
      toggle?.addEventListener('click', (event) => {
          event.stopPropagation();
          toggleGroupCollapsed(group);
      });
      group.querySelector('.bookmark-group-header')?.addEventListener('click', (event) => {
          if (!isMobileCompactLayout()) return;
          if (event.target.closest('.bookmark-group-collapse-toggle')) return;
          toggleGroupCollapsed(group);
      });

      sitesGrid.prepend(group);
      return group;
  }

  // Inject the favorite control into every bookmark card.
  function ensureFavoriteControl(card) {
      if (!getFavoritesConfig().enabled || card.querySelector('.favorite-toggle')) return;
      const id = String(card.dataset.id || '');
      if (!id) return;

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'favorite-toggle';
      button.dataset.siteId = id;
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24 7.82 14.97 6.18 21 12 17.27z"/></svg>';
      button.classList.toggle('is-favorite', isFavoriteId(id));
      button.setAttribute('aria-pressed', isFavoriteId(id) ? 'true' : 'false');
      button.setAttribute('title', isFavoriteId(id) ? '取消收藏' : '收藏');
      button.setAttribute('aria-label', isFavoriteId(id) ? '取消收藏' : '收藏');
      card.appendChild(button);
      attachFavoriteToggle(card);
  }

  function initializeFavorites() {
      if (!getFavoritesConfig().enabled || !sitesGrid) return;

      const config = getFavoritesConfig();
      let group = sitesGrid.querySelector('.bookmark-group[data-favorites-group="true"]');
      if (!group) {
          group = Array.from(sitesGrid.querySelectorAll('.bookmark-group')).find(
              candidate => String(candidate.dataset.catalogName || '').trim() === config.category
          );
          if (group) {
              group.classList.add('favorites-group');
              group.dataset.favoritesGroup = 'true';
          }
      }
      if (!group) {
          group = ensureFavoritesGroup();
      }
      if (!group) return;

      // Treat existing bookmarks under the configured "常用网站" category as
      // initial favorites, without requiring a migration step.
      const favorites = loadFavoriteIds();
      document.querySelectorAll('.site-card:not([data-favorite-copy="true"])').forEach((card) => {
          if (String(card.dataset.catalog || '').trim() === config.category) {
              favorites.add(String(card.dataset.id || ''));
          }
          ensureFavoriteControl(card);
      });
      saveFavoriteIds(favorites);
      refreshFavoriteGroups();
      applyGroupCollapsed(group, false);
  }

  // ========== Client-side Category Navigation ==========
  // Category chips are transient jump/open controls. They do not persist in the URL.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('#horizontalCategoryNav a[href]');
    if (!link) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    let parsedHref;
    try {
      parsedHref = new URL(link.getAttribute('href'), window.location.href);
    } catch (_error) {
      return;
    }

    if (parsedHref.origin !== window.location.origin || parsedHref.pathname !== window.location.pathname) return;
    if (parsedHref.searchParams.get('catalog') === null) return;

    e.preventDefault();

    const catalogId = String(link.getAttribute('data-id') || '').trim();
    const rawCatalogName = String(parsedHref.searchParams.get('catalog') || '').trim();
    const catalogName = catalogId
      ? String(link.getAttribute('title') || rawCatalogName || link.textContent || '').trim()
      : '';

    if (typeof closeSidebarMenu === 'function') closeSidebarMenu();

    const visibleCount = ensureAllSitesRenderedForGroupedView();
    updateNavigationState(null);

    if (!catalogId) {
      collapseAllMobileGroups();
      updateHeading(currentSearchKeyword, null, visibleCount);
      const listTop = Math.max(0, getElementScrollTop(sitesGrid) - (window.innerWidth <= 768 ? 8 : 20));
      smoothScrollTo(listTop);
      return;
    }

    const targetSection = locateCategoryGroup(catalogId, catalogName);
    const groupVisibleCount = targetSection
      ? targetSection.querySelectorAll('.site-card:not(.hidden)').length
      : visibleCount;
    updateHeading(currentSearchKeyword, catalogName, groupVisibleCount);
  });

  function setCookie(name, value, days) {
      let expires = "";
      if (days) {
          const date = new Date();
          date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
          expires = "; expires=" + date.toUTCString();
      }
      document.cookie = name + "=" + (value || "")  + expires + "; path=/; SameSite=Lax";
  }

  function getCategoryOrderMap() {
      const orderMap = new Map();
      let order = 0;
      document.querySelectorAll('#horizontalCategoryNav a[data-id]').forEach(link => {
          const id = String(link.getAttribute('data-id') || '').trim();
          if (!id || orderMap.has(id)) return;
          orderMap.set(id, order++);
      });
      return orderMap;
  }

  function findCatalogIdByName(name) {
      const normalizedName = String(name || '').trim();
      if (!normalizedName) return '';
      const links = document.querySelectorAll('#horizontalCategoryNav a[data-id]');
      for (const link of links) {
          const titleName = String(link.getAttribute('title') || '').trim();
          const text = String(link.textContent || '').replace(/\s+/g, ' ').trim();
          const plainText = text.replace(/^[·\s]+/, '').trim();
          if (titleName === normalizedName || text === normalizedName || plainText === normalizedName) {
              return String(link.getAttribute('data-id') || '');
          }
      }
      return '';
  }

  function getGroupStorageKey(groupName, catalogId = '') {
      const normalizedCatalogId = String(catalogId || '').trim();
      const resolvedCatalogId = normalizedCatalogId || findCatalogIdByName(groupName);
      const key = resolvedCatalogId || String(groupName || '').toLowerCase();
      return `iori_group_sort_${encodeURIComponent(key)}`;
  }

  function loadGroupSortOrder(groupName, catalogId = '') {
      const raw = localStorage.getItem(getGroupStorageKey(groupName, catalogId));
      if (!raw) return [];
      try {
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? parsed.map(id => String(id)) : [];
      } catch (_error) {
          return [];
      }
  }

  function sortCardsByOrderList(cards, orderList) {
      if (!orderList.length) return cards;
      const orderIndex = new Map(orderList.map((id, index) => [String(id), index]));
      return [...cards].sort((a, b) => {
          const aId = String(a.getAttribute('data-id') || '');
          const bId = String(b.getAttribute('data-id') || '');
          const aRank = orderIndex.has(aId) ? orderIndex.get(aId) : Number.MAX_SAFE_INTEGER;
          const bRank = orderIndex.has(bId) ? orderIndex.get(bId) : Number.MAX_SAFE_INTEGER;
          if (aRank !== bRank) return aRank - bRank;
          return 0;
      });
  }

  function applyGroupSortOrder(groupName, cards, catalogId = '') {
      if (useServerBookmarkSortSync) {
          const localOrder = loadGroupSortOrder(groupName, catalogId);
          if (!localOrder.length) return cards;

          const normalizedCatalogId = String(catalogId || '').trim();
          if (!normalizedCatalogId) {
              return sortCardsByOrderList(cards, localOrder);
          }

          const storageKey = getGroupStorageKey(groupName, normalizedCatalogId);
          if (migratedLocalSortKeys.has(storageKey)) {
              return cards;
          }
          migratedLocalSortKeys.add(storageKey);

          const orderedCards = sortCardsByOrderList(cards, localOrder);
          const ids = orderedCards
              .map((card) => String(card.getAttribute('data-id') || '').trim())
              .filter(Boolean);

          enqueueGroupSortSave(groupName, normalizedCatalogId, async () => {
              const synced = await syncGroupSortOrderToServer(normalizedCatalogId, ids);
              if (synced) {
                  localStorage.removeItem(storageKey);
                  return;
              }
              showToast('Sort sync failed. Please sign in to admin and retry.');
          });

          return orderedCards;
      }
      const orderList = loadGroupSortOrder(groupName, catalogId);
      if (!orderList.length) return cards;
      return sortCardsByOrderList(cards, orderList);
  }

  function collectGroupCardIds(groupGrid) {
      return Array.from(groupGrid.querySelectorAll('.site-card'))
          .map(card => String(card.getAttribute('data-id') || '').trim())
          .filter(Boolean);
  }

  function enqueueGroupSortSave(groupName, catalogId, task) {
      const queueKey = getGroupStorageKey(groupName, catalogId);
      const prev = groupSortSaveQueue.get(queueKey) || Promise.resolve();
      const next = prev
          .catch(() => {})
          .then(task)
          .catch((error) => {
              console.error('Failed to save group sort order:', error);
          });
      groupSortSaveQueue.set(queueKey, next);
      return next;
  }

  async function syncGroupSortOrderToServer(catalogId, ids) {
      const normalizedCatalogId = String(catalogId || '').trim();
      if (!normalizedCatalogId || !ids.length) return false;
      try {
          const res = await fetch('/api/bookmark-order', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify({
                  catalogId: normalizedCatalogId,
                  ids
              })
          });
          if (!res.ok) return false;
          const data = await res.json().catch(() => null);
          return Number(data?.code) === 200;
      } catch (error) {
          console.error('Failed to sync bookmark sort order:', error);
          return false;
      }
  }

  function saveGroupSortOrder(groupName, groupGrid, catalogId = '') {
      if (!groupGrid) return;
      const ids = collectGroupCardIds(groupGrid);
      if (!ids.length) return;
      const normalizedCatalogId = String(catalogId || '').trim();

      if (!useServerBookmarkSortSync || !normalizedCatalogId) {
          localStorage.setItem(getGroupStorageKey(groupName, normalizedCatalogId), JSON.stringify(ids));
          return;
      }

      enqueueGroupSortSave(groupName, normalizedCatalogId, async () => {
          const synced = await syncGroupSortOrderToServer(normalizedCatalogId, ids);
          if (synced) {
              localStorage.removeItem(getGroupStorageKey(groupName, normalizedCatalogId));
              return;
          }
          showToast('Sort sync failed. Please sign in to admin and retry.');
      });
  }

  function getGroupGridClass(gridCols) {
      const value = String(gridCols || '4');
      if (value === '5') return 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-6 justify-items-center';
      if (value === '6') return 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 min-[1200px]:grid-cols-6 gap-3 sm:gap-6 justify-items-center';
      if (value === '7') return 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7 gap-3 sm:gap-6 justify-items-center';
      return 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6 justify-items-center';
  }

  function setupGroupSorting(groupGrid, groupName, catalogId = '') {
      let draggedItem = null;

      groupGrid.addEventListener('dragstart', (event) => {
          const card = event.target.closest('.site-card');
          if (!card || card.parentElement !== groupGrid) return;
          draggedItem = card;
          draggedItem.classList.add('dragging');
          document.body.classList.add('drag-sorting');
          if (event.dataTransfer) {
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', draggedItem.getAttribute('data-id') || '');
          }
      });

      groupGrid.addEventListener('dragover', (event) => {
          if (!draggedItem) return;
          event.preventDefault();
          const target = event.target.closest('.site-card');
          if (!target || target === draggedItem || target.parentElement !== groupGrid) return;
          const rect = target.getBoundingClientRect();
          const placeAfter = event.clientY > rect.top + rect.height / 2;
          if (placeAfter) target.after(draggedItem);
          else target.before(draggedItem);
      });

      groupGrid.addEventListener('dragend', () => {
          if (!draggedItem) return;
          draggedItem.classList.remove('dragging');
          draggedItem = null;
          document.body.classList.remove('drag-sorting');
          saveGroupSortOrder(groupName, groupGrid, catalogId);
      });

      // Touch sorting (mobile)
      const HOLD_DELAY = 220;
      const CANCEL_DISTANCE = 10;
      let holdTimer = null;
      let dragCard = null;
      let dragGhost = null;
      let startX = 0;
      let startY = 0;
      let offsetX = 0;
      let offsetY = 0;
      let suppressClick = false;

      const clearHoldTimer = () => {
          if (!holdTimer) return;
          clearTimeout(holdTimer);
          holdTimer = null;
      };

      const moveGhost = (x, y) => {
          if (!dragGhost) return;
          dragGhost.style.left = `${x - offsetX}px`;
          dragGhost.style.top = `${y - offsetY}px`;
      };

      const finishTouchDrag = () => {
          if (!dragCard) return;
          dragCard.style.visibility = '';
          dragCard.classList.remove('touch-sort-origin');
          dragCard = null;
          if (dragGhost) {
              dragGhost.remove();
              dragGhost = null;
          }
          document.body.classList.remove('drag-sorting');
          saveGroupSortOrder(groupName, groupGrid, catalogId);
      };

      groupGrid.addEventListener('touchstart', (event) => {
          if (event.touches.length !== 1) return;
          const card = event.target.closest('.site-card');
          if (!card || card.parentElement !== groupGrid) return;
          const touch = event.touches[0];
          startX = touch.clientX;
          startY = touch.clientY;
          clearHoldTimer();
          holdTimer = setTimeout(() => {
              dragCard = card;
              suppressClick = true;
              const rect = card.getBoundingClientRect();
              offsetX = touch.clientX - rect.left;
              offsetY = touch.clientY - rect.top;
              dragGhost = card.cloneNode(true);
              dragGhost.classList.add('touch-drag-ghost');
              dragGhost.style.width = `${rect.width}px`;
              dragGhost.style.height = `${rect.height}px`;
              moveGhost(touch.clientX, touch.clientY);
              document.body.appendChild(dragGhost);
              card.style.visibility = 'hidden';
              card.classList.add('touch-sort-origin');
              document.body.classList.add('drag-sorting');
          }, HOLD_DELAY);
      }, { passive: true });

      groupGrid.addEventListener('touchmove', (event) => {
          const touch = event.touches[0];
          if (!touch) return;

          if (!dragCard) {
              if (holdTimer) {
                  const movedX = Math.abs(touch.clientX - startX);
                  const movedY = Math.abs(touch.clientY - startY);
                  if (movedX > CANCEL_DISTANCE || movedY > CANCEL_DISTANCE) clearHoldTimer();
              }
              return;
          }

          event.preventDefault();
          moveGhost(touch.clientX, touch.clientY);
          const target = document.elementFromPoint(touch.clientX, touch.clientY)?.closest('.site-card');
          if (!target || target === dragCard || target.parentElement !== groupGrid) return;
          const rect = target.getBoundingClientRect();
          const placeAfter = touch.clientY > rect.top + rect.height / 2;
          if (placeAfter) target.after(dragCard);
          else target.before(dragCard);
      }, { passive: false });

      groupGrid.addEventListener('touchend', () => {
          clearHoldTimer();
          finishTouchDrag();
      }, { passive: true });

      groupGrid.addEventListener('touchcancel', () => {
          clearHoldTimer();
          finishTouchDrag();
      }, { passive: true });

      groupGrid.addEventListener('click', (event) => {
          if (!suppressClick) return;
          event.preventDefault();
          event.stopPropagation();
          suppressClick = false;
      }, true);
  }

  function isMobileCompactLayout() {
      return window.matchMedia('(max-width: 768px)').matches;
  }

  function getPreferredGroupCollapsed(section) {
      return Boolean(section && isMobileCompactLayout());
  }

  function applyGroupCollapsed(section, collapsed) {
      if (!section) return;
      const shouldCollapse = isMobileCompactLayout() && Boolean(collapsed);
      const grid = section.querySelector('.group-sites-grid');
      const toggle = section.querySelector('.bookmark-group-collapse-toggle');
      section.classList.toggle('is-collapsed', shouldCollapse);
      if (grid) grid.hidden = shouldCollapse;
      if (toggle) {
          toggle.setAttribute('aria-expanded', shouldCollapse ? 'false' : 'true');
          toggle.setAttribute('title', shouldCollapse ? '展开分类' : '折叠分类');
      }
  }

  function collapseAllMobileGroups(exceptSection = null) {
      if (!isMobileCompactLayout()) return;
      document.querySelectorAll('.bookmark-group').forEach((group) => {
          applyGroupCollapsed(group, group !== exceptSection);
      });
  }

  function toggleGroupCollapsed(section) {
      if (!section || !isMobileCompactLayout()) return;
      applyGroupCollapsed(section, !section.classList.contains('is-collapsed'));
  }

  function groupRenderedCards() {
      if (!sitesGrid) return;
      const cards = Array.from(sitesGrid.querySelectorAll(':scope > .site-card'));
      if (!cards.length) {
          updateGroupVisibility();
          return;
      }
      const config = window.IORI_LAYOUT_CONFIG || {};
      const groupedGridClass = getGroupGridClass(config.gridCols);
      const removableGridTokens = [
          'grid',
          'grid-cols-1',
          'grid-cols-2',
          'sm:grid-cols-2',
          'md:grid-cols-3',
          'lg:grid-cols-3',
          'lg:grid-cols-4',
          'lg:grid-cols-5',
          'xl:grid-cols-4',
          'xl:grid-cols-7',
          'min-[1200px]:grid-cols-6',
          'gap-3',
          'gap-4',
          'sm:gap-6',
          'justify-items-center',
          'sites-grid-grouped'
      ];

      const fallbackFlatLayout = () => {
          sitesGrid.classList.remove(...removableGridTokens);
          groupedGridClass.split(' ').filter(Boolean).forEach(token => sitesGrid.classList.add(token));
          sitesGrid.innerHTML = '';
          cards.forEach(card => {
              card.classList.remove('hidden', 'dragging', 'touch-sort-origin');
              card.draggable = false;
              sitesGrid.appendChild(card);
          });
      };

      try {

      sitesGrid.classList.remove(...removableGridTokens);
      sitesGrid.classList.add('sites-grid-grouped');
      sitesGrid.innerHTML = '';

      const grouped = new Map();
      cards.forEach(card => {
          const groupName = String(card.dataset.catalog || '').trim() || 'Uncategorized';
          if (!grouped.has(groupName)) grouped.set(groupName, []);
          grouped.get(groupName).push(card);
      });

      const categoryOrderMap = getCategoryOrderMap();
      const sortedGroups = Array.from(grouped.entries()).sort((a, b) => {
          const aId = findCatalogIdByName(a[0]);
          const bId = findCatalogIdByName(b[0]);
          const aOrder = aId && categoryOrderMap.has(aId) ? categoryOrderMap.get(aId) : Number.MAX_SAFE_INTEGER;
          const bOrder = bId && categoryOrderMap.has(bId) ? categoryOrderMap.get(bId) : Number.MAX_SAFE_INTEGER;
          if (aOrder !== bOrder) return aOrder - bOrder;
          return String(a[0]).localeCompare(String(b[0]), 'zh-Hans-CN');
      });

      sortedGroups.forEach(([groupName, groupCards], groupIndex) => {
          const catalogId = findCatalogIdByName(groupName);
          const orderedCards = applyGroupSortOrder(groupName, groupCards, catalogId);
          const section = document.createElement('section');
          section.className = 'bookmark-group';
          const favoritesConfig = getFavoritesConfig();
          if (favoritesConfig.enabled && String(groupName || '').trim() === favoritesConfig.category) {
              section.classList.add('favorites-group');
              section.dataset.favoritesGroup = 'true';
          }
          if (catalogId) {
              section.dataset.catalogId = String(catalogId);
          }
          section.dataset.catalogName = String(groupName || '');
          section.dataset.groupIndex = String(groupIndex);

          section.innerHTML = `
            <div class="bookmark-group-header">
              <div class="bookmark-group-title">
                <svg xmlns="http://www.w3.org/2000/svg" class="bookmark-group-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v1H3V7zM3 10h18v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7z" />
                </svg>
                <span class="bookmark-group-name">${escapeHTML(groupName)}</span>
                <span class="bookmark-group-count">${orderedCards.length}</span>
              </div>
              <div class="bookmark-group-actions">
                <span class="bookmark-group-sort-hint">拖动排序</span>
                <button type="button" class="bookmark-group-collapse-toggle" aria-expanded="true" aria-label="展开或折叠分类" title="折叠分类">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m6 9 6 6 6-6" />
                  </svg>
                </button>
              </div>
            </div>
          `;

          const groupGrid = document.createElement('div');
          groupGrid.className = `${groupedGridClass} group-sites-grid`;

          orderedCards.forEach(card => {
              card.classList.remove('hidden');
              card.draggable = true;
              ensureFavoriteControl(card);
              groupGrid.appendChild(card);
          });

          section.appendChild(groupGrid);
          sitesGrid.appendChild(section);

          const collapseToggle = section.querySelector('.bookmark-group-collapse-toggle');
          collapseToggle?.addEventListener('click', (event) => {
              event.stopPropagation();
              toggleGroupCollapsed(section);
          });
          section.querySelector('.bookmark-group-header')?.addEventListener('click', (event) => {
              if (!isMobileCompactLayout()) return;
              if (event.target.closest('.bookmark-group-collapse-toggle')) return;
              toggleGroupCollapsed(section);
          });
          const isFavoritesCategory = getFavoritesConfig().enabled
              && (
                  String(groupName || '').trim() === getFavoritesConfig().category
                  || String(groupName || '').trim() === '常用网站'
              );
          if (isFavoritesCategory) {
              section.classList.add('favorites-group');
              section.dataset.favoritesGroup = 'true';
          }
          applyGroupCollapsed(section, isFavoritesCategory ? false : getPreferredGroupCollapsed(section));
          setupGroupSorting(groupGrid, groupName, catalogId);
      });
      } catch (error) {
          console.error('[groupRenderedCards] fallback to flat layout:', error);
          fallbackFlatLayout();
      }
  }

  function renderSites(sites) {
      const sitesGrid = document.getElementById('sitesGrid');
      if (!sitesGrid) return;
      
      // Read layout from global config instead of inferring from DOM.
      const config = window.IORI_LAYOUT_CONFIG || {};
      const cardStyle = config.cardStyle || 'style1';
      const useCompactCard = true;
      
      // Prefer runtime config for frosted-glass state, CSS var is fallback.
      const computedStyle = getComputedStyle(document.documentElement);
      const frostedBlurVal = computedStyle.getPropertyValue('--frosted-glass-blur').trim();
      const isFrostedEnabled = config.enableFrostedGlass !== undefined 
          ? config.enableFrostedGlass 
          : (frostedBlurVal !== '');
      
      sitesGrid.innerHTML = '';
      
      if (sites.length === 0) {
          sitesGrid.innerHTML = '<div class="col-span-full text-center text-gray-500 py-10">当前分类下暂无书签</div>';
          return;
      }

      sites.forEach((site, index) => {
        const rawName = String(site.name || 'Unnamed');
        const safeName = escapeHTML(rawName);
        const safeUrl = normalizeUrl(site.url);
        const safeDesc = escapeHTML(site.desc || 'No description');
        const safeCatalog = escapeHTML(site.catelog_name || site.catelog || 'Uncategorized');
        const cardInitial = escapeHTML((rawName.trim().charAt(0) || 'U').toUpperCase());
        
        const logoHtml = site.logo 
             ? `<img src="${escapeHTML(site.logo)}" alt="${safeName}" class="w-10 h-10 rounded-lg object-cover bg-gray-100 dark:bg-gray-700" decoding="async" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.classList.remove('hidden');">
                <div class="hidden w-10 h-10 rounded-lg bg-primary-600 flex items-center justify-center text-white font-semibold text-lg shadow-inner">${cardInitial}</div>`
             : `<div class="w-10 h-10 rounded-lg bg-primary-600 flex items-center justify-center text-white font-semibold text-lg shadow-inner">${cardInitial}</div>`;
        
        const hasValidUrl = !!safeUrl;
        const safeHref = hasValidUrl ? safeUrl : '#';
        const categoryHtml = useCompactCard ? '' : `
                <span class="inline-flex items-center px-2 py-0.5 mt-1 rounded-full text-xs font-medium bg-secondary-100 text-primary-700 dark:bg-secondary-800 dark:text-primary-300">
                  ${safeCatalog}
                </span>`;
        
        const frostedClass = isFrostedEnabled ? 'frosted-glass-effect' : '';
        const cardStyleClass = cardStyle === 'style2' ? 'style-2' : '';
        const baseCardClass = isFrostedEnabled
            ? 'site-card group overflow-hidden transition-all' 
            : 'site-card group bg-white border border-primary-100/60 shadow-sm overflow-hidden dark:bg-gray-800 dark:border-gray-700';
        
        const card = document.createElement('div');
        card.className = `${baseCardClass} ${frostedClass} ${cardStyleClass} card-anim-enter`;
        const delay = Math.min(index, 20) * 30;
        if (delay > 0) {
            card.style.animationDelay = `${delay}ms`;
        }
        
        // Remove animation class after completion to ensure clean state
        card.addEventListener('animationend', () => {
            card.classList.remove('card-anim-enter');
            card.style.animation = 'none'; // Disable residual animation to avoid hover interference.
            if (delay > 0) card.style.removeProperty('animation-delay');
        }, { once: true });
        
        const catalogId = String(site.catelog_id ?? '').trim();
        card.setAttribute('data-name', safeName);
        card.setAttribute('data-url', safeUrl);
        card.setAttribute('data-catalog', safeCatalog);
        if (catalogId) {
            card.setAttribute('data-catalog-id', catalogId);
        } else {
            card.removeAttribute('data-catalog-id');
        }
        card.setAttribute('data-desc', safeDesc);
        card.setAttribute('data-id', String(site.id || ''));
        
        card.innerHTML = `
        <div class="site-card-content">
          <a href="${safeHref}" ${hasValidUrl ? 'target="_blank" rel="noopener noreferrer"' : ''} class="block">
            <div class="flex items-center">
              <div class="site-icon flex-shrink-0 mr-4 transition-all duration-300">
                ${logoHtml}
              </div>
              <div class="flex-1 min-w-0">
                <h3 class="site-title text-base font-medium text-gray-900 truncate transition-all duration-300 origin-left" title="${safeName}">${safeName}</h3>
                ${categoryHtml}
              </div>
            </div>
          </a>
        </div>
        `;
        
        ensureFavoriteControl(card);
        sitesGrid.appendChild(card);
      });
      groupRenderedCards();
      filterVisibleCards(currentSearchKeyword);
  }

  function updateNavigationState(_catalogId) {
      // Category chips are jump controls only; they intentionally have no selected state.
      document.querySelectorAll('#horizontalCategoryNav a.nav-btn').forEach((link) => {
          link.classList.remove('active', 'nav-item-active');
          link.classList.add('inactive');
      });
  }

  // Helper functions
  function escapeHTML(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  
  function normalizeUrl(url) {
      if (!url) return '';
      if (url.startsWith('http')) return url;
      return 'https://' + url;
  }

  // Category selection is intentionally transient. Clear legacy catalog query
  // parameters so refresh always starts from the default collapsed view.
  function clearCatalogQueryFromUrl() {
      const currentUrl = new URL(window.location.href);
      if (!currentUrl.searchParams.has('catalog')) return;
      currentUrl.searchParams.delete('catalog');
      const nextPath = `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`;
      history.replaceState(null, '', nextPath);
  }

  clearCatalogQueryFromUrl();
  requestAnimationFrame(() => {
      updateNavigationState(null);
      if (!currentSearchKeyword) {
          const favoritesGroup = sitesGrid?.querySelector('.bookmark-group[data-favorites-group="true"]');
          collapseAllMobileGroups(favoritesGroup || null);
          if (favoritesGroup) {
              applyGroupCollapsed(favoritesGroup, false);
          }
      }
  });

  // Theme Toggle + Time Auto Mode
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeConfig = window.IORI_LAYOUT_CONFIG || {};
  const parseThemeHour = (value, fallback) => {
      const parsed = Number.parseInt(String(value ?? ''), 10);
      if (Number.isNaN(parsed) || parsed < 0 || parsed > 23) {
          return fallback;
      }
      return parsed;
  };
  const DEFAULT_THEME_MODE = String(themeConfig.themeMode || 'auto').toLowerCase() === 'manual' ? 'manual' : 'auto';
  const THEME_AUTO_DARK_START = parseThemeHour(themeConfig.themeAutoDarkStart, 19);
  const THEME_AUTO_DARK_END = parseThemeHour(themeConfig.themeAutoDarkEnd, 7);

  function getThemeMode() {
      const stored = localStorage.getItem('theme_mode');
      if (stored === 'auto' || stored === 'manual') {
          return stored;
      }
      return DEFAULT_THEME_MODE;
  }

  function getAutoTheme() {
      const hour = new Date().getHours();
      return (hour >= THEME_AUTO_DARK_START || hour < THEME_AUTO_DARK_END) ? 'dark' : 'light';
  }

  function resolveTheme() {
      if (getThemeMode() === 'auto') {
          return getAutoTheme();
      }
      return localStorage.getItem('theme') === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme) {
      if (theme === 'dark') {
          document.documentElement.classList.add('dark');
      } else {
          document.documentElement.classList.remove('dark');
      }
      document.documentElement.dataset.themeMode = getThemeMode();
  }

  function applyResolvedTheme() {
      applyTheme(resolveTheme());
  }

  applyResolvedTheme();
  setInterval(() => {
      if (getThemeMode() === 'auto') {
          applyResolvedTheme();
      }
  }, 60000);

  document.addEventListener('visibilitychange', () => {
      if (!document.hidden && getThemeMode() === 'auto') {
          applyResolvedTheme();
      }
  });

  if (themeToggleBtn) {
      themeToggleBtn.title = '切换主题（双击恢复自动）';

      themeToggleBtn.addEventListener('click', () => {
          const isDark = document.documentElement.classList.contains('dark');
          const nextState = isDark ? 'light' : 'dark';

          const updateTheme = () => {
              localStorage.setItem('theme_mode', 'manual');
              localStorage.setItem('theme', nextState);
              applyTheme(nextState);
          };

          if (!document.startViewTransition) {
              updateTheme();
              return;
          }

          document.documentElement.classList.add('theme-animating');
          const transition = document.startViewTransition(() => {
              updateTheme();
          });
          
          transition.finished.finally(() => {
              document.documentElement.classList.remove('theme-animating');
          });
      });

      themeToggleBtn.addEventListener('dblclick', (event) => {
          event.preventDefault();
          localStorage.setItem('theme_mode', 'auto');
          applyResolvedTheme();
          showToast('Switched back to auto theme mode.');
      });
  }

});
