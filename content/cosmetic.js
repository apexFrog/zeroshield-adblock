(() => {
  const STYLE_ID = "zeroshield-cosmetic-style";
  const LISTS_STYLE_ID = "zeroshield-cosmetic-lists";
  const EXTRA_STYLE_ID = "zeroshield-cookie-annoyances";
  const COLLAPSE_ATTR = "data-zs-collapsed";

  const GLOBAL_SELECTORS = [
    "ins.adsbygoogle",
    "[id^='google_ads_iframe']",
    "[id^='div-gpt-ad']",
    "[id^='yandex_rtb']",
    "[id^='yandex_ad']",
    "[class*='yandex-rtb']",
    "[id^='adfox_']",
    ".adfox-banner",
    "[data-ad-slot]",
    "[data-ad-client]",
    "[data-google-query-id]",
    "iframe[src*='doubleclick.net']",
    "iframe[src*='googlesyndication.com']",
    "iframe[src*='adfox.ru']",
    "iframe[src*='an.yandex.ru']",
    "iframe[src*='ads.vk.']",
    "#taboola-below-article-thumbnails",
    ".taboola-container",
    "[data-widget-id*='taboola']",
    ".OUTBRAIN",
    "[data-ob-template]",
    ".mgbox",
    "[id^='M'][id*='ScriptRootC']",
    "[id^='begun_']",
    ".rb-direct-wrapper",
  ];

  const SITE_SELECTORS = {
    "youtube.com": [
      "ytd-ad-slot-renderer",
      "ytd-banner-promo-renderer",
      "ytd-promoted-sparkles-web-renderer",
      "ytd-promoted-video-renderer",
      "ytd-display-ad-renderer",
      "ytd-in-feed-ad-layout-renderer",
      "ytd-action-companion-ad-renderer",
      "ytd-companion-slot-renderer",
      "ytd-ads-engagement-panel-content-renderer",
      "ytd-engagement-panel-section-list-renderer[target-id='engagement-panel-ads']",
      "ytd-player-legacy-desktop-watch-ads-renderer",
      "ytd-statement-banner-renderer",
      "ytd-rich-item-renderer:has(ytd-ad-slot-renderer)",
      "ytd-rich-item-renderer:has(ytd-in-feed-ad-layout-renderer)",
      "ytd-rich-item-renderer:has(ytd-display-ad-renderer)",
      "ytd-rich-item-renderer:has(ytd-promoted-sparkles-web-renderer)",
      "ytd-rich-item-renderer:has(ytd-promoted-video-renderer)",
      "ytd-rich-item-renderer:has(ad-slot-renderer)",
      "ytd-rich-section-renderer:has(ytd-ad-slot-renderer)",
      "ytd-rich-section-renderer:has(ytd-statement-banner-renderer)",
      "ytd-rich-section-renderer:has(ytd-banner-promo-renderer)",
      "ytd-rich-section-renderer:has(ytd-brand-video-singleton-renderer)",
      "ytd-reel-video-renderer:has(ytd-ad-slot-renderer)",
      "ytd-reel-video-renderer:has(ad-slot-renderer)",
      "ytd-reel-video-renderer:has(ad-button-view-model)",
      "ytd-reel-video-renderer:has(ad-badge-view-model)",
      "ytd-reel-video-renderer:has(yt-ad-badge-view-model)",
      "ytd-reel-video-renderer:has(.badge-style-type-ad)",
      "ytd-reel-video-renderer:has(.yt-badge-shape--ad)",
      "ytd-reel-video-renderer:has(reel-ad-renderer)",
      "#companion",
      "#masthead-ad",
      "#player-ads",
      ".ytp-ad-overlay-container",
      ".ytp-ad-message-container",
    ],
    "vk.com": [
      "#ads_left",
      ".ads_ads_news_wrap",
      "[data-ad-view]",
      ".wall_marked_as_ads",
      "._ads_block_data_w",
      "[id^='ads_']",
    ],
    "vk.ru": [
      "#ads_left",
      ".ads_ads_news_wrap",
      "[data-ad-view]",
      ".wall_marked_as_ads",
      "._ads_block_data_w",
      "[id^='ads_']",
    ],
    "yandex.ru": [
      ".serp-adv",
      ".direct-banner",
      ".yap-layout",
      "[data-testid='ad-card']",
    ],
    "ya.ru": [
      ".serp-adv",
      ".direct-banner",
      ".yap-layout",
      "[data-testid='ad-card']",
    ],
    "dzen.ru": [
      "[data-testid='ad-card']",
      "[class*='zen-ad']",
      ".yap-layout",
    ],
    "mail.ru": [
      ".trg-b-banner-block",
      "[data-ad-id]",
      "[class*='rb-banner']",
    ],
    "google.com": [
      "#tads",
      "#tadsb",
      ".commercial-unit-desktop-top",
      ".commercial-unit-desktop-rhs",
      "[data-text-ad]",
    ],
    "google.ru": [
      "#tads",
      "#tadsb",
      ".commercial-unit-desktop-top",
      ".commercial-unit-desktop-rhs",
      "[data-text-ad]",
    ],
    "chatgpt.com": [
      "[data-testid*='sponsored' i]",
      "[data-testid*='ad-card' i]",
      "[data-testid*='ad-unit' i]",
      "[data-sponsored='true' i]",
      "[aria-label='Sponsored' i]",
      "[aria-label='Реклама' i]",
    ],
    "chat.openai.com": [
      "[data-testid*='sponsored' i]",
      "[data-testid*='ad-card' i]",
      "[data-testid*='ad-unit' i]",
      "[data-sponsored='true' i]",
      "[aria-label='Sponsored' i]",
      "[aria-label='Реклама' i]",
    ],
  };

  const PROTECTED_TAGS = new Set([
    "HTML",
    "BODY",
    "HEAD",
    "MAIN",
    "ARTICLE",
    "HEADER",
    "FOOTER",
    "NAV",
    "FORM",
    "TABLE",
    "TBODY",
    "TR",
    "VIDEO",
    "AUDIO",
    "CANVAS",
  ]);

  const WRAPPER_TAGS = new Set([
    "DIV",
    "SECTION",
    "ASIDE",
    "CENTER",
    "P",
    "SPAN",
    "A",
    "INS",
    "FIGURE",
    "LI",
    "YTD-RICH-ITEM-RENDERER",
    "YTD-RICH-SECTION-RENDERER",
  ]);

  const AD_HINT_RE =
    /(?:^|[-_\s])(ad|ads|adv|advert|banner|branding|promo|sponsor|teaser|rtb|direct|adfox|mgid|marketgid|reklama|rek|b-ad|adblock)(?:$|[-_\s\d])/i;
  const PLAYER_PROTECT_RE =
    /(player|video|kodik|alloha|cdnvideo|embed|movie|stream|kino|episode|season|series|hls|jw-|vjs-|plyr|ytp-|skip|controls|tabs|comment|header|navbar|tophead|topnav|top-nav|spacer|sticky|menu|toolbar|hero|alert|toast)/i;

  const PROTECTED_ROLES = new Set([
    "banner",
    "navigation",
    "main",
    "dialog",
    "alertdialog",
    "toolbar",
    "search",
    "status",
    "alert",
  ]);

  // Selectors that must NEVER be hidden on YouTube (e.g. container holding the Skip Ad button)
  const YOUTUBE_NEVER_HIDE_RE =
    /(?:^|[\s,>+~])(?:\.video-ads|\.ytp-ad-module|\.ytp-skip-ad|\.ytp-ad-skip|\.ytp-ad-player-overlay|\.ytp-chrome-bottom)(?:$|[\s,>+~.#:\[])/i;
  const HASH_ID_RE = /^[a-z]{0,4}[0-9a-f]{12,}$/i;
  const RANDOM_TOKEN_RE = /^(?=.*[a-zA-Z])(?=.*\d)[a-zA-Z0-9_-]{14,}$/;

  // Proven RU AdList / ABP anti-branding CSS rules (removes casino skin without breaking fixed-header layout)
  const ANTI_BRANDING_CSS = [
    `body[class^="has-brand"][class*=" active-brand"][class*="fixed-header"] > [id$="er"]:nth-child(-n+3) { width: unset !important; }`,
    `body[class^="has-brand"][class*=" active-brand"][class*="fixed-header"] { padding-top: 0 !important; background-color: inherit !important; background-image: none !important; }`,
    `body.has-brand .b-content__main > div[id]:not([class]):empty { display: none !important; }`,
    `body.has-brand .b-content__main > div[style^="height: 250px; overflow: hidden;"] { display: none !important; }`,
  ];

  const hostname = (location.hostname || "").toLowerCase().replace(/^www\./, "");
  const isYouTubeHost =
    hostname === "youtube.com" ||
    hostname.endsWith(".youtube.com") ||
    hostname === "youtu.be";
  const isChatGptHost =
    hostname === "chatgpt.com" ||
    hostname.endsWith(".chatgpt.com") ||
    hostname === "chat.openai.com";
  let active = false;
  let hasTextEnabled = true;
  let activeSelectors = [];
  let hasTextRules = [];
  let loadedExternalLists = false;
  let snippetsDispatched = false;
  const blockedUrls = new Set();
  let observer = null;
  let sweepTimer = null;
  let ytSkipTimer = null;
  let ytAdActive = false;
  let ytSavedMuted = null;
  let ytSavedRate = null;
  let ytShortsAdActive = false;
  let ytShortsSavedMuted = null;
  let ytLastShortsIndex = null;
  let ytLastShortsSkipTs = 0;

  const YT_SKIP_BUTTON_SELECTORS = [
    ".ytp-skip-ad-button",
    ".ytp-ad-skip-button",
    ".ytp-ad-skip-button-modern",
    ".ytp-ad-skip-button-container button",
    "button.ytp-ad-skip-button-modern",
    ".ytp-ad-overlay-close-button",
  ].join(", ");

  const YT_SHORTS_AD_SELECTORS = [
    "ytd-ad-slot-renderer",
    "ad-slot-renderer",
    "ad-button-view-model",
    "ad-badge-view-model",
    "yt-ad-badge-view-model",
    "reel-ad-renderer",
    ".badge-style-type-ad",
    ".yt-badge-shape--ad",
  ].join(", ");

  function handleYouTubeShortsAds() {
    const activeReel = document.querySelector("ytd-reel-video-renderer[is-active]");
    const shortsPlayer = document.querySelector("#shorts-player");
    const shortsVideo =
      (activeReel && activeReel.querySelector("video")) ||
      (shortsPlayer && shortsPlayer.querySelector("video"));

    const isShortsAd = Boolean(
      (activeReel && activeReel.querySelector(YT_SHORTS_AD_SELECTORS)) ||
        (shortsPlayer &&
          (shortsPlayer.classList.contains("ad-showing") ||
            shortsPlayer.classList.contains("ad-interrupting")))
    );

    if (isShortsAd) {
      if (!ytShortsAdActive && shortsVideo) {
        ytShortsAdActive = true;
        ytShortsSavedMuted = shortsVideo.muted;
      }

      if (shortsVideo) {
        try {
          if (!shortsVideo.muted) shortsVideo.muted = true;
          if (!shortsVideo.paused) shortsVideo.pause();
        } catch (_) {}
      }

      const now = Date.now();
      if (now - ytLastShortsSkipTs >= 350) {
        ytLastShortsSkipTs = now;
        const curIdx = activeReel ? parseInt(activeReel.id, 10) : NaN;
        const goingUp =
          Number.isFinite(ytLastShortsIndex) &&
          Number.isFinite(curIdx) &&
          curIdx < ytLastShortsIndex;

        const navBtn = document.querySelector(
          goingUp ? "#navigation-button-up button" : "#navigation-button-down button"
        );
        if (navBtn && !navBtn.disabled) {
          try {
            navBtn.click();
          } catch (_) {}
        } else if (activeReel) {
          let sibling = goingUp
            ? activeReel.previousElementSibling
            : activeReel.nextElementSibling;
          while (sibling && sibling.tagName === "YTD-REEL-VIDEO-RENDERER") {
            if (!sibling.querySelector(YT_SHORTS_AD_SELECTORS)) {
              try {
                sibling.scrollIntoView({ behavior: "instant" });
              } catch (_) {
                sibling.scrollIntoView();
              }
              break;
            }
            sibling = goingUp
              ? sibling.previousElementSibling
              : sibling.nextElementSibling;
          }
        }
      }
      return shortsVideo;
    }

    if (activeReel) {
      const idx = parseInt(activeReel.id, 10);
      if (Number.isFinite(idx)) {
        ytLastShortsIndex = idx;
      }
    }

    if (ytShortsAdActive) {
      ytShortsAdActive = false;
      if (shortsVideo) {
        try {
          if (ytShortsSavedMuted !== null) shortsVideo.muted = ytShortsSavedMuted;
          if (shortsVideo.paused && shortsVideo.readyState >= 2) {
            shortsVideo.play().catch(() => {});
          }
        } catch (_) {}
      }
      ytShortsSavedMuted = null;
    }

    return shortsVideo;
  }

  function tickYouTubeAdSkipper() {
    if (!active || !isYouTubeHost) return;

    const isShortsPage = location.pathname.startsWith("/shorts");
    let video = null;

    if (isShortsPage) {
      video = handleYouTubeShortsAds();
    } else {
      if (ytShortsAdActive || ytLastShortsIndex !== null) {
        ytShortsAdActive = false;
        ytShortsSavedMuted = null;
        ytLastShortsIndex = null;
      }

      const player = document.querySelector("#movie_player, .html5-video-player");
      video = player
        ? player.querySelector("video.html5-main-video, video")
        : document.querySelector("video.html5-main-video");

      const isAdShowing = Boolean(
        player &&
          (player.classList.contains("ad-showing") ||
            player.classList.contains("ad-interrupting") ||
            player.querySelector(".ytp-ad-player-overlay, .ytp-ad-player-overlay-layout"))
      );

      if (isAdShowing) {
        if (!ytAdActive && video) {
          ytAdActive = true;
          ytSavedMuted = video.muted;
          ytSavedRate = video.playbackRate > 0 && video.playbackRate <= 4 ? video.playbackRate : 1;
        }

        if (video) {
          try {
            if (!video.muted) video.muted = true;
            if (video.playbackRate < 16) video.playbackRate = 16;
            if (Number.isFinite(video.duration) && video.duration > 0.5 && video.currentTime < video.duration - 0.1) {
              video.currentTime = video.duration - 0.1;
            }
            if (video.paused && video.readyState >= 2) {
              video.play().catch(() => {});
            }
          } catch (_) {}
        }

        // Auto-click any visible skip button
        const skipBtns = document.querySelectorAll(YT_SKIP_BUTTON_SELECTORS);
        for (const btn of skipBtns) {
          try {
            if (btn && btn.offsetParent !== null) {
              btn.click();
            }
          } catch (_) {}
        }
      } else if (ytAdActive) {
        ytAdActive = false;
        if (video) {
          try {
            if (ytSavedMuted !== null) video.muted = ytSavedMuted;
            if (ytSavedRate !== null) video.playbackRate = ytSavedRate;
          } catch (_) {}
        }
        ytSavedMuted = null;
        ytSavedRate = null;
      }
    }

    // Dismiss YouTube anti-adblock modal if it ever appears
    const enforcement = document.querySelector("tp-yt-paper-dialog ytd-enforcement-message-view-model");
    if (enforcement) {
      const dialog = enforcement.closest("tp-yt-paper-dialog");
      if (dialog) dialog.remove();
      const backdrop = document.querySelector("tp-yt-iron-overlay-backdrop");
      if (backdrop) backdrop.remove();
      if (video && video.paused) {
        video.play().catch(() => {});
      }
    }
  }

  function startYouTubeAdSkipper() {
    if (!isYouTubeHost || ytSkipTimer) return;
    tickYouTubeAdSkipper();
    ytSkipTimer = setInterval(tickYouTubeAdSkipper, 250);
  }

  function stopYouTubeAdSkipper() {
    if (ytSkipTimer) {
      clearInterval(ytSkipTimer);
      ytSkipTimer = null;
    }
    ytAdActive = false;
    ytSavedMuted = null;
    ytSavedRate = null;
    ytShortsAdActive = false;
    ytShortsSavedMuted = null;
    ytLastShortsIndex = null;
    ytLastShortsSkipTs = 0;
  }

  function isWhitelisted(whitelist) {
    if (!Array.isArray(whitelist) || !hostname) return false;
    return whitelist.some((w) => {
      const clean = String(w).toLowerCase().replace(/^www\./, "");
      return hostname === clean || hostname.endsWith("." + clean);
    });
  }

  function domainMatches(ruleDomain) {
    if (!ruleDomain) return true;
    const clean = ruleDomain.toLowerCase().replace(/^www\./, "");
    return hostname === clean || hostname.endsWith("." + clean);
  }

  function collectSelectors(state) {
    const selectors = [...GLOBAL_SELECTORS];

    for (const [site, list] of Object.entries(SITE_SELECTORS)) {
      if (domainMatches(site)) {
        selectors.push(...list);
      }
    }

    if (Array.isArray(state.customCosmetic)) {
      for (const rule of state.customCosmetic) {
        if (rule && rule.selector && domainMatches(rule.domain)) {
          selectors.push(rule.selector);
        }
      }
    }

    return [...new Set(selectors)];
  }

  function isProtectedByName(el) {
    if (!el || el.nodeType !== 1) return true;
    if (PROTECTED_TAGS.has(el.tagName)) return true;
    const role = (el.getAttribute && el.getAttribute("role") || "").toLowerCase();
    if (role && PROTECTED_ROLES.has(role)) return true;
    if (
      isYouTubeHost &&
      (el.id === "shorts-container" ||
        el.id === "shorts-inner-container" ||
        (el.closest && el.closest("#movie_player, #shorts-player, .html5-video-player")))
    ) {
      return true;
    }
    const idClass = `${el.id || ""} ${typeof el.className === "string" ? el.className : ""}`;
    if (PLAYER_PROTECT_RE.test(idClass)) return true;
    return false;
  }

  function isObfuscatedAdId(el) {
    const id = (el.id || "").trim();
    if (id && (HASH_ID_RE.test(id) || (RANDOM_TOKEN_RE.test(id) && !id.includes("-") && !id.includes("_")))) {
      return true;
    }
    if (typeof el.className === "string") {
      for (const cls of el.className.split(/\s+/)) {
        if (cls && HASH_ID_RE.test(cls)) return true;
      }
    }
    return false;
  }

  function isElementHiddenOrCollapsed(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.hasAttribute(COLLAPSE_ATTR)) return true;
    const t = el.tagName;
    if (t === "SCRIPT" || t === "STYLE" || t === "NOSCRIPT" || t === "LINK" || t === "META" || t === "TEMPLATE") {
      return true;
    }
    try {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return true;
    } catch (_) {}
    return false;
  }

  function hasMeaningfulContent(container) {
    if (!container || container.nodeType !== 1) return true;
    if (container.querySelector("video, audio, canvas, input, textarea, select, button")) {
      return true;
    }

    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const txt = (node.nodeValue || "").trim();
      if (!txt) continue;
      let parent = node.parentElement;
      let hidden = false;
      while (parent && parent !== container) {
        if (isElementHiddenOrCollapsed(parent)) {
          hidden = true;
          break;
        }
        parent = parent.parentElement;
      }
      if (!hidden) return true;
    }

    const media = container.querySelectorAll("img, iframe, object, embed, svg");
    for (const m of media) {
      if (!isElementHiddenOrCollapsed(m)) {
        return true;
      }
    }
    return false;
  }

  function hasVisualBackground(el) {
    try {
      const cs = getComputedStyle(el);
      if (cs.backgroundImage && cs.backgroundImage !== "none") return true;
    } catch (_) {}
    return false;
  }

  function collapseElementAndEmptyAncestors(el, mode = "1") {
    if (!el || el.nodeType !== 1 || PROTECTED_TAGS.has(el.tagName)) return;
    if (mode === "auto" && isProtectedByName(el)) return;
    if (!el.hasAttribute(COLLAPSE_ATTR)) {
      el.setAttribute(COLLAPSE_ATTR, mode);
    }

    let parent = el.parentElement;
    for (let depth = 0; depth < 5 && parent; depth++) {
      if (PROTECTED_TAGS.has(parent.tagName)) break;
      if (!WRAPPER_TAGS.has(parent.tagName)) break;
      if (isProtectedByName(parent)) break;
      if (parent.hasAttribute(COLLAPSE_ATTR)) {
        parent = parent.parentElement;
        continue;
      }
      if (hasVisualBackground(parent)) break;
      if (hasMeaningfulContent(parent)) break;

      parent.setAttribute(COLLAPSE_ATTR, mode);
      parent = parent.parentElement;
    }
  }

  function urlMatchesBlocked(src) {
    if (!src || blockedUrls.size === 0) return false;
    if (blockedUrls.has(src)) return true;
    try {
      const abs = new URL(src, location.href).href;
      if (blockedUrls.has(abs)) return true;
    } catch (_) {}
    return false;
  }

  function collapseMatchingUrl(url) {
    if (!active || !url) return;
    blockedUrls.add(url);

    const candidates = document.querySelectorAll("iframe, img, object, embed, video, source, script");
    for (const el of candidates) {
      const src = el.currentSrc || el.getAttribute("src") || el.getAttribute("data") || "";
      if (!src) continue;
      let abs = src;
      try {
        abs = new URL(src, location.href).href;
      } catch (_) {}
      if (src === url || abs === url || url.startsWith(abs) || abs.startsWith(url)) {
        if (el.tagName === "SCRIPT") {
          if (el.parentElement && el.parentElement.tagName !== "HEAD" && el.parentElement.tagName !== "BODY") {
            collapseElementAndEmptyAncestors(el, "1");
          }
        } else {
          const target = el.tagName === "SOURCE" ? el.parentElement : el;
          collapseElementAndEmptyAncestors(target, "1");
        }
      }
    }
  }

  function restoreIfPopulated() {
    document.querySelectorAll(`[${COLLAPSE_ATTR}="auto"]`).forEach((el) => {
      if (hasMeaningfulContent(el) || hasVisualBackground(el)) {
        el.removeAttribute(COLLAPSE_ATTR);
      }
    });
  }

  function hideBrandingOverlays() {
    if (!active || !document.body) return;
    const bgLinks = document.body.querySelectorAll(
      ":scope > a[href][target='_blank'], :scope > a[id*='brand'], :scope > a[class*='brand'], :scope > div[class*='branding'], :scope > #branding"
    );
    for (const link of bgLinks) {
      if (link.hasAttribute(COLLAPSE_ATTR)) continue;
      if (!hasMeaningfulContent(link)) {
        link.setAttribute(COLLAPSE_ATTR, "1");
      }
    }
  }

  function applyHasTextRules() {
    if (!active || !hasTextEnabled || hasTextRules.length === 0) return;
    for (const rule of hasTextRules) {
      let nodes;
      try {
        nodes = document.querySelectorAll(rule.selector);
      } catch (_) {
        continue;
      }
      if (!nodes || nodes.length === 0) continue;

      let re = null;
      if (rule.regex) {
        try {
          re = new RegExp(rule.text, "i");
        } catch (_) {
          continue;
        }
      }

      for (const node of nodes) {
        if (node.hasAttribute(COLLAPSE_ATTR) || PROTECTED_TAGS.has(node.tagName)) continue;
        const txt = node.textContent || "";
        if (!txt) continue;
        const matched = re ? re.test(txt) : txt.includes(rule.text);
        if (matched) {
          collapseElementAndEmptyAncestors(node, "hastext");
        }
      }
    }
  }

  const CHATGPT_AD_TEXT_RE =
    /(?:реклама не влияет на ответы chatgpt|узнать больше о рекламе и персонализации|ads do not influence chatgpt|learn more about ads and personalization|это также может вас заинтересовать\.?|you might also be interested in)/i;
  const CHATGPT_AD_BADGE_RE = /^(?:реклама|sponsored|ad)$/i;

  function findChatGptAdContainer(el) {
    if (!el || el.nodeType !== 1) return null;
    // Never touch actual conversation messages, code blocks, sidebar, or prompt input
    if (
      el.closest(
        ".markdown, [data-message-author-role], code, pre, form, nav, aside, [contenteditable='true']"
      )
    ) {
      return null;
    }

    let target = el;
    let parent = el.parentElement;
    for (let depth = 0; depth < 8 && parent; depth++) {
      if (
        PROTECTED_TAGS.has(parent.tagName) ||
        parent.tagName === "ARTICLE" ||
        parent.querySelector(
          ".markdown, [data-message-author-role], form, textarea, [contenteditable='true'], [data-testid='copy-turn-action-button'], [data-testid='good-response-turn-action-button']"
        )
      ) {
        break;
      }
      target = parent;
      parent = parent.parentElement;
    }
    return target;
  }

  function sweepChatGptAds() {
    if (!active || !isChatGptHost || !document.body) return;

    const mainRoot = document.querySelector("main") || document.body;
    const walker = document.createTreeWalker(mainRoot, NodeFilter.SHOW_TEXT, null);
    const toCollapse = new Set();
    let node;

    while ((node = walker.nextNode())) {
      const txt = (node.nodeValue || "").trim();
      if (!txt || txt.length > 220) continue;
      const el = node.parentElement;
      if (!el || el.hasAttribute(COLLAPSE_ATTR)) continue;

      if (CHATGPT_AD_TEXT_RE.test(txt)) {
        const box = findChatGptAdContainer(el);
        if (box) toCollapse.add(box);
      } else if (CHATGPT_AD_BADGE_RE.test(txt)) {
        const box = findChatGptAdContainer(el);
        if (box && box.querySelector("a[href]")) {
          toCollapse.add(box);
        }
      }
    }

    for (const box of toCollapse) {
      if (!box.hasAttribute(COLLAPSE_ATTR) && !PROTECTED_TAGS.has(box.tagName)) {
        box.setAttribute(COLLAPSE_ATTR, "1");
      }
    }
  }

  function sweepEmptyAdContainers() {
    if (!active || !document.body) return;

    hideBrandingOverlays();
    restoreIfPopulated();
    applyHasTextRules();
    sweepChatGptAds();

    // 1. Collapse broken/blocked images
    const imgs = document.querySelectorAll("img");
    for (const img of imgs) {
      if (img.hasAttribute(COLLAPSE_ATTR)) continue;
      const src = img.currentSrc || img.getAttribute("src") || "";
      if (!src) continue;
      if (urlMatchesBlocked(src) || (img.complete && img.naturalWidth === 0 && !src.startsWith("data:"))) {
        collapseElementAndEmptyAncestors(img, "1");
      }
    }

    // 2. Collapse iframes whose src was blocked
    const iframes = document.querySelectorAll("iframe");
    for (const ifr of iframes) {
      if (ifr.hasAttribute(COLLAPSE_ATTR)) continue;
      const src = ifr.getAttribute("src") || "";
      if (src && urlMatchesBlocked(src)) {
        collapseElementAndEmptyAncestors(ifr, "1");
      }
    }

    // 3. Collapse ancestors of elements hidden by built-in/custom CSS selectors
    for (const sel of activeSelectors) {
      try {
        const nodes = document.querySelectorAll(sel);
        for (const node of nodes) {
          collapseElementAndEmptyAncestors(node, "1");
        }
      } catch (_) {}
    }

    // 4. Smart detection of empty black-hole ad placeholders (including obfuscated hash IDs like #u4e5625...)
    const boxes = document.querySelectorAll("div, section, aside, ins, center");
    for (const box of boxes) {
      if (box.hasAttribute(COLLAPSE_ATTR)) continue;
      if (isProtectedByName(box)) continue;

      const rect = box.getBoundingClientRect();
      if (rect.height < 40 || rect.width < 100) continue;

      let cs;
      try {
        cs = getComputedStyle(box);
      } catch (_) {
        continue;
      }
      if (cs.position === "fixed" || cs.position === "sticky") continue;
      if (cs.backgroundImage && cs.backgroundImage !== "none") continue;
      if (hasMeaningfulContent(box)) continue;

      const idClass = `${box.id || ""} ${typeof box.className === "string" ? box.className : ""}`;
      const isAdNamed = AD_HINT_RE.test(idClass);
      const isHashId = isObfuscatedAdId(box);
      const hasScriptOrInsOrHiddenChild = Boolean(
        box.querySelector(`script, ins, [${COLLAPSE_ATTR}]`)
      );

      if (isAdNamed || isHashId || hasScriptOrInsOrHiddenChild) {
        collapseElementAndEmptyAncestors(box, "auto");
      }
    }

    if (window.top === window) {
      const collapsedCount = document.querySelectorAll(`[${COLLAPSE_ATTR}]`).length;
      if (collapsedCount > 0) {
        try {
          chrome.runtime.sendMessage({ type: "COSMETIC_HIDES", count: collapsedCount });
        } catch (_) {}
      }
    }
  }

  function scheduleSweep(delay = 180) {
    if (!active) return;
    if (sweepTimer) clearTimeout(sweepTimer);
    sweepTimer = setTimeout(sweepEmptyAdContainers, delay);
  }

  function filterSafeSelectors(selectors) {
    if (!isYouTubeHost) return selectors;
    return selectors.filter((sel) => sel && !YOUTUBE_NEVER_HIDE_RE.test(sel));
  }

  function writeStyleBlock(id, selectors, styleRules = []) {
    const safeSelectors = filterSafeSelectors(selectors);
    const rules = [];
    const CHUNK = 100;
    for (let i = 0; i < safeSelectors.length; i += CHUNK) {
      const group = safeSelectors.slice(i, i + CHUNK).join(", ");
      rules.push(`${group} { display: none !important; }`);
    }
    if (styleRules.length > 0) {
      rules.push(...styleRules);
    }

    let styleEl = document.getElementById(id);
    if (rules.length === 0) {
      if (styleEl) styleEl.remove();
      return;
    }
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = id;
      styleEl.setAttribute("data-zeroshield", id);
      (document.head || document.documentElement).appendChild(styleEl);
    }
    styleEl.textContent = rules.join("\n");
  }

  function loadExternalCosmeticLists(state) {
    if (!hostname) return;
    try {
      chrome.runtime.sendMessage(
        {
          type: "GET_COSMETIC_FOR_HOST",
          host: hostname,
          cookies: state.cookieBannersEnabled,
          annoyances: state.annoyancesEnabled,
        },
        (res) => {
          if (chrome.runtime.lastError || !res || !res.ok || !active) return;
          loadedExternalLists = true;
          writeStyleBlock(
            LISTS_STYLE_ID,
            [...(res.site || []), ...(res.global || [])],
            res.styles || []
          );
          writeStyleBlock(EXTRA_STYLE_ID, res.extra || []);
          hasTextRules = Array.isArray(res.hasText) ? res.hasText : [];
          scheduleSweep(100);
        }
      );
    } catch (_) {}
  }

  function dispatchMainConfig(state) {
    if (!hostname) return;
    const needSnippets = !snippetsDispatched && state.antiAdblockEnabled;
    if (needSnippets) {
      snippetsDispatched = true;
      try {
        chrome.runtime.sendMessage({ type: "GET_SNIPPETS_FOR_HOST", host: hostname }, (res) => {
          if (chrome.runtime.lastError || !res || !res.ok || !active) return;
          window.dispatchEvent(
            new CustomEvent("zeroshield-run-snippets", {
              detail: {
                youtubeAdBlockEnabled: Boolean(state.enabled),
                popupBlockerEnabled: Boolean(state.popupBlockerEnabled),
                universalAntiAdblock: true,
                snippets: res.snippets || [],
              },
            })
          );
        });
      } catch (_) {}
    } else {
      window.dispatchEvent(
        new CustomEvent("zeroshield-run-snippets", {
          detail: {
            youtubeAdBlockEnabled: Boolean(state.enabled),
            popupBlockerEnabled: Boolean(state.enabled && state.popupBlockerEnabled),
            universalAntiAdblock: false,
            snippets: [],
          },
        })
      );
    }
  }

  function removeAllCollapses() {
    [STYLE_ID, LISTS_STYLE_ID, EXTRA_STYLE_ID].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
    loadedExternalLists = false;
    hasTextRules = [];
    document.querySelectorAll(`[${COLLAPSE_ATTR}]`).forEach((el) => {
      el.removeAttribute(COLLAPSE_ATTR);
    });
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    stopYouTubeAdSkipper();
  }

  function startObserver() {
    if (observer || !document.documentElement) return;
    observer = new MutationObserver(() => {
      scheduleSweep(220);
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  }

  function applyCosmetic(state) {
    if (!state.enabled || isWhitelisted(state.whitelist)) {
      active = false;
      removeAllCollapses();
      window.dispatchEvent(
        new CustomEvent("zeroshield-run-snippets", {
          detail: { popupBlockerEnabled: false, youtubeAdBlockEnabled: false },
        })
      );
      return;
    }

    // Even if cosmetic CSS is turned off, popup blocker & anti-adblock still respect their own switches
    if (!state.cosmeticEnabled) {
      active = false;
      removeAllCollapses();
      dispatchMainConfig(state);
      return;
    }

    active = true;
    hasTextEnabled = state.hasTextEnabled;
    if (!hasTextEnabled) {
      document.querySelectorAll(`[${COLLAPSE_ATTR}="hastext"]`).forEach((el) => {
        el.removeAttribute(COLLAPSE_ATTR);
      });
    }
    activeSelectors = collectSelectors(state);

    const collapseRule = `[${COLLAPSE_ATTR}] { display: none !important; visibility: hidden !important; height: 0 !important; min-height: 0 !important; max-height: 0 !important; margin: 0 !important; padding: 0 !important; border: 0 !important; overflow: hidden !important; }`;
    const cssChunks = [
      collapseRule,
      ...ANTI_BRANDING_CSS,
      ...activeSelectors.map(
        (sel) =>
          `${sel} { display: none !important; visibility: hidden !important; height: 0 !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; }`
      ),
    ];

    let styleEl = document.getElementById(STYLE_ID);
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = STYLE_ID;
      styleEl.setAttribute("data-zeroshield", "1");
      (document.head || document.documentElement).appendChild(styleEl);
    }
    styleEl.textContent = cssChunks.join("\n");

    dispatchMainConfig(state);
    loadExternalCosmeticLists(state);
    startObserver();
    startYouTubeAdSkipper();

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => scheduleSweep(150), { once: true });
      window.addEventListener("load", () => scheduleSweep(350), { once: true });
    } else {
      scheduleSweep(100);
    }
  }

  window.addEventListener(
    "error",
    (e) => {
      if (!active) return;
      const target = e.target;
      if (!target || target.nodeType !== 1) return;
      if (
        target.tagName === "IMG" ||
        target.tagName === "IFRAME" ||
        target.tagName === "OBJECT" ||
        target.tagName === "EMBED" ||
        (target.tagName === "SCRIPT" &&
          target.parentElement &&
          target.parentElement.tagName !== "HEAD" &&
          target.parentElement.tagName !== "BODY")
      ) {
        collapseElementAndEmptyAncestors(target, "1");
      }
    },
    true
  );

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === "COLLAPSE_URL" && msg.url) {
      collapseMatchingUrl(msg.url);
    }
  });

  function loadAndApply() {
    chrome.storage.local.get(
      [
        "enabled",
        "cosmeticEnabled",
        "popupBlockerEnabled",
        "cookieBannersEnabled",
        "annoyancesEnabled",
        "antiAdblockEnabled",
        "hasTextEnabled",
        "whitelist",
        "customCosmetic",
      ],
      (res) => {
        const state = {
          enabled: res.enabled !== false,
          cosmeticEnabled: res.cosmeticEnabled !== false,
          popupBlockerEnabled: res.popupBlockerEnabled !== false,
          cookieBannersEnabled: res.cookieBannersEnabled !== false,
          annoyancesEnabled: res.annoyancesEnabled !== false,
          antiAdblockEnabled: res.antiAdblockEnabled !== false,
          hasTextEnabled: res.hasTextEnabled !== false,
          whitelist: res.whitelist || [],
          customCosmetic: res.customCosmetic || [],
        };
        applyCosmetic(state);
      }
    );
  }

  loadAndApply();

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (
      changes.enabled ||
      changes.cosmeticEnabled ||
      changes.popupBlockerEnabled ||
      changes.cookieBannersEnabled ||
      changes.annoyancesEnabled ||
      changes.antiAdblockEnabled ||
      changes.hasTextEnabled ||
      changes.whitelist ||
      changes.customCosmetic
    ) {
      loadAndApply();
    }
  });
})();
