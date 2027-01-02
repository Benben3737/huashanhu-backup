(function(){
  const idEl=document.querySelector("[data-points-identity]");
  const balEl=document.querySelector("[data-server-points]");
  const status=document.querySelector("[data-points-status]");
  const tbody=document.querySelector("[data-points-ledger]");
  const note=document.querySelector("[data-points-ledger-note]");
  const sess=window.HuashanhuAuth&&window.HuashanhuAuth.session();
  if(!sess){
    if(idEl)idEl.textContent="未登录";
    if(balEl)balEl.textContent="登录后查看";
    if(status)status.innerHTML='请先<a href="invite.html">邀请登录</a>，积分与你的邮箱账户挂钩。';
    return;
  }
  const who=sess.name||(sess.email||"").split("@")[0]||"受邀成员";
  if(idEl)idEl.textContent=who+(sess.email?"（"+sess.email+"）":"");
  if(!window.HuashanhuCloud||!window.HuashanhuCloud.configured()){if(balEl)balEl.textContent="没有连上";return;}
  window.HuashanhuCloud.listPoints().then(function(result){
    if(!result.ok){if(balEl)balEl.textContent="没有读到";if(status)status.textContent=result.message||"";return;}
    const d=result.data;
    if(idEl&&d.identity)idEl.textContent=(d.identity.name||who)+(d.identity.email?"（"+d.identity.email+"）":"")+" · "+(d.identity.role||"受邀成员");
    if(balEl)balEl.textContent=String(d.balance)+" 分";
    const ini=document.querySelector("[data-points-initial]");
    if(ini)ini.textContent=d.eligible?("已赠 5 分（第 "+d.seq+" 名）"):"初始 0 分（赠送名额已满）";
    const fl=document.querySelector("[data-points-floor]");
    if(fl)fl.textContent=d.eligible?"可透支到 −5 分":"不可透支";
    if(status)status.textContent=d.balance<0?"当前为负分：已开始的课程仍可永久观看，发布课程、笔记或作品赚回正分后可继续开始新课。":"";
    if(note)note.textContent=(d.entries&&d.entries.length)?"":"还没有流水。发布一门课或开始学习一门课，这里就会记上。";
    if(tbody){
      tbody.replaceChildren();
      (d.entries||[]).forEach(function(e){
        const tr=document.createElement("tr");
        const td1=document.createElement("td");td1.textContent=(e.createdAt||"").slice(0,10);
        const td2=document.createElement("td");td2.textContent=e.label||e.reason||"";
        const td3=document.createElement("td");td3.textContent=(e.delta>0?"+":"")+e.delta;
        tr.append(td1,td2,td3);tbody.append(tr);
      });
    }
  }).catch(function(){if(balEl)balEl.textContent="没有连上";});
})();
