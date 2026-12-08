const ALL_RULESET_IDS = [
  "malw_ru",
  "hosts_local_v3nilla",
  "ru_adlist",
  "global_ads",
  "privacy_trackers",
  "oisd_popups",
  "url_patterns",
  "annoyances",
];

const AD_RESOURCE_TYPES = [
  "sub_frame",
  "stylesheet",
  "script",
  "image",
  "font",
  "object",
  "xmlhttprequest",
  "ping",
  "media",
  "websocket",
  "other",
];

const DEFAULT_STATE = {
  enabled: true,
  cosmeticEnabled: true,
  popupBlockerEnabled: true,
  cookieBannersEnabled: true,
  annoyancesEnabled: true,
  antiAdblockEnabled: true,
  hasTextEnabled: true,
  enabledRulesets: [...ALL_RULESET_IDS],
  whitelist: [],
  customDomains: [],
  importedDomains: [],
  customCosmetic: [],
  totalBlocked: 0,
  schemaVersion: 2,
};

const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const NEVER_BLOCK = new Set([
  "localhost",
  "localhost.localdomain",
  "local",
  "ip6-localhost",
  "ip6-loopback",
]);

const MAX_LOG_PER_TAB = 300;
const tabStats = new Map();
const tabLogs = new Map();

let cosmeticCache = null;
let extraCosmeticCache = null;
let snippetsCache = null;

async function loadJsonAsset(path, fallback) {
  try {
    const res = await fetch(chrome.runtime.getURL(path));
    return await res.json();
  } catch (_) {
    return fallback;
  }
}

async function loadCosmeticRules() {
  if (!cosmeticCache) {
    cosmeticCache = await loadJsonAsset("rules/cosmetic_rules.json", {
      global: [],
      domains: {},
      wildcards: {},
      tlds: {},
      styles: {},
      wildcardStyles: {},
      tldStyles: {},
      hasText: [],
    });
  }
  return cosmeticCache;
}

async function loadExtraCosmetic() {
  if (!extraCosmeticCache) {
    extraCosmeticCache = await loadJsonAsset("rules/cookie_annoyances_cosmetic.json", {
      cookies: { global: [], domains: {} },
      annoyances: { global: [], domains: {} },
    });
  }
  return extraCosmeticCache;
}

async function loadSnippets() {
  if (!snippetsCache) {
    snippetsCache = await loadJsonAsset("rules/snippets.json", {
      domains: {},
      wildcards: {},
    });
  }
  return snippetsCache;
}

