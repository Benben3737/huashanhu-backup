(function (global) {
  function base() {
    const value = global.HUASHANHU_CLOUDBASE && global.HUASHANHU_CLOUDBASE.functionBase;
    return typeof value === "string" ? value.trim() : "";
  }

  async function call(action, payload, withAuth) {
    const url = base();
    if (!url) {
      return { ok: false, code: "not_configured", message: "CloudBase 云函数地址还没填写。这次没有写入，也没有读取服务器上的课程。" };
    }
    const headers = { "Content-Type": "application/json" };
    if (withAuth) {
      const session = global.HuashanhuAuth && global.HuashanhuAuth.session();
      if (!session || !session.idToken) {
        return { ok: false, code: "login_required", message: "请先完成邀请登录。未登录不会写入 CloudBase。" };
      }
      headers.Authorization = "Bearer " + session.idToken;
    }
    let response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: headers,
        body: JSON.stringify(Object.assign({ action: action }, payload || {})),
      });
    } catch (error) {
      return { ok: false, code: "unreachable", message: "没有连上 CloudBase。没有写入。" };
    }
    const data = await response.json().catch(function () { return {}; });
    if (!response.ok || data.ok === false) {
      return { ok: false, code: data.code || "http", message: data.message || "CloudBase 没有完成这次请求。" };
    }
    return { ok: true, data: data };
  }

  global.HuashanhuCloud = {
    configured: function () { return Boolean(base()); },
    listCourses: function () { return call("listCourses", {}, false); },
    whoami: function () { return call("whoami", {}, true); },
    getCourse: function (id) { return call("getCourse", { id: id }, true); },
    publishCourse: function (course) { return call("publishCourse", { course: course }, true); },
    uploadMedia: function (media) { return call("uploadMedia", media, true); },
    signUpload: function (media) { return call("signUpload", media, true); },
    listPoints: function () { return call("listPoints", {}, true); },
    startCourse: function (id) { return call("startCourse", { id: id }, true); },
    saveNote: function (note) { return call("saveNote", { note: note }, true); },
    listNotes: function () { return call("listNotes", {}, true); },
    deleteNote: function (clientId) { return call("deleteNote", { clientId: clientId }, true); },
    shareFeedback: function (clientId, consent) { return call("shareFeedback", { clientId: clientId, consent: consent }, true); },
    listScores: function () { return call("listScores", {}, false); },
    addScore: function (score) { return call("addScore", score, true); },
    scoreDownload: function (id) { return call("scoreDownload", { id: id }, false); },
    listFeedback: function (q) { return call("listFeedback", q || {}, false); },
    adminSaveCopy: function (payload) { return call("adminSaveCopy", payload, true); },
    adminStats: function () { return call("adminStats", {}, true); },
    workshopList: function () { return call("workshopList", {}, true); },
    workshopSave: function (payload) { return call("workshopSave", payload, true); },
    workshopSignModel: function (payload) { return call("workshopSignModel", payload, true); },
    workshopGenerate: function (payload) { return call("workshopGenerate", payload, true); },
    adminWorkshopReview: function (payload) { return call("adminWorkshopReview", payload, true); },
    workshopTokenCreate: function (payload) { return call("workshopTokenCreate", payload||{}, true); },
    workshopTokenList: function () { return call("workshopTokenList", {}, true); },
    workshopTokenRevoke: function (id) { return call("workshopTokenRevoke", { id: id }, true); },
    track: function (type, page, visitor) { return call("track", { type: type, page: page, visitor: visitor }, type === "login"); },
  };
})(window);
