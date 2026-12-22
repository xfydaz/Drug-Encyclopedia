const $ = s => document.querySelector(s);
const store = k => { try { return JSON.parse(localStorage.getItem("mydose-static-" + k)); } catch(e) { return null; } };
const save = (k, v) => { try { localStorage.setItem("mydose-static-" + k, JSON.stringify(v)); } catch(e) {} };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* 手机端抽屉菜单 */
const menuBtn = $("#menu"), overlay = $("#menu-overlay"), closeBtn = $("#menu-close");
function setMenu(open){ document.body.classList.toggle("menu-open", open); }
if(menuBtn) menuBtn.onclick = () => setMenu(!document.body.classList.contains("menu-open"));
if(overlay) overlay.onclick = () => setMenu(false);
if(closeBtn) closeBtn.onclick = () => setMenu(false);
document.addEventListener("keydown", e => { if(e.key === "Escape") setMenu(false); });
document.querySelectorAll("#sidebar a").forEach(a => a.addEventListener("click", () => setMenu(false)));

/* 搜索 */
function results(box, arr, empty){
  if(!box) return;
  box.replaceChildren();
  if(!arr.length){ box.textContent = empty; return; }
  for(const a of arr){
    const el = document.createElement("a");
    el.className = "line";
    el.href = a.url;
    el.innerHTML = "<span>" + esc(a.title) + "</span><small>" + esc(a.english || "") + (a.cas ? " · CAS " + esc(a.cas) : "") + "</small>";
    box.append(el);
  }
}
function runSearch(){
  const input = $("#search"), box = $("#matches");
  if(!input) return;
  const s = input.value.trim().toLowerCase();
  results(box, s ? entries.filter(a => [a.title,a.english,a.cas,a.formula,a.category,a.summary,...a.tags].join(" ").toLowerCase().includes(s)) : [], s ? "没有匹配条目" : "");
}
if($("#search")) $("#search").addEventListener("input", runSearch);
if($("#search-form")) $("#search-form").addEventListener("submit", e => { e.preventDefault(); runSearch(); });