function getCosmeticForHost(cache, extraCache, host, includeCookies, includeAnnoyances) {
  const siteSelectors = [];
  const styleRules = [];
  const extraSelectors = [];
  const matchedHasText = [];
  const domainExc = new Set();
  const cookieExc = new Set();
  const annoyanceExc = new Set();

  if (host && cache) {
    const cleanHost = host.toLowerCase().replace(/^www\./, "");
    const parts = cleanHost.split(".");
    const tld = parts[parts.length - 1] || "";

    // 1. Exact & parent domains
    for (let i = 0; i <= parts.length - 2; i++) {
      const candidate = parts.slice(i).join(".");
      if (cache.domains && Array.isArray(cache.domains[candidate])) {
        siteSelectors.push(...cache.domains[candidate]);
      }
      if (cache.domainExceptions && Array.isArray(cache.domainExceptions[candidate])) {
        for (const s of cache.domainExceptions[candidate]) domainExc.add(s);
      }
      if (cache.styles && Array.isArray(cache.styles[candidate])) {
        styleRules.push(...cache.styles[candidate]);
      }
      if (includeCookies && extraCache?.cookies?.domains?.[candidate]) {
        extraSelectors.push(...extraCache.cookies.domains[candidate]);
      }
      if (includeCookies && extraCache?.cookies?.domainExceptions?.[candidate]) {
        for (const s of extraCache.cookies.domainExceptions[candidate]) cookieExc.add(s);
      }
      if (includeAnnoyances && extraCache?.annoyances?.domains?.[candidate]) {
        extraSelectors.push(...extraCache.annoyances.domains[candidate]);
      }
      if (includeAnnoyances && extraCache?.annoyances?.domainExceptions?.[candidate]) {
        for (const s of extraCache.annoyances.domainExceptions[candidate]) annoyanceExc.add(s);
      }
    }

    // 2. Wildcard TLD matches (e.g. "rezka.*" -> prefix "rezka")
    if (parts.length >= 2) {
      for (let i = 0; i <= parts.length - 2; i++) {
        const prefix = parts.slice(i, parts.length - 1).join(".");
        if (cache.wildcards && Array.isArray(cache.wildcards[prefix])) {
          siteSelectors.push(...cache.wildcards[prefix]);
        }
        if (cache.wildcardStyles && Array.isArray(cache.wildcardStyles[prefix])) {
          styleRules.push(...cache.wildcardStyles[prefix]);
        }
      }
    }

    // 3. TLD-scoped rules (e.g. "fi", "ag", "com")
    if (tld) {
      if (cache.tlds && Array.isArray(cache.tlds[tld])) {
        siteSelectors.push(...cache.tlds[tld]);
      }
      if (cache.tldStyles && Array.isArray(cache.tldStyles[tld])) {
        styleRules.push(...cache.tldStyles[tld]);
      }
    }

    // 4. :has-text(...) rules matching this host
    if (Array.isArray(cache.hasText)) {
      for (const r of cache.hasText) {
        if (!r.domain) {
          matchedHasText.push(r);
        } else if (r.domain.endsWith(".*")) {
          const pref = r.domain.slice(0, -2);
          if (cleanHost.startsWith(pref + ".") || cleanHost.includes("." + pref + ".")) {
            matchedHasText.push(r);
          }
        } else if (cleanHost === r.domain || cleanHost.endsWith("." + r.domain)) {
          matchedHasText.push(r);
        }
      }
    }
  }

  if (includeCookies && extraCache?.cookies?.global) {
    for (const s of extraCache.cookies.global) {
      if (!cookieExc.has(s) && !domainExc.has(s)) extraSelectors.push(s);
    }
  }
  if (includeAnnoyances && extraCache?.annoyances?.global) {
    for (const s of extraCache.annoyances.global) {
      if (!annoyanceExc.has(s) && !domainExc.has(s)) extraSelectors.push(s);
    }
  }

  const rawGlobal = (cache && cache.global) || [];
  const filteredGlobal = domainExc.size > 0 ? rawGlobal.filter((s) => !domainExc.has(s)) : rawGlobal;
  const filteredSite = domainExc.size > 0 ? siteSelectors.filter((s) => !domainExc.has(s)) : siteSelectors;
  const filteredExtra =
    cookieExc.size > 0 || annoyanceExc.size > 0 || domainExc.size > 0
      ? extraSelectors.filter((s) => !cookieExc.has(s) && !annoyanceExc.has(s) && !domainExc.has(s))
      : extraSelectors;

  return {
    site: filteredSite,
    styles: styleRules,
    global: filteredGlobal,
    extra: filteredExtra,
    hasText: matchedHasText,
  };
}

function getSnippetsForHost(cache, host) {
  const out = [];
  if (!host || !cache) return out;
  const cleanHost = host.toLowerCase().replace(/^www\./, "");
  const parts = cleanHost.split(".");

  for (let i = 0; i <= parts.length - 2; i++) {
    const candidate = parts.slice(i).join(".");
    if (cache.domains && Array.isArray(cache.domains[candidate])) {
      out.push(...cache.domains[candidate]);
    }
  }
  if (parts.length >= 2) {
    for (let i = 0; i <= parts.length - 2; i++) {
      const prefix = parts.slice(i, parts.length - 1).join(".");
      if (cache.wildcards && Array.isArray(cache.wildcards[prefix])) {
        out.push(...cache.wildcards[prefix]);
      }
    }
  }
  return out;
}

function getTabStat(tabId) {
  if (!tabStats.has(tabId)) {
    tabStats.set(tabId, { network: 0, cosmetic: 0 });
  }
  return tabStats.get(tabId);
}

function pushTabLog(tabId, entry) {
  let list = tabLogs.get(tabId);
  if (!list) {
    list = [];
    tabLogs.set(tabId, list);
  }
  list.unshift(entry);
  if (list.length > MAX_LOG_PER_TAB) {
    list.length = MAX_LOG_PER_TAB;
  }
}

function normalizeDomain(raw) {
  if (!raw || typeof raw !== "string") return null;
  let d = raw.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0].split(":")[0].replace(/\.$/, "");
  if (d.startsWith("www.")) d = d.slice(4);
  if (!d || d.length > 253 || NEVER_BLOCK.has(d)) return null;
  if (!DOMAIN_RE.test(d)) return null;
  return d;
}

function normalizeDomainKeepSub(raw) {
  if (!raw || typeof raw !== "string") return null;
  const d = raw.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0].split(":")[0].replace(/\.$/, "");
  if (!d || d.length > 253 || NEVER_BLOCK.has(d)) return null;
  if (!DOMAIN_RE.test(d)) return null;
  return d;
}

