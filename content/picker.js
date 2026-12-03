(() => {
  if (window.__ZEROSHIELD_PICKER_ACTIVE__) return;
  window.__ZEROSHIELD_PICKER_ACTIVE__ = true;

  const hostname = (location.hostname || "").toLowerCase().replace(/^www\./, "");
  let currentEl = null;
  let locked = false;

  const highlight = document.createElement("div");
  Object.assign(highlight.style, {
    position: "fixed",
    zIndex: "2147483646",
    pointerEvents: "none",
    border: "2px solid #e03e3e",
    background: "rgba(224, 62, 62, 0.2)",
    borderRadius: "3px",
    transition: "all 0.05s ease",
    display: "none",
  });

  const panel = document.createElement("div");
  Object.assign(panel.style, {
    position: "fixed",
    bottom: "18px",
    right: "18px",
    zIndex: "2147483647",
    width: "352px",
    background: "#16181b",
    color: "#e6e8ec",
    border: "1px solid #2e323a",
    borderRadius: "6px",
    padding: "14px 16px",
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif",
    fontSize: "13px",
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.35)",
  });

  panel.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
      <strong style="font-size:13.5px;font-weight:600;color:#e6e8ec;">ZeroShield: выбор элемента</strong>
      <span style="font-size:11px;color:#868c98;">Esc: отмена</span>
    </div>
    <div id="zs-picker-hint" style="color:#a1a7b3;font-size:12px;margin-bottom:8px;">
      Наведите на рекламный блок и кликните, чтобы выбрать его.
    </div>
    <input id="zs-picker-selector" type="text" readonly placeholder="CSS-селектор..." style="width:100%;box-sizing:border-box;background:#121315;color:#d6dae2;border:1px solid #2e323a;border-radius:5px;padding:7px 9px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;margin-bottom:10px;outline:none;" />
    <div style="display:flex;gap:8px;justify-content:flex-end;">
      <button id="zs-picker-parent" type="button" style="background:#1f2227;color:#e6e8ec;border:1px solid #393e47;border-radius:5px;padding:6px 10px;cursor:pointer;font-size:12px;">Родитель</button>
      <button id="zs-picker-cancel" type="button" style="background:#1f2227;color:#a1a7b3;border:1px solid #393e47;border-radius:5px;padding:6px 10px;cursor:pointer;font-size:12px;">Отмена</button>
      <button id="zs-picker-hide" type="button" style="background:#e03e3e;color:#ffffff;border:none;border-radius:5px;padding:6px 12px;cursor:pointer;font-weight:500;font-size:12px;">Скрыть</button>
    </div>
  `;

  document.documentElement.appendChild(highlight);
  document.documentElement.appendChild(panel);

  const selectorInput = panel.querySelector("#zs-picker-selector");
  const hintEl = panel.querySelector("#zs-picker-hint");
  const btnParent = panel.querySelector("#zs-picker-parent");
  const btnCancel = panel.querySelector("#zs-picker-cancel");
  const btnHide = panel.querySelector("#zs-picker-hide");

  function cssEscape(str) {
    if (window.CSS && CSS.escape) return CSS.escape(str);
    return str.replace(/([^\w-])/g, "\\$1");
  }

  function buildSelector(el) {
    if (!el || el === document.body || el === document.documentElement) return "";
    if (el.id && !/^\d/.test(el.id)) {
      return `#${cssEscape(el.id)}`;
    }
    const tag = el.tagName.toLowerCase();
    const classes = [...el.classList]
      .filter((c) => c && c.length < 40 && !/^(active|hover|focus|open|show|hidden)$/.test(c))
      .slice(0, 2);
    if (classes.length > 0) {
      const sel = `${tag}.${classes.map(cssEscape).join(".")}`;
      if (document.querySelectorAll(sel).length <= 15) return sel;
    }
    const parts = [];
    let node = el;
    for (let depth = 0; depth < 4 && node && node !== document.body; depth++) {
      let part = node.tagName.toLowerCase();
      if (node.id && !/^\d/.test(node.id)) {
        parts.unshift(`#${cssEscape(node.id)}`);
        break;
      }
      const cls = [...node.classList].filter((c) => c && c.length < 30).slice(0, 1);
      if (cls.length) {
        part += `.${cssEscape(cls[0])}`;
      }
      parts.unshift(part);
      node = node.parentElement;
    }
    return parts.join(" > ");
  }

  function updateHighlight(el) {
    if (!el || panel.contains(el) || el === highlight) return;
    currentEl = el;
    const rect = el.getBoundingClientRect();
    highlight.style.display = "block";
    highlight.style.top = `${rect.top}px`;
    highlight.style.left = `${rect.left}px`;
    highlight.style.width = `${rect.width}px`;
    highlight.style.height = `${rect.height}px`;
    selectorInput.value = buildSelector(el);
  }

  function onMouseMove(e) {
    if (locked) return;
    if (panel.contains(e.target)) return;
    updateHighlight(e.target);
  }

  function onClick(e) {
    if (panel.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    locked = true;
    updateHighlight(e.target);
    hintEl.textContent = "Элемент выбран! Нажмите «Скрыть» или расширьте до родителя.";
  }

  function onKeyDown(e) {
    if (e.key === "Escape") {
      cleanup();
    }
  }

  function cleanup() {
    document.removeEventListener("mousemove", onMouseMove, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("keydown", onKeyDown, true);
    highlight.remove();
    panel.remove();
    window.__ZEROSHIELD_PICKER_ACTIVE__ = false;
  }

  btnParent.addEventListener("click", () => {
    if (currentEl && currentEl.parentElement && currentEl.parentElement !== document.body) {
      locked = true;
      updateHighlight(currentEl.parentElement);
    }
  });

  btnCancel.addEventListener("click", cleanup);

  btnHide.addEventListener("click", () => {
    const sel = selectorInput.value.trim();
    if (!sel) return;
    chrome.runtime.sendMessage(
      { type: "ADD_COSMETIC_RULE", domain: hostname, selector: sel },
      () => {
        cleanup();
      }
    );
  });

  document.addEventListener("mousemove", onMouseMove, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKeyDown, true);
})();
