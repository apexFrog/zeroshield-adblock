let appState = null;
let appMeta = null;
let resetConfirmTimer = null;

function fmt(n) {
  return Number(n || 0).toLocaleString("ru-RU");
}

function sendMsg(payload) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(payload, (res) => resolve(res || { ok: false }));
  });
}

// Tab switching
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    const target = document.getElementById(`tab-${btn.dataset.tab}`);
    if (target) target.classList.add("active");
  });
});

function serializeCustomFilters(state) {
  const lines = [];
  for (const d of state.customDomains || []) {
    lines.push(`||${d}^`);
  }
  for (const c of state.customCosmetic || []) {
    lines.push(`${c.domain || ""}##${c.selector}`);
  }
  return lines.join("\n");
}

function updateCustomLineCount() {
  const text = document.getElementById("custom-filters-text").value || "";
  const count = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("!") && !l.startsWith("# ")).length;
  document.getElementById("custom-count").textContent = `Правил: ${fmt(count)}`;
}

function renderWhitelist() {
  const wlBox = document.getElementById("whitelist-items");
  const searchRow = document.getElementById("whitelist-search-row");
  const searchInput = document.getElementById("whitelist-search");

  const wl = appState?.whitelist || [];
  searchRow.hidden = wl.length < 5;
  const query = (searchInput.value || "").trim().toLowerCase();
  const filtered = query ? wl.filter((d) => d.includes(query)) : wl;

  wlBox.innerHTML = "";
  if (wl.length === 0) {
    const empty = document.createElement("div");
    empty.className = "list-empty";
    empty.textContent = "Белый список пуст. Защита работает на всех сайтах.";
    wlBox.appendChild(empty);
    return;
  }

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "list-empty";
    empty.textContent = "Ничего не найдено по запросу.";
    wlBox.appendChild(empty);
    return;
  }

  for (const domain of filtered) {
    const row = document.createElement("div");
    row.className = "list-item";

    const span = document.createElement("span");
    span.textContent = domain;

    const btn = document.createElement("button");
    btn.className = "btn danger small";
    btn.type = "button";
    btn.textContent = "Удалить";
    btn.addEventListener("click", async () => {
      const res = await sendMsg({
        type: "TOGGLE_SITE_WHITELIST",
        domain,
        whitelisted: false,
      });
      if (res.ok) {
        appState = res.state;
        renderAll();
      }
    });

    row.appendChild(span);
    row.appendChild(btn);
    wlBox.appendChild(row);
  }
}

function renderAll() {
  if (!appState || !appMeta) return;

  const totalDomains =
    (appMeta.totalDomains || 0) +
    (appState.customDomains?.length || 0) +
    (appState.importedDomains?.length || 0);

  const totalRulesets = Object.keys(appMeta.rulesets || {}).length || 6;

  document.getElementById("sidebar-db").textContent = `В базе: ${fmt(totalDomains)} доменов`;
  document.getElementById("m-total-blocked").textContent = fmt(appState.totalBlocked || 0);
  document.getElementById("m-total-domains").textContent = fmt(totalDomains);
  document.getElementById("m-active-lists").textContent = `${(appState.enabledRulesets || []).length} / ${totalRulesets}`;
  document.getElementById("m-whitelist").textContent = fmt((appState.whitelist || []).length);

  document.getElementById("opt-enabled").checked = appState.enabled;
  document.getElementById("opt-cosmetic").checked = appState.cosmeticEnabled;
  document.getElementById("opt-cookies").checked = appState.cookieBannersEnabled;
  document.getElementById("opt-annoyances").checked = appState.annoyancesEnabled;
  document.getElementById("opt-antiadblock").checked = appState.antiAdblockEnabled;
  document.getElementById("opt-hastext").checked = appState.hasTextEnabled;
  document.getElementById("opt-popup").checked = appState.popupBlockerEnabled;

  // Rulesets
  const rulesetsContainer = document.getElementById("rulesets-list");
  rulesetsContainer.innerHTML = "";
  const enabledSet = new Set(appState.enabledRulesets || []);

  for (const [id, info] of Object.entries(appMeta.rulesets || {})) {
    const card = document.createElement("div");
    card.className = "ruleset-card";
    card.innerHTML = `
      <div>
        <div class="ruleset-title"></div>
        <div class="ruleset-desc"></div>
        <div class="ruleset-meta">
          <span class="badge">${fmt(info.domains)} доменов</span>
          <span class="badge">${fmt(info.rules)} DNR-правил</span>
          <span class="badge">${info.size_kb} КБ</span>
        </div>
      </div>
      <label style="cursor:pointer;">
        <input type="checkbox" data-ruleset="${id}" ${enabledSet.has(id) ? "checked" : ""} style="display:none;" />
        <span class="switch" style="display:inline-block;"></span>
      </label>
    `;
    card.querySelector(".ruleset-title").textContent = info.name;
    card.querySelector(".ruleset-desc").textContent = info.description;

    const chk = card.querySelector("input");
    chk.addEventListener("change", async (e) => {
      const res = await sendMsg({
        type: "TOGGLE_RULESET",
        rulesetId: id,
        enabled: e.target.checked,
      });
      if (res.ok) {
        appState = res.state;
        renderAll();
      }
    });
    rulesetsContainer.appendChild(card);
  }

  document.getElementById("meta-updated").textContent = appMeta.updatedAt
    ? new Date(appMeta.updatedAt).toLocaleString("ru-RU")
    : "неизвестно";

  renderWhitelist();

  // Custom filters textarea (only fill if not currently focused)
  const customTextarea = document.getElementById("custom-filters-text");
  if (document.activeElement !== customTextarea) {
    customTextarea.value = serializeCustomFilters(appState);
  }
  updateCustomLineCount();

  // Imported hosts count
  document.getElementById("imported-count").textContent = fmt((appState.importedDomains || []).length);
}

