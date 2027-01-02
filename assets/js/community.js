(function () {
  const root = document.querySelector("[data-community]");
  if (!root) return;
  const store = window.HuashanhuStore;
  const h = store.h;
  const TEMPLATES = {
    text: {
      label: "文字型",
      blurb: "适合把认识写成文章：先点明题旨，再展开、举例、收束。",
      summaryLabel: "想说清的一句话",
      materials: false,
      chapters: ["题旨", "展开", "一个例子", "收束"],
    },
    experience: {
      label: "经验型",
      blurb: "适合整理亲身经历：当时的处境、经过、收获，以及想提醒后来人的话。",
      summaryLabel: "当时身处的情况",
      materials: false,
      chapters: ["背景", "经过", "我留下的收获", "想提醒后来的人"],
    },
    technical: {
      label: "技术型",
      blurb: "适合可照着做的技能：先写结果和准备，再写步骤、检查和容易出错的地方。",
      summaryLabel: "做完应看到的结果",
      materials: true,
      chapters: ["操作步骤", "做完如何检查", "容易出错的地方"],
    },
  };
  const taxonomy = window.HuashanhuTaxonomy;
  const form = root.querySelector("[data-draft-form]");
  const templateName = root.querySelector("[data-template-name]");
  const summaryLabel = root.querySelector("[data-summary-label]");
  const materialsField = root.querySelector("[data-materials-field]");
  const chapterHost = root.querySelector("[data-chapters]");
  const preview = root.querySelector("[data-draft-preview]");
  const publishNote = root.querySelector("[data-publish-note]");
  const status = root.querySelector("[data-draft-status]");
  const list = root.querySelector("[data-draft-list]");
  const storageNote = root.querySelector("[data-storage-note]");
  let drafts = [];
  let storageBlocked = false;
  let current = blank("text");
  let domainBinder = null;

  function blank(template) {
    const spec = TEMPLATES[template];
    return {
      id: "",
      template,
      title: "",
      domain: "",
      sub: "",
      summary: "",
      materials: "",
      chapters: spec.chapters.map((heading) => ({ id: uid(), heading, body: "" })),
      localPreview: false,
      updatedAt: "",
    };
  }

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "local-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function say(text) {
    if (status) status.textContent = text;
  }

  function readStore() {
    const result = store.load("drafts", []);
    if (!result.ok || !Array.isArray(result.value)) {
      storageBlocked = true;
      drafts = [];
      if (storageNote) storageNote.textContent = store.storageMessage(result.ok ? { ok: false, reason: "corrupt" } : result);
      return;
    }
    drafts = result.value.filter((item) => item && typeof item.title === "string" && TEMPLATES[item.template]);
  }

  function writeStore() {
    if (storageBlocked) {
      say("本机数据无法读取。请先清除这台设备上的数据，再保存新草稿。这一次没有覆盖原数据。");
      return false;
    }
    const result = store.save("drafts", drafts);
    if (!result.ok) {
      say(store.storageMessage(result));
      return false;
    }
    return true;
  }

  function domainLabel(domain, sub) {
    return taxonomy.label(domain, sub);
  }

  function syncForm() {
    const spec = TEMPLATES[current.template];
    form.elements.title.value = current.title;
    const stored = taxonomy.selectStored(form.elements.domain, current.domain, current.sub);
    domainBinder.apply(stored.legacy ? "" : stored.sub);
    form.elements.summary.value = current.summary;
    form.elements.materials.value = current.materials || "";
    const labelKey = "community.template." + current.template;
    const summaryKey = labelKey + ".summary";
    if (templateName) templateName.setAttribute("data-copy", labelKey);
    if (summaryLabel) summaryLabel.setAttribute("data-copy", summaryKey);
    templateName.textContent = window.HuashanhuCopy ? window.HuashanhuCopy.text(labelKey, spec.label) : spec.label;
    summaryLabel.textContent = window.HuashanhuCopy ? window.HuashanhuCopy.text(summaryKey, spec.summaryLabel) : spec.summaryLabel;
    materialsField.hidden = !spec.materials;
    renderChapterEditors();
  }

  function readForm() {
    current.title = form.elements.title.value.trim();
    const chosen = domainBinder.read();
    current.domain = chosen.domain;
    current.sub = chosen.legacy ? current.sub || "" : chosen.sub;
    current.summary = form.elements.summary.value.trim();
    current.materials = TEMPLATES[current.template].materials ? form.elements.materials.value.trim() : "";
  }

  function renderChapterEditors() {
    chapterHost.replaceChildren();
    current.chapters.forEach((chapter, index) => {
      const heading = h("input", { type: "text", value: chapter.heading, "aria-label": "第 " + (index + 1) + " 节标题" });
      const body = h("textarea", { rows: "4", "aria-label": "第 " + (index + 1) + " 节正文" });
      body.value = chapter.body;
      heading.addEventListener("input", () => {
        chapter.heading = heading.value;
      });
      body.addEventListener("input", () => {
        chapter.body = body.value;
      });
      const remove = h("button", { type: "button", class: "text-btn", text: "移除此节" });
      remove.addEventListener("click", () => {
        current.chapters.splice(index, 1);
        renderChapterEditors();
      });
      chapterHost.append(
        h(
          "fieldset",
          { class: "chapter-editor" },
          h("legend", { text: "第 " + (index + 1) + " 节" }),
          h("label", { text: "标题" }, heading),
          h("label", { text: "正文" }, body),
          remove,
        ),
      );
    });
  }

  function renderPreview() {
    readForm();
    const spec = TEMPLATES[current.template];
    preview.hidden = false;
    preview.className = "draft-preview preview-" + current.template;
    preview.replaceChildren(
      h("p", { class: "badge", text: "预览 · 仅本机 · " + spec.label }),
      h("h3", { text: current.title || "未命名草稿" }),
      h("p", { class: "meta", text: domainLabel(current.domain, current.sub) + " · 还没有公开" }),
      h("p", { text: current.summary || "还没有填写导语。" }),
    );
    if (spec.materials) {
      preview.append(h("h4", { text: "开始前准备" }), h("p", { class: "pre", text: current.materials || "还没有写准备事项。" }));
    }
    current.chapters.forEach((chapter, index) => {
      const block = h("section", { class: "preview-chapter" });
      if (current.template === "technical") {
        block.append(h("p", { class: "num", text: String(index + 1).padStart(2, "0") }));
      }
      block.append(h("h4", { text: chapter.heading || "未命名小节" }), h("p", { class: "pre", text: chapter.body || "这一节还空着。" }));
      preview.append(block);
    });
  }

  function renderList() { if(!list) return;
    list.replaceChildren();
    if (!drafts.length) {
      list.append(h("li", { class: "empty-note", text: "这台设备上还没有草稿。" }));
      return;
    }
    drafts
      .slice()
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      .forEach((draft) => {
        const spec = TEMPLATES[draft.template];
        const edit = h("button", { type: "button", class: "text-btn", text: "编辑" });
        const print = h("a", { class: "text-btn", href: "print.html?kind=draft&id=" + encodeURIComponent(draft.id), text: "打印 / 另存为 PDF" });
        const remove = h("button", { type: "button", class: "text-btn", text: "删除" });
        edit.addEventListener("click", () => {
          current = JSON.parse(JSON.stringify(draft));
          syncForm();
          publishNote.hidden = !current.localPreview;
          say("已载入本机草稿，可以继续改。");
          form.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        remove.addEventListener("click", async () => {
          const ok = await window.HuashanhuConfirm("删除这份本机草稿？只影响这台设备，不能撤销。", "确认删除");
          if (!ok) return;
          drafts = drafts.filter((item) => item.id !== draft.id);
          if (current.id === draft.id) current = blank(current.template);
          if (writeStore()) {
            syncForm();
            renderList();
            say("已从这台设备删除。没有通知其他人。");
          }
        });
        list.append(
          h(
            "li",
            { class: "draft-card" },
            h("p", { class: "badge", text: spec.label + (draft.localPreview ? " · 仅本机预览 · 待上线" : " · 本机草稿") }),
            h("h3", { text: draft.title || "未命名草稿" }),
            h("p", { class: "meta", text: domainLabel(draft.domain, draft.sub) + " · " + draft.chapters.length + " 节 · 其他人看不到 · 不加积分" }),
            h("div", { class: "actions" }, edit, print, remove),
          ),
        );
      });
  }

  function saveCurrent() {
    readForm();
    if (!current.title) {
      say("先写一个标题，再保存到这台设备。");
      form.elements.title.focus();
      return false;
    }
    const chosen = domainBinder.read();
    if (!chosen.legacy && !taxonomy.placement(current.domain, current.sub)) {
      say(current.domain ? "这个项目还要选一个子项目。" : "先选择项目，再保存到这台设备。");
      (current.domain ? form.elements.sub : form.elements.domain).focus();
      return false;
    }
    if (!current.id) current.id = uid();
    current.updatedAt = new Date().toISOString();
    const copy = JSON.parse(JSON.stringify(current));
    const index = drafts.findIndex((item) => item.id === copy.id);
    if (index >= 0) drafts[index] = copy;
    else drafts.push(copy);
    if (!writeStore()) return false;
    renderList();
    return true;
  }

  if(form) root.querySelectorAll("[data-pick-template]").forEach((button) => {
    button.addEventListener("click", () => {
      const template = button.getAttribute("data-pick-template");
      if (!TEMPLATES[template]) return;
      current = blank(template);
      publishNote.hidden = true;
      preview.hidden = true;
      syncForm();
      if(form) root.querySelectorAll("[data-pick-template]").forEach((item) => {
        item.setAttribute("aria-pressed", String(item === button));
      });
      say(TEMPLATES[template].label + "模板已准备好。结构和其他模板不同，还没有保存。");
    });
  });

  if(form) root.querySelector("[data-add-chapter]").addEventListener("click", () => {
    current.chapters.push({ id: uid(), heading: "新的一节", body: "" });
    renderChapterEditors();
  });

  if(form) form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (saveCurrent()) say("已保存在这台浏览器。其他人看不到，也没有公开，积分没有变化。");
  });

  if(form) root.querySelector("[data-preview]").addEventListener("click", () => {
    renderPreview();
    say("这是当前表单的预览，还在这台设备上。");
  });

  if(form) root.querySelector("[data-local-preview]").addEventListener("click", async () => {
    const result = await window.HuashanhuApi.publishCourse();
    if (result.ok) {
      say("后台返回了意外的成功状态。本页不会把它当成已经公开。");
      return;
    }
    current.localPreview = true;
    if (!saveCurrent()) return;
    publishNote.hidden = false;
    say("只标成仅本机预览，待上线。没有发给其他人，没有进入社区，也没有增加积分。");
  });

  if(form) root.querySelector("[data-print-current]").addEventListener("click", () => {
    if (!saveCurrent()) return;
    window.location.href = "print.html?kind=draft&id=" + encodeURIComponent(current.id);
  });

  function readFilter() {
    const params = new URLSearchParams(location.search);
    return {
      side: params.get("side") || "",
      domain: params.get("domain") || "",
      sub: params.get("sub") || "",
      kind: params.get("kind") || "",
      q: params.get("q") || "",
    };
  }

  function writeFilter(next, hash) {
    const params = new URLSearchParams();
    ["side", "domain", "sub", "kind", "q"].forEach((key) => {
      if (next[key]) params.set(key, next[key]);
    });
    const qs = params.toString();
    const nextHash = hash === undefined ? location.hash : hash;
    history.pushState({}, "", location.pathname + (qs ? "?" + qs : "") + (nextHash || ""));
    applyFilter();
  }

  // 全部项目折叠:默认展开,选分类时自动展开
  let allOpen = true;
  function setAllOpen(open) {
    allOpen = open;
    const body = root.querySelector("#all-projects-body");
    const toggle = root.querySelector("[data-collapse-toggle]");
    if (body) body.hidden = !open;
    if (toggle) {
      toggle.setAttribute("aria-expanded", String(open));
      const label = toggle.querySelector("[data-collapse-label]");
      if (label) label.textContent = open ? "折叠" : "展开";
    }
  }

  function setPanelOpen(side, open) {
    const panel = root.querySelector('[data-side-panel="' + side + '"]');
    if (!panel) return;
    const list = panel.querySelector(".classifier-list");
    const head = panel.querySelector("[data-side-toggle]");
    if (list) list.hidden = !open;
    if (head) head.setAttribute("aria-expanded", String(open));
    panel.classList.toggle("is-open", open);
  }

  function applyFilter() {
    const raw = readFilter();
    let side = raw.side;
    let domain = raw.domain;
    let sub = raw.sub;
    const kind = raw.kind;
    const q = raw.q.trim().toLowerCase();
    let note = "";

    if (!domain && side && !taxonomy.sides.some((item) => item.id === side)) {
      note = "这个链接没有对应的一侧，下面仍是全部项目。";
      side = "";
    }
    const mapped = taxonomy.alias(domain);
    if (mapped) {
      domain = mapped.domain;
      sub = mapped.sub;
      side = "";
      const params = new URLSearchParams(location.search);
      params.set("domain", domain);
      if (sub) params.set("sub", sub);
      else params.delete("sub");
      params.delete("side");
      history.replaceState({}, "", location.pathname + "?" + params.toString() +
        "#sub-" + domain + "-" + sub);
    } else if (domain && !taxonomy.project(domain)) {
      note = "这个链接没有对应的模块，下面仍是全部项目。";
      domain = "";
      sub = "";
      side = "";
    } else if (domain && sub && !taxonomy.childOf(domain, sub)) {
      note = "这个子模块链接已经不在目录里，打开的是上一级模块。";
      sub = "";
    }

    let filterSide = side;
    if (domain) {
      const owner = taxonomy.sideOf(domain);
      filterSide = owner ? owner.id : "";
    }
    const filtering = Boolean(domain || filterSide);

    // 分类面板:选中哪一侧就展开哪一侧的一列
    taxonomy.sides.forEach((item) => {
      const panel = root.querySelector('[data-side-panel="' + item.id + '"]');
      if (!panel) return;
      panel.classList.toggle("is-selected", filtering && filterSide === item.id);
      if (filtering && filterSide === item.id) setPanelOpen(item.id, true);
    });
    root.querySelectorAll("[data-filter-side]").forEach((row) => {
      const on = !domain && filterSide === row.getAttribute("data-filter-side");
      row.setAttribute("aria-pressed", String(on));
      row.classList.toggle("is-current", on);
    });
    root.querySelectorAll("[data-filter-domain]").forEach((row) => {
      const on = domain === row.getAttribute("data-filter-domain") &&
        sub === (row.getAttribute("data-filter-sub") || "");
      row.setAttribute("aria-pressed", String(on));
      row.classList.toggle("is-current", on);
    });
    const clear = root.querySelector("[data-clear-filter]");
    if (clear) clear.hidden = !filtering && !kind && !q;

    const query = root.querySelector("[data-example-q]");
    if (query && document.activeElement !== query) query.value = raw.q;
    root.querySelectorAll("[data-set-kind]").forEach((button) => {
      button.setAttribute("aria-pressed", String((button.getAttribute("data-set-kind") || "") === kind));
    });

    let visible = 0;
    root.querySelectorAll("[data-filter-card]").forEach((card) => {
      const hay = ((card.getAttribute("data-search") || "") + " " + card.textContent).toLowerCase();
      const cardDomain = card.getAttribute("data-domain") || "";
      const cardSub = card.getAttribute("data-sub") || "";
      const owner = taxonomy.sideOf(cardDomain);
      card.hidden = Boolean(
        (kind && card.getAttribute("data-kind") !== kind) ||
        (q && !hay.includes(q)) ||
        (domain && cardDomain !== domain) ||
        (sub && cardSub !== sub) ||
        (!domain && filterSide && (!owner || owner.id !== filterSide))
      );
      if (!card.hidden) visible += 1;
    });

    const empty = root.querySelector("[data-wall-empty]");
    if (empty) empty.hidden = visible !== 0;

    const scopeLabel = domain ? taxonomy.label(domain, sub)
      : filterSide ? (taxonomy.sides.find((item) => item.id === filterSide) || {}).label : "";
    const status = root.querySelector("[data-filter-status]");
    if (status) {
      if (filtering) {
        status.hidden = false;
        status.textContent = "正在看：" + ((filterSide && domain)
          ? (taxonomy.sides.find((item) => item.id === filterSide) || {}).label + " / " + scopeLabel
          : scopeLabel) + "，共 " + visible + " 项。";
      } else {
        status.hidden = true;
        status.textContent = "";
      }
    }

    const count = root.querySelector("[data-example-count]");
    if (count) {
      const prefix = note ? note + " " : "";
      if (!filtering && note) count.textContent = note;
      else if (visible) count.textContent = prefix + "当前显示 " + visible + " 项。";
      else if (kind || q) count.textContent = prefix + "没有匹配的内容。";
      else count.textContent = prefix + "这一类还没有内容。";
    }
  }

  root.querySelectorAll("[data-side-toggle]").forEach((head) => {
    head.addEventListener("click", () => {
      const side = head.getAttribute("data-side-toggle");
      const panel = root.querySelector('[data-side-panel="' + side + '"]');
      const list = panel && panel.querySelector(".classifier-list");
      const willOpen = Boolean(list && list.hidden);
      // 点开一侧:落下一列模块,并先按这一侧筛选;再点收起这一列(筛选保留)
      setPanelOpen(side, willOpen);
      if (willOpen) {
        const currentFilter = readFilter();
        writeFilter({ side: side, domain: "", sub: "", kind: currentFilter.kind, q: currentFilter.q },
          "#side-" + side);
        setAllOpen(true);
      }
    });
  });
  root.querySelectorAll("[data-filter-side]").forEach((row) => {
    row.addEventListener("click", () => {
      const currentFilter = readFilter();
      writeFilter({ side: row.getAttribute("data-filter-side"), domain: "", sub: "",
        kind: currentFilter.kind, q: currentFilter.q }, "#side-" + row.getAttribute("data-filter-side"));
      setAllOpen(true);
      scrollToAll();
    });
  });
  root.querySelectorAll("[data-filter-domain]").forEach((row) => {
    row.addEventListener("click", () => {
      const currentFilter = readFilter();
      const domain = row.getAttribute("data-filter-domain");
      const sub = row.getAttribute("data-filter-sub") || "";
      writeFilter({ side: "", domain: domain, sub: sub,
        kind: currentFilter.kind, q: currentFilter.q },
        sub ? "#sub-" + domain + "-" + sub : "#domain-" + domain);
      setAllOpen(true);
      scrollToAll();
    });
  });
  function scrollToAll() {
    const target = root.querySelector(".all-projects");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  const clearBtn = root.querySelector("[data-clear-filter]");
  if (clearBtn) clearBtn.addEventListener("click", () => {
    writeFilter({ side: "", domain: "", sub: "", kind: "", q: "" }, "");
    setAllOpen(true);
  });
  const collapseBtn = root.querySelector("[data-collapse-toggle]");
  if (collapseBtn) collapseBtn.addEventListener("click", () => setAllOpen(!allOpen));

  root.querySelector("[data-example-form]").addEventListener("submit", (event) => event.preventDefault());
  root.querySelector("[data-example-q]").addEventListener("input", (event) => {
    const currentFilter = readFilter();
    writeFilter(Object.assign({}, currentFilter, { q: event.target.value.trim() }));
  });
  root.querySelectorAll("[data-set-kind]").forEach((button) => {
    button.addEventListener("click", () => {
      const currentFilter = readFilter();
      writeFilter({
        side: currentFilter.side,
        domain: currentFilter.domain,
        sub: currentFilter.sub,
        kind: button.getAttribute("data-set-kind") || "",
        q: currentFilter.q,
      });
    });
  });
  window.addEventListener("popstate", applyFilter);
  document.addEventListener("huashanhu-catalog-loaded", applyFilter);

  const initial = root.querySelector("[data-pick-template='text']");
  if (initial) initial.setAttribute("aria-pressed", "true");
  document.addEventListener("huashanhu-copy", () => {
    const spec = TEMPLATES[current.template];
    if (!spec || !templateName || !summaryLabel) return;
    const labelKey = "community.template." + current.template;
    const summaryKey = labelKey + ".summary";
    templateName.textContent = window.HuashanhuCopy.text(labelKey, spec.label);
    summaryLabel.textContent = window.HuashanhuCopy.text(summaryKey, spec.summaryLabel);
    renderList();
  });

  if (form) { domainBinder = taxonomy.bindDomainSelect(form.elements.domain, form.elements.sub); readStore(); syncForm(); renderList(); }
  applyFilter();
  if (location.hash === "#works") {
    history.replaceState({}, "", location.pathname + "?kind=work#catalog");
    applyFilter();
  }
})();
