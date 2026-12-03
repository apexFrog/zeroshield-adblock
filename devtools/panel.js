const tabId = chrome.devtools.inspectedWindow.tabId;
const tbody = document.getElementById("log-body");
const searchInput = document.getElementById("search");
const cntBlockedEl = document.getElementById("cnt-blocked");
const cntOkEl = document.getElementById("cnt-ok");

let currentFilter = "all";
let dnrLogs = [];
let netLogs = [];

function getHost(url) {
  try {
    return new URL(url).hostname;
  } catch (_) {
    return "";
  }
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function render() {
  const q = searchInput.value.trim().toLowerCase();
  const seenUrls = new Set();
  const merged = [];

  for (const item of dnrLogs) {
    seenUrls.add(item.url);
    merged.push(item);
  }
  for (const item of netLogs) {
    if (!seenUrls.has(item.url)) {
      merged.push(item);
    }
  }

  let blockedCount = 0;
  let okCount = 0;
  const rows = [];

  for (const item of merged) {
    if (item.action === "block") blockedCount++;
    else okCount++;

    if (currentFilter === "block" && item.action !== "block") continue;
    if (currentFilter === "ok" && item.action === "block") continue;

    if (
      q &&
      !(item.url || "").toLowerCase().includes(q) &&
      !(item.domain || "").toLowerCase().includes(q) &&
      !(item.rulesetId || "").toLowerCase().includes(q)
    ) {
      continue;
    }

    const badgeCls = item.action === "block" ? "block" : item.action === "allow" ? "allow" : "ok";
    const badgeLabel = item.action === "block" ? "BLOCK" : item.action === "allow" ? "ALLOW" : "OK";
    const rowCls = item.action === "block" ? "row-block" : "";
    const btnHtml =
      item.action === "block"
        ? `<button class="act-btn" data-act="allow" data-domain="${escapeHtml(item.domain)}">В белый список</button>`
        : `<button class="act-btn" data-act="block" data-domain="${escapeHtml(item.domain)}">Заблокировать</button>`;

    rows.push(`
      <tr class="${rowCls}">
        <td><span class="badge ${badgeCls}">${badgeLabel}</span></td>
        <td>${escapeHtml(item.type)}</td>
        <td title="${escapeHtml(item.domain)}">${escapeHtml(item.domain)}</td>
        <td title="${escapeHtml(item.url)}">${escapeHtml(item.url)}</td>
        <td title="${escapeHtml(item.rulesetId)}">${escapeHtml(item.rulesetId || "—")}</td>
        <td>${item.domain ? btnHtml : ""}</td>
      </tr>
    `);
  }

  cntBlockedEl.textContent = String(blockedCount);
  cntOkEl.textContent = String(okCount);
  tbody.innerHTML = rows.slice(0, 300).join("");
}

function pollDnrLogs() {
  chrome.runtime.sendMessage({ type: "GET_TAB_LOGS", tabId }, (res) => {
    if (chrome.runtime.lastError || !res || !res.ok) return;
    dnrLogs = res.logs || [];
    render();
  });
}

chrome.devtools.network.onRequestFinished.addListener((req) => {
  const url = req.request && req.request.url;
  if (!url || !url.startsWith("http")) return;
  netLogs.unshift({
    time: Date.now(),
    url,
    domain: getHost(url),
    type: req._resourceType || "other",
    rulesetId: "",
    action: "ok",
  });
  if (netLogs.length > 300) netLogs.length = 300;
  render();
});

tbody.addEventListener("click", (e) => {
  const btn = e.target.closest(".act-btn");
  if (!btn) return;
  const domain = btn.dataset.domain;
  const act = btn.dataset.act;
  if (!domain) return;

  if (act === "block") {
    chrome.runtime.sendMessage({ type: "QUICK_BLOCK_DOMAIN", domain }, () => {
      btn.textContent = "Заблокировано ✓";
      btn.disabled = true;
    });
  } else if (act === "allow") {
    chrome.runtime.sendMessage({ type: "TOGGLE_SITE_WHITELIST", domain, whitelisted: true }, () => {
      btn.textContent = "В белом списке ✓";
      btn.disabled = true;
    });
  }
});

document.querySelectorAll(".fbtn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".fbtn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentFilter = btn.dataset.filter;
    render();
  });
});

searchInput.addEventListener("input", render);

document.getElementById("btn-clear").addEventListener("click", () => {
  netLogs = [];
  dnrLogs = [];
  chrome.runtime.sendMessage({ type: "CLEAR_TAB_LOGS", tabId }, render);
});

document.getElementById("btn-reload").addEventListener("click", () => {
  netLogs = [];
  chrome.devtools.inspectedWindow.reload({});
});

pollDnrLogs();
setInterval(pollDnrLogs, 1500);