async function getState() {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULT_STATE));
  const merged = { ...DEFAULT_STATE, ...stored };
  // Upgrade v1 -> v2: auto-enable new url_patterns & annoyances rulesets once
  if (!stored.schemaVersion || stored.schemaVersion < 2) {
    const set = new Set(merged.enabledRulesets || ALL_RULESET_IDS);
    set.add("url_patterns");
    set.add("annoyances");
    merged.enabledRulesets = [...set];
    merged.schemaVersion = 2;
    await chrome.storage.local.set({
      enabledRulesets: merged.enabledRulesets,
      schemaVersion: 2,
    });
  }
  return merged;
}

async function saveState(patch) {
  await chrome.storage.local.set(patch);
  return getState();
}

async function syncDnrRules(state) {
  const enableIds = state.enabled ? state.enabledRulesets.filter((id) => ALL_RULESET_IDS.includes(id)) : [];
  const disableIds = ALL_RULESET_IDS.filter((id) => !enableIds.includes(id));

  await chrome.declarativeNetRequest.updateEnabledRulesets({
    enableRulesetIds: enableIds,
    disableRulesetIds: disableIds,
  });

  const existingDynamic = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existingDynamic.map((r) => r.id);
  const addRules = [];

  if (state.enabled) {
    let nextId = 1;

    const cleanWhitelist = [...new Set((state.whitelist || []).map(normalizeDomain).filter(Boolean))];
    if (cleanWhitelist.length > 0) {
      for (let i = 0; i < cleanWhitelist.length; i += 500) {
        addRules.push({
          id: nextId++,
          priority: 1000,
          action: { type: "allow" },
          condition: {
            initiatorDomains: cleanWhitelist.slice(i, i + 500),
          },
        });
      }
    }

    const blockedSet = new Set();
    for (const d of state.customDomains || []) {
      const nd = normalizeDomainKeepSub(d);
      if (nd) blockedSet.add(nd);
    }
    for (const d of state.importedDomains || []) {
      const nd = normalizeDomainKeepSub(d);
      if (nd) blockedSet.add(nd);
    }
    const blockedList = [...blockedSet];
    for (let i = 0; i < blockedList.length; i += 500) {
      addRules.push({
        id: nextId++,
        priority: 10,
        action: { type: "block" },
        condition: {
          requestDomains: blockedList.slice(i, i + 500),
          resourceTypes: AD_RESOURCE_TYPES,
        },
      });
    }
  }

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules,
  });

  try {
    await chrome.declarativeNetRequest.setExtensionActionOptions({
      displayActionCountAsBadgeText: state.enabled,
    });
    await chrome.action.setBadgeBackgroundColor({
      color: state.enabled ? "#e53935" : "#64748b",
    });
  } catch (_) {}
}

function parseHostsText(text) {
  const domains = new Set();
  for (const rawLine of text.split(/\r?\n/)) {
    const clean = rawLine.split("#")[0].split("!")[0].trim();
    if (!clean) continue;

    if (clean.startsWith("||")) {
      const m = clean.match(/^\|\|([a-zA-Z0-9._-]+)\^?/);
      if (m) {
        const d = normalizeDomainKeepSub(m[1]);
        if (d) domains.add(d);
      }
      continue;
    }

    const parts = clean.split(/\s+/);
    if (parts.length >= 2 && (parts[0] === "0.0.0.0" || parts[0] === "127.0.0.1")) {
      for (let i = 1; i < parts.length; i++) {
        const d = normalizeDomainKeepSub(parts[i]);
        if (d) domains.add(d);
      }
    } else if (parts.length === 1) {
      const token = parts[0].replace(/^\*\./, "");
      const d = normalizeDomainKeepSub(token);
      if (d) domains.add(d);
    }
  }
  return [...domains];
}

function parseCustomFiltersText(text) {
  const domains = new Set();
  const cosmetic = [];
  const seenCosmetic = new Set();

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("!") || line.startsWith("# ")) continue;

    const hashIdx = line.indexOf("##");
    if (hashIdx !== -1) {
      const domainPart = line.slice(0, hashIdx).trim().toLowerCase();
      const selectorPart = line.slice(hashIdx + 2).trim();
      if (selectorPart) {
        const key = `${domainPart}##${selectorPart}`;
        if (!seenCosmetic.has(key)) {
          seenCosmetic.add(key);
          cosmetic.push({ domain: domainPart, selector: selectorPart });
        }
      }
      continue;
    }

    const parsed = parseHostsText(line);
    for (const d of parsed) domains.add(d);
  }

  return { domains: [...domains], cosmetic };
}

