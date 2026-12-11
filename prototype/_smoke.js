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
     schedSet(j,ts,txt,ty) 收岗位对象，返回排上的那条；schedOf(jid)/schedDueN() 收 id
     schedTick(quiet) 只把 wait 推成 due，绝不写已发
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
  var views=["onboard","profile","intake","start","confirm","hold","review","progress","follow","retro","ability","rules","issues"],bad=[];
  views.forEach(function(v){try{R(v)}catch(e){bad.push(v+":"+e.message)}});
  log(bad.length===0,"T1 十三个视图渲染无异常",bad.length?bad.join(" / "):"13/13");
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
  log(qa(".fu-wrap .tchip").length===3&&qa(".fu-wrap .tolbtn").length===0,"T5b 手写台只给 3 句跟进开场、不给回复模板",qa(".fu-wrap .tchip").length+" 开场 / "+qa(".fu-wrap .tolbtn").length+" 类型");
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
  btn.click();
  var yes=q("[data-act='askYes']");
  log(!!yes,"T11 撤销先走页面内二次确认（不弹原生 confirm）","");
  if(yes)yes.click();
  log(!S.capFact[aid],"T11 撤回收录生效",aid);
  log(Object.keys(S.capSnap||{}).length===0,"T11b 撤销后落账清空",snaps+" → "+Object.keys(S.capSnap||{}).length);
});

/* ---------- T12 无横向溢出 ---------- */
safe("T12",function(){
  R("follow");
  var de=document.documentElement;
  log(de.scrollWidth<=de.clientWidth+1,"T12 1440 无横向溢出",de.scrollWidth+"/"+de.clientWidth);
});

/* ---------- T14 定时：排上就进队列 ---------- */
var sJid=null;
safe("T14",function(){
  R("follow");
  var jid=U.fSel,j=V.byId[jid];
  sJid=jid;
  if(!j||!V.fuOn(j)){log(false,"T14 当前没有打开的台","");return}
  S.draft[jid]={text:"您好，补一个链接：上次提到的那个项目复盘我整理好了。",ty:"detail",at:"",edited:true,vers:[]};
  V.save();
  V.schedSet(j,Date.now()+60*60000,S.draft[jid].text,"detail");
  V.render();
  var sc=V.schedOf(jid);
  log(!!sc&&sc.st==="wait","T14 定时写进状态",sc?sc.at+" · "+sc.st:"没写进去");
  log(!!q(".schbar"),"T14b 左列出现定时队列条",q(".schbar")?q(".schbar").textContent.replace(/\s+/g," ").trim():"无");
  var fs=q(".fitem[data-fsel='"+jid+"'] .fsch");
  log(!!fs&&/排了/.test(fs.textContent),"T14c 行内显示排的时间",fs?fs.textContent.trim():"无");
  log(!/⏰ 到点了/.test(q(".schbar").textContent),"T14d 没到点不喊该发","");
});

/* ---------- T15 到点：只提醒，不伪造已发 ---------- */
safe("T15",function(){
  var jid=sJid,j=V.byId[jid];
  var m0=V.msgOf(jid).length;
  S.sched[jid].ts=Date.now()+60000;S.sched[jid].st="wait";
  V.schedTick(true);
  log(V.schedOf(jid).st==="wait","T15 没到点不推 due",V.schedOf(jid).st);
  S.sched[jid].ts=Date.now()-60000;
  var fresh=V.schedTick(true);
  log(fresh.length===1&&V.schedOf(jid).st==="due","T15b 到点推成 due","推出 "+fresh.length+" 条");
  log(V.msgOf(jid).length===m0,"T15c 到点不自动记已发",m0+" → "+V.msgOf(jid).length);
  log(V.schedDueN()>=1,"T15d 待发数算得出来",V.schedDueN()+" 条");
});

/* ---------- T16 队列里点「已发」→ 结清 ---------- */
safe("T16",function(){
  var jid=sJid,m0=V.msgOf(jid).length;
  V.openSchQ();
  var b=q("#modal [data-act='schDone'][data-fujob='"+jid+"']");
  log(!!b,"T16 队列里有这条的「已发」",b?"在":"没有");
  if(!b)return;
  b.click();
  log(!V.schedOf(jid),"T16b 点已发后定时结清","已删");
  log(V.msgOf(jid).length===m0+1,"T16c 记了一条我方消息",m0+" → "+V.msgOf(jid).length);
});

/* ---------- T17 取消 / 改时间 / 关台连定时一起取消 ---------- */
safe("T17",function(){
  var jid=sJid,j=V.byId[jid];
  V.schedSet(j,Date.now()+60*60000,S.draft[jid].text,"detail");
  V.openSchQ();
  var d1=q("#modal [data-act='schDel'][data-fujob='"+jid+"']");
  log(!!d1,"T17 队列里能取消定时",d1?"在":"没有");
  if(d1)d1.click();
  log(!V.schedOf(jid),"T17b 取消后状态清掉","已删");

  V.schedSet(j,Date.now()+60*60000,S.draft[jid].text,"detail");
  V.render();
  var b2=q(".fu-wrap [data-act='schOpen']");
  log(!!b2&&/⏰/.test(b2.textContent),"T17c 编辑台按钮显示已排时间",b2?b2.textContent.trim():"无");
  q(".fitem[data-fsel='"+jid+"'] [data-act='fuOff']").click();
  log(!V.schedOf(jid),"T17d 关台时定时一起取消","已删");
});

/* ---------- T18 到点在侧栏就叫你 ---------- */
safe("T18",function(){
  var jid=sJid,j=V.byId[jid];
  V.fuRestore(j);U.fSel=jid;
  var t=String(((S.draft||{})[jid]||{}).text||"补一句：这个岗还在招吗？");
  V.schedSet(j,Date.now()-5*60000,t,"detail");
  V.render();
  var ni=q(".nitem[data-go='follow']");
  log(/该发/.test(ni.textContent),"T18 侧栏消息记录标「N 该发」",ni.textContent.replace(/\s+/g," ").trim());
  log(/到点了/.test(q(".schbar").textContent),"T18b 队列条变红喊去发",q(".schbar").textContent.replace(/\s+/g," ").trim());
});

/* ---------- T19 到点不打断正在打的字 ---------- */
safe("T19",function(){
  var jid=sJid;
  U.fSel=jid;V.render();
  var ta=q("#fuTxt");
  if(!ta){log(false,"T19 找不到编辑框","");return}
  ta.focus();
  S.sched[jid].ts=Date.now()-1000;S.sched[jid].st="wait";
  V.schedTick(true);
  log(q("#fuTxt")===ta&&document.activeElement===ta,"T19 打字时到点不重渲染打断","节点"+(q("#fuTxt")===ta?"没换":"被换"));
  S.sched={};V.save();V.render();
});


/* ---------- T20 门槛从 3 降到 2：两个岗同项就够 ---------- */
var t20aid=null,t20jid=null;
safe("T20",function(){
  var byAid={};
  V.capRunScope().forEach(function(j){
    (j.reqs||[]).forEach(function(r){
      if(r.hit)return;
      var aid=V.abMatch(r.t);if(!aid)return;
      var k=j.id+"#"+r.rid;if(S.req[k]!==undefined)return;
      (byAid[aid]=byAid[aid]||[]).push({jid:j.id,rid:r.rid,k:k});
    });
  });
  var pick=null;
  Object.keys(byAid).forEach(function(aid){
    if(pick)return;
    if(V.capCand().some(function(x){return x.aid===aid}))return;
    var seen={},rows=byAid[aid].filter(function(x){if(seen[x.jid])return false;seen[x.jid]=1;return true});
    if(rows.length>=2)pick={aid:aid,rows:rows.slice(0,2)};
  });
  if(!pick){log(false,"T20 找不到能在 2 个岗凑同项的候选","");return}
  pick.rows.forEach(function(x){S.req[x.k]=1});
  V.save();
  var row=V.capCand().filter(function(x){return x.aid===pick.aid})[0];
  t20aid=pick.aid;t20jid=pick.rows[0].jid;
  log(!!row&&row.n===2,"T20 两个岗判过对上就够收录门槛",row?pick.aid+" · "+row.n+" 个岗":"未进候选");
});

