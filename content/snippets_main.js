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
    /(popunder|popads|clickadu|propeller|exoclick|juicyads|trafficjunky|doubleclick|adserver|adclick|redirect|out\.php|away\.php|go\.php|\/click\?|aHR0c)/i;

  window.open = function (url, target, features) {
    if (popupBlockerActive) {
      const urlStr = String(url || "");
      const hasUserGesture = Boolean(navigator.userActivation && navigator.userActivation.isActive);
      // Block script-triggered popups without user gesture, or obvious ad/popunder URLs
      if (!hasUserGesture || POPUP_AD_URL_RE.test(urlStr)) {
        return null;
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