async function loadMeta() {
  return loadJsonAsset("rules/meta.json", {
    totalDomains: 0,
    totalRules: 0,
    rulesets: {},
    updatedAt: null,
  });
}

if (chrome.declarativeNetRequest && chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener((info) => {
    const isAllow = info.rule && info.rule.action && info.rule.action.type === "allow";
    const tabId = info.request && typeof info.request.tabId === "number" ? info.request.tabId : -1;
    const reqUrl = (info.request && info.request.url) || "";
    const rType = (info.request && info.request.type) || "other";

    let reqHost = "";
    try {
      reqHost = new URL(reqUrl).hostname;
    } catch (_) {}

    if (tabId >= 0) {
      pushTabLog(tabId, {
        time: Date.now(),
        url: reqUrl,
        domain: reqHost,
        type: rType,
        rulesetId: (info.rule && info.rule.rulesetId) || "dynamic",
        ruleId: (info.rule && info.rule.ruleId) || 0,
        action: isAllow ? "allow" : "block",
      });
    }

    if (isAllow) return;

    if (tabId >= 0) {
      const stat = getTabStat(tabId);
      stat.network += 1;

      if (
        reqUrl &&
        (rType === "image" ||
          rType === "sub_frame" ||
          rType === "object" ||
          rType === "media" ||
          rType === "script")
      ) {
        chrome.tabs
          .sendMessage(tabId, {
            type: "COLLAPSE_URL",
            url: reqUrl,
            resourceType: rType,
          })
          .catch(() => {});
      }
    }

    chrome.storage.local.get(["totalBlocked"], (res) => {
      chrome.storage.local.set({ totalBlocked: (res.totalBlocked || 0) + 1 });
    });
  });
}

chrome.tabs.onRemoved.addListener((tabId) => {
  tabStats.delete(tabId);
  tabLogs.delete(tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading") {
    tabStats.set(tabId, { network: 0, cosmetic: 0 });
    tabLogs.set(tabId, []);
  }
});

chrome.runtime.onInstalled.addListener(async () => {
  const state = await getState();
  await saveState(state);
  await syncDnrRules(state);

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "zeroshield-pick-element",
      title: "ZeroShield: скрыть элемент на странице",
      contexts: ["page", "image", "frame", "link"],
    });
  });
});

