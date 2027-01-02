(function () {
  // Usage beacon (page + hashed visitor only) and admin affordances.
  // Admin rights are decided server-side (whoami); hiding UI is not security.
  function visitorId() {
    try {
      var id = localStorage.getItem("hsh.visitor");
      if (!id) {
        id = "v" + Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem("hsh.visitor", id);
      }
      return id;
    } catch (e) { return ""; }
  }
  function track(type) {
    if (!window.HuashanhuCloud || !window.HuashanhuCloud.track) return;
    window.HuashanhuCloud.track(type, location.pathname.split("/").pop() || "index.html", visitorId()).catch(function () {});
  }
  track("pageview");

  function setAdminStatus(text) {
    var el = document.querySelector("[data-stat-admin]");
    if (el) el.textContent = text;
  }
  var session = window.HuashanhuAuth && window.HuashanhuAuth.session();
  if (!session) {
    if (document.body && document.body.hasAttribute("data-admin-page")) {
      setAdminStatus("未登录");
      showDenied("请先用管理员邮箱完成邀请登录，再打开监控页。");
    }
    return;
  }
  try {
    var flag = "hsh.loginTracked." + (session.sub || "");
    if (!sessionStorage.getItem(flag)) {
      sessionStorage.setItem(flag, "1");
      track("login");
    }
  } catch (e) {}

  // Bind the edit button immediately for a cached admin: it is painted at
  // parse time, and waiting for whoami made clicks do nothing (dead button
  // if whoami was slow or failed). Server still enforces admin on save;
  // whoami below removes the UI if this account is not actually admin.
  try {
    if (session.email && localStorage.getItem("hsh.admin.v1") === session.email) injectAdminUi();
  } catch (e) {}

  if (!window.HuashanhuCloud || !window.HuashanhuCloud.whoami) {
    if (document.body && document.body.hasAttribute("data-admin-page")) {
      setAdminStatus("核验失败");
      showDenied("核验组件没有加载，监控数据不显示。请刷新页面重试。");
    }
    return;
  }
  var whoamiSettled = false;
  var whoamiTimer = setTimeout(function () {
    if (whoamiSettled) return;
    whoamiSettled = true;
    if (document.body && document.body.hasAttribute("data-admin-page")) {
      setAdminStatus("核验超时");
      showDenied("核验管理员身份超时，监控数据不显示。请检查网络后刷新页面重试。");
    }
  }, 8000);
  window.HuashanhuCloud.whoami().then(function (res) {
    if (whoamiSettled) return;
    whoamiSettled = true;
    clearTimeout(whoamiTimer);
    var isAdmin = res.ok && res.data && res.data.isAdmin;
    try { if (isAdmin && session.email) localStorage.setItem("hsh.admin.v1", session.email); else localStorage.removeItem("hsh.admin.v1"); } catch (e) {}
    if (document.body && document.body.hasAttribute("data-admin-page")) {
      if (isAdmin) { setAdminStatus(session.email || "管理员"); loadStats(); }
      else {
        setAdminStatus(res.ok ? "当前账号不是管理员" : "核验失败");
        showDenied("当前登录账号不是管理员，监控数据不显示。管理员邮箱登录后这里才会打开。");
      }
    }
    if (!isAdmin) {
      if (editing) toggleEditMode();
      var deadBtn = document.querySelector("[data-admin-edit-toggle]");
      if (deadBtn) deadBtn.remove();
      var deadNav = document.querySelector("[data-admin-nav]");
      if (deadNav) deadNav.remove();
      return;
    }
    injectAdminUi();
  }).catch(function () {
    if (whoamiSettled) return;
    whoamiSettled = true;
    clearTimeout(whoamiTimer);
    if (document.body && document.body.hasAttribute("data-admin-page")) {
      setAdminStatus("核验失败");
      showDenied("没有连上服务器核验管理员身份，监控数据不显示。");
    }
  });

  function showDenied(message) {
    var box = document.querySelector("[data-admin-denied]");
    var main = document.querySelector("[data-admin-main]");
    if (main) main.hidden = true;
    if (box) { box.hidden = false; box.textContent = message; }
  }

  function injectAdminUi() {
    var nav = document.querySelector("#site-nav");
    if (nav && !nav.querySelector("[data-admin-nav]")) {
      var link = document.createElement("a");
      link.href = "admin.html";
      link.textContent = "监控";
      link.setAttribute("data-admin-nav", "");
      if (/admin\.html$/.test(location.pathname)) link.setAttribute("aria-current", "page");
      nav.appendChild(link);
    }
    var actions = document.querySelector(".header-actions");
    var preBtn = actions && actions.querySelector("[data-admin-edit-toggle]");
    if (preBtn && !preBtn.hasAttribute("data-bound")) { preBtn.setAttribute("data-bound","1"); preBtn.addEventListener("click", toggleEditMode); }
    if (actions && !actions.querySelector("[data-admin-edit-toggle]")) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "text-btn";
      btn.textContent = "编辑文字";
      btn.setAttribute("data-admin-edit-toggle", "");
      btn.addEventListener("click", toggleEditMode);
      actions.appendChild(btn);
    }
  }

  var editing = false;
  var panel = null;
  function toggleEditMode() {
    editing = !editing;
    document.body.classList.toggle("hsh-editing", editing);
    var btn = document.querySelector("[data-admin-edit-toggle]");
    if (btn) btn.textContent = editing ? "退出编辑" : "编辑文字";
    if (!editing) closePanel();
    else {
      ensureStyle();
      if (window.HuashanhuCopy && window.HuashanhuCopy.tagAuto) window.HuashanhuCopy.tagAuto(document);
      var hint = document.createElement("div");
      hint.className = "hsh-edit-hint";
      hint.textContent = "编辑中：点任意虚线框文字即可改，保存后刷新仍是新版。";
      hint.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:18px;z-index:9998;background:rgba(16,20,24,.92);color:#e6e2d8;border:1px solid rgba(142,207,200,.5);border-radius:999px;padding:10px 18px;font-size:14px;pointer-events:none";
      document.body.appendChild(hint);
      setTimeout(function () { hint.remove(); }, 3500);
    }
  }
  function ensureStyle() {
    if (document.getElementById("hsh-admin-style")) return;
    var style = document.createElement("style");
    style.id = "hsh-admin-style";
    style.textContent =
      "body.hsh-editing [data-copy]{outline:1px dashed rgba(142,207,200,.55);outline-offset:2px;cursor:pointer}" +
      "body.hsh-editing [data-copy]:hover{outline-color:#8ecfc8;background:rgba(142,207,200,.08)}" +
      ".hsh-edit-panel{position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:640px;margin:0 auto;background:rgba(16,20,24,.96);color:#e6e2d8;border:1px solid rgba(142,207,200,.4);border-radius:16px;padding:16px;box-shadow:0 18px 50px rgba(0,0,0,.5)}" +
      ".hsh-edit-panel textarea{width:100%;min-height:88px;box-sizing:border-box;background:#0b0d10;color:#e6e2d8;border:1px solid rgba(230,226,216,.25);border-radius:10px;padding:10px;font:inherit}" +
      ".hsh-edit-panel .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}" +
      ".hsh-edit-panel button{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid rgba(142,207,200,.5);background:transparent;color:#e6e2d8;cursor:pointer}" +
      ".hsh-edit-panel button.primary{background:#8ecfc8;color:#0b0d10;border-color:#8ecfc8;font-weight:600}" +
      ".hsh-edit-panel .meta{font-size:12px;opacity:.75;margin-bottom:8px;word-break:break-all}" +
      ".hsh-edit-panel .status{font-size:13px;margin-top:10px;min-height:18px}";
    document.head.appendChild(style);
  }
  document.addEventListener("click", function (event) {
    if (!editing) return;
    if (panel && panel.contains(event.target)) return;
    var el = event.target.closest ? event.target.closest("[data-copy]") : null;
    if (!el) return;
    event.preventDefault();
    event.stopPropagation();
    openPanel(el);
  }, true);

  function openPanel(el) {
    ensureStyle();
    closePanel();
    var key = el.getAttribute("data-copy");
    var data = (window.HuashanhuCopy && window.HuashanhuCopy.data) || { copies: {}, hidden: [] };
    var isHidden = (data.hidden || []).indexOf(key) >= 0;
    panel = document.createElement("div");
    panel.className = "hsh-edit-panel";
    panel.innerHTML =
      '<div class="meta">编辑文字 · ' + key + (isHidden ? "（当前已隐藏）" : "") + "</div>" +
      "<textarea></textarea>" +
      '<div class="row"><button type="button" class="primary" data-act="save">保存到云端</button>' +
      '<button type="button" data-act="hide">删除（隐藏这段）</button>' +
      '<button type="button" data-act="restore">恢复默认</button>' +
      '<button type="button" data-act="cancel">取消</button></div>' +
      '<div class="status" role="status"></div>';
    var textarea = panel.querySelector("textarea");
    textarea.value = el.textContent.trim();
    var status = panel.querySelector(".status");
    panel.addEventListener("click", function (event) {
      var act = event.target.getAttribute && event.target.getAttribute("data-act");
      if (!act) return;
      if (act === "cancel") { closePanel(); return; }
      var payload = { copies: {}, hidden: [], restore: [] };
      if (act === "save") payload.copies[key] = textarea.value.trim();
      if (act === "hide") payload.hidden = [key];
      if (act === "restore") payload.restore = [key];
      status.textContent = "正在保存到云端…";
      window.HuashanhuCloud.adminSaveCopy(payload).then(function (res) {
        if (!res.ok) { status.textContent = "保存失败：" + (res.message || "服务器没有接受。"); return; }
        var d = res.data;
        try {
          localStorage.setItem("hsh.copy.v1", JSON.stringify({ copies: d.copies || {}, hidden: d.hidden || [], version: d.version || Date.now() }));
        } catch (e) {}
        if (act === "save") { el.textContent = textarea.value.trim(); el.style.display = ""; }
        if (act === "hide") el.style.display = "none";
        if (act === "restore") { status.textContent = "已恢复默认，刷新页面看原版文字。"; setTimeout(function () { location.reload(); }, 600); return; }
        status.textContent = d.baked
          ? "已保存到云端并烘焙进页面文件，访客刷新即新版、不闪。"
          : "已保存到云端；烘焙未成功（" + (d.bakeReason || "未知") + "），访客下次进入生效。";
        setTimeout(closePanel, 1400);
      }).catch(function () { status.textContent = "保存失败：没有连上服务器。"; });
    });
    document.body.appendChild(panel);
    textarea.focus();
  }
  function closePanel() { if (panel) { panel.remove(); panel = null; } }

  // ---- monitor page ----
  function fmtTime(ts) {
    if (!ts) return "—";
    var d = new Date(ts);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") +
      " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function loadStats() {
    var main = document.querySelector("[data-admin-main]");
    if (!main) return;
    main.hidden = false;
    window.HuashanhuCloud.adminStats().then(function (res) {
      if (!res.ok) { showDenied("监控数据读取失败：" + (res.message || "服务器没有返回。")); return; }
      renderStats(res.data);
    }).catch(function () { showDenied("监控数据读取失败：没有连上服务器。"); });
  }
  function renderStats(d) {
    var u = d.usage || {}, m = d.members || {}, c = d.content || {}, b = d.billing;
    setText("[data-stat-pageviews]", u.pageviews7d);
    setText("[data-stat-visitors]", u.visitors7d);
    setText("[data-stat-logins]", u.logins7d);
    setText("[data-stat-members]", m.count);
    setText("[data-stat-courses]", c.courses == null ? "未接通" : c.courses);
    setText("[data-stat-overrides]", c.copyOverrides);
    setText("[data-stat-admin]", d.admin || "");
    var days = Object.keys(u.byDay || {}).sort();
    var max = Math.max.apply(null, days.map(function (k) { return u.byDay[k]; }).concat([1]));
    var chart = document.querySelector("[data-stat-days]");
    if (chart) {
      chart.innerHTML = days.length ? days.map(function (k) {
        var v = u.byDay[k];
        return '<div class="admin-bar-row"><span>' + esc(k.slice(5)) + '</span><div class="admin-bar"><i style="width:' + Math.round(v / max * 100) + '%"></i></div><strong>' + v + "</strong></div>";
      }).join("") : '<p class="admin-note">还没有访问数据。埋点从今天起记，访客打开页面后这里开始有数。</p>';
    }
    var pages = Object.entries(u.byPage || {}).sort(function (a, b2) { return b2[1] - a[1]; }).slice(0, 10);
    var pageBox = document.querySelector("[data-stat-pages]");
    if (pageBox) pageBox.innerHTML = pages.length ? pages.map(function (p) {
      return '<div class="admin-row"><span>' + esc(p[0]) + "</span><strong>" + p[1] + "</strong></div>";
    }).join("") : '<p class="admin-note">暂无页面访问记录。</p>';
    var memberBox = document.querySelector("[data-stat-members-list]");
    if (memberBox) memberBox.innerHTML = (m.recent || []).length ? m.recent.map(function (x) {
      return '<div class="admin-row"><span>' + esc(x.email || "（无邮箱）") + '</span><small>登录 ' + x.loginCount + " 次 · 最近 " + fmtTime(x.lastSeen) + "</small></div>";
    }).join("") : '<p class="admin-note">还没有成员登录记录。受邀成员登录后会出现在这里；Authing 用户池总人数需在 Authing 控制台看（管理接口未接通）。</p>';
    var histBox = document.querySelector("[data-stat-history]");
    if (histBox) histBox.innerHTML = (d.history || []).length ? d.history.map(function (h) {
      var label = h.action === "hide" ? "隐藏" : h.action === "restore" ? "恢复默认" : "改字";
      return '<div class="admin-row"><span>' + label + " · " + esc(h.key) + (h.newText ? " → " + esc(h.newText.slice(0, 40)) : "") + '</span><small>' + esc(h.by) + " · " + esc(String(h.at).slice(0, 16).replace("T", " ")) + "</small></div>";
    }).join("") : '<p class="admin-note">还没有管理员改字记录。</p>';
    var billBox = document.querySelector("[data-stat-billing]");
    if (billBox) {
      billBox.innerHTML = b
        ? '<div class="admin-row"><span>套餐</span><strong>' + esc(b.packageName) + '</strong></div>' +
          '<div class="admin-row"><span>有效期至</span><strong>' + esc(b.expireTime) + '</strong></div>' +
          '<div class="admin-row"><span>自动续费</span><strong>' + (b.isAutoRenew ? "已开通" : "未开通") + '</strong></div>' +
          '<div class="admin-row"><span>超限按量</span><strong>' + (b.enableOverrun ? "已开启" : "未开启") + '</strong></div>' +
          '<p class="admin-note">资源点已用/剩余与固定出口 IP 消耗（备案期间 1000 点/天）暂未接通实时接口，请到腾讯云 CloudBase 控制台看用量；备案号下来后记得关固定 IP。</p>'
        : '<p class="admin-note">计费接口未接通或无权限，请到腾讯云 CloudBase 控制台看套餐与资源点用量。</p>';
    }
  }
  function setText(sel, value) {
    var el = document.querySelector(sel);
    if (el) el.textContent = value == null ? "—" : String(value);
  }
})();
