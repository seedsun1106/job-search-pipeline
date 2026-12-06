/* 投递流水线原型 · 冒烟回归
   由 scripts/smoke.py 注入页面 </body> 前执行。只依赖 window.__V6 与真实 DOM。

   接口备忘（写代码时反推出来的，改 app.html 时要同步）：
     byId       是 map（byId[id] → 岗位对象），不是函数
     fuOn(j) / fuMode(j) / fuHasThem(j) / fuOpen(j,src) / fuClose(j)  都收「岗位对象」
     draftOf(j) 收岗位对象；返回 {text,ty,at,edited,vers}
     msgOf(jid) 收 id 字符串
     capPending()   返回数字（落账后会变几条）
     capCand()      返回 [{aid,n,jobs,fams}]
     capMineRows()  返回 [{aid,lv,ev,f,...}]，只列已收录的项
     capEval(aid,txt) 返回 {score,lv,hits,gaps}
*/
(function(){
var V=window.__V6,U=V.U,S=V.S;
var out=[],fail=0,errs=[];
window.onerror=function(m){errs.push(String(m))};

function log(ok,name,detail){
  if(!ok)fail++;
  out.push((ok?"PASS  ":"FAIL  ")+name+(detail!==undefined&&detail!==""?"  | "+detail:""));
}
function q(s){return document.querySelector(s)}
function qa(s){return [].slice.call(document.querySelectorAll(s))}
function safe(name,fn){
  try{fn()}catch(e){fail++;out.push("FAIL  "+name+"  | EXCEPTION "+e.message)}
}
function R(v){U.view=v;V.render()}

/* ---------- T1 十个视图渲染 ---------- */
safe("T1",function(){
  var views=["start","confirm","hold","review","progress","follow","retro","ability","rules","issues"],bad=[];
  views.forEach(function(v){try{R(v)}catch(e){bad.push(v+":"+e.message)}});
  log(bad.length===0,"T1 十个视图渲染无异常",bad.length?bad.join(" / "):"10/10");
});

/* ---------- T2 消息记录：自动台与行内按钮 ---------- */
safe("T2",function(){
  R("follow");
  var its=qa(".fitem[data-fsel]");
  var sent=(window.PROTO.jobs||[]).filter(function(j){return j.ok&&j.status==="sent"});
  var them=sent.filter(function(j){return (window.PROTO.msgs||[]).some(function(m){return m.job===j.id&&m.who!=="我"})});
  log(its.length===them.length,"T2 台数 = 有往来的已投岗数",its.length+" / 期望 "+them.length);
  var b=qa(".fitem[data-fsel] .facbtn");
  log(b.length===its.length*2,"T2b 每行都有「置顶」「关掉」",its.length+" 台 / "+b.length+" 按钮");
});

/* ---------- T3 置顶排最前 + 上限 6 ---------- */
safe("T3",function(){
  R("follow");
  S.fuPin={};V.save();V.render();
  var its=qa(".fitem[data-fsel]");
  var target=its[2]||its[0];
  target.querySelector("[data-act='fuPin']").click();
  var first=q(".fitem[data-fsel]");
  log(first&&first.dataset.fsel===target.dataset.fsel,"T3 置顶后排到第一",first?first.dataset.fsel:"无");

  var extra=(window.PROTO.jobs||[]).filter(function(j){
    return j.status==="sent"&&j.ok&&!V.fuOn(j);
  }).slice(0,2);
  extra.forEach(function(j){V.fuOpen(j,"manual")});
  S.fuPin={};V.save();R("follow");
  var all=qa(".fitem[data-fsel]");
  log(all.length>=7,"T3b 凑到 7 个台",all.length+" 台");
  var ids=all.map(function(it){return it.dataset.fsel});
  ids.forEach(function(id){
    var btn=q(".fitem[data-fsel='"+id+"'] [data-act='fuPin']");
    if(btn&&!/已置顶/.test(btn.textContent))btn.click();
  });
  var n=Object.keys(S.fuPin||{}).length;
  log(n===6,"T3c 置顶卡在 6 条",n+" 条");
});

/* ---------- T4 行内关掉 → 已关掉 ---------- */
safe("T4",function(){
  R("follow");
  var it=q(".fitem[data-fsel]");
  var id=it.dataset.fsel;
  var before=qa(".fitem[data-fsel]").length;
  it.querySelector("[data-act='fuOff']").click();
  log(S.fu[id]&&S.fu[id].st==="off","T4 行内关掉改状态",id);
  var after=qa(".fitem[data-fsel]").length;
  log(after===before-1,"T4b 关掉后列表少一条",before+" → "+after);
  U.fuOffOpen=true;V.render();
  log(qa(".fitem.off").length>=1,"T4c 「已关掉」里能找到","");
});

/* ---------- T5 手写台：没往来的岗也能开 ---------- */
safe("T5",function(){
  var j=(window.PROTO.jobs||[]).filter(function(x){
    return x.status==="sent"&&x.ok&&!V.fuHasThem(x)&&!V.fuOn(x);
  })[0];
  if(!j){log(false,"T5 找不到可手开的岗","已投岗全都有往来或已开台");return}
  V.fuOpen(j,"manual");
  U.fSel=j.id;R("follow");
  log(V.fuMode(j)==="follow","T5 手写模式",j.id+" · "+V.fuMode(j));
  log(qa(".fu-wrap .tchip").length===0,"T5b 手写台无类型模板按钮",qa(".fu-wrap .tchip").length+" 个");
});

/* ---------- T6 打字真的进草稿（v17 遗留 bug 的照妖镜） ---------- */
safe("T6",function(){
  var ta=q("#fuTxt");
  if(!ta){log(false,"T6 找不到 #fuTxt","");return}
  ta.value="补一句：这个岗前三个月最想解决的是接入效率吗？";
  ta.dispatchEvent(new window.Event("input",{bubbles:true}));
  var d=V.draftOf(V.byId[U.fSel])||{};
  log(String(d.text||"").indexOf("接入效率")>=0,"T6 正文进了草稿",String(d.text||"").length+" 字");
  var st=q("#fuStat")?q("#fuStat").textContent:"";
  log(/字数\s*\d+/.test(st)&&!/字数\s*0(\D|$)/.test(st),"T6b 结构检查字数跟着变",st.trim().slice(0,26));
});

/* ---------- T7 标记已发：记一条我方消息，阶段不动 ---------- */
safe("T7",function(){
  var jid=U.fSel, before=V.msgOf(jid).length, st0=V.byId[jid].status;
  q("[data-act='fuSent']").click();
  var after=V.msgOf(jid).length;
  log(after===before+1,"T7 标记已发记一条我方消息",before+" → "+after);
  log(V.byId[jid].status===st0,"T7b 阶段不因我方发言前跳",st0+" → "+V.byId[jid].status);
  q("[data-act='fuSent']").click();
  log(V.msgOf(jid).length===after,"T7c 同正文重复标记被拦",after+" → "+V.msgOf(jid).length);
});

/* ---------- T8 能力事实收录 ---------- */
var fAid=null;
safe("T8",function(){
  var need=3,picks=[];
  V.capRunScope().forEach(function(j){
    if(picks.length>=need)return;
    if(picks.some(function(p){return p.jid===j.id}))return;
    (j.reqs||[]).forEach(function(r){
      if(picks.length>=need)return;
      if(r.hit||!V.abMatch(r.t))return;
      if(picks.length&&picks[0].aid!==V.abMatch(r.t))return;
      var k=j.id+"#"+r.rid;
      if(S.req[k]!==undefined)return;
      picks.push({jid:j.id,rid:r.rid,aid:V.abMatch(r.t)});
    });
  });
  if(picks.length<need){log(false,"T8 凑不够 3 个岗同项",picks.length+" 条");return}
  fAid=picks[0].aid;
  picks.forEach(function(p){S.req[p.jid+"#"+p.rid]=1});
  V.save();
  var row=(V.capCand()||[]).filter(function(x){return x.aid===fAid})[0];
  log(!!row&&row.n>=3,"T8 3 个岗改判后进「够条件」",row?fAid+" · "+row.n+" 岗":"未进候选");
  V.capFactAdd(fAid,"manual");
  log(V.capFactN()>=1,"T8b 收录生效",V.capFactN()+" 项");
});

/* ---------- T9 批次重判：预演 → 落账 ---------- */
safe("T9",function(){
  var lim=V.capPending();
  log(typeof lim==="number"&&lim>0,"T9 预演算出会变的条数",lim+" 条");
  U.view="confirm";V.render();
  var btn=q("[data-act='capRun']");
  log(!!btn&&!/disabled/.test(btn.className||""),"T9b 「重判本批」可点","");
  btn.click();
  log(!!q("#modal")&&!/hidden/.test(q("#modal").className),"T9c 弹层打开","");
  var ok=q("[data-act='capRunApply']");
  if(ok&&!/disabled/.test(ok.className||""))ok.click();
  var keys=Object.keys(S.capSnap||{});
  log(keys.length>0,"T9d 落账写了快照",keys.length+" 条");
  log(!!((S.capSnap||{})[keys[0]]||{}).why,"T9e 快照记了「因为哪项」",String(((S.capSnap||{})[keys[0]]||{}).why||"").slice(0,24));
});

/* ---------- T10 补证据：给分 + 支撑点 + 缺口 ---------- */
safe("T10",function(){
  var aid=fAid||((V.capMineRows()||[])[0]||{}).aid;
  if(!aid){log(false,"T10 找不到可评的项","");return}
  var row=(V.capMineRows()||[]).filter(function(x){return x.aid===aid})[0];
  log(!!row,"T10 收录项出现在「我的能力」",row?aid+" · 档 "+row.lv:"未出现");
  var kws=((V.abOf(aid)||{}).kw||[]).slice(0,3);
  var good="负责"+kws.join("、")+"相关项目的落地。原来只有 3 个粗指标，运营每周人工对数；我拆成 14 个口径，搭了看板，周会用它排优先级。上线后对数时间从每周 6 小时降到 0.5 小时，覆盖 3 条业务线。";
  var r1=V.capEval(aid,good);
  log(r1.score>=60&&r1.hits.length>=2,"T10b 有材料：给分且有支撑点","分 "+r1.score+" · 支撑 "+r1.hits.length);
  var r2=V.capEval(aid,"我能力很强，做过很多项目。");
  log(r2.score<40,"T10c 空话低分",r2.score+" 分");
  log((r2.gaps||[]).length>=3,"T10d 空话列出缺口",(r2.gaps||[]).length+" 条");
});

/* ---------- T11 撤回收录 → 落账一并清 ---------- */
safe("T11",function(){
  var snaps=Object.keys(S.capSnap||{}).length, aid=Object.keys(S.capFact||{})[0];
  if(!aid){log(false,"T11 没有可撤的收录项","");return}
  U.view="ability";U.abTab="my";V.render();
  var btn=q("[data-act='capUnfact'][data-aid='"+aid+"']");
  if(!btn){log(false,"T11 找不到撤销按钮",aid);return}
  var bak=window.confirm;window.confirm=function(){return true};
  btn.click();
  window.confirm=bak;
  log(!S.capFact[aid],"T11 撤回收录生效",aid);
  log(Object.keys(S.capSnap||{}).length===0,"T11b 撤销后落账清空",snaps+" → "+Object.keys(S.capSnap||{}).length);
});

/* ---------- T12 无横向溢出 ---------- */
safe("T12",function(){
  R("follow");
  var de=document.documentElement;
  log(de.scrollWidth<=de.clientWidth+1,"T12 1440 无横向溢出",de.scrollWidth+"/"+de.clientWidth);
});

/* ---------- T13 运行期报错 ---------- */
safe("T13",function(){
  log(errs.length===0,"T13 全程无未捕获报错",errs.join(" | ")||"0");
});

var pass=out.filter(function(x){return /^PASS/.test(x)}).length;
out.push("");
out.push("SMOKE_RESULT "+pass+"/"+out.length+" · FAIL "+fail);
var pre=document.createElement("pre");
pre.id="smoke";
pre.style.cssText="position:absolute;left:-99999px;top:0";
pre.textContent=out.join("\n");
document.body.appendChild(pre);
document.title="DONE";
})();