async function init() {
  const res = await sendMsg({ type: "GET_STATE" });
  if (res.ok) {
    appState = res.state;
    appMeta = res.meta;
    renderAll();
  }
}

// General toggles
let generalStatusTimer = null;
function showGeneralStatus(text) {
  const el = document.getElementById("general-status");
  if (!el) return;
  el.textContent = text;
  clearTimeout(generalStatusTimer);
  generalStatusTimer = setTimeout(() => {
    el.textContent = "";
  }, 3000);
}

document.getElementById("opt-enabled").addEventListener("change", async (e) => {
  const res = await sendMsg({ type: "TOGGLE_GLOBAL", enabled: e.target.checked });
  if (res.ok) {
    appState = res.state;
    renderAll();
    showGeneralStatus(e.target.checked ? "Защита включена." : "Защита приостановлена.");
  }
});

document.getElementById("opt-cosmetic").addEventListener("change", async (e) => {
  const res = await sendMsg({ type: "UPDATE_SETTINGS", cosmeticEnabled: e.target.checked });
  if (res.ok) {
    appState = res.state;
    renderAll();
    showGeneralStatus("Настройка косметической фильтрации сохранена.");
  }
});

document.getElementById("opt-cookies").addEventListener("change", async (e) => {
  const res = await sendMsg({ type: "UPDATE_SETTINGS", cookieBannersEnabled: e.target.checked });
  if (res.ok) {
    appState = res.state;
    renderAll();
    showGeneralStatus("Настройка Cookie-баннеров сохранена.");
  }
});

document.getElementById("opt-annoyances").addEventListener("change", async (e) => {
  const res = await sendMsg({ type: "UPDATE_SETTINGS", annoyancesEnabled: e.target.checked });
  if (res.ok) {
    appState = res.state;
    renderAll();
    showGeneralStatus("Настройка раздражителей сохранена.");
  }
});

document.getElementById("opt-antiadblock").addEventListener("change", async (e) => {
  const res = await sendMsg({ type: "UPDATE_SETTINGS", antiAdblockEnabled: e.target.checked });
  if (res.ok) {
    appState = res.state;
    renderAll();
    showGeneralStatus("Сохранено — обновите открытые вкладки (F5) для применения.");
  }
});

document.getElementById("opt-hastext").addEventListener("change", async (e) => {
  const res = await sendMsg({ type: "UPDATE_SETTINGS", hasTextEnabled: e.target.checked });
  if (res.ok) {
    appState = res.state;
    renderAll();
    showGeneralStatus("Настройка скрытия по тексту сохранена.");
  }
});

document.getElementById("opt-popup").addEventListener("change", async (e) => {
  const res = await sendMsg({ type: "UPDATE_SETTINGS", popupBlockerEnabled: e.target.checked });
  if (res.ok) {
    appState = res.state;
    renderAll();
    showGeneralStatus("Настройка блокировки всплывающих окон сохранена.");
  }
});

const btnResetStats = document.getElementById("btn-reset-stats");
btnResetStats.addEventListener("click", async () => {
  const statusEl = document.getElementById("general-status");
  if (!btnResetStats.dataset.confirm) {
    btnResetStats.dataset.confirm = "1";
    btnResetStats.textContent = "Нажмите ещё раз для сброса";
    btnResetStats.classList.remove("secondary");
    btnResetStats.classList.add("danger");
    clearTimeout(resetConfirmTimer);
    resetConfirmTimer = setTimeout(() => {
      delete btnResetStats.dataset.confirm;
      btnResetStats.textContent = "Сбросить счётчик статистики";
      btnResetStats.classList.remove("danger");
      btnResetStats.classList.add("secondary");
    }, 3500);
    return;
  }

  clearTimeout(resetConfirmTimer);
  delete btnResetStats.dataset.confirm;
  btnResetStats.textContent = "Сбросить счётчик статистики";
  btnResetStats.classList.remove("danger");
  btnResetStats.classList.add("secondary");

  const res = await sendMsg({ type: "RESET_STATS" });
  if (res.ok) {
    appState = res.state;
    renderAll();
    statusEl.textContent = "Статистика сброшена.";
    setTimeout(() => {
      statusEl.textContent = "";
    }, 3000);
  }
});

