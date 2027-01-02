(function(){
  var root=document.querySelector("[data-workshop]"); if(!root)return;
  var sel=root.querySelector("[data-ws-course]"),status=root.querySelector("[data-ws-status]"),
      htmlEl=root.querySelector("[data-ws-html]"),promptEl=root.querySelector("[data-ws-prompt]"),
      frame=root.querySelector("[data-ws-preview]"),stateEl=root.querySelector("[data-ws-state]"),
      modelInfo=root.querySelector("[data-ws-model-info]"),pendingEl=root.querySelector("[data-ws-pending]"),
      tokenBox=root.querySelector("[data-ws-token-box]"),tokenList=root.querySelector("[data-ws-token-list]");
  var courses=[],modelFile=null;
  function esc(t){var d=document.createElement("div");d.textContent=t||"";return d.innerHTML;}
  function say(m){status.textContent=m;}
  function cur(){return courses.find(function(c){return c.id===sel.value;});}
  function stateText(c){return !c?"":c.status==="approved"?"已通过审核,挂在课程页":c.status==="pending"?"审核中,站主通过后挂课程页":c.status==="rejected"?"未通过:"+(c.reviewNote||"请修改再提交"):c.status==="draft"?"草稿,只有你能改":"隔间已开通,还没做页面";}
  function loadCourse(){
    var c=cur(); if(!c){stateEl.textContent="先在社区发布一门课程,工坊隔间自动开通,不用申请。";return;}
    htmlEl.value=c.html||"";promptEl.value=c.prompt||"";modelFile=c.modelFile||null;
    modelInfo.textContent=modelFile?("模型:"+modelFile.name):"还没放模型文件。";
    stateEl.textContent="《"+c.title+"》· "+stateText(c);
    preview();
  }
  function preview(){frame.srcdoc=htmlEl.value||"<p style='font-family:system-ui;padding:24px'>预览区:生成或写好页面后点预览。脚本在这里隔离运行,碰不到主站登录。</p>";}
  async function refresh(){
    if(!window.HuashanhuCloud||!window.HuashanhuAuth||!window.HuashanhuAuth.session()){say("登录后进入你的课程工坊。发布过课程,隔间自动开通。");return;}
    var r=await window.HuashanhuCloud.workshopList();
    if(!r.ok){say(r.message||"工坊没读出来。");return;}
    courses=r.data.courses||[];
    sel.innerHTML=courses.length?courses.map(function(c){return '<option value="'+esc(c.id)+'">'+esc(c.title)+"</option>";}).join(""):'<option value="">还没有你发布的课程</option>';
    loadCourse();renderPending(r.data.pending||[]);refreshTokens();
  }
  function renderPending(list){
    if(!pendingEl)return;
    if(!list.length){pendingEl.innerHTML="";return;}
    pendingEl.innerHTML="<h3>站主审核</h3>"+list.map(function(p,i){
      return '<div class="ws-pending"><p><b>'+esc(p.courseTitle)+"</b> · "+esc(p.authorName)+" · "+esc((p.updatedAt||"").slice(0,10))+'</p><div class="actions"><button class="primary-btn" type="button" data-ws-approve="'+i+'">通过,挂课程页</button><button class="ghost-btn" type="button" data-ws-reject="'+i+'">退回修改</button><button class="ghost-btn" type="button" data-ws-preview-pending="'+i+'">预览</button></div></div>';
    }).join("");
    pendingEl.querySelectorAll("[data-ws-approve],[data-ws-reject],[data-ws-preview-pending]").forEach(function(b){
      b.addEventListener("click",async function(){
        var i=+(b.getAttribute("data-ws-approve")||b.getAttribute("data-ws-reject")||b.getAttribute("data-ws-preview-pending"));
        var p=list[i];
        if(b.hasAttribute("data-ws-preview-pending")){frame.srcdoc=p.html||"";say("正在预览待审页面(隔离运行)。");return;}
        var decision=b.hasAttribute("data-ws-approve")?"approve":"reject";
        var r=await window.HuashanhuCloud.adminWorkshopReview({courseId:p.courseId,authorUid:p.authorUid,decision:decision});
        say(r.ok?(decision==="approve"?"已通过,挂到课程页了。":"已退回作者修改。"):(r.message||"审核没完成。"));
        if(r.ok)refresh();
      });
    });
  }
  async function refreshTokens(){
    if(!tokenList||!window.HuashanhuAuth.session())return;
    var r=await window.HuashanhuCloud.workshopTokenList(); if(!r.ok)return;
    var rows=(r.data.tokens||[]).filter(function(t){return !t.revoked;});
    tokenList.innerHTML=rows.length?rows.map(function(t){return "<p>"+esc(t.label)+" · 到期 "+esc((t.expiresAt||"").slice(0,10))+' <button class="ghost-btn" type="button" data-ws-revoke="'+esc(t.id)+'">撤销</button></p>';}).join(""):"<p>还没有令牌。</p>";
    tokenList.querySelectorAll("[data-ws-revoke]").forEach(function(b){b.addEventListener("click",async function(){
      var rr=await window.HuashanhuCloud.workshopTokenRevoke(b.getAttribute("data-ws-revoke"));
      say(rr.ok?"令牌已撤销,立刻失效。":(rr.message||"撤销没完成。"));refreshTokens();
    });});
  }
  root.querySelector("[data-ws-generate]").addEventListener("click",async function(){
    if(!sel.value){say("先选一门你发布的课程。");return;}
    say("正在生成页面草稿…");
    var r=await window.HuashanhuCloud.workshopGenerate({courseId:sel.value,prompt:promptEl.value});
    if(!r.ok){say(r.message||"生成没完成。");return;}
    htmlEl.value=r.data.html||"";preview();say(r.data.message||"已生成,先预览。");
  });
  root.querySelector("[data-ws-preview-btn]").addEventListener("click",preview);
  async function save(submit){
    if(!sel.value){say("先选一门你发布的课程。");return;}
    say(submit?"正在提交审核…":"正在保存草稿…");
    var r=await window.HuashanhuCloud.workshopSave({courseId:sel.value,html:htmlEl.value,prompt:promptEl.value,modelFile:modelFile,submit:submit});
    if(!r.ok){say(r.message||"没有保存。");return;}
    say(r.data.message);refresh();
  }
  root.querySelector("[data-ws-save]").addEventListener("click",function(){save(false);});
  root.querySelector("[data-ws-submit]").addEventListener("click",function(){save(true);});
  root.querySelector("[data-ws-model]").addEventListener("change",async function(e){
    var f=e.target.files[0]; if(!f)return;
    if(!sel.value){say("先选课程再放模型。");return;}
    say("正在上传模型到你的课程隔间…");
    var r=await window.HuashanhuCloud.workshopSignModel({courseId:sel.value,name:f.name,size:f.size});
    if(!r.ok){say(r.message||"模型没上传。");return;}
    try{
      var put=await fetch(r.data.uploadUrl,{method:"PUT",headers:{"Content-Type":r.data.mime},body:f});
      if(!put.ok)throw new Error("put");
      modelFile=r.data.modelFile;modelInfo.textContent="模型:"+modelFile.name;
      say("模型已进你的课程隔间。保存或提交审核后生效。");
    }catch(err){say("模型直传没成功,再试一次。");}
  });
  root.querySelector("[data-ws-token-create]").addEventListener("click",async function(){
    var r=await window.HuashanhuCloud.workshopTokenCreate({days:30,label:"我的 Muse"});
    if(!r.ok){say(r.message||"令牌没生成。先登录。");return;}
    tokenBox.hidden=false;
    tokenBox.innerHTML="<p>把这串令牌复制给你的 Muse(只显示这一次,30 天到期):</p><p><code>"+esc(r.data.token)+"</code></p><p>它凭令牌接工坊接口,只能操作你自己的课程。不要发给别人;丢了立刻在下面撤销。</p>";
    refreshTokens();
  });
  sel.addEventListener("change",loadCourse);
  refresh();
})();