/* ---------- T21 够条件只喊一次 ---------- */
safe("T21",function(){
  S.capNudge={};V.save();
  var a=V.capNudgeCheck();
  log(!!a&&a.length>=1,"T21 够条件当场能喊出声",a?a.length+" 项 · "+(V.abOf(a[0].aid)||{}).n:"没喊");
  var b=V.capNudgeCheck();
  log(b===null,"T21b 同一项只喊一次","第二次 "+String(b));
});

/* ---------- T22 写话术时的证据分提示 ---------- */
safe("T22",function(){
  if(!t20aid||!t20jid){log(false,"T22 没有可用的收录项","");return}
  V.capFactAdd(t20aid,"manual");V.save();
  var j=V.byId[t20jid];
  if(!S.capEv)S.capEv={};
  S.capEv[t20aid]={at:"",score:32,lv:"weak",txt:"x",hits:[],gaps:[]};
  var g1=V.capEvGate(j);
  log(g1.length===1&&g1[0].score===32,"T22 证据只有 32 分时提示",g1.length+" 项 · "+(g1[0]?g1[0].score:"-"));
  S.capEv[t20aid]={at:"",score:76,lv:"good",txt:"x",hits:[],gaps:[]};
  var g2=V.capEvGate(j);
  log(g2.length===0,"T22b 证据够 60 分以上就不提示",g2.length+" 项");
  delete S.capEv[t20aid];V.save();
});

/* ---------- T23 置顶 7 天自动取消 ---------- */
safe("T23",function(){
  R("follow");
  var it=q(".fitem[data-fsel]");
  if(!it){log(false,"T23 没有可置顶的台","");return}
  var id=it.dataset.fsel;
  S.fuPin[id]={at:"12-01 09:00",ts:Date.now()-8*24*3600*1000};V.save();
  log(V.pinAlive(id)===false,"T23 置顶 8 天后不再算置顶","alive=false");
  var n=V.pinSweep();
  log(n===1&&!S.fuPin[id],"T23b 扫一遍就清掉","清了 "+n+" 条");
  V.render();
  var fd=q(".fitem[data-fsel='"+id+"'] .fd");
  log(!!fd&&!/置顶/.test(fd.textContent),"T23c 行内不再标置顶",fd?fd.textContent.replace(/\s+/g," ").trim().slice(0,34):"无");
  S.fuPin[id]={at:"",ts:Date.now()};V.save();
  log(V.pinLeft(id)===7,"T23d 新置顶还剩 7 天","剩 "+V.pinLeft(id)+" 天");
  S.fuPin={};V.save();V.render();
});

/* ---------- T24 主动关掉的台不进回复率分母 ---------- */
safe("T24",function(){
  var d0=V.retroDrop(),b0=V.retroBase().length;
  var j=(window.PROTO.jobs||[]).filter(function(x){
    return x.status==="sent"&&x.ok&&!V.fuHasThem(x)&&!V.fuOn(x);
  })[0];
  if(!j){log(false,"T24 找不到可关的台","");return}
  V.fuOpen(j,"manual");V.fuClose(j);V.save();
  log(V.retroDrop()===d0+1&&V.retroBase().length===b0-1,"T24 关掉的台从分母里摘出",d0+" → "+V.retroDrop());
  R("retro");
  log(/主动放弃/.test(q("#view").textContent),"T24b 复盘页标出「主动放弃」不计分母","");
});

/* ---------- T25 手写台三句跟进开场 ---------- */
safe("T25",function(){
  var j=(window.PROTO.jobs||[]).filter(function(x){
    return x.status==="sent"&&x.ok&&!V.fuHasThem(x);
  })[0];
  if(!j){log(false,"T25 找不到手写台","");return}
  V.fuOpen(j,"manual");S.draft[j.id]={text:"",ty:"",at:"",edited:false,vers:[]};V.save();
  U.fSel=j.id;R("follow");
  var chips=qa(".fu-wrap .tchip");
  log(chips.length===3,"T25 手写台给三句跟进开场",chips.length+" 句");
  var c=q(".fu-wrap [data-act='fuOpenTpl']");
  if(c)c.click();
  log(/项目|进度|新岗/.test(String((V.draftOf(j)||{}).text||"")),"T25b 点一句能把开头插进正文",String((V.draftOf(j)||{}).text||"").slice(0,16));
  U.fSel=null;V.render();
});

/* ---------- T26 到点 12 小时没处理 → 标「错过了」 ---------- */
safe("T26",function(){
  var jid=sJid,j=V.byId[jid];
  V.fuRestore(j);U.fSel=jid;U.view="follow";
  V.schedSet(j,Date.now()-13*3600*1000,"补一句：这个岗还在招吗？","");
  S.sched[jid].st="due";S.sched[jid].dueAt=Date.now()-13*3600*1000;
  V.save();
  var m0=V.schLogStat().miss;
  V.schedTick(true);
  log(V.schedOf(jid).st==="miss","T26 到点 13 小时没处理 → 标错过",V.schedOf(jid).st);
  log(V.schedDueN()===0,"T26b 错过的不再算「该发」",V.schedDueN()+" 条");
  log(V.schLogStat().miss===m0+1,"T26c 错过的记进台账","错过 "+V.schLogStat().miss);
  V.render();
  var fs=q(".fitem[data-fsel='"+jid+"'] .fsch");
  log(!!fs&&/错过/.test(fs.textContent),"T26d 行内写「错过了」",fs?fs.textContent.trim():"无");
});

/* ---------- T30 关页面三天再打开：直接标错过，不先喊「该发」 ---------- */
safe("T30",function(){
  var jid=sJid,j=V.byId[jid];
  V.fuRestore(j);U.fSel=jid;
  V.schedSet(j,Date.now()-30*3600*1000,"补一句：这个岗还在招吗？","");
  S.sched[jid].st="wait";S.sched[jid].dueAt=0;   /* 模拟「页面一直没开」：状态还停在 wait */
  V.save();
  var fresh=V.schedTick(true);
  log(V.schedOf(jid).st==="miss","T30 关页面 30 小时再打开：直接判错过",V.schedOf(jid).st);
  log(fresh.length===0,"T30b 不先喊「该发」再等 12 小时",fresh.length+" 条被当成到点");
  V.sched={};V.save();V.render();
});

/* ---------- T27 定时台账：结清留账 + 按时率 ---------- */
safe("T27",function(){
  var jid=sJid,j=V.byId[jid];
  V.schedSet(j,Date.now()-20*60000,"补一句：这个岗还在招吗？","");
  var n0=V.schLogStat().n;
  V.openSchQ();
  var b=q("#modal [data-act='schDone'][data-fujob='"+jid+"']");
  if(!b){log(false,"T27 队列里找不到已发按钮","");return}
  b.click();
  var st=V.schLogStat();
  log(st.n===n0+1&&(S.schLog[0]||{}).res==="sent","T27 结清写一条台账","res="+((S.schLog[0]||{}).res)+" · 迟 "+((S.schLog[0]||{}).late)+" 分");
  log(st.sent>=1,"T27b 台账算得出已发与按时","已发 "+st.sent+" · 按时 "+st.onTime);
  V.openSchQ();
  log(/定时台账/.test(q("#modal").textContent),"T27c 队列弹层里有台账段","");
  var cl=q("#modal [data-act='schCancel']");
  if(cl)cl.click();
});

