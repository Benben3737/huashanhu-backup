(function (global) {
  // Admin-edited copy is baked by the cloud function into copy-data.js
  // (loaded synchronously in <head>) and applied during parsing by the
  // boot observer, so first paint is already the final text: no flash.
  // Here we only finish applying, then refresh the local cache in the
  // background for the next visit. We never swap visible text async.
  var data = global.__HSH_COPY__ || { copies: {}, hidden: [], version: 0 };
  function text(key, fallback) {
    return Object.prototype.hasOwnProperty.call(data.copies || {}, key) ? data.copies[key] : fallback;
  }
  // Auto-tag visible leaf text that has no data-copy yet (newer pages were
  // built without keys, so admin edit mode could not click their body text).
  // Key = page + hash of original text + occurrence: stable across visits
  // as long as the shipped default text is unchanged.
  function hashText(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function tagAuto(root) {
    var page = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "").replace(/[^a-z0-9-]/gi, "") || "index";
    var seen = {};
    var els = (root || document).querySelectorAll("h1,h2,h3,h4,h5,h6,p,span,a,button,label,li,td,th,small,strong,b,em,figcaption,blockquote,div");
    els.forEach(function (el) {
      if (el.hasAttribute("data-copy") || el.hasAttribute("data-id-done")) return;
      if (el.closest(".proto-banner,.hsh-edit-panel,[data-live-courses],[data-admin-main]")) return;
      if (el.hasAttribute("data-admin-edit-toggle") || el.hasAttribute("data-stat-admin")) return;
      var kids = Array.prototype.filter.call(el.children, function (c) { return c.tagName !== "BR"; });
      if (kids.length) return;
      var t = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (!t || t.length > 2000) return;
      var base = "auto." + page + "." + hashText(t);
      seen[base] = (seen[base] || 0) + 1;
      el.setAttribute("data-copy", base + "." + seen[base]);
      el.setAttribute("data-copy-auto", "1");
    });
  }
  function apply() {
    tagAuto(document);
    if (global.__HSH_APPLY_COPY__) global.__HSH_APPLY_COPY__(document);
    if (global.__HSH_COPY_OBSERVER__) {
      global.__HSH_COPY_OBSERVER__.disconnect();
      global.__HSH_COPY_OBSERVER__ = null;
    }
    document.dispatchEvent(new CustomEvent("huashanhu-copy"));
  }
  global.HuashanhuCopy = { text: text, apply: apply, data: data, tagAuto: tagAuto };
  apply();
  // Background cache refresh: next entry applies during parsing.
  try {
    var base = global.HUASHANHU_CLOUDBASE && global.HUASHANHU_CLOUDBASE.functionBase;
    if (base && global.fetch) {
      fetch(base, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "listCopy" }),
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.ok && (d.version || 0) >= (data.version || 0)) {
          localStorage.setItem("hsh.copy.v1", JSON.stringify({ copies: d.copies || {}, hidden: d.hidden || [], version: d.version || 0 }));
        }
      }).catch(function () {});
    }
  } catch (e) {}
})(window);
