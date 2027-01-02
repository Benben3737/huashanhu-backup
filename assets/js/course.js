(function(){
  const id=new URLSearchParams(location.search).get("id")||"";
  const title=document.querySelector("[data-course-title]");
  const summary=document.querySelector("[data-course-summary]");
  const meta=document.querySelector("[data-course-meta]");
  const badge=document.querySelector("[data-course-badge]");
  const locked=document.querySelector("[data-course-locked]");
  const bodyEl=document.querySelector("[data-course-body]");
  const status=document.querySelector("[data-course-status]");
  const balEl=document.querySelector("[data-course-balance]");
  const btn=document.querySelector("[data-course-start]");
  function esc(t){const d=document.createElement("div");d.textContent=t||"";return d.innerHTML;}
  function renderBody(course){
    locked.hidden=true;bodyEl.hidden=false;
    let html="";
    if(course.mediaUrl&&(course.mediaType==="video"))html+='<p><video controls style="width:100%;border-radius:16px" src="'+esc(course.mediaUrl)+'"></video></p>';
    else if(course.mediaUrl&&course.mediaType==="audio")html+='<p><audio controls style="width:100%" src="'+esc(course.mediaUrl)+'"></audio></p>';
    else if(course.mediaUrl&&course.mediaType==="image")html+='<p><img alt="" style="width:100%;border-radius:16px" src="'+esc(course.mediaUrl)+'"></p>';
    else if(course.mediaUrl)html+='<p><a href="'+esc(course.mediaUrl)+'" target="_blank" rel="noopener">打开作品链接</a></p>';
    if(course.materials)html+="<h2>适合谁 / 开始前准备</h2><p>"+esc(course.materials).replace(/\n/g,"<br>")+"</p>";
    (course.chapters||[]).forEach(function(c){html+="<h2>"+esc(c.heading)+"</h2><p>"+esc(c.body).replace(/\n/g,"<br>")+"</p>";});
    bodyEl.innerHTML=html||"<p>这门课还没有正文。</p>";
    if(course.workshop&&(course.workshop.html||course.workshop.modelFile)){
      const sec=document.createElement("section");sec.innerHTML="<h2>课程工坊</h2>";
      if(course.workshop.modelFile){const mp=document.createElement("p");mp.innerHTML='模型文件：<a target="_blank" rel="noopener"></a>';const a=mp.querySelector("a");a.href=course.workshop.modelFile.url;a.textContent=course.workshop.modelFile.name||"下载模型";sec.appendChild(mp);}
      if(course.workshop.html){const f=document.createElement("iframe");f.setAttribute("sandbox","allow-scripts");f.setAttribute("title","课程工坊互动页");f.style.cssText="width:100%;min-height:520px;border:1px solid rgba(0,0,0,.12);border-radius:18px;background:#fff";f.srcdoc=course.workshop.html;sec.appendChild(f);}
      bodyEl.appendChild(sec);
    }
  }
  function showMeta(course){
    title.textContent=course.title||"未命名";
    summary.textContent=course.summary||"";
    badge.textContent=course.kind==="course"?"课程":course.kind==="work"?"作品":"心得";
    meta.textContent=(course.authorName||"受邀成员")+" · "+(course.createdAt||"").slice(0,10);
    document.title=(course.title||"课程")+" · 化山湖";
  }
  const sess=window.HuashanhuAuth&&window.HuashanhuAuth.session();
  if(!id){title.textContent="缺少课程编号";return;}
  if(!sess){
    title.textContent="请先邀请登录";
    summary.innerHTML='课程目录公开，正文需要<a href="invite.html">邀请登录</a>后开始学习。';
    return;
  }
  window.HuashanhuCloud.getCourse(id).then(function(result){
    if(!result.ok){title.textContent="没有读到这门课";summary.textContent=result.message||"";return;}
    const course=result.data.course;showMeta(course);
    if(result.data.locked){
      locked.hidden=false;
      if(balEl)balEl.textContent="你当前 "+result.data.balance+" 分"+(result.data.floor<0?"，可透支到 −5 分。":"。");
    }else renderBody(course);
  });
  if(btn)btn.addEventListener("click",async function(){
    btn.disabled=true;status.textContent="正在开始…";
    const result=await window.HuashanhuCloud.startCourse(id);
    if(!result.ok){btn.disabled=false;status.textContent=result.message||"没有开始成功，没有扣分。";return;}
    showMeta(result.data.course);renderBody(result.data.course);
  });
})();