/* ---------- T28 按他回话的钟点推荐时段 ---------- */
safe("T28",function(){
  var jid=sJid,arr=window.PROTO.msgs,add=[];
  [1,2,3].forEach(function(i){
    var o={id:"hrd-"+i,job:jid,who:"对方",at:"2026-12-10 15:0"+i,text:"补一条样本"};
    arr.push(o);add.push(o);
  });
  var p=V.hrPeak(jid);
  log(!!p&&p.h===15&&p.scope==="job","T28 按回话钟点算出 15 点",p?(p.h+" 点 · "+p.n+" 条 · "+p.scope):"null");
  var j=V.byId[jid];
  if(j&&V.fuOn(j)&&String(((V.draftOf(j)||{}).text||"")).trim()){
    V.openSch(jid);
    log(/按他回话的 15:00/.test(q("#modal").textContent),"T28b 定时弹层多一个按钟点的按钮","");
    var cl=q("#modal [data-act='schCancel']");if(cl)cl.click();
  }else{log(false,"T28b 定时弹层没打开（正文空或台没开）","")}
  add.forEach(function(o){var i=arr.indexOf(o);if(i>=0)arr.splice(i,1)});
});

/* ---------- T29 收录后自动预演 / 自动落账开关 ---------- */
safe("T29",function(){
  var aid=(V.capCand()[0]||{}).aid;
  if(!aid){log(false,"T29 没有可收录项","");return}
  S.capAuto=false;S.capSnap={};V.save();
  V.capFactAdd(aid,"manual");V.save();
  V.capRunNow({auto:true});
  var dn=((S.capRun||{}).diffs||[]).length,applied=!!(S.capRun||{}).applied;
  log(dn===0||applied===false,"T29 没开自动落账时不直接落",dn+" 条差异 · applied="+applied);
  if(dn>0){
    var cf=q("#modal [data-close='1']");if(cf)cf.click();
    S.capAuto=true;V.save();
    V.capRunNow({auto:true});
    log(!!(S.capRun||{}).applied,"T29b 开了自动落账就直接落",((S.capRun||{}).diffs||[]).length+" 条");
    log(!document.getElementById("mask").classList.contains("on"),"T29c 自动落账不弹窗","");
  }else{log(true,"T29b 这批没有会被带动的岗（跳过）","")}
  S.capAuto=false;S.capFact={};S.capSnap={};S.capRun=null;V.save();
});


/* ---------- T31 档案：没有 → 模板 → 拆出东西 ---------- */
safe("T31",function(){
  S.prof={src:"none",name:"",at:"",txt:"",ex:"none",ready:false};
  S.pjmeta={};S.pjproj=[];S.pjdel={};V.save();
  log(V.profReady()===false,"T31 没档案时 profReady=false","");
  log(V.profSrcTxt().t==="还没有","T31b 来源标「还没有」",V.profSrcTxt().t);
  S.prof.src="tpl";S.prof.txt=V.PROF_TPL;S.prof.name="内置模板";V.save();
  log(V.PROF_TPL.length>300&&/项目经历/.test(V.PROF_TPL),"T31c 内置模板带正文",V.PROF_TPL.length+" 字");
  log(V.profExtractMock()===true&&V.profReady()===true,"T31d 用模板能拆出档案","ready="+V.profReady());
  log(V.projLive().length>=4,"T31e 拆出项目",V.projLive().length+" 个");
  log(V.profEvN()>=10,"T31f 拆出有效证据",V.profEvN()+" 条");
  log(V.profTpl()===true&&V.profSrcTxt().c==="a","T31g 模板来源被记住、标成占位",V.profSrcTxt().t);
});

/* ---------- T32 档案页：点数字改档位，判定跟着变 ---------- */
safe("T32",function(){
  U.view="profile";V.render();
  var bs=qa("[data-act='pfLv']");
  log(bs.length>10,"T32 档案页每个项目都有可改的档位格",bs.length+" 个格子");
  var b=bs[0],k=b.dataset.k,parts=k.split("#"),pid0=parts[0],aid=parts[1],lv=+parts[2],kk=parts[0]+"#"+parts[1];
  b.click();
  log(+S.pj[kk]===lv,"T32b 点一下就写进档位",kk+" → "+S.pj[kk]);
  log(V.myLv(aid)>=lv,"T32c 判定用的档位跟着变","L"+V.myLv(aid));
  var q1=q("[data-pfq='"+kk+"']");
  log(!!q1,"T32d 有原句格子可改",q1?q1.value.slice(0,10):"无");
});

/* ---------- T33 改项目名 / 加项目 / 删证据 ---------- */
safe("T33",function(){
  var p0=V.projLive()[0],pid=p0.id;
  var inp=q("[data-pfm='"+pid+"|n']");
  if(!inp){log(false,"T33 找不到项目名输入框","");return}
  inp.value="改过名字的项目";inp.dispatchEvent(new Event("input",{bubbles:true}));
  log(V.projLive()[0].n==="改过名字的项目","T33 项目名改了马上生效",V.projLive()[0].n);
  var n0=V.projLive().length;
  q("[data-act='pfPrjAdd']").click();
  log(V.projLive().length===n0+1,"T33b 加一个项目马上进档案",n0+" → "+V.projLive().length);
  var n1=V.projLive().length;
  var del=q("[data-act='pfPrjDel']");
  del.click();
  log(V.projLive().length===n1-1,"T33c 删项目也马上生效",n1+" → "+V.projLive().length);
  var ev0=V.profEvN();
  var ex=q("[data-act='pfEvDel']");
  if(ex){ex.click();log(V.profEvN()===ev0-1,"T33d 删一条证据会少一条",ev0+" → "+V.profEvN())}
  else log(false,"T33d 没有可删的证据","");
  S.pjdel={};V.save();V.render();
});

/* ---------- T34 用自己的 AI：贴回 tl-profile/1 ---------- */
safe("T34",function(){
  U.view="profile";V.render();
  var ta=q("#pfIn");
  if(!ta){log(false,"T34 档案页没有贴回框","");return}
  ta.value=JSON.stringify({schema:"tl-profile/1",projects:[
    {name:"贴回来的项目",role:"产品",time:"2026.01-2026.02",evidence:[{ability:"a3",level:3,quote:"搭了 3 个指标看板"}]}]});
  var n0=V.projLive().length;
  q("[data-act='pfIn']").click();
  log(V.projLive().length===n0+1,"T34 贴回的 JSON 进了项目库",n0+" → "+V.projLive().length);
  log(V.projLive().some(function(x){return x.n==="贴回来的项目"}),"T34b 项目名对得上","");
  log(S.prof.src==="external"&&V.profReady(),"T34c 来源改成「AI 拆回来的」",S.prof.src);
  /* 结构不对时不静默吃下 */
  var n1=V.projLive().length;
  var ta2=q("#pfIn");ta2.value='{"schema":"wrong/1","projects":[]}';
  q("[data-act='pfIn']").click();
  log(V.projLive().length===n1,"T34d schema 不对就一条都不收",n1+" → "+V.projLive().length);
});

/* ---------- T35 采集：登录与关键词的闸门 ---------- */
safe("T35",function(){
  S.ik={boss:{at:"",ok:false},goal:null,kw:[],run:null,match:null};V.save();
  log(V.intStart()===false,"T35 没登录不让采集","");
  V.ikGen();
  log(V.ikList().length>=8,"T35b 按岗位+领域生成关键词",V.ikList().length+" 个");
  log(V.ikCollect().length>=4,"T35c 采集词非空",V.ikCollect().length+" 个");
  log(V.ikExcl().length>=3,"T35d 排除词单列，不参与采集",V.ikExcl().length+" 个");
  var k0=V.ikList()[0].t;
  V.ikAdd(k0);
  log(V.ikList().filter(function(x){return x.t===k0}).length===1,"T35e 重复的词加不进去","");
  var n1=V.ikList().length;
  log(V.ikAdd("提示词工程师")===true&&V.ikList().length===n1+1,"T35f 手动加词能进","");
  S.ik.boss={ok:true,at:"12-10 10:40"};V.save();
  log(V.intStart()===true,"T35g 登录+档案齐了才开始","");
  V.intStop();
});

