(function () {
  const cfg = window.TC204Convenors && window.TC204Convenors.config;
  if (!cfg) return;

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  function isUnlocked() {
    try {
      return sessionStorage.getItem(cfg.SESSION_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function setUnlocked() {
    try {
      sessionStorage.setItem(cfg.SESSION_KEY, "1");
    } catch (_) {
      /* sessionStorage may be blocked; still unlock for this page load */
    }
  }

  function showGate() {
    const gate = document.getElementById("convenors-gate");
    const content = document.getElementById("convenors-content");
    if (gate) gate.hidden = false;
    if (content) content.hidden = true;
  }

  function showContent() {
    const gate = document.getElementById("convenors-gate");
    const content = document.getElementById("convenors-content");
    if (gate) gate.hidden = true;
    if (content) content.hidden = false;
  }

  async function tryUnlock(password) {
    const hash = await sha256Hex(password);
    if (hash === cfg.PASSWORD_SHA256) {
      setUnlocked();
      showContent();
      return true;
    }
    return false;
  }

  function init() {
    const gate = document.getElementById("convenors-gate");
    if (!gate) return;

    if (isUnlocked()) {
      showContent();
      return;
    }

    showGate();

    const form = document.getElementById("convenors-gate-form");
    const input = document.getElementById("convenors-password");
    const error = document.getElementById("convenors-gate-error");
    if (!form || !input) return;

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (error) error.hidden = true;
      const ok = await tryUnlock(input.value);
      if (!ok && error) {
        error.hidden = false;
        input.select();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
