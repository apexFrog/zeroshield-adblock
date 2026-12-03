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
