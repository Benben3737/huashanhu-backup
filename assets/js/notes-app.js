(function () {
  const root = document.querySelector("[data-notes-app]");
  if (!root) return;
  const store = window.HuashanhuStore;
  const h = store.h;
  const taxonomy = window.HuashanhuTaxonomy;
  const form = root.querySelector("[data-note-form]");
  const status = root.querySelector("[data-note-status]");
  const list = root.querySelector("[data-note-list]");
  const feedbackList = root.querySelector("[data-feedback-list]");
  const storageNote = root.querySelector("[data-storage-note]");
  const domainBinder = taxonomy.bindDomainSelect(form.elements.domain, form.elements.sub);
  const TEMPLATES = {
    text: { label: "文字型", summaryLabel: "想说清的一句话", materials: false, skeleton: "【题旨】这一课最想说清的是：\n\n【展开】\n\n【一个例子】我自己试的时候：\n\n【收束】下次我会：" },
    experience: { label: "经验型", summaryLabel: "当时身处的情况", materials: false, skeleton: "【背景】学之前我卡在哪：\n\n【经过】跟着学、跟着练的过程：\n\n【我留下的收获】\n\n【想提醒后来的人】" },
    technical: { label: "技术型", summaryLabel: "做完应看到的结果", materials: true, skeleton: "【结果】做完应该看到：\n\n【步骤】1. \n2. \n3. \n\n【检查】怎么知道做对了：\n\n【易错处】" },
  };
  const DOMAIN_COLORS = { music: "#8ecfc8", art: "#c9a0b8", body: "#d8b26a", mind: "#a8b8d8", medicine: "#a8c686", cooking: "#a8c686", travel: "#93b8d8", craft: "#d8a26a", language: "#b8a8d8", garden: "#93c686" };
  let notes = [];
  let currentId = "";
  let currentTemplate = "text";
  let keptSub = "";
  let timer = 0;
  let silence = false;
  let courseIds = {};

  function say(t) { status.textContent = t; }
  function uid() { return window.crypto && crypto.randomUUID ? crypto.randomUUID() : "note-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8); }
  function loggedIn() { const s = window.HuashanhuAuth && window.HuashanhuAuth.session(); return Boolean(s && s.idToken); }

  function readLocal() {
    const r = store.load("study-notes", []);
    notes = r.ok && Array.isArray(r.value) ? r.value.filter((n) => n && typeof n === "object") : [];
    // 合并旧社区整理区本机草稿进来，不丢
    const d = store.load("drafts", []);
    if (d.ok && Array.isArray(d.value)) {
      d.value.forEach((draft) => {
        if (!draft || notes.some((n) => n.id === draft.id)) return;
        notes.push({
          id: draft.id || uid(), template: TEMPLATES[draft.template] ? draft.template : "text",
          title: draft.title || "", course: "", sharer: "", domain: draft.domain || "", sub: draft.sub || "",
          progress: "", summary: draft.summary || "", materials: draft.materials || "",
          reflection: (draft.chapters || []).map((c) => "【" + (c.heading || "") + "】" + (c.body || "")).join("\n\n"),
          feeling: "", shareFeeling: false, sharedToFeedback: false,
          updatedAt: draft.updatedAt || new Date().toISOString(), fromDraft: true,
        });
      });
    }
  }
  function writeLocal() { return store.save("study-notes", notes).ok; }

  function fromForm() {
    const course = form.elements.course.value.trim();
    return {
      id: currentId || uid(), template: currentTemplate,
      title: form.elements.title.value.trim(), course: course,
      courseId: courseIds[course] || "", sharer: form.elements.sharer.value.trim(),
      domain: domainBinder.read().domain, sub: domainBinder.read().legacy ? keptSub : domainBinder.read().sub,
      progress: form.elements.progress.value.trim(), summary: form.elements.summary.value.trim(),
      materials: form.elements.materials.value.trim(),
      reflection: form.elements.reflection.value.trim(), feeling: form.elements.feeling.value.trim(),
      shareFeeling: Boolean(form.elements.shareFeeling.checked),
      sharedToFeedback: Boolean((notes.find((n) => n.id === currentId) || {}).sharedToFeedback),
      updatedAt: new Date().toISOString(),
    };
  }
  function fill(note) {
    currentId = note.id; currentTemplate = TEMPLATES[note.template] ? note.template : "text";
    form.elements.title.value = note.title || "";
    form.elements.course.value = note.course || "";
    form.elements.sharer.value = note.sharer || "";
    const stored = taxonomy.selectStored(form.elements.domain, note.domain, note.sub);
    keptSub = stored.legacy ? note.sub || "" : stored.sub;
    domainBinder.apply(stored.legacy ? "" : stored.sub);
    form.elements.progress.value = note.progress || "";
    form.elements.summary.value = note.summary || "";
    form.elements.materials.value = note.materials || "";
    form.elements.reflection.value = note.reflection || "";
    form.elements.feeling.value = note.feeling || "";
    form.elements.shareFeeling.checked = Boolean(note.shareFeeling);
    applyTemplate(currentTemplate, false);
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function applyTemplate(name, insertSkeleton) {
    currentTemplate = name;
    const spec = TEMPLATES[name];
    root.querySelectorAll("[data-pick-template]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-pick-template") === name)));
    root.querySelector("[data-template-name]").textContent = spec.label;
    root.querySelector("[data-summary-label]").textContent = spec.summaryLabel;
    root.querySelector("[data-materials-field]").hidden = !spec.materials;
    if (insertSkeleton && !form.elements.reflection.value.trim()) form.elements.reflection.value = spec.skeleton;
  }
  root.querySelectorAll("[data-pick-template]").forEach((b) => b.addEventListener("click", () => {
    applyTemplate(b.getAttribute("data-pick-template"), true);
    say(TEMPLATES[currentTemplate].label + "模板已准备好，照着填空就行。还没有保存，也没有公开。");
  }));

  function render() {
    const statN = document.querySelector("[data-stat-notes]");
    const statS = document.querySelector("[data-stat-shared]");
    if (statN) statN.textContent = String(notes.length);
    if (statS) statS.textContent = String(notes.filter((n) => n.sharedToFeedback).length);
    list.replaceChildren();
    if (!notes.length) list.append(h("p", { class: "empty-note", text: "还没有心得笔记。学完一门课，回来写第一条。" }));
    notes.slice().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).forEach((note) => {
      const edit = h("button", { type: "button", class: "text-btn", text: "打开继续整理" });
      const share = h("button", { type: "button", class: "text-btn", text: note.sharedToFeedback ? "撤回反馈区这条" : "同意并发到课程反馈区" });
      const remove = h("button", { type: "button", class: "text-btn", text: "删除" });
      edit.addEventListener("click", () => { fill(note); say("已打开这条心得。未同意前只有你自己看得到。"); });
      share.addEventListener("click", () => shareNote(note, !note.sharedToFeedback));
      remove.addEventListener("click", async () => {
        if (!(await window.HuashanhuConfirm("删除这条心得笔记？账户和本机一起删，反馈区里这条也会撤下，不能撤销。", "确认删除"))) return;
        notes = notes.filter((n) => n.id !== note.id);
        if (currentId === note.id) { silence = true; currentId = ""; form.reset(); silence = false; }
        writeLocal(); render();
        if (loggedIn()) await window.HuashanhuCloud.deleteNote(note.id);
        say("已删除。");
        loadFeedback();
      });
      const thumb = h("div", { class: "card-thumb", "aria-hidden": "true" }, h("span", { text: taxonomy.label(note.domain, note.sub) || "我的学习" }));
      thumb.style.setProperty("--c", DOMAIN_COLORS[note.domain] || "#8ecfc8");
      list.append(h("article", { class: "course-card" }, thumb,
        h("p", { class: "badge", text: (TEMPLATES[note.template] || TEMPLATES.text).label + (note.sharedToFeedback ? " · 已发到课程反馈区" : " · 私密，仅自己可见") }),
        h("p", { class: "card-title", text: note.title || note.course || "未命名心得" }),
        h("p", { text: note.summary || (note.course ? "课程：" + note.course : "打开继续整理") }),
        h("p", { class: "meta", text: [note.sharer, note.progress].filter(Boolean).join(" · ") || "进度仅自己可见" }),
        h("div", { class: "actions" }, edit, share, remove)));
    });
  }

  async function persist(manual) {
    const note = fromForm();
    if (!note.course && !note.title && !note.reflection && !note.feeling && !note.summary) {
      if (manual) say("先写一点内容，再保存。空表单不会制造一条记录。");
      return null;
    }
    currentId = note.id;
    const i = notes.findIndex((n) => n.id === note.id);
    if (i >= 0) notes[i] = note; else notes.push(note);
    writeLocal(); render();
    if (loggedIn()) {
      const r = await window.HuashanhuCloud.saveNote(Object.assign({ clientId: note.id }, note));
      if (r.ok) { if (manual) say("已保存到你的账户，随时回来查。未同意前不会公开。"); return note; }
      say("已存这台设备草稿，账户保存没成功：" + (r.message || "稍后再试") + "。内容没有丢。");
      return note;
    }
    if (manual) say("已存这台设备草稿。邀请登录后再保存，就进你的账户，换设备也能查。");
    return note;
  }

  async function shareNote(note, consent) {
    if (!loggedIn()) { say("先完成邀请登录，心得存进账户后才能发到课程反馈区。现在这条仍私密保存。"); return; }
    if (consent && !note.course && !note.courseId) { say("先填这条心得对应哪一门课，再发到它的反馈区。"); return; }
    if (consent && !(note.feeling || note.reflection || note.summary)) { say("先写课程感受或心得，再发到反馈区。"); return; }
    const save = await window.HuashanhuCloud.saveNote(Object.assign({ clientId: note.id }, note, { shareFeeling: consent }));
    if (!save.ok) { say("账户保存没成功，没有发布：" + (save.message || "")); return; }
    const r = await window.HuashanhuCloud.shareFeedback(note.id, consent);
    if (!r.ok) { say("没有发到反馈区：" + (r.message || "稍后再试")); return; }
    note.shareFeeling = consent; note.sharedToFeedback = consent;
    const i = notes.findIndex((n) => n.id === note.id);
    if (i >= 0) notes[i] = note;
    writeLocal(); render(); loadFeedback(note.course);
    say(consent ? "已发到「" + note.course + "」的评论反馈区。想撤回随时点卡片上的撤回。" : "已撤回。这条心得只留在你的账户里。");
  }

  async function loadFeedback(course) {
    if (!window.HuashanhuCloud) return;
    const r = await window.HuashanhuCloud.listFeedback(course ? { course: course } : {});
    feedbackList.replaceChildren();
    const rows = r.ok && r.data.feedback ? r.data.feedback : [];
    if (!rows.length) { feedbackList.append(h("p", { class: "empty-note", text: "反馈区还没有心得。第一条可以是你同意发出的。" })); return; }
    rows.forEach((f) => {
      const thumb = h("div", { class: "card-thumb", "aria-hidden": "true" }, h("span", { text: f.course || "课程反馈" }));
      thumb.style.setProperty("--c", "#8ecfc8");
      feedbackList.append(h("article", { class: "course-card" }, thumb,
        h("p", { class: "badge", text: "课程反馈 · 经本人同意" }),
        h("p", { class: "card-title", text: f.title || f.course }),
        h("p", { class: "pre", text: f.body }),
        h("p", { class: "meta", text: (f.authorName || "受邀成员") + " · " + String(f.createdAt || "").slice(0, 10) })));
    });
  }

  function showIdentity() {
    const session = window.HuashanhuAuth && window.HuashanhuAuth.session();
    const welcome = root.querySelector("[data-welcome]");
    const modal = document.querySelector("[data-login-modal]");
    if (session && session.idToken) {
      const who = session.name || (session.email ? session.email.split("@")[0] : "朋友");
      if (welcome) { welcome.hidden = false; welcome.textContent = "欢迎你，" + who + "。这是你的学习整理区。"; }
      if (modal) modal.hidden = true;
      return true;
    }
    if (welcome) welcome.hidden = true;
    if (modal && !sessionStorage.getItem("hsh.mylearn.loginSkipped")) {
      modal.hidden = false;
      const input = modal.querySelector("[data-login-email]");
      setTimeout(() => input && input.focus(), 350);
    }
    return false;
  }
  (function bindLoginModal() {
    const modal = document.querySelector("[data-login-modal]");
    if (!modal) return;
    modal.querySelector("[data-login-skip]").addEventListener("click", () => {
      sessionStorage.setItem("hsh.mylearn.loginSkipped", "1");
      modal.hidden = true;
      say("好，先看看。心得暂时只存这台设备，登录后保存进你的账户。");
    });
    modal.querySelector("[data-login-go]").addEventListener("click", () => {
      const email = modal.querySelector("[data-login-email]").value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        modal.querySelector("[data-login-msg]").textContent = "请先输入受邀邮箱，再去验证登录。";
        modal.querySelector("[data-login-email]").focus();
        return;
      }
      sessionStorage.setItem("hsh.mylearn.returnTo", "notes.html");
      modal.querySelector("[data-login-msg]").textContent = "正在带你去邀请登录验证……";
      window.HuashanhuAuth.startLogin(email).catch(() => {
        modal.querySelector("[data-login-msg]").textContent = "登录页没打开，再试一次，或从右上角邀请登录进入。";
      });
    });
  })();
  async function syncFromCloud() {
    if (!showIdentity() || !window.HuashanhuCloud) {
      storageNote.textContent = "未登录：心得先存这台设备。邀请登录后按你的账户保存，随时查。";
      return;
    }
    const r = await window.HuashanhuCloud.listNotes();
    if (!r.ok) { storageNote.textContent = "已登录，但账户笔记没拉下来，先看本机草稿。"; return; }
    (r.data.notes || []).forEach((cn) => {
      const local = { id: cn.clientId, template: cn.template, title: cn.title, course: cn.course, courseId: cn.courseId, sharer: cn.sharer, domain: cn.domain, sub: cn.sub, progress: cn.progress, summary: cn.summary, materials: cn.materials, reflection: cn.reflection, feeling: cn.feeling, shareFeeling: cn.shareFeeling, sharedToFeedback: cn.sharedToFeedback, updatedAt: cn.updatedAt };
      const i = notes.findIndex((n) => n.id === local.id);
      if (i < 0) notes.push(local);
      else if (String(local.updatedAt) > String(notes[i].updatedAt)) notes[i] = local;
    });
    writeLocal(); render();
    storageNote.textContent = "已登录：心得保存在你的账户里，未同意前只有你自己看得到。";
  }

  async function loadCourseList() {
    if (!window.HuashanhuCloud) return;
    const r = await window.HuashanhuCloud.listCourses();
    if (!r.ok) return;
    const dl = root.querySelector("[data-course-list]");
    (r.data.courses || []).forEach((c) => { courseIds[c.title] = c.id; dl.append(h("option", { value: c.title })); });
  }

  form.addEventListener("submit", (e) => { e.preventDefault(); persist(true); });
  form.addEventListener("input", () => { if (silence) return; clearTimeout(timer); timer = setTimeout(() => persist(false), 800); });
  root.querySelector("[data-share-feedback]").addEventListener("click", async () => {
    form.elements.shareFeeling.checked = true;
    const note = await persist(true);
    if (note) shareNote(note, true);
  });
  root.querySelector("[data-new-note]").addEventListener("click", () => {
    silence = true; clearTimeout(timer); currentId = ""; form.reset(); keptSub = ""; domainBinder.apply(""); silence = false;
    applyTemplate(currentTemplate, true);
    say("开始新的一条。还没有保存，也没有公开。");
  });

  readLocal();
  applyTemplate("text", false);
  render();
  syncFromCloud();
  loadCourseList();
  loadFeedback();
})();