// Whitelist add
async function addWhitelist() {
  const input = document.getElementById("whitelist-input");
  const errEl = document.getElementById("whitelist-error");
  const domain = input.value.trim();
  errEl.textContent = "";
  if (!domain) return;

  const res = await sendMsg({
    type: "TOGGLE_SITE_WHITELIST",
    domain,
    whitelisted: true,
  });
  if (res.ok) {
    input.value = "";
    appState = res.state;
    renderAll();
  } else {
    errEl.textContent = res.error || "Введите корректный домен, например example.com";
  }
}

document.getElementById("btn-add-whitelist").addEventListener("click", addWhitelist);
document.getElementById("whitelist-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") addWhitelist();
});
document.getElementById("whitelist-search").addEventListener("input", renderWhitelist);

// Custom filters
document.getElementById("custom-filters-text").addEventListener("input", updateCustomLineCount);

document.getElementById("btn-save-custom").addEventListener("click", async () => {
  const text = document.getElementById("custom-filters-text").value;
  const statusEl = document.getElementById("custom-status");
  const res = await sendMsg({ type: "SET_CUSTOM_FILTERS", text });
  if (res.ok) {
    appState = res.state;
    renderAll();
    statusEl.textContent = `Сохранено: ${res.stats.domains} доменов, ${res.stats.cosmetic} CSS-правил`;
    setTimeout(() => {
      statusEl.textContent = "";
    }, 3500);
  }
});

// Expert 0.0.0.0 list import (URL, presets, file, manual text)
async function importFromUrl(url, triggerBtn = null) {
  const statusEl = document.getElementById("hosts-status");
  if (!url) return;
  if (triggerBtn) triggerBtn.disabled = true;
  statusEl.textContent = "Скачивание и обработка списка...";
  const res = await sendMsg({ type: "IMPORT_HOSTS_URL", url });
  if (triggerBtn) triggerBtn.disabled = false;
  if (res.ok) {
    appState = res.state;
    renderAll();
    statusEl.textContent = `Добавлено ${fmt(res.added)} доменов (всего доп. доменов: ${fmt(res.totalImported)})`;
  } else {
    statusEl.textContent = `Ошибка загрузки: ${res.error || "неизвестно"}`;
  }
}

document.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    importFromUrl(btn.dataset.url, btn);
  });
});

document.getElementById("btn-import-url").addEventListener("click", () => {
  const input = document.getElementById("hosts-url-input");
  const url = input.value.trim();
  if (!url) return;
  importFromUrl(url, document.getElementById("btn-import-url"));
});

document.getElementById("hosts-url-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    document.getElementById("btn-import-url").click();
  }
});

document.getElementById("hosts-file-input").addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    document.getElementById("hosts-text").value = String(reader.result || "");
  };
  reader.readAsText(file);
});

document.getElementById("btn-import-hosts").addEventListener("click", async () => {
  const text = document.getElementById("hosts-text").value;
  const statusEl = document.getElementById("hosts-status");
  if (!text.trim()) return;
  statusEl.textContent = "Обработка...";
  const res = await sendMsg({ type: "IMPORT_HOSTS", text });
  if (res.ok) {
    appState = res.state;
    renderAll();
    statusEl.textContent = `Найдено ${fmt(res.added)} доменов (всего импортировано: ${fmt(res.totalImported)})`;
  } else {
    statusEl.textContent = `Ошибка: ${res.error || "неизвестно"}`;
  }
});

document.getElementById("btn-clear-hosts").addEventListener("click", async () => {
  const res = await sendMsg({ type: "CLEAR_IMPORTED_HOSTS" });
  if (res.ok) {
    appState = res.state;
    renderAll();
    document.getElementById("hosts-status").textContent = "Импортированные домены очищены.";
  }
});

document.getElementById("btn-export-hosts").addEventListener("click", () => {
  const domains = [...new Set([...(appState?.importedDomains || []), ...(appState?.customDomains || [])])].sort();
  const content = [
    "# ZeroShield AdBlock - Exported 0.0.0.0 hosts",
    `# Exported at: ${new Date().toISOString()}`,
    `# Domains: ${domains.length}`,
    "",
    ...domains.map((d) => `0.0.0.0 ${d}`),
  ].join("\n");
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "zeroshield-hosts.txt";
  a.click();
  URL.revokeObjectURL(url);
});

init();
