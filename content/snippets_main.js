(() => {
  if (window.__ZEROSHIELD_SNIPPETS_READY__) return;
  window.__ZEROSHIELD_SNIPPETS_READY__ = true;

  const MAGIC = "ZeroShieldAbort_" + Math.random().toString(36).slice(2);

  // Suppress only our own intentional snippet-abort errors from polluting the console
  window.addEventListener(
    "error",
    (e) => {
      if (e && typeof e.message === "string" && e.message.includes(MAGIC)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );

  function parseValue(raw) {
    if (raw === "undefined") return undefined;
    if (raw === "null") return null;
    if (raw === "true") return true;
    if (raw === "false") return false;
    if (raw === "noopFunc") return () => {};
    if (raw === "trueFunc") return () => true;
    if (raw === "falseFunc") return () => false;
    if (raw === "emptyObj") return {};
    if (raw === "emptyArr") return [];
    if (raw === "''" || raw === '""') return "";
    if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
    return raw;
  }

  function runSetConstant(chain, rawVal) {
    if (!chain || chain.startsWith("__proto__")) return;
    const val = parseValue(rawVal);
    const parts = chain.split(".");
    let owner = window;

    // Handle Object.prototype.* safely
    if (parts[0] === "Object" && parts[1] === "prototype" && parts.length === 3) {
      try {
        Object.defineProperty(Object.prototype, parts[2], {
          get() {
            return val;
          },
          set() {},
          configurable: true,
        });
      } catch (_) {}
      return;
    }

    for (let i = 0; i < parts.length - 1; i++) {
      const key = parts[i];
      if (!(key in owner) || owner[key] == null) {
        try {
          owner[key] = {};
        } catch (_) {
          return;
        }
      }
      owner = owner[key];
      if (typeof owner !== "object" && typeof owner !== "function") return;
    }

    const prop = parts[parts.length - 1];
    try {
      Object.defineProperty(owner, prop, {
        get() {
          return val;
        },
        set() {},
        configurable: true,
      });
    } catch (_) {}
  }

  function runAbortOnPropertyRead(chain) {
    if (!chain) return;
    const parts = chain.split(".");
    let owner = window;
    for (let i = 0; i < parts.length - 1; i++) {
      const key = parts[i];
      if (!owner || typeof owner !== "object") return;
      if (!(key in owner)) return;
      owner = owner[key];
    }
    const prop = parts[parts.length - 1];
    if (!owner) return;
    try {
      Object.defineProperty(owner, prop, {
        get() {
          throw new ReferenceError(MAGIC);
        },
        set() {},
        configurable: true,
      });
    } catch (_) {}
  }

  function runAbortCurrentInlineScript(propChain, search) {
    if (!propChain || !search) return;
    const isRegex = search.startsWith("/") && search.endsWith("/") && search.length > 2;
    let matcher = null;
    if (isRegex) {
      try {
        const re = new RegExp(search.slice(1, -1));
        matcher = (txt) => re.test(txt);
      } catch (_) {
        return;
      }
    } else {
      matcher = (txt) => txt.includes(search);
    }

    const parts = propChain.split(".");
    let owner = window;
    for (let i = 0; i < parts.length - 1; i++) {
      owner = owner && owner[parts[i]];
    }
    const prop = parts[parts.length - 1];
    if (!owner || !(prop in owner)) return;

    const orig = owner[prop];
    if (typeof orig === "function") {
      try {
        owner[prop] = function (...args) {
          const cur = document.currentScript;
          if (cur && !cur.src && cur.textContent && matcher(cur.textContent)) {
            throw new ReferenceError(MAGIC);
          }
          return orig.apply(this, args);
        };
      } catch (_) {}
    } else {
      try {
        let currentVal = orig;
        Object.defineProperty(owner, prop, {
          get() {
            const cur = document.currentScript;
            if (cur && !cur.src && cur.textContent && matcher(cur.textContent)) {
              throw new ReferenceError(MAGIC);
            }
            return currentVal;
          },
          set(v) {
            currentVal = v;
          },
          configurable: true,
        });
      } catch (_) {}
    }
  }

  function runNoevalIf(needle) {
    if (!needle) return;
    const origEval = window.eval;
    window.eval = function (code) {
      if (typeof code === "string" && code.includes(needle)) {
        return undefined;
      }
      return origEval.call(this, code);
    };
  }

  function deletePath(root, pathParts) {
    if (!root || typeof root !== "object" || pathParts.length === 0) return;
    let cur = root;
    for (let i = 0; i < pathParts.length - 1; i++) {
      const key = pathParts[i];
      if (key === "*" && Array.isArray(cur)) {
        const rest = pathParts.slice(i + 1);
        for (const item of cur) deletePath(item, rest);
        return;
      }
      if (cur == null || typeof cur !== "object" || !(key in cur)) return;
      cur = cur[key];
    }
    const last = pathParts[pathParts.length - 1];
    if (cur && typeof cur === "object" && last in cur) {
      try {
        delete cur[last];
      } catch (_) {}
    }
  }

  const jsonPrunePaths = [];
  let jsonParseHooked = false;
  let youtubePruneEnabled = false;

  const YT_AD_KEYS = [
    ["adPlacements"],
    ["playerAds"],
    ["adSlots"],
    ["adBreakHeartbeatParams"],
    ["playerResponse", "adPlacements"],
    ["playerResponse", "playerAds"],
    ["playerResponse", "adSlots"],
    ["playerResponse", "adBreakHeartbeatParams"],
  ];

  function isYouTubeShortsAdEntry(item) {
    if (!item || typeof item !== "object") return false;
    const cmd = item.command;
    if (cmd && typeof cmd === "object") {
      if ("adSlotRenderer" in cmd || "reelAdRenderer" in cmd) return true;
      const ep = cmd.reelWatchEndpoint || cmd.shortsWatchEndpoint;
      if (ep && typeof ep === "object") {
        const acp = ep.adClientParams;
        if (
          acp &&
          typeof acp === "object" &&
          (acp.isAd === true || "adParams" in acp || "serializedAdClientParams" in acp)
        ) {
          return true;
        }
        if (ep.adParams || ep.adSlotRenderer) return true;
      }
    }
    const directEp = item.reelWatchEndpoint || item.shortsWatchEndpoint;
    if (directEp && typeof directEp === "object") {
      const acp = directEp.adClientParams;
      if (
        acp &&
        typeof acp === "object" &&
        (acp.isAd === true || "adParams" in acp || "serializedAdClientParams" in acp)
      ) {
        return true;
      }
      if (directEp.adParams || directEp.adSlotRenderer) return true;
    }
    return false;
  }

  function isYouTubeAdItem(item) {
    if (!item || typeof item !== "object") return false;
    if (
      "adSlotRenderer" in item ||
      "reelAdRenderer" in item ||
      "promotedSparklesWebRenderer" in item ||
      "promotedVideoRenderer" in item ||
      "searchPyvRenderer" in item ||
      "displayAdRenderer" in item ||
      "inFeedAdLayoutRenderer" in item ||
      "bannerPromoRenderer" in item ||
      "statementBannerRenderer" in item ||
      "brandVideoSingletonRenderer" in item
    ) {
      return true;
    }
    if (isYouTubeShortsAdEntry(item)) {
      return true;
    }
    const richContent =
      (item.richItemRenderer && item.richItemRenderer.content) ||
      (item.richSectionRenderer && item.richSectionRenderer.content);
    if (richContent && typeof richContent === "object") {
      if (
        "adSlotRenderer" in richContent ||
        "reelAdRenderer" in richContent ||
        "displayAdRenderer" in richContent ||
        "inFeedAdLayoutRenderer" in richContent ||
        "promotedSparklesWebRenderer" in richContent ||
        "promotedVideoRenderer" in richContent ||
        "statementBannerRenderer" in richContent ||
        "bannerPromoRenderer" in richContent ||
        "brandVideoSingletonRenderer" in richContent
      ) {
        return true;
      }
    }
    return false;
  }

  const SKIP_WALK_KEYS = new Set([
    "thumbnails",
    "runs",
    "formats",
    "adaptiveFormats",
    "streamingData",
    "storyboards",
    "captions",
    "videoDetails",
    "playbackTracking",
    "microformat",
    "trackingParams",
    "clickTrackingParams",
    "loggingDirectives",
    "navigationEndpoint",
    "serviceEndpoint",
    "responseContext",
  ]);

  function stripYouTubeFeedAds(node, depth = 0) {
    if (!node || typeof node !== "object" || depth > 14) return;
    if (Array.isArray(node)) {
      let writeIdx = 0;
      for (let i = 0; i < node.length; i++) {
        const el = node[i];
        if (isYouTubeAdItem(el)) continue;
        node[writeIdx++] = el;
        if (el && typeof el === "object") {
          stripYouTubeFeedAds(el, depth + 1);
        }
      }
      if (writeIdx !== node.length) {
        node.length = writeIdx;
      }
      return;
    }
    for (const key of Object.keys(node)) {
      if (SKIP_WALK_KEYS.has(key)) continue;
      const val = node[key];
      if (val && typeof val === "object") {
        stripYouTubeFeedAds(val, depth + 1);
      }
    }
  }

  function pruneYouTubePayload(obj) {
    if (!obj || typeof obj !== "object") return obj;
    if (
      "adPlacements" in obj ||
      "playerAds" in obj ||
      "adSlots" in obj ||
      "adBreakHeartbeatParams" in obj ||
      (obj.playerResponse && typeof obj.playerResponse === "object")
    ) {
      for (const path of YT_AD_KEYS) {
        deletePath(obj, path);
      }
    }
    // Strip enforcement / anti-adblock dialog payloads if present
    if (obj.auxiliaryUi && obj.auxiliaryUi.messageRenderers) {
      deletePath(obj, ["auxiliaryUi", "messageRenderers", "bkaEnforcementMessageViewModel"]);
    }
    // Strip YouTube Shorts sequence ad entries (reel_watch_sequence)
    if (Array.isArray(obj.entries)) {
      let writeIdx = 0;
      for (let i = 0; i < obj.entries.length; i++) {
        const entry = obj.entries[i];
        if (isYouTubeAdItem(entry)) continue;
        obj.entries[writeIdx++] = entry;
      }
      if (writeIdx !== obj.entries.length) {
        obj.entries.length = writeIdx;
      }
    }
    // Strip homepage / browse / search / next ad slots before YouTube builds empty grid tiles
    if (
      "contents" in obj ||
      "onResponseReceivedActions" in obj ||
      "onResponseReceivedEndpoints" in obj ||
      "onResponseReceivedCommands" in obj
    ) {
      stripYouTubeFeedAds(obj, 0);
    }
    return obj;
  }

  function ensureJsonParseHook() {
    if (jsonParseHooked) return;
    jsonParseHooked = true;
    const origParse = JSON.parse;
    JSON.parse = function (...args) {
      const result = origParse.apply(this, args);
      if (result && typeof result === "object") {
        if (youtubePruneEnabled) {
          pruneYouTubePayload(result);
        }
        if (jsonPrunePaths.length > 0) {
          for (const parts of jsonPrunePaths) {
            deletePath(result, parts);
          }
        }
      }
      return result;
    };
  }

  function runJsonPrune(rawPaths) {
    if (!rawPaths) return;
    const paths = String(rawPaths)
      .split(/\s+/)
      .map((p) => p.trim())
      .filter(Boolean);
    for (const p of paths) {
      jsonPrunePaths.push(p.split("."));
    }
    if (paths.length > 0) {
      ensureJsonParseHook();
    }
  }

  // Arm YouTube pre-load JSON pruner synchronously at document_start (like uBO / AdGuard MV3)
  const currentHost = (location.hostname || "").toLowerCase().replace(/^www\./, "");
  const isYouTube =
    currentHost === "youtube.com" ||
    currentHost.endsWith(".youtube.com") ||
    currentHost === "youtu.be";
  const isChatGpt =
    currentHost === "chatgpt.com" ||
    currentHost.endsWith(".chatgpt.com") ||
    currentHost === "chat.openai.com";
  let chatGptAdBlockEnabled = isChatGpt;

  if (isYouTube) {
    youtubePruneEnabled = true;
    ensureJsonParseHook();

    // 1. Intercept window.ytInitialPlayerResponse set by YouTube's inline HTML script
    try {
      let ytPlayerResp = window.ytInitialPlayerResponse;
      if (ytPlayerResp && typeof ytPlayerResp === "object") {
        pruneYouTubePayload(ytPlayerResp);
      }
      Object.defineProperty(window, "ytInitialPlayerResponse", {
        configurable: true,
        enumerable: true,
        get() {
          return ytPlayerResp;
        },
        set(val) {
          if (youtubePruneEnabled && val && typeof val === "object") {
            pruneYouTubePayload(val);
          }
          ytPlayerResp = val;
        },
      });
    } catch (_) {}

    // 1b. Intercept window.ytInitialData to strip homepage/feed ad slots before grid renders
    try {
      let ytInitData = window.ytInitialData;
      if (ytInitData && typeof ytInitData === "object") {
        pruneYouTubePayload(ytInitData);
      }
      Object.defineProperty(window, "ytInitialData", {
        configurable: true,
        enumerable: true,
        get() {
          return ytInitData;
        },
        set(val) {
          if (youtubePruneEnabled && val && typeof val === "object") {
            pruneYouTubePayload(val);
          }
          ytInitData = val;
        },
      });
    } catch (_) {}

    // 2. Intercept Response.prototype.json for /youtubei/v1/player, /next, /browse, /search, /reel/
    try {
      const origRespJson = Response.prototype.json;
      Response.prototype.json = function (...args) {
        const p = origRespJson.apply(this, args);
        if (!youtubePruneEnabled) return p;
        const url = this && typeof this.url === "string" ? this.url : "";
        if (
          url &&
          !url.includes("/youtubei/v1/player") &&
          !url.includes("/youtubei/v1/next") &&
          !url.includes("/youtubei/v1/browse") &&
          !url.includes("/youtubei/v1/search") &&
          !url.includes("/youtubei/v1/reel/")
        ) {
          return p;
        }
        return p.then((data) => {
          if (youtubePruneEnabled && data && typeof data === "object") {
            pruneYouTubePayload(data);
          }
          return data;
        });
      };
    } catch (_) {}
  }

  // Arm ChatGPT ad-endpoint & payload blocker at document_start
  if (isChatGpt) {
    const CHATGPT_AD_URL_RE = /\/backend-api\/(?:bazaar\/conversation\/[^/]+\/ads|ads\/|sponsored)/i;

    try {
      const origFetch = window.fetch;
      window.fetch = function (input, init) {
        if (chatGptAdBlockEnabled) {
          const url = typeof input === "string" ? input : input && typeof input.url === "string" ? input.url : "";
          if (url && CHATGPT_AD_URL_RE.test(url)) {
            return Promise.resolve(
              new Response(JSON.stringify({ ads: [], items: [] }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              })
            );
          }
        }
        return origFetch.apply(this, arguments);
      };
    } catch (_) {}

    function stripChatGptAdUnits(obj, depth = 0) {
      if (!obj || typeof obj !== "object" || depth > 12) return;
      if (Array.isArray(obj)) {
        let w = 0;
        for (let i = 0; i < obj.length; i++) {
          const item = obj[i];
          if (
            item &&
            typeof item === "object" &&
            (item.type === "single_advertiser_ad_unit" ||
              item.content_type === "single_advertiser_ad_unit" ||
              "single_advertiser_ad_unit" in item ||
              "ad_unit" in item)
          ) {
            continue;
          }
          obj[w++] = item;
          if (item && typeof item === "object") stripChatGptAdUnits(item, depth + 1);
        }
        if (w !== obj.length) obj.length = w;
        return;
      }
      for (const k of Object.keys(obj)) {
        if (k === "single_advertiser_ad_unit" || k === "ad_unit" || k === "sponsored_ads") {
          try {
            delete obj[k];
          } catch (_) {}
          continue;
        }
        const v = obj[k];
        if (v && typeof v === "object") stripChatGptAdUnits(v, depth + 1);
      }
    }

    try {
      const origRespJson = Response.prototype.json;
      Response.prototype.json = function (...args) {
        const p = origRespJson.apply(this, args);
        if (!chatGptAdBlockEnabled) return p;
        const url = this && typeof this.url === "string" ? this.url : "";
        if (url && !url.includes("/backend-api/")) return p;
        return p.then((data) => {
          if (chatGptAdBlockEnabled && data && typeof data === "object") {
            stripChatGptAdUnits(data, 0);
          }
          return data;
        });
      };
    } catch (_) {}
  }

  function applySnippets(snippets) {
    if (!Array.isArray(snippets)) return;
    for (const snip of snippets) {
      if (!snip || !snip.name) continue;
      const args = snip.args || [];
      try {
        switch (snip.name) {
          case "set-constant":
            runSetConstant(args[0], args[1]);
            break;
          case "abort-on-property-read":
            runAbortOnPropertyRead(args[0]);
            break;
          case "abort-current-inline-script":
            runAbortCurrentInlineScript(args[0], args[1]);
            break;
          case "noeval-if":
            runNoevalIf(args[0]);
            break;
          case "json-prune":
            runJsonPrune(args[0]);
            break;
        }
      } catch (_) {}
    }
  }

  let popupBlockerActive = false;
  const origWindowOpen = window.open;
  const POPUP_AD_URL_RE =
    /(popunder|popads|clickadu|propeller|exoclick|juicyads|trafficjunky|doubleclick|adserver|adclick|out\.php|away\.php|go\.php|\/click\?)/i;

  const TRUSTED_POPUP_DOMAINS = [
    // Google
    "accounts.google.com",
    "oauth2.googleapis.com",
    "myaccount.google.com",
    "accounts.youtube.com",
    "pay.google.com",
    // Apple & Microsoft
    "appleid.apple.com",
    "idmsa.apple.com",
    "login.microsoftonline.com",
    "login.live.com",
    "account.microsoft.com",
    "login.windows.net",
    // Dev & Social OAuth
    "github.com",
    "gitlab.com",
    "bitbucket.org",
    "discord.com",
    "oauth.telegram.org",
    "steamcommunity.com",
    "store.steampowered.com",
    "id.twitch.tv",
    "facebook.com",
    "instagram.com",
    "twitter.com",
    "x.com",
    "reddit.com",
    "linkedin.com",
    // RU / CIS Auth
    "id.vk.com",
    "oauth.vk.com",
    "login.vk.com",
    "oauth.yandex.ru",
    "passport.yandex.ru",
    "passport.yandex.com",
    "passport.yandex.by",
    "passport.yandex.kz",
    "esia.gosuslugi.ru",
    "gosuslugi.ru",
    "id.sber.ru",
    "id.tbank.ru",
    "id.tinkoff.ru",
    "oauth.mail.ru",
    "account.mail.ru",
    "connect.ok.ru",
    "id.rambler.ru",
    // Enterprise SSO / Auth platforms
    "auth0.com",
    "okta.com",
    "oktapreview.com",
    "clerk.accounts.dev",
    "firebaseapp.com",
    "amazoncognito.com",
    "id.atlassian.com",
    "accounts.spotify.com",
    "login.yahoo.com",
    "slack.com",
    "zoom.us",
    "dropbox.com",
    // Payments / 3DS
    "checkout.stripe.com",
    "paypal.com",
    "yoomoney.ru",
    "yookassa.ru",
    "pay.yandex.ru",
  ];

  function hostMatchesList(host, list) {
    if (!host) return false;
    const clean = host.toLowerCase().replace(/^www\./, "");
    return list.some((d) => clean === d || clean.endsWith("." + d));
  }

  function isTrustedPopup(urlStr) {
    // Allow popups initiated from trusted auth frames (e.g. Google Sign-In iframe)
    if (hostMatchesList(location.hostname, TRUSTED_POPUP_DOMAINS)) {
      return true;
    }
    if (!urlStr) return false;
    try {
      const parsed = new URL(urlStr, location.href);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return false;
      }
      if (hostMatchesList(parsed.hostname, TRUSTED_POPUP_DOMAINS)) {
        return true;
      }
      // Allow standard OAuth / OIDC authorization URLs if not on an ad domain
      if (!POPUP_AD_URL_RE.test(parsed.hostname + parsed.pathname)) {
        const q = parsed.searchParams;
        if (
          (q.has("client_id") && (q.has("redirect_uri") || q.has("response_type"))) ||
          q.has("oauth_token")
        ) {
          return true;
        }
      }
    } catch (_) {}
    return false;
  }

  window.open = function (url, target, features) {
    if (popupBlockerActive) {
      const urlStr = String(url || "");
      if (!isTrustedPopup(urlStr)) {
        const hasUserGesture = Boolean(navigator.userActivation && navigator.userActivation.isActive);
        // Block script-triggered popups without user gesture, or obvious ad/popunder URLs
        if (!hasUserGesture || POPUP_AD_URL_RE.test(urlStr)) {
          return null;
        }
      }
    }
    return origWindowOpen.apply(this, arguments);
  };

  // Listen for snippet & popup-blocker config dispatched from isolated cosmetic.js
  window.addEventListener("zeroshield-run-snippets", (e) => {
    const detail = e && e.detail;
    if (!detail) return;
    if (typeof detail.youtubeAdBlockEnabled === "boolean") {
      youtubePruneEnabled = detail.youtubeAdBlockEnabled;
      chatGptAdBlockEnabled = detail.youtubeAdBlockEnabled;
    }
    if (typeof detail.popupBlockerEnabled === "boolean") {
      popupBlockerActive = detail.popupBlockerEnabled;
    }
    if (detail.universalAntiAdblock) {
      runSetConstant("canRunAds", "true");
      runSetConstant("isAdBlockActive", "false");
      runSetConstant("adblockDetected", "false");
      runSetConstant("adBlockEnabled", "false");
    }
    if (Array.isArray(detail.snippets) && detail.snippets.length > 0) {
      applySnippets(detail.snippets);
    }
  });
})();