/* ---------- T36 一次采集跑完：账要对得上 ---------- */
safe("T36",function(){
  if(!S.ik.run){log(false,"T36 没有可跑的采集","");return}
  S.ik.run.stage="run";S.ik.run.i=0;S.ik.run.rows={};V.save();
  var guard=0;
  while(S.ik.run.stage==="run"&&guard++<40)V.intTick();
  log(S.ik.run.stage==="done","T36 关键词跑完会自己收尾",S.ik.run.stage);
  var t=V.ikTot();
  log(t.kw>=4&&t.got>0,"T36b 每个词都有数",t.kw+" 词 · 采到 "+t.got);
  log(t.got===t.ok+t.dup+t.bad,"T36c 采到 = 去重 + 剔除 + 进批次",t.got+" = "+t.ok+"+"+t.dup+"+"+t.bad);
  log(t.got>t.ok&&t.ok>0,"T36d 去重剔除真减了数",t.got+" → "+t.ok);
  log((S.iklog||[]).length>=1,"T36e 采集留了一条账",(S.iklog[0]||{}).at||"");
});

/* ---------- T37 拿去匹配：达标数就是判定为「投」的数 ---------- */
safe("T37",function(){
  var rows=V.ikMatchRows(),ms=V.ikMatchStat();
  log(rows.length>0,"T37 关键词能命中本批样本",rows.length+" 条");
  var tou=rows.filter(function(j){return V.verdictNow(j)==="投"}).length;
  log(ms.n===rows.length&&ms.tou===tou,"T37b 达标/临界/不达标加起来对得上",ms.tou+" 投 · "+ms.hold+" 待定 · "+ms.no+" 不投");
  U.view="intake";S.ik.match={at:"12-10 10:41"};V.save();V.render();
  log(/哪些达标/.test(q("#view").textContent),"T37c 采集页出现匹配段","");
  log(/进确认台看这/.test(q("#view").textContent),"T37d 匹配段能直接进确认台","");
});

/* ---------- T38 关掉全部采集词：什么都不放行 ---------- */
safe("T38",function(){
  V.ikList().forEach(function(x){x.on=false});V.save();
  log(V.intStart()===false,"T38 没有启用词时不让开始","");
  log(V.ikMatchRows().length===0,"T38b 匹配结果也为空","");
  V.ikGen();
  log(V.ikCollect().length>=4,"T38c 重生成后词又回来了",V.ikCollect().length+" 个");
});

/* ---------- T39 两页的段落没有套错层（div 少关一个就会全嵌进上一段） ---------- */
safe("T39",function(){
  U.view="profile";V.render();
  var b1=qa("#view .sec .sec").length;
  U.view="intake";V.render();
  var b2=qa("#view .sec .sec").length;
  log(b1===0&&b2===0,"T39 两页段落没有嵌套错位","档案 "+b1+" / 采集 "+b2);
});

/* ---------- T40 只点按钮走完一条路：模板 → 拆 → 生成词 → 登录 → 采集 → 匹配 ---------- */
safe("T40",function(){
  S.prof={src:"none",name:"",at:"",txt:"",ex:"none",ready:false};
  S.pjmeta={};S.pjproj=[];S.pjdel={};
  S.ik={boss:{at:"",ok:false},goal:null,kw:[],run:null,match:null};V.save();
  U.view="profile";V.render();
  q("[data-act='pfTpl']").click();
  log((S.prof.txt||"").length>300,"T40 点「用内置模板」把正文填进来",(S.prof.txt||"").length+" 字");
  q("[data-act='pfX']").click();
  log(V.profReady(),"T40b 点「拆一遍」档案就绪","");
  U.view="intake";V.render();
  q("[data-act='ikGen']").click();
  log(V.ikCollect().length>=4,"T40c 点「生成关键词」出词",V.ikCollect().length+" 个");
  q("[data-act='bossOk']").click();
  log(S.ik.boss.ok===true,"T40d 点「我登录好了」记下登录",S.ik.boss.at);
  var st=q("[data-act='intStart']");
  log(!!st&&!st.disabled,"T40e 登录后采集按钮可用",st?(st.disabled?"仍禁用":"可点"):"没有按钮");
  st.click();
  /* v24：同一关键词十分钟内再采，先拦一下让人多想一秒——不禁止，只多按一次 */
  var fb=q("[data-act='intForce']");
  log(!S.ik.run||S.ik.run.stage!=="run","T50 十点内再采被软限拦住",S.ik.run?S.ik.run.stage:"没有 run");
  log(!!fb,"T50b 拦的时候给「仍然开始」按钮",fb?fb.textContent.trim().slice(0,18):"没有");
  if(fb)fb.click();
  if(S.ik.run){S.ik.run.stage="run";S.ik.run.i=0;S.ik.run.rows={}}
  V.intStop();
  if(S.ik.run)S.ik.run.stage="run";
  var g=0;while(S.ik.run&&S.ik.run.stage==="run"&&g++<40)V.intTick();
  log((S.ik.run||{}).stage==="done","T40f 采集跑完会收尾",(S.ik.run||{}).stage);
  q("[data-act='ikMatch']").click();
  log(/哪些达标/.test(q("#view").textContent),"T40g 点「拿去匹配」出现达标表","");
  var btn=qa("#view [data-go='confirm']").filter(function(b){return /进确认台看这/.test(b.textContent)})[0];
  log(!!btn,"T40h 匹配段给出去确认台的入口",btn?btn.textContent.trim():"无");
});

/* ---------- T41 档案包：一个 md 带走全部 ---------- */
safe("T41",function(){
  var t=V.packPack();
  log(/tl-profile\/1/.test(t),"T41 包里带输出结构",t.length+" 字");
  log(/档位怎么判/.test(t)&&/主责有结果/.test(t),"T41b 档位定义跟着改过",/L4|4 主责/.test(t)?"有":"没");
  log(/能力项清单/.test(t)&&/`a1`/.test(t),"T41c 包里列出可选的能力 id","");
});

/* ---------- T42 两页只剩一条输入路 ---------- */
safe("T42",function(){
  U.view="ability";U.abTab="prof";V.render();
  var tabs=qa("#view [data-abtab]").map(function(b){return b.dataset.abtab});
  log(tabs.indexOf("pack")<0,"T42 能力页没有画像包 tab 了",tabs.join(" / "));
  log(/回我的档案/.test(q("#view").textContent),"T42b 能力页给出回档案的入口","");
  U.view="profile";V.render();
  log(!!q("[data-act='pfPack']"),"T42c 档案页有「下载档案包」","");
  U.abTab="pack";V.render();
  log(q("#view")!==null,"T42d 旧参数 abTab=pack 不白屏",U.abTab);
  U.abTab="prof";
});

/* ---------- T43 族归属只改一个岗 ---------- */
safe("T43",function(){
  var pool=window.PROTO.jobs.filter(function(j){return j.ok&&j.domain==="ai"});
  if(pool.length<2){log(false,"T43 没有可比的岗","");return}
  var a=pool[0],b=pool[1],b0=V.famOfJob(b);
  S.famjobJob[a.id]="data";V.save();
  log(V.famOfJob(a)==="data","T43 改一个岗的归属立刻生效",a.id+" → data");
  log(V.famOfJob(b)===b0,"T43b 同族别的岗没被带着改",b0+" → "+V.famOfJob(b));
  log(V.famOver(a)===true&&V.famOver(b)===false,"T43c 只有改过的那个标「改过」","");
  delete S.famjobJob[a.id];V.save();
  log(V.famOfJob(a)==="ai","T43d 恢复默认回到整族映射","");
});