/* 最近查询 + 收藏 */
const storedRecent = store("recent");
let recent = (storedRecent || []).map(x=>typeof x==="string"?{url:x,ts:0}:x).filter(x=>x && x.url);
let fav = store("favorites") || [];
function fmtTime(ts){
  if(!ts) return "";
  const d = new Date(ts), n = new Date();
  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const hm = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  if(same(d, n)) return "今天 " + hm;
  const y = new Date(n); y.setDate(n.getDate() - 1);
  if(same(d, y)) return "昨天 " + hm;
  return (d.getMonth() + 1) + "-" + d.getDate() + " " + hm;
}
const CLOCK_SVG = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
function renderRecent(){
  const box = $("#recent");
  if(!box) return;
  const rows = recent.map(r => ({r, a: entries.find(x => x.url === r.url)})).filter(x => x.a);
  if(!rows.length && storedRecent===null && !recent.length){
    document.querySelector(".recent-section h2").lastChild.textContent="推荐查阅";
    $("#clear").hidden=true;
    results(box,["theophylline","pregabalin","lacosamide","diphenhydramine"].map(name=>entries.find(x=>x.url==="entry-"+name+".html")).filter(Boolean),"");
    return;
  }
  if(!rows.length){ box.innerHTML = '<div class="recent-empty">浏览物质详情后，最近查询会显示在这里。</div>'; return; }
  box.innerHTML = rows.map(({r, a}) => (
    '<a class="recent-row" href="' + a.url + '">' +
      '<span class="recent-icon">' + CLOCK_SVG + '</span>' +
      '<span class="recent-main"><b>' + esc(a.title) + (a.english ? ' <span class="recent-en">(' + esc(a.english) + ')</span>' : '') + '</b><small>CAS: ' + esc(a.cas || "—") + '</small></span>' +
      '<span class="recent-time">' + fmtTime(r.ts) + '</span>' +
      '<span class="recent-arrow">›</span>' +
    '</a>'
  )).join("");
}
if($("#entry")){
  const u = $("#entry").dataset.url;
  recent = [{url:u, ts:Date.now()}, ...recent.filter(x => x.url !== u)].slice(0, 12);
  save("recent", recent);
  const update = () => { $("#star span").textContent = fav.includes(u) ? "已收藏" : "收藏"; $("#star").classList.toggle("chosen",fav.includes(u)); $("#star").setAttribute("aria-pressed",fav.includes(u)); };
  update();
  $("#star").onclick = () => {
    fav = fav.includes(u) ? fav.filter(x => x !== u) : [u, ...fav];
    save("favorites", fav);
    update();
  };
}
if($("#recent")){
  renderRecent();
  if($("#clear")) $("#clear").onclick = () => { recent = []; save("recent", recent); renderRecent(); };
}
if($("#favorites")) results($("#favorites"), entries.filter(a => fav.includes(a.url)), "尚未收藏条目");
$("#bell").onclick=()=>$("#notice").showModal();
if(location.hash==="#search") $("#search")?.focus();
if($("#entry")){
  $("#expand").onclick=()=>{
    const nodes=[...document.querySelectorAll(".chapter")],open=nodes.some(d=>!d.open);
    nodes.forEach(d=>d.open=open);
    $("#expand").setAttribute("aria-label",open?"收起全部章节":"展开全部章节");
  };
  $("#share").onclick=async()=>{
    try{await navigator.clipboard.writeText(location.href); $("#share span").textContent="已复制";$("#share").classList.add("chosen");setTimeout(()=>{$("#share span").textContent="分享";$("#share").classList.remove("chosen")},2000)}
    catch{prompt("复制条目地址",location.href)}
  };
  function followHash(){const target=document.getElementById(location.hash.slice(1));if(target?.matches(".chapter")) target.open=true}
  followHash();window.addEventListener("hashchange",followHash);
}
// 一室口服模型。利用 tmax 和消除半衰期反求吸收速率，只绘制相对浓度。
function oralModel(peak,half){
  const k=Math.LN2/half;
  if(!(peak>0 && k>0 && k*peak<1))return null;
  const tmax=ka=>Math.log(ka/k)/(ka-k);
  let lo=k,hi=k*2;
  while(tmax(hi)>peak)hi*=2;
  for(let i=0;i<80;i++){
    const mid=(lo+hi)/2;
    if(mid===lo||mid===hi)break;
    if(tmax(mid)>peak)lo=mid;else hi=mid;
  }
  const c=t=>Math.exp(-k*t)*(-Math.expm1(-(hi-k)*t));
  return t=>c(t)/c(peak);
}
// 经皮贴剂示意：吸收至达峰时间，贴敷期间保持平台，取下后按半衰期消除。
function patchModel(peak,half,duration){
  const k=Math.LN2/half;
  const rise=Math.log(100)/peak;
  const peakValue=1-Math.exp(-rise*peak);
  return t=>t<=peak?(1-Math.exp(-rise*t))/peakValue:t<=duration?1:Math.exp(-k*(t-duration));
}
if($("#clock")){
  const a=entries.find(v=>v.url===$("#entry").dataset.url);
  const hm=d=>d.toTimeString().slice(0,5);
  const pad=n=>String(n).padStart(2,"0");
  const date=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join("-");
  const fmt=s=>esc(s)+(/[a-z分钟小时]/i.test(s)?"":" h");
  let fixed=null;
  function draw(){
    const now=new Date(), start=fixed||now, pts=a.points, r=a.halfRange;
    $("#clock span").textContent=hm(now)+" 现在";
    if(!fixed && document.activeElement!==$("#origin"))$("#origin").value=date(now)+"T"+hm(now);
    const peak=pts?.reduce((p,q)=>p[1]>=q[1]?p:q);
    const avg=v=>v?(v[0]+v[1])/2:0;
    const tp=avg(a.peakRange), half=avg(r);
    const oral=!pts && a.route==="口服" && r && tp ? oralModel(tp,half) : null;
    const patch=!pts && a.route==="经皮" && r && tp && a.patchRange ? patchModel(tp,half,avg(a.patchRange)) : null;
    const model=oral||patch;
    const end=pts?pts.at(-1)[0]:patch?avg(a.patchRange)+r[1]*4:model?tp+half*4:r?r[1]*4:a.peakRange[1]*1.3;
    const at=t=>new Date(start.getTime()+t*3600000);
    const time=t=>{
      const d=at(t);
      return date(d)===date(start)?hm(d):pad(d.getMonth()+1)+"/"+pad(d.getDate())+" "+hm(d);
    };
    const stats=pts?[["采样点",pts.length+" 个"],["采样最高",peak[1]+" "+esc(a.unit)],["采样峰时",peak[0]+" h"],["末次采样",pts.at(-1)[0]+" h"]]:
      [["达峰时间",a.peak?fmt(a.peak):(a.route&&a.route.includes("静脉")?"立即":"未收录")],["半衰期",a.half?fmt(a.half):"未收录"],["时间起点",hm(start)],["横轴终点",time(end)]];
    $("#metrics").innerHTML=stats.map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join("");
    const src=a.curve_source||a.label_source;
    const modeNote=pts?'实测浓度（'+esc(a.unit)+'）· '+esc(a.condition||"采样记录"):
      patch?'<a href="about.html#model">经皮贴剂示意 ↗</a> · 达峰后维持，取下后按半衰期消除；相对量，非实测或药效':
      model?'<a href="about.html#model">口服吸收与消除示意 ↗</a> · 相对峰值，非实测或药效':
      r&&a.route&&a.route.includes("静脉")?'<a href="about.html#model">静脉给药后理论消除示意 ↗</a> · 给药后立即达峰，相对量，非实测或药效':
      r?'<a href="about.html#model">理论消除示意 ↗</a> · 相对量，非实测或药效':'达峰时间区间 · 非药效';
    $("#notes").innerHTML=(fixed?'起点 '+date(start)+' '+hm(start)+' · ':'')+modeNote+
      (src?'　<a href="'+esc(src)+'">数据来源 ↗</a>':'');
    const W=Math.max(176,Math.round($("#graph").getBoundingClientRect().width)), H=W<270?132:160;
    const L=30,R=W-17,B=H-29,T=12;
    const X=t=>L+(R-L)*t/end,Y=y=>B-y*(B-T), max=pts?peak[1]:1;
    const xy=([t,v])=>X(t)+","+Y(v/max);
    const trend=half=>Array.from({length:141},(_,i)=>[i*end/140,2**(-i*end/140/half)]);
    let svg='<defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="var(--accent)" stop-opacity=".52"/><stop offset="1" stop-color="#0075ff" stop-opacity=".06"/></linearGradient></defs>';
    function line(x,y,x2,y2,c="var(--line)",dash=""){return '<line x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'" stroke="'+c+'" stroke-dasharray="'+dash+'"/>'}
    function label(x,y,txt,align="middle"){return '<text x="'+x+'" y="'+y+'" fill="currentColor" text-anchor="'+align+'">'+txt+'</text>'}
    for(const v of [0,.25,.5,.75,1]){
      svg+=line(L,Y(v),R,Y(v));
      if((pts||r)&&v!==.25&&v!==.75)svg+=label(L-4,Y(v)+3,pts?+(max*v).toPrecision(3):v*100+"%","end");
    }
    svg+=line(L,T,L,B,"currentColor")+line(L,B,R,B,"currentColor");
    const n=Math.max(2,Math.floor((R-L)/(end>23?54:46)));
    for(let i=0;i<=n;i++){
      const t=i*end/n,d=at(t),align=i===0?"start":i===n?"end":"middle";
      const x=i===0?L-8:i===n?R+7:X(t);
      svg+=label(x,B+13,hm(d),align);
      if(date(d)!==date(start))svg+=label(x,B+25,pad(d.getMonth()+1)+"/"+pad(d.getDate()),align);
    }
    if(pts||r){
      const samples=model?[...Array.from({length:51},(_,i)=>tp*i/50),...Array.from({length:180},(_,i)=>tp+(end-tp)*(i+1)/180)].map(t=>[t,model(t)]):null;
      const values=pts||samples||trend(r[1]), path="M"+values.map(xy).join(" L");
      const band=!pts && !model && r[1]!==r[0];
      if(model&&a.peakRange[1]>a.peakRange[0])svg+='<rect x="'+X(a.peakRange[0])+'" width="'+(X(a.peakRange[1])-X(a.peakRange[0]))+'" y="'+T+'" height="'+(B-T)+'" fill="var(--blue)" opacity=".09"/>';
      const lower=band?"L"+trend(r[0]).reverse().map(xy).join(" L"):"L"+R+","+B+" L"+X(values[0][0])+","+B;
      svg+='<path d="'+path+lower+'Z" fill="url(#area)"/><path d="'+path+'" fill="none" stroke="var(--accent)" stroke-width="2.8"/>';
      if(band)svg+='<path d="M'+trend(r[0]).map(xy).join(" L")+'" stroke="var(--blue)" stroke-width="1.8" fill="none"/>';
      for(const t of pts?[peak[0]]:model?[tp]:[...new Set(r)])svg+=line(X(t),T,X(t),B,"currentColor","4 5");
      for(const [t,v] of pts||(model?[[0,0],[tp,1]]:[values[0]]))svg+='<circle cx="'+X(t)+'" cy="'+Y(v/max)+'" r="3" fill="var(--accent)" stroke="var(--box)"><title>'+time(t)+' · '+(pts?v+' '+esc(a.unit):Math.round(v*100)+'%')+'</title></circle>';
    }else{
      svg+='<rect x="'+X(a.peakRange[0])+'" width="'+Math.max(3,X(a.peakRange[1])-X(a.peakRange[0]))+'" y="12" height="'+(B-T)+'" fill="url(#area)"/>';
    }
    const elapsed=(now-start)/3600000;
    if(fixed&&elapsed>=0&&elapsed<=end)svg+=line(X(elapsed),T,X(elapsed),B,"var(--text)","3 3")+label(Math.min(R-10,Math.max(L+12,X(elapsed))),10,"现在");
    const ariaLabel=pts?"血药浓度实测记录":patch?"经皮贴剂相对浓度示意":model?"口服后相对浓度先上升后下降":r?"理论消除相对量":"达峰区间";
    $("#graph").innerHTML='<svg width="100%" height="'+H+'" role="img" aria-label="'+ariaLabel+'">'+svg+'</svg>';
  }
  $("#clock").onclick=()=>{$("#timebox").hidden=!$("#timebox").hidden;draw()};
  $("#origin").onchange=()=>{const t=new Date($("#origin").value);fixed=isNaN(t)?null:t;draw()};
  $("#now").onclick=()=>{fixed=null;$("#timebox").hidden=true;draw()};
  draw();new ResizeObserver(draw).observe($("#graph"));
  function tick(){draw();setTimeout(tick,60010-Date.now()%60000)}tick();document.addEventListener("visibilitychange",draw);
}
if($("#rows")){
  const all=[...$("#rows").children], f=$("#filters");
  let page=0,chosen=[],observed=false,kinetics=false;
  function render(){
    const ordered=all.filter(r=>{
      const a=entries.find(a=>a.url===r.querySelector("a").getAttribute("href"));
      return (!chosen.length||chosen.some(t=>a.tags.includes(t)))&&(!observed||a.points)&&(!kinetics||a.half);
    });
    if($("#order").selectedIndex===1)ordered.sort((a,b)=>a.dataset.title.localeCompare(b.dataset.title,"zh-CN"));
    if($("#order").selectedIndex===2)ordered.sort((a,b)=>+a.dataset.mass- +b.dataset.mass);
    const total=Math.ceil(ordered.length/5);
    $("#rows").replaceChildren(...ordered.slice(page*5,page*5+5));
    if(!total)$("#rows").textContent="没有符合条件的物质，请调整筛选。";
    $("#pager").replaceChildren();
    function jump(title,p){
      let b=document.createElement("button");b.textContent=title;b.disabled=p<0||p>=total;
      b.classList.toggle("primary",p===page);
      b.onclick=()=>{page=p;render();$("#rows").scrollIntoView()};
      $("#pager").append(b);
    }
    jump("‹",page-1);for(let i=0;i<total;i++)jump(i+1,i);jump("›",page+1);
    $("#pager").append("共 "+ordered.length+" 条");
  }
  $("#order").onchange=()=>{page=0;render()};
  $("#dismiss").onclick=()=>f.classList.remove("opened");
  document.addEventListener("keydown",e=>{if(e.key==="Escape")f.classList.remove("opened")});
  $("#filter-open").onclick=()=>f.classList.toggle("opened");
  f.onsubmit=e=>{
    e.preventDefault();chosen=[...f.querySelectorAll('input:checked:not([id])')].map(x=>x.value);
    observed=$("#observed").checked;kinetics=$("#kinetics").checked;page=0;render();f.classList.remove("opened");
  };
  f.onreset=()=>{chosen=[];observed=kinetics=false;page=0;render()};
  for(const id of ["list","atlas"])$("#"+id).onclick=()=>{
    $("#rows").classList.toggle("atlas",id==="atlas");
    for(const b of ["list","atlas"])$("#"+b).classList.toggle("on",id===b);
  };
  render();
}
if($("#amount")){
  function convert(){
    const v=$("#amount").valueAsNumber*[1,1000,.001][$("#unit").selectedIndex];
    $("#converted").textContent=Number.isFinite(v*1000)&&v>=0?[v/1000,v,v*1000].map((n,i)=>+n.toPrecision(10)+[" g"," mg"," μg"][i]).join(" = "):"请输入有效的非负数值";
  }
  $("#unit").onchange=$("#amount").oninput=convert;convert();
}


if($("#report-search")){
  const reports=[...document.querySelectorAll(".report-card")];
  function filterReports(){
    const q=$("#report-search").value.trim().toLowerCase(),kind=$("#report-type").value;
    let total=0;
    for(const el of reports){
      el.hidden=!!((kind && kind!==el.dataset.type)||!el.textContent.toLowerCase().includes(q));
      if(!el.hidden)total++;
    }
    $("#report-count").textContent="共 "+total+" 份";
    $("#no-report").hidden=!!total;
  }
  $("#report-search").oninput=$("#report-type").onchange=filterReports;
  filterReports();
}
if($("#left")){
  const cards=[...document.querySelectorAll("[data-combo]")];
  const choices=[...document.querySelectorAll("[data-choice]")];
  let selected="";
  function check(){
    const left=$("#left").value,right=$("#right").value;
    const same=left && left===right;
    let total=0, matches=0;
    for(const card of cards){
      const names=JSON.parse(card.dataset.combo);
      const hit=!same&&(!left||names.includes(left))&&(!right||names.includes(right));
      if(hit)matches++;
      card.hidden=!hit||!!(selected && selected!==card.dataset.level);
      if(!card.hidden)total++;
    }
    for(const btn of choices){
      const active=btn.dataset.choice===selected;
      btn.classList.toggle("on",active);btn.setAttribute("aria-pressed",active);
    }
    $("#pair-count").textContent=same?"请选择两种不同的物质。":!matches?"暂无对应的合用资料，不能据此判断安全。":!total?"当前等级没有结果，请查看全部等级。":"共 "+total+" 组";
  }
  for(const btn of choices)btn.onclick=()=>{selected=btn.dataset.choice;check()};
  $("#left").onchange=$("#right").onchange=()=>{selected="";check()};
  $("#clear-combo").onclick=()=>{$("#left").value=$("#right").value=selected="";check()};
  check();
}
if($(".cat-scroll")){
 const scroll=$(".cat-scroll");
 scroll.onscroll=()=>scroll.parentNode.style.setProperty("--scroll",100*scroll.scrollLeft/Math.max(1,scroll.scrollWidth-scroll.clientWidth)+"%");
}