chrome.runtime.onStartup.addListener(async () => {
  const state = await getState();
  await syncDnrRules(state);
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "zeroshield-pick-element" && tab && tab.id) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content/picker.js"],
      });
    } catch (_) {}
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      switch (msg.type) {
        case "GET_STATE": {
          const [state, meta] = await Promise.all([getState(), loadMeta()]);
          let tabStat = { network: 0, cosmetic: 0 };
          if (typeof msg.tabId === "number") {
            tabStat = getTabStat(msg.tabId);
          }
          sendResponse({ ok: true, state, meta, tabStat });
          break;
        }

        case "TOGGLE_GLOBAL": {
          const state = await saveState({ enabled: Boolean(msg.enabled) });
          await syncDnrRules(state);
          sendResponse({ ok: true, state });
          break;
        }

        case "UPDATE_SETTINGS": {
          const patch = {};
          for (const key of [
            "cosmeticEnabled",
            "popupBlockerEnabled",
            "cookieBannersEnabled",
            "annoyancesEnabled",
            "antiAdblockEnabled",
            "hasTextEnabled",
          ]) {
            if (typeof msg[key] === "boolean") patch[key] = msg[key];
          }
          const state = await saveState(patch);
          sendResponse({ ok: true, state });
          break;
        }

        case "TOGGLE_SITE_WHITELIST": {
          const domain = normalizeDomain(msg.domain);
          if (!domain) {
            sendResponse({ ok: false, error: "Некорректный домен" });
            break;
          }
          const current = await getState();
          const set = new Set(current.whitelist || []);
          if (msg.whitelisted) set.add(domain);
          else set.delete(domain);
          const state = await saveState({ whitelist: [...set].sort() });
          await syncDnrRules(state);
          sendResponse({ ok: true, state });
          break;
        }

        case "TOGGLE_RULESET": {
          const current = await getState();
          const set = new Set(current.enabledRulesets || []);
          if (msg.enabled) set.add(msg.rulesetId);
          else set.delete(msg.rulesetId);
          const state = await saveState({ enabledRulesets: [...set] });
          await syncDnrRules(state);
          sendResponse({ ok: true, state });
          break;
        }

        case "SET_CUSTOM_FILTERS": {
          const { domains, cosmetic } = parseCustomFiltersText(msg.text || "");
          const state = await saveState({
            customDomains: domains,
            customCosmetic: cosmetic,
          });
          await syncDnrRules(state);
          sendResponse({ ok: true, state, stats: { domains: domains.length, cosmetic: cosmetic.length } });
          break;
        }

        case "QUICK_BLOCK_DOMAIN": {
          const d = normalizeDomainKeepSub(msg.domain);
          if (!d) {
            sendResponse({ ok: false, error: "Некорректный домен" });
            break;
          }
          const current = await getState();
          const set = new Set(current.customDomains || []);
          set.add(d);
          const state = await saveState({ customDomains: [...set].sort() });
          await syncDnrRules(state);
          sendResponse({ ok: true, state });
          break;
        }

        case "ADD_COSMETIC_RULE": {
          const domain = (msg.domain || "").trim().toLowerCase().replace(/^www\./, "");
          const selector = (msg.selector || "").trim();
          if (!selector) {
            sendResponse({ ok: false, error: "Пустой селектор" });
            break;
          }
          const current = await getState();
          const list = [...(current.customCosmetic || [])];
          if (!list.some((r) => r.domain === domain && r.selector === selector)) {
            list.push({ domain, selector });
          }
          const state = await saveState({ customCosmetic: list });
          sendResponse({ ok: true, state });
          break;
        }

        case "IMPORT_HOSTS": {
          const parsed = parseHostsText(msg.text || "");
          const current = await getState();
          const merged = new Set([...(current.importedDomains || []), ...parsed]);
          const state = await saveState({ importedDomains: [...merged] });
          await syncDnrRules(state);
          sendResponse({ ok: true, state, added: parsed.length, totalImported: merged.size });
          break;
        }

        case "IMPORT_HOSTS_URL": {
          const url = String(msg.url || "").trim();
          if (!/^https?:\/\//i.test(url)) {
            sendResponse({ ok: false, error: "Укажите корректную ссылку (http:// или https://)" });
            break;
          }
          const resp = await fetch(url);
          if (!resp.ok) {
            sendResponse({ ok: false, error: `Сервер вернул статус ${resp.status}` });
            break;
          }
          const text = await resp.text();
          const parsed = parseHostsText(text);
          const current = await getState();
          const merged = new Set([...(current.importedDomains || []), ...parsed]);
          const state = await saveState({ importedDomains: [...merged] });
          await syncDnrRules(state);
          sendResponse({ ok: true, state, added: parsed.length, totalImported: merged.size });
          break;
        }

        case "CLEAR_IMPORTED_HOSTS": {
          const state = await saveState({ importedDomains: [] });
          await syncDnrRules(state);
          sendResponse({ ok: true, state });
          break;
        }

        case "RESET_STATS": {
          const state = await saveState({ totalBlocked: 0 });
          tabStats.clear();
          sendResponse({ ok: true, state });
          break;
        }

        case "START_PICKER": {
          if (typeof msg.tabId === "number") {
            await chrome.scripting.executeScript({
              target: { tabId: msg.tabId },
              files: ["content/picker.js"],
            });
          }
          sendResponse({ ok: true });
          break;
        }

        case "COSMETIC_HIDES": {
          if (sender.tab && typeof sender.tab.id === "number") {
            const stat = getTabStat(sender.tab.id);
            stat.cosmetic = Math.max(stat.cosmetic, Number(msg.count) || 0);
          }
          sendResponse({ ok: true });
          break;
        }

        case "GET_COSMETIC_FOR_HOST": {
          const [cache, extraCache] = await Promise.all([loadCosmeticRules(), loadExtraCosmetic()]);
          const result = getCosmeticForHost(
            cache,
            extraCache,
            msg.host || "",
            Boolean(msg.cookies),
            Boolean(msg.annoyances)
          );
          sendResponse({
            ok: true,
            site: result.site,
            styles: result.styles,
            global: result.global,
            extra: result.extra,
            hasText: result.hasText,
          });
          break;
        }

        case "GET_SNIPPETS_FOR_HOST": {
          const cache = await loadSnippets();
          const snippets = getSnippetsForHost(cache, msg.host || "");
          sendResponse({ ok: true, snippets });
          break;
        }

        case "GET_TAB_LOGS": {
          const logs = typeof msg.tabId === "number" ? tabLogs.get(msg.tabId) || [] : [];
          sendResponse({ ok: true, logs });
          break;
        }

        case "CLEAR_TAB_LOGS": {
          if (typeof msg.tabId === "number") tabLogs.set(msg.tabId, []);
          sendResponse({ ok: true });
          break;
        }

        default:
          sendResponse({ ok: false, error: "Unknown message type" });
      }
    } catch (err) {
      sendResponse({ ok: false, error: String(err) });
    }
  })();
  return true;
});