/* ---------- T44 覆盖率进判定 ---------- */
safe("T44",function(){
  log(V.COV_HARD===60,"T44 硬门槛线是 60%",String(V.COV_HARD));
  var hard=[],near=[],lack=[];
  ["a1","a2","a3","a4","a5","a6","a7","a8","a9","a10","a12"].forEach(function(aid){
    var st=V.gapOf("ai",aid).st;
    if(st==="hard")hard.push(aid);else if(st==="near")near.push(aid);else if(st==="lack")lack.push(aid);
  });
  log(hard.length>0,"T44b 覆盖率高又没到档的项判成硬缺",hard.join(" / "));
  hard.forEach(function(aid){
    var g=V.gapOf("ai",aid);
    log(g.cov>=60,"T44c 硬缺那条的覆盖率确实过线",aid+" · "+g.cov+"%");
  });
  log(V.GAPT.hard[0]==="硬缺"&&/别投/.test(V.GAPT.hard[2]),"T44d 硬缺给的动作是别投",V.GAPT.hard[2]);
});

/* ---------- T45 两态合一 + 角标说得出凭什么 ---------- */
safe("T45",function(){
  log(V.GAPT.thin[0]==="够用 · 孤证","T45 孤证归到够用下面，不再单列一态",V.GAPT.thin[0]);
  var t=V.evTip("a2");
  log(/撑这一项/.test(t),"T45b 能说清撑这一项的项目",t.slice(0,26));
  var j=window.PROTO.jobs.filter(function(x){return x.ok})[0];
  var tag=V.abTag("SQL 取数",j);
  log(/title='/.test(tag)&&/撑这一项/.test(tag),"T45c 角标 hover 里带出证据",tag.slice(0,34));
});

/* ---------- T46 规则页清掉三块，日志进问题页 ---------- */
safe("T46",function(){
  U.view="rules";V.render();
  var t=q("#view").textContent;
  log(t.indexOf("模型调用日志")<0,"T46 规则页不再有模型调用日志","");
  log(t.indexOf("事实更改记录")<0,"T46b 规则页不再有事实更改记录","");
  log(t.indexOf("改动边界")<0,"T46c 规则页不再有改动边界","");
  log(/话术偏好/.test(t)&&/已收/.test(t)&&/条才开始影响/.test(t),"T46d 话术偏好带计数口径","");
  log(/同一个原因满/.test(t)&&(/已生成 \d+ 条规则/.test(t)||/还没有够次数的一条/.test(t)),"T46e 不投原因的口径与真实统计一致","");
  var _rjs=V.rejStat?V.rejStat():{};
  var _rsum=0;Object.keys(_rjs).forEach(function(k){_rsum+=_rjs[k].n||0});
  log(_rsum===Object.keys(S.reject||{}).length,"T46e2 「用过」次数来自真实不投记录",_rsum+" / "+Object.keys(S.reject||{}).length);
  U.view="issues";U.errTab="mnt";V.render();
  var t2=q("#view").textContent;
  log(/模型调用日志/.test(t2),"T46f 问题页接住了模型日志","");
  log(/闸门/.test(t2)&&/全过才落/.test(t2),"T46g 问题页把改动边界升级成闸门","");
  log(new RegExp(""+V.ASSERT_N).test(t2),"T46h 闸门写的断言数与实际一致",V.ASSERT_N+" 条");
  U.errTab="gap";
});

/* ---------- T47 改判记录跟着确认台走 ---------- */
safe("T47",function(){
  U.view="confirm";V.render();
  var b=q("[data-act='factSheet']");
  log(!!b,"T47 确认台有改判记录入口",b?b.textContent.replace(/\s+/g," ").trim():"无");
  if(b){
    b.click();
    log(/改判记录/.test(q("#modal").textContent),"T47b 点开能看记录",(q("#modal").textContent||"").replace(/\s+/g," ").trim().slice(0,24));
    var c=q("#modal [data-close='1']");if(c)c.click();
  }
});

/* ---------- T48 话术偏好按真草稿计数 ---------- */
safe("T48",function(){
  var n0=V.draftEditedN();
  S.draft=S.draft||{};
  S.draft.__t48={text:"x",ty:"",at:"",edited:true,vers:[]};V.save();
  log(V.draftEditedN()===n0+1,"T48 改过的草稿算进计数",n0+" → "+V.draftEditedN());
  S.draft.__t48.edited=false;V.save();
  log(V.draftEditedN()===n0,"T48b 没改的不算","");
  delete S.draft.__t48;V.save();
});

/* ---------- T49 L1 变暗、L4 改义 ---------- */
safe("T49",function(){
  U.view="profile";V.render();
  var b=q(".mxc.l1");
  if(!b){log(false,"T49 页面上没有 L1 格子","");return}
  var bg=getComputedStyle(b).backgroundColor;
  log(/244|245|246/.test(bg),"T49 L1 格子压成灰的",bg);
  log(V.LVD[4].n==="主责有结果","T49b L4 不再叫「带人或结果」",V.LVD[4].n);
  log(V.LVD[1].n==="知道"&&/没真做过/.test(V.LVD[1].d),"T49c L1 措辞改成「知道怎么做、没真做过」",V.LVD[1].d);
});

/* ---------- T51 硬缺提醒写在确认按钮正上方 ---------- */
safe("T51",function(){
  var all=Object.keys(V.byId).map(function(k){return V.byId[k]});
  var cand=all.filter(function(j){return j.ok&&V.jobHard(j).length});
  log(cand.length>0,"T51 能找出有硬缺的岗",cand.length+" 条");
  if(!cand.length)return;
  V.U.view="confirm";V.U.bulk=false;V.U.sel=cand[0].id;V.render();
  var rows=qa(".jrow");
  var row=rows.filter(function(r){return r.querySelector(".hardline")})[0]||rows[0];
  var hl=row&&row.querySelector(".hardline");
  log(!!hl,"T51b 硬缺提醒直接显示在行里",hl?hl.textContent.slice(0,26):"没有");
  var vb=row&&row.querySelector(".vbtns");
  log(!!hl&&!!vb&&hl.nextElementSibling===vb,"T51c 提醒就在「确认/待定/不投」正上方","");
  log(/仍可投|也能投/.test(hl?hl.textContent:""),"T51d 文案给事实、不下命令",hl?hl.textContent.slice(-22):"");
  var jh=V.jobHard(cand[0]);
  log(jh.length===cand[0].id?0:jh.every(function(x){return x.cov>=V.COV_HARD}),"T51e 列出的都是覆盖率过线的",jh.length+" 项");
});

/* ---------- T52 简历闸门有出口，且出口会记账 ---------- */
safe("T52",function(){
  var g1=V.guardCheck("");
  log(!g1.ok&&g1.why==="empty","T52 空文本挡回",g1.why);
  var g2=V.guardCheck("太短");
  log(!g2.ok&&g2.why==="short","T52b 过短挡回",g2.why);
  var g3=V.guardCheck("A design spec with almost no Chinese characters at all, written in English, long long long long long long long.");
  log(!g3.ok&&g3.why==="han","T52c 汉字占比低挡回",g3.why);
  var good="工作经历\n"+("负责需求拆解与指标设计，推动上线后转化率从 12% 到 19%。\n").repeat(6);
  var g4=V.guardCheck(good);
  log(g4.ok,"T52d 正常简历放行",g4.st.len+" 字");

  V.U.view="profile";V.render();
  V.U.rsStep=0;V.U.rsImgWarn=false;V.renderRs();
  log(!!q("#rsTxt"),"T52e 拆解弹层能打开","");
  var ta=q("#rsTxt");
  log(!!ta,"T52f 弹层里有输入框","");
  if(!ta)return;
  ta.value="太短";
  var go=q("[data-rsgo]");
  go.click();
  log(!!q(".warnbox"),"T52g 挡回后给出提示","");
  var fb=q("[data-rsforce]");
  log(!!fb,"T52h 挡回时给「仍然拆解」出口",fb?fb.textContent.trim():"");
  log(!!q(".guardline"),"T52i 提示里说清闸门看的是什么","");
  if(fb)fb.click();
  log(V.U.rsStep===1,"T52j 放行后照样拆解","step="+V.U.rsStep);
  var gs=V.guardStat();
  log(gs.force>=1,"T52k 放行记了一笔账","放行 "+gs.force+" 次");
  V.U.rsStep=0;V.U.rsImgWarn=false;V.U.rsForced=false;
});

/* ---------- T53 补齐清单：通用是三个门槛 ---------- */
safe("T53",function(){
  log(V.GEN_COV===80&&V.GEN_N===30&&V.GEN_MINLV===2,"T53 通用三个门槛是常量",
      V.GEN_COV+"% / "+V.GEN_N+" 条 / L"+V.GEN_MINLV);
  V.U.view="ability";V.U.abTab="gap";V.U.abFam="ai";V.render();
  var txt=(q("#view")||{}).textContent||"";
  log(/补齐清单/.test(txt),"T53b 能力页有补齐清单这一栏","");
  log(/全族/.test(txt)&&/想去的岗/.test(txt),"T53c 两个分母并排显示","");
  log(/三个门槛/.test(txt)&&/入场券/.test(txt),"T53d 写着门槛与入场券的区别","");
  var p=V.gapPlan("ai");
  var tot=p.gen.length+p.hard.length+p.voucher.length+p.single.length+p.thin_sample.length+p.na+p.ok.length;
  log(tot>=12,"T53e 每项能力都归了档",tot+" 项");
  log(p.gen.every(function(g){return g.cov>=V.GEN_COV&&g.n>=V.GEN_N&&g.req>=V.GEN_MINLV}),"T53f 「该补」三项门槛都满足",p.gen.length+" 项");
  log(p.voucher.every(function(g){return g.req<V.GEN_MINLV}),"T53g 「入场券」是要求档位低的那批",p.voucher.length+" 项");
});

/* ---------- T54 方向问题归方向 ---------- */
safe("T54",function(){
  var d=V.dirWarn("ai");
  log(d.tot>0,"T54 能算想去的岗","");
  log(typeof d.bad==="number"&&d.bad<=d.tot,"T54b 缺一半以上的岗单独计数",d.bad+"/"+d.tot);
  var ws=V.wantJobs();
  log(ws.every(function(j){return !V.verdictNow||V.verdictNow(j)!=="不投"}),"T54c 想去的岗排除了判不投的",ws.length+" 个");
});

/* ---------- T55 「不补了」能静音也能恢复 ---------- */
safe("T55",function(){
  var aid="a1";
  V.S.gapMute={};V.U.view="ability";V.U.abTab="gap";V.render();
  var btn=q("[data-gapmute='"+aid+"']");
  log(!!btn,"T55 每行有「不补了」","");
  if(!btn)return;
  btn.click();
  log(V.S.gapMute[aid]===1,"T55b 点了就静音",V.S.gapMute[aid]);
  var back=q("[data-gapmute='"+aid+"']");
  log(back&&/恢复/.test(back.textContent),"T55c 静音后变成「恢复」",back?back.textContent:"");
  if(back)back.click();
  log(!V.S.gapMute[aid],"T55d 再点一下恢复提示","");
});

/* ---------- T56 功能地图：内容完整 ---------- */
safe("T56",function(){
  var c=V.fmCnt();
  log(c.tot>=80,"T56 功能地图条数够",""+c.tot+" 个");
  log(c.real+c.data+c.soft+c.no===c.tot,"T56b 四档加起来正好等于总数",
      c.real+" 照抄 / "+c.data+" 换数据 / "+c.soft+" 待软件 / "+c.no+" 不做");
  log(c.real>c.tot*0.6,"T56c 六成以上能照原型抄（其余才要额外做）",Math.round(c.real*100/c.tot)+"%");
  var bad=V.FMAP.filter(function(x){return !x.n||!x.p||!x.s||!x.fr||!x.i||!x.r||!x.o});
  log(bad.length===0,"T56d 每个功能都写了原型/软件/输入/口径/输出",
      bad.length?bad.map(function(x){return x.id}).join(","):"0 条缺");
  var known=["onboard","profile","intake","start","confirm","hold","review","progress","follow","retro","ability","rules","issues","func"];
  var unk=V.FMAP.filter(function(x){return known.indexOf(x.v)<0}).map(function(x){return x.id});
  log(unk.length===0,"T56e 每一条都挂在真实存在的视图上",unk.join(",")||"");
  var ids=V.FMAP.map(function(x){return x.id});
  var dup=ids.filter(function(x,i){return ids.indexOf(x)!==i});
  log(dup.length===0,"T56f 编号不重复",dup.join(",")||"");
  var softBad=V.FMAP.filter(function(x){return x.k==="soft"&&x.s.length<20});
  log(softBad.length===0,"T56g 「待软件新建」都写了软件里要做什么（不是一句空话）",
      softBad.map(function(x){return x.id}).join(",")||"");
});

/* ---------- T57 功能地图：筛选与展开 ---------- */
safe("T57",function(){
  V.U.fmK="all";V.U.fmOpen={};R("func");
  var txt=(q("#view")||{}).textContent||"";
  log(/个功能/.test(txt)&&/照原型抄/.test(txt),"T57 功能地图能打开，四档都在","");
  var all=qa(".fmr").length;
  log(all>=80,"T57b 全部模式下每一条都渲染出来",all+" 行");
  var sk=q("[data-fmk='soft']");
  log(!!sk,"T57c 有「待软件新建」筛选项","");
  if(sk){
    sk.click();
    var rows=qa(".fmr");
    log(rows.length>0&&rows.length<all,"T57d 筛选后只剩那一档",rows.length+" / "+all);
    var on=q(".tab.on");
    log(on&&/待软件/.test(on.textContent),"T57e 高亮跟着筛选项走",on?on.textContent.trim():"");
  }
  V.U.fmK="all";V.render();
  var r0=q(".fmr");
  log(!!r0,"T57f 有可点的行","");
  if(r0){
    var id=r0.getAttribute("data-fmopen");
    r0.click();
    log(V.U.fmOpen[id]===1,"T57g 点一行会展开",id);
    var d=q(".fmr.open .fmd");
    log(!!d&&/输入/.test(d.textContent)&&/口径/.test(d.textContent)&&/输出/.test(d.textContent),
        "T57h 展开给出输入/口径/输出",d?d.textContent.slice(0,18):"");
    var ag=q("[data-fmopen='"+id+"']");
    if(ag)ag.click();
    log(V.U.fmOpen[id]===0,"T57i 再点一下收起","");
  }
  V.U.fmK="all";V.U.fmOpen={};
});

/* ---------- T13 运行期报错 ---------- */
safe("T13",function(){
  log(errs.length===0,"T13 全程无未捕获报错",errs.join(" | ")||"0");
});

/* ---------- T59 复盘：这一页要能写，不只是能看 ---------- */
safe("T59",function(){
  R("retro");
  var b=q("[data-act='revNew']");
  log(!!b,"T59 复盘页有「记一条」入口","");
  if(!b)return;
  var n0=(S.revlog||[]).length;
  b.click();
  var ta=q("#revWhy"),sl=q("#revJob"),cat=q("#revCat");
  log(!!(ta&&sl&&cat),"T59b 弹层给了选岗 / 选卡点 / 写原因","");
  if(!ta)return;
  ta.value="太短";
  var sb=q("[data-act='revSave']");
  if(sb)sb.click();
  log((S.revlog||[]).length===n0,"T59c 太短的存不进去（不许留空话）",(S.revlog||[]).length+"");
  ta=q("#revWhy");
  if(ta){
    ta.value="开场先问这个岗最看重什么，他回「看 JD」。下次先说一句我做过什么，别先问。";
    sb=q("[data-act='revSave']");
    if(sb)sb.click();
  }
  log((S.revlog||[]).length===n0+1,"T59d 写够了就落进 S.revlog",(S.revlog||[]).length+"");
  log(/开场先问这个岗最看重什么/.test(q("#view").textContent),"T59e 存完立刻出现在条目里","");
});

/* ---------- T60 确认台：筛空了要给出口，截断要说出来 ---------- */
safe("T60",function(){
  U.view="confirm";U.tab="todo";U.q="zzz不会匹配的字符串";V.render();
  var t=q("#view").textContent,cf=q("[data-act='clearFilter']");
  log(/这个筛选下没有岗位/.test(t)&&!!cf,"T60 筛空时说明原因并给「清掉筛选」","");
  if(cf){cf.click()}
  log(!U.q&&U.onlyOver===false,"T60b 点了就把筛选清掉","");
  log(typeof U._cut==="number","T60c 截断记了总数，界面上能说清被截了多少","U._cut");
});

/* ---------- T61 补齐清单：「已放弃」只出现一块 ---------- */
safe("T61",function(){
  U.view="ability";U.abFam="ai";U.abTab="gap";V.render();
  var ids=[];
  for(var i=0;i<3;i++){
    var b=q("[data-gapmute]");
    if(!b)break;
    var id=b.getAttribute("data-gapmute");
    b.click();V.render();
    ids.push(id);
    if(q("[data-gapmute='"+id+"'"))break;   /* 已经是「恢复」了，说明点不动 */
  }
  var cnt=0;
  qa("#view .sec").forEach(function(sc){
    var h=sc.querySelector(".sech b");
    if(h&&h.textContent.trim()==="已放弃")cnt++;
  });
  log(cnt<=1,"T61 「已放弃」归总成一块（不在五个分段里各出一块）",cnt+" 块 / 静音 "+ids.length+" 项");
  ids.forEach(function(id){
    var rb=q("[data-gapmute='"+id+"']");
    if(rb&&/恢复/.test(rb.textContent))rb.click();
  });
  V.render();
});

/* ---------- T62 待定池：整批取消不写死日期，也不弹原生 confirm ---------- */
safe("T62",function(){
  U.view="hold";V.render();
  var b=q("[data-act='cancelOld']");
  if(!b){log(true,"T62 这批没有「太老」的岗（跳过）","");return}
  var cut=b.getAttribute("data-cut");
  var days=Object.keys(S.holdOpen||{});
  log(/^\d{4}-\d{2}-\d{2}$/.test(cut||"")&&cut!=="2026-11-25","T62 取消线的日期是按最新采集日推出来的",cut);
  var before=Object.keys(S.reject||{}).length;
  b.click();
  var yes=q("[data-act='askYes']");
  log(!!yes,"T62b 整批取消走页面内二次确认","");
  if(yes){var cc=q(".mf [data-close]");if(cc)cc.click()}
  log(Object.keys(S.reject||{}).length===before,"T62c 点了取消就什么都不改",Object.keys(S.reject||{}).length+"");
});

/* ---------- T63 审核台：发一批的上限是常量，不是散落的 6 ---------- */
safe("T63",function(){
  U.view="review";U.step=3;V.render();
  var t=q("#view").textContent;
  log(V.SEND_BATCH>0&&new RegExp("最多 "+V.SEND_BATCH+" 条").test(t),"T63 发本批的上限读 SEND_BATCH",V.SEND_BATCH+"");
  log(!!q("[data-go='confirm']")||/回确认台/.test(t),"T63b 审核台有回确认台的出口","");
  U.step=1;V.render();
});

/* ---------- T64 开始页：漏斗数字读 M，不是手抄 ---------- */
safe("T64",function(){
  var M=window.PROTO.meta,bak=M.total;
  M.total=4321;R("start");
  var hit=/4321/.test(q("#view").textContent);
  M.total=bak;V.render();
  log(hit,"T64 顶部漏斗读的是 M.total（改数据它跟着变）","4321");
});

/* ---------- T65 我的能力：一条都没收录时给下一步 ---------- */
safe("T65",function(){
  var bak=S.capFact;S.capFact={};
  U.view="ability";U.abTab="my";V.render();
  var t=q("#view").textContent;
  log(/还没有收录的能力/.test(t)&&!!q("[data-abtab='gap']"),"T65 已收录为空时给「补齐清单」出口","");
  S.capFact=bak;V.render();
});

/* ---------- T66 「硬缺」只有一套说法：顶部数 = 四段之和 ---------- */
safe("T66",function(){
  /* 同一个 key 曾在两个函数里有两个中文名（gapOf.hard 叫硬缺、genOf.hard 叫常见），
     结果顶部写「3 项硬缺」、点进去只有「该补 1 项」，读者以为界面在说谎。
     统一后硬缺是唯一上位词，四段是它的切法——这条断言守的就是这个恒等式。 */
  Object.keys(V.FAMS).forEach(function(fam){
    var g=V.abStat(fam),p=V.gapPlan(fam);
    var sum4=p.gen.length+p.hard.length+p.voucher.length+p.thin_sample.length;
    log(g.hard===sum4,"T66 顶部硬缺 = 该补+未到通用+入场券+样本不足（"+fam+"）",g.hard+" vs "+sum4);
  });
  V.U.view="ability";V.U.abTab="gap";V.U.abFam="ai";V.render();
  var t=q("#view").textContent;
  log(/硬缺 · 该补/.test(t)&&/硬缺 · 未到通用/.test(t),"T66b 补齐清单四段都挂「硬缺」前缀", "");
  log(!/常见但没到通用/.test(t),"T66c 旧词「常见但没到通用」已清掉","");
  log(/不算硬缺/.test(t)&&/差一档 \d+ · 没证据 \d+/.test(t),"T66d 不到六成那段标成「不算硬缺」并拆分", "");
  log(/同一个集合，两种切法|同一个集合/.test(t),"T66e 写清是同一集合的两种切法","");
  var p2=V.gapPlan("ai");
  log(/合计 \d+ 项/.test(t)||p2.gen.length===0,"T66f 顶部说明带拆分合计", "");
});

/* ---------- T67 新手指引：勾和文案都得是现算的 ---------- */
safe("T67",function(){
  /* 这一页最容易出的毛病是「写死」：三件的勾、下一步条的文案、版本号。
     勾写死就变成「说做完了，但数据是空的」；版本号写死就变成「界面到 v27 它还写 v22」。 */
  var bakProf=S.prof,bakHide=S.onbHide,bakX=S.onbx,bakConf=S.confirm,bakVer=S.verdict,bakSeen=S.onbSeen;
  S.onbHide=false;S.onbx={};

  R("onboard");
  var t=(q("#view")||{}).textContent||"";
  log(/第一次用/.test(t)&&/演示脚本/.test(t)&&/真还是演|演的/.test(t),"T67a 新手指引两栏都在，且标了真假", "");

  var o1=V.onbStat(),n1=qa(".todo3 .r.ok").length;
  log(n1===o1.done,"T67b 三个勾的数量 = 现算出来的完成件数",n1+" 勾 vs "+o1.done+" 件");

  var wasReady=!!(bakProf&&bakProf.ready);
  S.prof={ready:!wasReady,src:"file",txt:"",name:"smoke",at:"12-11 10:00"};
  V.render();
  var o2=V.onbStat(),n2=qa(".todo3 .r.ok").length;
  log(n2===o2.done&&n2!==n1,"T67c 改档案状态，勾跟着变（不是写死的）",n1+" → "+n2);
  S.prof=bakProf;

  var bad=[];
  V.DEMO7.forEach(function(s){
    try{
      V.demoGo(s.n);
      var bt=(q("#view")||{}).textContent||"";
      if(U.view!==s.go)bad.push(s.n+"→"+U.view);
      else if(bt.replace(/\s/g,"").length<80)bad.push(s.n+":空页");
    }catch(e){bad.push(s.n+":"+e.message)}
  });
  log(bad.length===0,"T67d 七步都能跳到对应页面且不空白",bad.join(" / ")||"7/7");

  U.demoStep=3;R("onboard");
  var t3=q("#view").textContent;
  log(/真还是演/.test(t3)&&/点哪里/.test(t3)&&/变了什么/.test(t3),"T67e 展开一步能看到「真还是演 / 点哪里 / 变了什么」","");

  /* 先摆成「档案已建」的状态：这时才该有流程类提示条 */
  S.prof={ready:true,src:"file",txt:"smoke",name:"smoke",at:"12-11 10:00"};
  var pages=["profile","intake","start","confirm","hold","review","progress","follow","retro","ability","rules","issues","func"];
  var miss=[],extra=[];
  S.onbx={};pages.forEach(function(v){
    R(v);
    var has=!!q(".nbar"),want=!!V.nbOf(v);
    if(want&&!has)miss.push(v);
    if(!want&&has)extra.push(v);
  });
  log(miss.length===0,"T67f 有判断的页都有「下一步」条",miss.join(",")||"都齐");
  log(extra.length===0,"T67f2 没判断的页不许硬凑一条（不拿页面说明冒充下一步）",extra.join(",")||"没有多余");

  R("confirm");
  var x=q(".nbar .nbarx");if(x)x.click();
  R("confirm");
  log(!q(".nbar"),"T67g 关掉之后这一页不再出现提示条","");

  U.view="onboard";V.render();
  var rs=q("[data-act='onbReset']");if(rs)rs.click();
  R("confirm");
  log(!!q(".nbar"),"T67h 新手指引「全部恢复」能把它找回来","");

  S.onbx={};
  S.prof={ready:false,txt:"",name:"",src:"file",at:""};R("profile");
  var tb0=(q(".nbar span")||{}).textContent||"";
  S.prof={ready:true,txt:"",name:"",src:"file",at:""};R("profile");
  var tb1=(q(".nbar span")||{}).textContent||"";
  log(/简历/.test(tb0)&&/采集/.test(tb1)&&tb0!==tb1,"T67i 我的档案页的下一步文案跟着档案状态变",tb0.slice(0,8)+" → "+tb1.slice(0,8));

  var mv=String(V.APP_VER||"").match(/v\d+/);
  log(!!mv&&(q(".brand p")||{}).textContent.indexOf(mv[0])>=0,"T67j 品牌区的版本号和 APP_VER 是同一个",V.APP_VER);

  /* —— 前置判断：没档案时全站只指一件事 —— */
  S.onbx={};S.prof={ready:false,txt:"",name:"",src:"file",at:""};
  var leak=[];
  ["start","confirm","hold","review","progress"].forEach(function(v){
    R(v);var b=q(".nbar");
    if(!b){leak.push(v+":没条");return}
    var tb=b.textContent||"";
    if(/\d/.test(tb))leak.push(v+":报数「"+tb.slice(0,18)+"」");
    if(!b.querySelector("[data-go='profile']"))leak.push(v+":没指去建档案");
  });
  log(leak.length===0,"T67k 没档案时五页都只指「去建档案」，不报内置样本的数",leak.join(" / ")||"5/5");

  /* —— 审核台的数只算已确认的岗 —— */
  S.prof={ready:true,src:"file",txt:"smoke",name:"smoke",at:"12-11 10:00"};
  S.confirm={};S.verdict={};S.onbx={};
  var rv=V.revStat();
  log(rv.need===0&&rv.n===0,"T67l 一条没确认时，审核台的「需人工改」是 0（不读那 30 条样张）",rv.need+" 条 / "+rv.n+" 条样张");
  R("review");
  var rb=(q(".nbar")||{}).textContent||"";
  log(/还没有确认/.test(rb)&&/确认台/.test(rb),"T67l2 审核台空队列的下一步是「去确认台」，不是「去发」",rb.slice(0,16));

  /* —— 空池子没有下一步 —— */
  Object.keys(V.byId).forEach(function(id){S.verdict[id]="投"});
  R("hold");
  log(!q(".nbar")&&V.nbOf("hold")===null,"T67m 待定池是空的时候没有「下一步」条",q(".nbar")?"还有条":"空池无条");

  /* —— 本来就没有下一步的页 —— */
  R("rules");var r1=!!q(".nbar");R("func");var r2=!!q(".nbar");
  log(!r1&&!r2,"T67n 规则页 / 功能地图没有「下一步」条",r1+" / "+r2);

  /* —— 新手指引的出口 —— */
  S.onbSeen=false;S.onbx={};U.view="onboard";V.render();
  var ob=q("[data-act='onbSeen']");
  log(!!ob,"T67o 新手指引有「我熟悉了，直接开始」的出口","");
  if(ob)ob.click();
  log(U.view==="confirm"&&S.onbSeen===true,"T67o2 点它落在确认台，并记住不用再引导","");

  /* —— 名字 —— */
  S.onbSeen=bakSeen;V.render();
  var nt=(q("#nav")||{}).textContent||"";
  log(/新手指引/.test(nt)&&!/上手/.test(nt),"T67p 导航第 0 项叫「新手指引」，旧名不残留",nt.slice(0,12));

  /* —— 演示预置的确认不算你的进度 —— */
  var jid=null;Object.keys(V.byId).some(function(id){var j=V.byId[id];if(j.ok&&j.status!=="sent"&&!S.sent[id]){jid=id;return true}});
  var hadSeed=!!(jid&&S.confSeed&&S.confSeed[jid]);
  if(jid){S.verdict[jid]="投";S.confirm[jid]=true;if(S.confSeed)delete S.confSeed[jid];}
  var cnBefore=V.onbStat().confN;
  if(jid)S.confSeed[jid]=1;
  var cnAfter=V.onbStat().confN;
  if(jid&&!hadSeed&&S.confSeed)delete S.confSeed[jid];
  log(cnBefore-cnAfter===1,"T67q 标成演示预置的确认不算进「你自己点了 N 条」",cnBefore+" → "+cnAfter);

  S.confirm=bakConf;S.verdict=bakVer;S.onbx=bakX;S.onbHide=bakHide;S.prof=bakProf;V.render();
});

/* ---------- T58 冒烟条数与闸门里的数一致 ---------- */
safe("T58",function(){
  var n=out.length+1;
  log(n===V.ASSERT_N,"T58 冒烟条数与闸门写的一致",n+" 条 vs "+V.ASSERT_N);
});

var pass=out.filter(function(x){return /^PASS/.test(x)}).length;
var total=out.length;
out.push("");
out.push("SMOKE_RESULT "+pass+"/"+total+" · FAIL "+fail);
var pre=document.createElement("pre");
pre.id="smoke";
pre.style.cssText="position:absolute;left:-99999px;top:0";
pre.textContent=out.join("\n");
document.body.appendChild(pre);
document.title="DONE";
})();
