let currentTab = null;
let currentHost = "";
let currentState = null;

function extractHost(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    return u.hostname.toLowerCase().replace(/^www\./, "");
  } catch (_) {
    return "";
  }
}

function isWhitelisted(host, whitelist) {
  if (!host || !Array.isArray(whitelist)) return false;
  return whitelist.some((w) => host === w || host.endsWith("." + w));
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString("ru-RU");
}

function render(state, meta, tabStat) {
  currentState = state;

  const chkGlobal = document.getElementById("chk-global");
  const chkCosmetic = document.getElementById("chk-cosmetic");
  const powerCard = document.getElementById("power-card");
  const statusTitle = document.getElementById("status-title");
  const siteName = document.getElementById("site-name");
  const btnSite = document.getElementById("btn-site-toggle");
  const btnSiteLabel = document.getElementById("btn-site-toggle-label");
  const btnPicker = document.getElementById("btn-picker");

  chkGlobal.checked = state.enabled;
  chkCosmetic.checked = state.cosmeticEnabled;

  const sitePaused = Boolean(currentHost && isWhitelisted(currentHost, state.whitelist));
  const effectiveActive = state.enabled && !sitePaused;

  siteName.textContent = currentHost || "Системная страница";
  btnSite.disabled = !currentHost || !state.enabled;
  btnPicker.disabled = !currentHost || !effectiveActive;

  powerCard.classList.remove("paused", "disabled");
  btnSite.classList.remove("is-paused");

  if (!state.enabled) {
    powerCard.classList.add("disabled");
    statusTitle.textContent = "Защита отключена";
    btnSiteLabel.textContent = "Глобальная защита выключена";
  } else if (!currentHost) {
    powerCard.classList.add("disabled");
    statusTitle.textContent = "Защита не применяется";
    btnSiteLabel.textContent = "Недоступно на этой странице";
  } else if (sitePaused) {
    powerCard.classList.add("paused");
    btnSite.classList.add("is-paused");
    statusTitle.textContent = "Выключено на этом сайте";
    btnSiteLabel.textContent = "Включить на этом сайте";
  } else {
    statusTitle.textContent = "Защита активна";
    btnSiteLabel.textContent = "Выключить на этом сайте";
  }

  const netCount = tabStat?.network || 0;
  const cosCount = tabStat?.cosmetic || 0;
  const pageBlocked = netCount + cosCount;

  document.getElementById("stat-page").textContent = formatNumber(pageBlocked);
  document.getElementById("stat-page-sub").textContent = `Сеть: ${formatNumber(netCount)} · Косметика: ${formatNumber(cosCount)}`;
  document.getElementById("stat-total").textContent = formatNumber(state.totalBlocked || 0);

  const totalRulesets = Object.keys(meta?.rulesets || {}).length || 6;
  const activeRulesets = (state.enabledRulesets || []).length;
  document.getElementById("stat-lists-sub").textContent = `Списков: ${activeRulesets} / ${totalRulesets}`;

  const totalDomains =
    (meta?.totalDomains || 0) +
    (state.customDomains?.length || 0) +
    (state.importedDomains?.length || 0);
  document.getElementById("db-info").textContent = `В базе: ${formatNumber(totalDomains)} доменов`;
}

async function refresh() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTab = tab || null;
  currentHost = tab ? extractHost(tab.url || "") : "";

  chrome.runtime.sendMessage(
    { type: "GET_STATE", tabId: currentTab?.id },
    (res) => {
      if (res && res.ok) {
        render(res.state, res.meta, res.tabStat);
      }
    }
  );
}

document.getElementById("chk-global").addEventListener("change", (e) => {
  chrome.runtime.sendMessage({ type: "TOGGLE_GLOBAL", enabled: e.target.checked }, () => {
    refresh();
  });
});

document.getElementById("chk-cosmetic").addEventListener("change", (e) => {
  chrome.runtime.sendMessage({ type: "UPDATE_SETTINGS", cosmeticEnabled: e.target.checked }, () => {
    refresh();
  });
});

document.getElementById("btn-site-toggle").addEventListener("click", () => {
  if (!currentHost || !currentState) return;
  const currentlyWhitelisted = isWhitelisted(currentHost, currentState.whitelist);
  chrome.runtime.sendMessage(
    {
      type: "TOGGLE_SITE_WHITELIST",
      domain: currentHost,
      whitelisted: !currentlyWhitelisted,
    },
    () => {
      refresh();
      if (currentTab?.id) {
        chrome.tabs.reload(currentTab.id);
      }
    }
  );
});

document.getElementById("btn-picker").addEventListener("click", () => {
  if (!currentTab?.id) return;
  chrome.runtime.sendMessage({ type: "START_PICKER", tabId: currentTab.id }, () => {
    window.close();
  });
});

document.getElementById("btn-options").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

document.getElementById("btn-open-options").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

refresh();
