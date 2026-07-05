(function () {
  "use strict";

  var script =
    document.currentScript ||
    (function () {
      var s = document.getElementsByTagName("script");
      return s[s.length - 1];
    })();

  var key = script.getAttribute("data-key");
  var accent = script.getAttribute("data-accent") || "#4f46e5";
  if (!key) {
    console.error("[Docent] widget.js: missing data-key");
    return;
  }

  var base;
  try {
    base = new URL(script.src).origin;
  } catch (e) {
    base = "";
  }
  var iframeSrc = base + "/embed/" + encodeURIComponent(key);

  var CHAT_ICON =
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  var CLOSE_ICON =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  var Z = 2147483000;
  var open = false;

  var launcher = document.createElement("button");
  launcher.setAttribute("aria-label", "Open chat");
  launcher.innerHTML = CHAT_ICON;
  setStyle(launcher, {
    position: "fixed",
    bottom: "20px",
    right: "20px",
    width: "56px",
    height: "56px",
    borderRadius: "50%",
    background: accent,
    color: "#fff",
    border: "none",
    cursor: "pointer",
    boxShadow: "0 6px 20px rgba(0,0,0,0.3)",
    zIndex: Z + 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "transform .15s ease",
  });
  launcher.onmouseenter = function () {
    launcher.style.transform = "scale(1.05)";
  };
  launcher.onmouseleave = function () {
    launcher.style.transform = "scale(1)";
  };

  var panel = document.createElement("div");
  setStyle(panel, {
    position: "fixed",
    bottom: "88px",
    right: "20px",
    width: "384px",
    height: "600px",
    maxWidth: "calc(100vw - 40px)",
    maxHeight: "calc(100vh - 120px)",
    borderRadius: "16px",
    overflow: "hidden",
    boxShadow: "0 16px 48px rgba(0,0,0,0.45)",
    zIndex: Z,
    display: "none",
    background: "#051424",
    opacity: "0",
    transform: "translateY(8px)",
    transition: "opacity .18s ease, transform .18s ease",
  });

  var iframe = document.createElement("iframe");
  iframe.src = iframeSrc;
  iframe.title = "Chat";
  iframe.setAttribute("allow", "clipboard-write");
  setStyle(iframe, { width: "100%", height: "100%", border: "none" });
  panel.appendChild(iframe);

  function applyMobile() {
    if (window.innerWidth < 480) {
      setStyle(panel, {
        width: "100vw",
        height: "100vh",
        maxWidth: "100vw",
        maxHeight: "100vh",
        bottom: "0",
        right: "0",
        borderRadius: "0",
      });
    }
  }

  function toggle() {
    open = !open;
    if (open) {
      applyMobile();
      panel.style.display = "block";
      requestAnimationFrame(function () {
        panel.style.opacity = "1";
        panel.style.transform = "translateY(0)";
      });
      launcher.innerHTML = CLOSE_ICON;
    } else {
      panel.style.opacity = "0";
      panel.style.transform = "translateY(8px)";
      launcher.innerHTML = CHAT_ICON;
      setTimeout(function () {
        if (!open) panel.style.display = "none";
      }, 180);
    }
  }

  launcher.addEventListener("click", toggle);
  window.addEventListener("resize", function () {
    if (open) applyMobile();
  });

  function mount() {
    document.body.appendChild(panel);
    document.body.appendChild(launcher);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }

  function setStyle(el, styles) {
    for (var k in styles) el.style[k] = styles[k];
  }
})();
