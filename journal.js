(()=>{
"use strict";
const root=$("#diary"), view=$("#jview"), modal=$("#jmodal"), risks=JSON.parse($("#journal-pairs").textContent);
const key="mydose.journal.v1", library=entries.filter(a=>a.category!=="化工原料");
const pad=n=>String(n).padStart(2,"0"),day=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()),hm=d=>pad(d.getHours())+":"+pad(d.getMinutes()), stamp=d=>day(d)+"T"+hm(d), now=()=>new Date();
const addDays=(d,n)=>{let a=new Date(d+"T12:00");a.setDate(a.getDate()+n);return day(a)};
const labels=["−","±","+","++","+++","++++"],people=["本人","他人"],colors=["#0576f7","#e47539","#059686","#8957d4","#b62e63","#416176"];
const btn=(id,t,c="",v="")=>'<button type="button" data-do="'+id+'" data-val="'+esc(v)+'" class="'+c+'">'+t+'</button>';
const title=(t,extra="")=>'<div class="jrow"><h2>'+t+'</h2>'+extra+'</div>';
const opts=(name,values,val)=>'<div class="jchips">'+values.map(t=>'<label><input type="radio" name="'+name+'" value="'+esc(t)+'" '+(val===t?'checked':'')+'><span>'+esc(t)+'</span></label>').join("")+'</div>';
const toggle=(name,label,on)=>'<label class="jrow jswitch">'+label+'<input type="checkbox" name="'+name+'" '+(on?"checked":"")+'></label>';
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random();
const empty=()=>({doses:[],weights:[],feel:[],days:{},fav:[],caps:{}});
let date=day(now()),person="本人",tab=0,span=30,db=empty(),snapshot=null,term="";
let active="",fromHistory=false;
const bucket=(d=date,p=person)=>d+"/"+p;
const logId=r=>bucket(r.time.slice(0,10),r.person)+(r.session?"/"+r.session:"");
const code=()=>bucket()+(active?"/"+active:"");
const selectedDraft=new Map();
const dayInfo=()=>selectedDraft.get(code())||db.days[code()]||{};
const thisDay=()=>rows().filter(r=>r.time.startsWith(date));
function logs(){
 const result=new Map();
 function record(id){
   if(!result.has(id))result.set(id,{id,day:id.slice(0,10),info:db.days[id]||{},doses:[],feel:[]});
   return result.get(id);
 }
 for(const id of Object.keys(db.days))if(id.split("/")[1]===person)record(id);
 for(const r of rows())record(logId(r)).doses.push(r);
 for(const r of rows(db.feel))record(logId(r)).feel.push(r);
 return [...result.values()].sort((a,b)=>b.day.localeCompare(a.day)||(b.doses.at(-1)?.time||"").localeCompare(a.doses.at(-1)?.time||""));
}
function logName(info,id){
 return info.name||(id.split("/")[2]?"独立日志":"当日日志");
}
function logPicker(){
 const ids=logs().filter(x=>x.day===date).map(x=>x.id);
 if(!ids.includes(bucket()))ids.push(bucket());
 return '<div class="jsessionbar">'+(fromHistory?btn("backlogs","‹ 记录列表","jtext"):"")+
 '<select id="logpick" aria-label="选择日志">'+ids.map(id=>'<option value="'+esc(id)+'" '+(id===code()?'selected':'')+'>'+esc(logName(db.days[id]||{},id))+'</option>').join("")+'</select>'+
 btn("separate","＋ 另开日志","jtext")+'</div>';
}
function openLog(id,back=false){
 date=id.slice(0,10);active=id.split("/")[2]||"";tab=0;fromHistory=back;
 if(modal.open)modal.close();
 paint();root.scrollIntoView({block:"start"});
}
function historyPanel(){
 return '<section class="panel jpanel">'+title("日志列表",btn("separate","＋ 另开日志","jtext"))+
 '<input id="findDose" type="search" placeholder="搜索日期、日志名、物质或感受" aria-label="筛选记录" value="'+esc(term)+'"><div id="found"></div></section>';
}
function filter(){
 const found=logs().filter(s=>[s.day,s.info.name,s.info.summary,...s.doses.flatMap(x=>[x.name,x.route,x.note]),...s.feel.map(x=>x.note)].join(" ").toLowerCase().includes(term.toLowerCase()));
 $("#found").innerHTML=found.map(({id,day,info,doses,feel})=>{
  const names=[...new Set(doses.map(d=>d.name))];
  return '<button type="button" class="logcard" data-do="openLog" data-val="'+esc(id)+'"><span class="logdate">'+esc(day)+'　'+esc(doses[0]?.time.slice(11)||"")+'</span>'+
   '<strong>'+esc(info.name||names.join("、")||"当日日志")+'</strong>'+
   (info.name&&names.length?'<span>'+esc(names.join("、"))+'</span>':'')+
   '<span class="logcounts">用药 '+doses.length+' 次 · 感受 '+feel.length+' 条'+(info.rating?' · 整体 '+esc(info.rating):'')+'</span>'+
   ((info.summary||feel.at(-1)?.note)?'<span class="excerpt">'+esc(info.summary||feel.at(-1)?.note)+'</span>':'')+'<span class="arrow">›</span></button>';
 }).join("")||'<p class="jempty">暂无匹配的日志</p>';
}
function metrics(list=current()){
 const start=addDays(date,1-span),data=rows().filter(r=>r.time.slice(0,10)>=start&&r.time.slice(0,10)<=date);
 const names=[...new Set((list===null?data:list).map(r=>r.name))];
 return names.map(name=>{
   const all=data.filter(r=>r.name===name);
   return {name,count:all.length,days:[...new Set(all.map(r=>r.time.slice(0,10)))],color:shade(all[0])};
 });
}
function calendar(all=false){
 const start=addDays(date,1-span),data=metrics(all?null:current());
 return '<section class="jsection jcalendar">'+title("耐受性观察",'<div class="jlinks">'+[30,90].map(n=>btn("span",n+" 天",span===n?"jactive":"",n)).join("")+'</div>')+
 data.map(({name,count,days,color})=>'<div class="jtrack"><div class="jrow"><b>'+esc(name)+'</b><small>'+days.length+' 天 · '+count+' 次</small></div><div class="jdots">'+
 days.map(d=>'<button data-do="jump" data-val="'+d+'" data-name="'+esc(name)+'" title="'+d+'" aria-label="查看 '+d+'" style="left:'+100*(span-1-Math.round((Date.parse(date)-Date.parse(d))/86400000))/(span-1)+'%;background:'+color+'"></button>').join("")+'</div></div>').join("")+
 (data.length?'<div class="jrow jaxis">'+[0,.33,.66,1].map(v=>'<small>'+addDays(start,Math.round(v*(span-1))).slice(5)+'</small>').join("")+'</div>':'<p class="jempty">暂无记录</p>')+
 '<details><summary>图表说明</summary><p>按本日志日期向前统计 '+span+' 天，圆点代表有记录的日期。'+(all?'显示此使用者记录过的所有物质。':'只显示本次日志涉及的物质，次数包含同一使用者的其他日志。')+'频次不能用于推断个人耐受程度或恢复时间。</p></details></section>';
}
function doseList(list){
 return list.map(r=>{
 const a=article(r), info=[["使用者",r.person],["用量",amount(r)],["记录时间",r.time.replace("T"," ")],["途径",r.route],["进食状态",r.food],["纯度",r.purity?r.purity+"%":"未填写"],["持续至",r.end?.replace("T"," ")||"单次记录"],["日常用药",r.daily?"是":"否"]];
 const model=modelFor(r);
 if(model)info.push(["资料达峰时间",a.peak+(/[分钟小时]/.test(a.peak)?"":" 小时")],["资料半衰期",a.half+(/[分钟小时]/.test(a.half)?"":" 小时")]);
 const t=(Date.now()-Date.parse(r.time))/3600000;
 return '<details class="jdose"><summary><i style="background:'+shade(r)+'"></i><span><b>'+esc(r.name)+'</b><small>'+esc(r.time.slice(11)+" · "+r.route)+'</small></span><span class="jamount">'+esc(amount(r))+'</span></summary>'+
 '<div class="jdetail"><div class="jfields">'+info.map(([k,v])=>'<div><small>'+k+'</small><b>'+esc(v)+'</b></div>').join("")+'</div>'+
 (r.note?'<p class="jmemo">'+esc(r.note)+'</p>':'')+
 (model?'<p class="jhint">当前图示 · '+phase(model,t)+'。参数来自百科条目，仅供对照。</p>':'')+
 '<div class="jlinks">'+(a?'<a href="'+esc(r.url)+'">物质资料</a>':'')+btn("edit","编辑","",r.id)+btn("del","删除","",r.id)+'</div></div></details>';
 }).join("");
}
function overview(){
 const list=current(),session=dayInfo(),weights=rows(db.weights).filter(w=>w.time<=date);
 const favs=library.filter(a=>db.fav.includes(a.url)),notes=current(db.feel);
 const range=title("感受记录",btn("feelEdit","＋ 补记","jtext"));
 return logPicker()+'<article class="panel jpanel jsheet"><div class="jrow jheading"><div><h2>'+esc(session.name||(date===day(now())?"今天":date))+'</h2><small>'+date+' · '+person+' · '+list.length+' 次用药</small></div><div class="jlinks">'+btn("favorites","♡ 最爱")+btn("export","存成图片")+btn("full","全屏")+'</div></div>'+
 '<canvas id="jplot" aria-label="用药时间图，左右方向键查看时间点"></canvas>'+graphNote+
 '<section class="jsection">'+title("用药记录",btn("new","＋ 新增","jtext"))+
 (list.length?doseList(list):'<div class="jempty">此日志还没有用药记录。</div>')+
 (favs.length?'<div class="jlinks">'+favs.map(a=>btn("prefill","＋ "+esc(a.title),"jchip",a.url)).join("")+'</div>':'')+'</section>'+
 '<section class="jsection">'+range+
 notes.map(r=>btn("feelEdit",'<time>'+esc(r.time.slice(11))+'</time><b>'+esc(r.level||"未评级")+'</b><span>'+esc(r.note||"未写文字")+'</span><i>›</i>',"jfeel",r.id)).join("")+
 '<form id="feelForm"><div class="feelruler"></div>'+opts("rating",labels,"")+
 '<div class="jline"><input type="text" name="memo" placeholder="写一句话，记录此刻感受" maxlength="500" aria-label="感受"><button class="jbtn">记下</button></div></form></section>'+
 calendar()+
 '<section class="jsection">'+title("整体感受",session.summary||session.rating?btn("overall","查看详情 ›","jtext"):"")+
 '<form id="dayForm">'+opts("overall",labels,session.rating)+'<small>− 表示没有感觉，++++ 表示主观感受最强。</small>'+
 '<textarea name="summary" maxlength="2000" placeholder="发生了什么？身体和情绪有什么变化？" aria-label="整体感受">'+esc(session.summary)+'</textarea>'+
 '<label>日志名称<input name="scene" maxlength="60" value="'+esc(session.name)+'" placeholder="例如　复诊后第一天"></label><button class="jbtn">保存日志</button></form></section>'+
 '<section class="jsection">'+title("本次总计")+ (totals(list).map(t=>'<p class="jsum">'+esc(t)+'</p>').join("")||'<small>暂无用药记录</small>')+
 (weights.length?'<small>最近体重　'+weights.at(-1).kg+' kg · '+weights.at(-1).time+'</small>':'')+
 (list.length?riskBox(thisDay().map(r=>r.name)):"")+
 '<div class="jline">'+btn("share","分享此次日志","jbtn")+btn("export","存成图片","jghost")+'</div>'+
 '<details><summary>出现异常时怎么办？</summary><p>如有呼吸困难、昏迷或抽搐，请立即呼叫当地急救服务。疑似中毒时不要自行催吐，保留药品包装和时间记录。不要等待图表或在线回复。</p><a href="https://medlineplus.gov/ency/article/007579.htm">MedlinePlus 急救资料 ↗</a></details></section></article>';
}
function feeling(id){
 const f=db.feel.find(r=>r.id===id);
 popup(f?"感受详情":"补记感受",'<form id="feelEditor"><p>'+date+' · '+person+'</p><input type="hidden" name="existing" value="'+esc(id)+'"><label>记录时间 <input type="time" required name="when" value="'+(f?.time.slice(11)||hm(now()))+'"></label>'+opts("rating",labels,f?.level)+'<textarea name="memo" maxlength="500" aria-label="记录感受" placeholder="写一句话">'+esc(f?.note)+'</textarea><div class="jline"><button class="jbtn">保存感受</button>'+(id?btn("unfeel","删除","jtext",id):"")+'</div></form>');
}

function modelFor(r){
 const a=article(r),avg=p=>(p[0]+p[1])/2;
 if(!a?.halfRange||!a.peakRange||a.route!=="口服"||r.route!=="口服"||r.end)return null;
 const peak=avg(a.peakRange),half=avg(a.halfRange),fn=oralModel(peak,half);
 return fn?{peak,half,fn}:null;
}
const phase=(m,t)=>t<0?"尚未记录":!m?"时间标记":t<m.peak*.98?"上升段":t<=m.peak*1.02?"峰值附近":"下降段";
function attachProbe(canvas,list,series,geo){
 const {W,H,left,right,top,bottom,range,start,x,y}=geo;
 const base=document.createElement("canvas");
 base.width=canvas.width;base.height=canvas.height;
 base.getContext("2d").drawImage(canvas,0,0);
 const ctx=canvas.getContext("2d");
 const reset=()=>{ctx.clearRect(0,0,W,H);ctx.drawImage(base,0,0,W,H)};
 canvas.tabIndex=0;canvas.style.touchAction="pan-y";canvas.style.cursor="crosshair";
 let at=0;
 function probe(t){
  if(!series.length)return;
  at=Math.min(range,Math.max(t,0));
  reset();
  const px=x(at),dt=new Date(start+at*3600000);
  ctx.beginPath();ctx.moveTo(px,top-6);ctx.lineTo(px,bottom);ctx.strokeStyle="#7d94af";ctx.lineWidth=1;ctx.stroke();
  const lines=series.filter(s=>s.at<=at+.00001).map(s=>{
   const v=s.fn?s.fn(Math.max(0,at-s.at)):0;
   ctx.beginPath();ctx.arc(px,y(v),4,0,Math.PI*2);ctx.fillStyle=shade(s.r);ctx.fill();ctx.strokeStyle="#fff";ctx.stroke();
   return {c:shade(s.r),text:s.r.name+" "+s.r.time.slice(11)+" · "+phase(s.fn?s:null,at-s.at)};
  });
  const maxLines=Math.floor((H-65)/19);
  if(lines.length>maxLines)lines.splice(maxLines-1,lines.length,{c:"#58708d",text:"另有 "+(lines.length-maxLines+1)+" 条记录"});
  const boxW=Math.min(222,W-12),boxH=32+19*lines.length;
  const bx=px+boxW+12>W?Math.max(3,px-boxW-9):px+9,by=4;
  ctx.fillStyle="rgba(255,255,255,.96)";ctx.beginPath();ctx.roundRect(bx,by,boxW,boxH,9);ctx.fill();ctx.strokeStyle="#c6d9f4";ctx.stroke();
  ctx.textAlign="left";ctx.fillStyle="#173d6e";ctx.font="bold 12px Microsoft YaHei, sans-serif";
  ctx.fillText(day(dt).slice(5)+"  "+hm(dt)+"  ·  图示",bx+10,by+19);
  ctx.font="12px Microsoft YaHei, sans-serif";
  lines.forEach((l,i)=>{ctx.fillStyle=l.c;ctx.fillText(l.text,bx+10,by+39+19*i,boxW-20)});
  canvas.setAttribute("aria-label",hm(dt)+" "+lines.map(l=>l.text).join("，"));
 }
 const move=e=>probe(((e.clientX-canvas.getBoundingClientRect().left)*W/canvas.getBoundingClientRect().width-left)*range/(right-left));
 canvas.onpointermove=move;canvas.onpointerdown=move;
 canvas.onpointerleave=e=>{if(e.pointerType==="mouse")reset()};
 canvas.onblur=reset;
 canvas.onkeydown=e=>{if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();probe(at+(e.key==="ArrowRight"?1:-1)/6)}else if(e.key==="Escape")reset()};
}

function message(t,fail=false){
 const el=$("#jstatus");el.hidden=!t;el.classList.toggle("problem",fail);el.textContent=t;
 if(fail)el.scrollIntoView({block:"nearest"});
}
function loadBook(){
 try{snapshot=localStorage.getItem(key);db=snapshot?JSON.parse(snapshot):empty();if(!Array.isArray(db.doses))throw Error();return true}
 catch{message("无法读取本机记录，已暂停写入。请检查浏览器的本地存储设置。",true);return false}
}
function commit(change){
 try{
  if(snapshot!==localStorage.getItem(key)){alert("其他页面已修改记录，请先刷新再编辑。");return false}
  const copy=JSON.parse(JSON.stringify(db));change(copy);
  const value=JSON.stringify(copy);localStorage.setItem(key,value);snapshot=value;db=copy;message("");return true;
 }catch{alert("保存失败，请检查浏览器存储空间与权限。此次更改尚未保存。");return false}
}
const byTime=(a,b)=>a.time.localeCompare(b.time);
const rows=(arr=db.doses)=>arr.filter(r=>r.person===person).sort(byTime);
const current=(arr=db.doses)=>rows(arr).filter(r=>logId(r)===code());
const article=r=>library.find(a=>a.url===r.url);
const fmt=n=>+n.toPrecision(10);
const amount=r=>r.unknown?"用量不明":(r.estimate?"约 ":"")+r.amount+" "+r.unit;
const shade=r=>colors[rows().map(d=>d.name).filter((n,i,all)=>all.indexOf(n)===i).indexOf(r.name)%colors.length]||colors[0];
function totals(list){
 const groups=new Map();
 for(const r of list){
  const k=JSON.stringify([r.name,r.unknown?null:r.unit]);
  if(!groups.has(k))groups.set(k,{name:r.name,unit:r.unit,unknown:r.unknown,n:0,sum:0});
  const x=groups.get(k);x.n++;if(!r.unknown)x.sum+=r.amount;x.estimate=x.estimate||r.estimate;
 }
 return [...groups.values()].map(x=>x.name+"　"+(x.unknown?"用量不明":(x.estimate?"约 ":"")+fmt(x.sum)+" "+x.unit)+" · "+x.n+" 次");
}
function riskBox(names){
 const found=risks.filter(r=>r.names.every(t=>names.includes(t)));
 return '<div class="jrisk">'+found.map(r=>'<div><b>'+esc(r.level)+' · '+esc(r.names.join(" ＋ "))+'</b><p>'+esc(r.note)+' <a target="_blank" rel="noopener" href="'+esc(r.url)+'">来源 ↗</a></p></div>').join("")+
 '<a href="interactions.html" target="_blank" rel="noopener">查阅合用风险 ›</a>　只核对同一使用者当天记录的已收录组合，跨天记录不在此范围。未提示不代表安全。</div>';
}
function popup(t,body,wide=false){
 modal.classList.toggle("jwide",wide);
 modal.innerHTML='<div class="jrow jhead"><h2 id="modal-heading">'+t+'</h2>'+btn("close","×","jclose")+'</div>'+body;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
function chart(list,canvas,printWidth=0){
 const W=printWidth||Math.max(245,Math.round(canvas.getBoundingClientRect().width)),H=canvas.id==="bigplot"?Math.min(540,innerHeight*.6):W<480?218:255;
 canvas.width=W*2;canvas.height=H*2;canvas.style.height=H+"px";
 const ctx=canvas.getContext("2d");ctx.scale(2,2);
 const left=19,right=W-22,top=32,bottom=H-36;
 const start=new Date(list[0]?.time||date+"T00:00").getTime();
 const hour=3600000,elapsed=(Date.now()-start)/hour;
 let range=list.length?12:24;
 const series=list.map(r=>{
  const at=(Date.parse(r.time)-start)/hour;
  const {peak=0,half=0,fn=null}=modelFor(r)||{};
  const end=r.end?(Date.parse(r.end)-start)/hour:at;
  range=Math.max(range,at+Math.max(1,Math.min(36,peak+3*half)),end);
  return {r,at,end,peak,fn};
 });
 if(list.length&&day(now())===date)range=Math.max(range,elapsed+1);
 range=Math.ceil(range);
 const x=t=>left+(right-left)*t/range,y=v=>bottom-v*(bottom-top-9);
 function line(x1,y1,x2,y2,color){ctx.beginPath();ctx.strokeStyle=color;ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
 ctx.font="12px Segoe UI, Microsoft YaHei";
 for(let i=0;i<4;i++)line(left,y(i/3),right,y(i/3),"#dce6f3");
 const n=Math.min(8,Math.max(3,Math.floor(W/74)));
 for(let i=0;i<=n;i++){
  const t=i*range/n,d=new Date(start+t*hour);
  ctx.textAlign=i===0?"left":i===n?"right":"center";ctx.fillStyle="#536986";
  ctx.fillText(hm(d),x(t),bottom+17);
  if(day(d)!==date)ctx.fillText(day(d).slice(5),x(t),bottom+31);
 }
 for(const {r,at,end,peak,fn} of series){
  const color=shade(r);
  if(fn){
   const times=Array.from({length:360},(_,i)=>at+(range-at)*i/359);
   if(at+peak<range)times.push(at+peak);
   times.sort((a,b)=>a-b);
   ctx.beginPath();for(const t of times)ctx.lineTo(x(t),y(fn(t-at)));
   ctx.strokeStyle=color;ctx.lineWidth=2.3;ctx.stroke();ctx.lineTo(right,bottom);ctx.lineTo(x(at),bottom);ctx.closePath();
   const g=ctx.createLinearGradient(0,top,0,bottom);g.addColorStop(0,color+"45");g.addColorStop(1,color+"07");ctx.fillStyle=g;ctx.fill();
  }
  ctx.lineWidth=3;if(end>at)line(x(at),bottom-5,x(end),bottom-5,color);
  ctx.beginPath();ctx.arc(x(at),bottom,4,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
 }
 if(elapsed>=0&&elapsed<=range){
  ctx.lineWidth=1;ctx.setLineDash([4,4]);line(x(elapsed),top-5,x(elapsed),bottom,"#126ecf");ctx.setLineDash([]);
  ctx.fillStyle="#095cb5";ctx.textAlign="center";ctx.fillText("现在 "+hm(now()),Math.max(34,Math.min(W-35,x(elapsed))),15);
 }
 if(!list.length){ctx.fillStyle="#63748c";ctx.textAlign="center";ctx.fillText("记录后在这里查看时间线",W/2,H/2)}
 if(!printWidth)attachProbe(canvas,list,series,{W,H,left,right,top,bottom,range,start,x,y});
}
const graphNote='<p class="jhint">点按或滑动查看时间点。曲线为独立的口服相对趋势，不代表个人药效。参数不足或持续摄入时仅标时间。</p>';
function weightPanel(){
 const w=rows(db.weights).reverse();
 return '<section class="panel jpanel">'+title("体重记录")+'<small>按所选日期和使用者保存，同一天再次提交会更新记录。</small><form id="kgForm" class="jline"><input type="number" step="0.01" min="0.01" max="1500" name="kg" required placeholder="体重" aria-label="体重" value="'+(w.find(x=>x.time===date)?.kg||'')+'"> kg<button class="jbtn">保存体重</button></form>'+
 w.map(x=>'<div class="jrow jline">'+btn("weight",x.time,"jtext",x.time)+'<b>'+x.kg+' kg</b>'+btn("unweight","删除","jtext",x.id)+'</div>').join("")+'</section>';
}
function paint(){
 if(tab===0&&active&&!db.days[code()])active="";
 try{sessionStorage.setItem("mydose.openlog",code())}catch{}

 $(".jtabs").innerHTML=["概览","记录","耐受性","体重"].map((t,i)=>btn("tab",t,i===tab?"jactive":"",i)).join("");
 view.innerHTML='<div class="jtoolbar"><div class="jlinks">'+btn("prev","‹","jghost")+'<input id="jdate" type="date" aria-label="日志日期" value="'+date+'" max="'+day(now())+'">'+btn("next","›","jghost")+(date!==day(now())?btn("today","今天","jtext"):"")+'</div><select id="jperson" aria-label="使用者">'+people.map(t=>'<option '+(t===person?"selected":"")+'>'+t+'</option>').join("")+'</select></div>'+
 [overview,historyPanel,()=>'<div class="panel jpanel">'+calendar(true)+'</div>',weightPanel][tab]();
 $("#jdate").onchange=e=>{if(e.target.value&&e.target.value<=day(now()))date=e.target.value;active="";paint()};
 $("#jperson").onchange=e=>{person=e.target.value;active="";paint()};
 if(tab===0){
  chart(current(),$("#jplot"));
  $("#logpick").onchange=e=>openLog(e.target.value,fromHistory);
  $("#dayForm").oninput=e=>{
    const v=Object.fromEntries(new FormData(e.currentTarget));
    selectedDraft.set(code(),{name:v.scene,summary:v.summary,rating:v.overall||""});
  };
 }

 if(tab===1){filter();$("#findDose").oninput=e=>{term=e.target.value;filter()}}
}
function picker(only=false){
 popup(only?"我的最爱":"选择物质",'<input type="search" id="subSearch" placeholder="输入中文名、英文名或 CAS 号" aria-label="搜索物质"><div id="subList"></div><div class="jline">'+btn("custom","＋ 自定义物质","jghost")+(only?btn("new","全部物质","jtext"):"")+'</div>');
 function update(){
  const q=$("#subSearch").value.trim().toLowerCase();
  const choices=library.filter(a=>(!only||db.fav.includes(a.url))&&[a.title,a.english,a.cas].join(" ").toLowerCase().includes(q)).sort((a,b)=>Number(db.fav.includes(b.url))-Number(db.fav.includes(a.url)));
  $("#subList").innerHTML=choices.map(a=>'<div class="jrow jpick">'+btn("prefill",symbol(a)+'<span>'+esc(a.title)+'<small>'+esc(a.english)+'</small></span>',"jpickname",a.url)+btn("fav",db.fav.includes(a.url)?"♥":"♡","jheart",a.url)+'</div>').join("")||'<p class="jempty">暂无匹配物质，可在全部物质中点 ♡ 收藏。</p>';
 }
 $("#subSearch").oninput=update;update();$("#subSearch").focus();
}
function symbol(a){
 return a?.image?'<img src="'+esc(a.image)+'" alt="">':'<span class="jsymbol">◇</span>';
}
let draft=null;
function editor(url="",r={}){
 const a=library.find(x=>x.url===url);
 const time=r.time||date+"T"+hm(now());
 const route=r.route||a?.route||"口服";
 popup(r.id?"编辑记录":"新增记录",'<form id="doseForm">'+
 '<div class="jrow"><b>物质</b>'+btn("change","更换","jtext")+'</div>'+
 (a?'<div class="jrow jdrug">'+symbol(a)+'<b>'+esc(a.title)+'</b><a target="_blank" href="'+a.url+'">查看资料 ↗</a></div>':'<input name="custom" required maxlength="60" placeholder="输入物质名称" aria-label="物质名称" value="'+esc(r.name)+'">')+
 '<input type="hidden" name="url" value="'+esc(url)+'"><input type="hidden" name="id" value="'+esc(r.id)+'">'+
 '<fieldset><legend>途径</legend>'+opts("route",[...new Set([route,"口服","外用","吸入","注射","其他"])],route)+'</fieldset>'+
 '<fieldset><legend>进食状态</legend>'+opts("food",["未记录","空腹","少量进食","半饱","饱腹","过饱"],r.food||"未记录")+'</fieldset>'+
 toggle("unknown","用量不明",!!r.unknown)+
 '<div id="knownAmount"><label>实际用量<input inputmode="decimal" name="amount" type="number" min="0.000001" step="any" max="100000000" required value="'+esc(r.amount)+'" placeholder="填写已使用的数量"></label>'+
 opts("unit",["mg","μg","g","mL","片","粒","杯","口"],r.unit||"mg")+
 '<div class="jruler"></div>'+toggle("estimate","估计值",r.estimate)+'</div><p id="capStatus"></p>'+
 '<label class="jrow">纯度（可选）<span><input type="number" name="purity" min="0" max="100" step="any" value="'+esc(r.purity)+'" placeholder="未知"> %</span></label>'+
 '<label class="jrow">服用时间<input type="datetime-local" name="time" required value="'+esc(time)+'" max="'+stamp(now())+'"></label>'+
 toggle("long","持续摄入",!!r.end)+'<label id="endRow" class="jrow">结束时间<input type="datetime-local" name="end" value="'+esc(r.end)+'" max="'+stamp(now())+'"></label>'+
 toggle("daily","标记为日常用药",r.daily)+
 '<label>备注<textarea name="note" maxlength="2000" placeholder="记录剂型、实际感受或其他情况">'+esc(r.note)+'</textarea></label>'+
 '<fieldset><legend>使用者</legend>'+opts("person",people,r.person||person)+'</fieldset>'+
 '<details id="capPanel"><summary>设置当日用量提醒</summary><input name="cap" type="number" step="any" min="0.000001" placeholder="留空关闭提醒"><small>仅与该使用者、该物质和相同单位的记录比较。自设值不代表安全上限。</small></details>'+
 '<div id="previewRisk"></div><p class="jerror" role="alert"></p><div class="jfoot"><button class="jbtn">'+(r.id?"保存修改":"记录")+'</button>'+btn("close","取消","jghost")+'</div></form>');
 const f=$("#doseForm"),el=f.elements;
 let capKey="";
 function preview(){
  const unknown=el.unknown.checked;
  $("#knownAmount").hidden=$("#capPanel").hidden=el.amount.disabled=el.cap.disabled=unknown;
  el.amount.required=!unknown;
  const rec=readDose(),d=rec.time.slice(0,10),key=capId(rec);
  if(key!==capKey){capKey=key;el.cap.value=db.caps[key]||""}
  $("#endRow").hidden=!el.long.checked;el.end.required=el.long.checked;el.end.min=rec.time;
  const others=db.doses.filter(v=>v.id!==rec.id&&v.person===rec.person&&v.time.startsWith(d));
  const sum=fmt(others.filter(x=>!x.unknown&&x.name===rec.name&&x.unit===rec.unit).reduce((s,x)=>s+x.amount,0)+(rec.amount||0));
  const over=!unknown&&+el.cap.value>0&&sum>=+el.cap.value;
  $("#capStatus").textContent=unknown?"仅计次数，不计入当日用量。":
    (others.some(x=>x.name===rec.name&&x.unknown)?"当日有用量不明的记录，已知合计 ":"当日合计 ")+sum+" "+rec.unit+(over?" · 已达到自设提醒值":"");
  $("#capStatus").classList.toggle("problem",over);
  $("#previewRisk").innerHTML=riskBox([rec.name,...others.map(v=>v.name)]);
 }
 f.oninput=preview;preview();
}
const capId=r=>JSON.stringify([r.person,r.name,r.unit]);
function readDose(){
 const v=Object.fromEntries(new FormData($("#doseForm")));
 const name=library.find(a=>a.url===v.url)?.title||v.custom?.trim()||"";
 return {id:v.id,url:v.url,name,route:v.route,food:v.food,unknown:!!v.unknown,amount:v.unknown?null:+v.amount,unit:v.unknown?"":v.unit,estimate:!v.unknown&&!!v.estimate,purity:v.purity,time:v.time,end:v.long?v.end:"",note:v.note.trim(),daily:!!v.daily,person:v.person};
}
function saveDose(f){
 const r=readDose(), cap=+f.elements.cap.value,fail=t=>$(".jerror").textContent=t;
 if(!r.name)return fail("请填写物质名称。");
 if(!r.url){
  const item=entries.find(a=>a.title===r.name);
  if(item?.category==="化工原料")return fail("化工原料不属于用药记录。");
  r.url=item?.url||"";
 }
 if(!r.unknown&&(!r.amount||!Number.isFinite(r.amount)||r.amount<0))return fail("请核对实际用量。");
 if(r.end&&Date.parse(r.end)<=Date.parse(r.time))return fail("结束时间必须晚于开始时间。");
 if(Date.parse(r.time)>Date.now()||Date.parse(r.end)>Date.now())return fail("只能记录已经发生的用药。");
 const target=bucket(r.time.slice(0,10),r.person);
 r.session=target===bucket()?active:"";
 if(target!==bucket()&&active&&!confirm("日期或使用者已改变，这条用药将保存到对应日期的默认日志。继续吗？"))return;
 if(!r.id)r.id=uid();
 if(!commit(x=>{
   x.doses=x.doses.filter(v=>v.id!==r.id).concat(r);
   if(r.unknown)return;
   if(cap)x.caps[capId(r)]=cap;else delete x.caps[capId(r)];
 }))return;
 person=r.person;date=r.time.slice(0,10);active=r.session;tab=0;modal.close();paint();message("记录已保存到此浏览器。");
}
// Draw a print layout independently of viewport width, scroll position and open disclosures.
function logPictures(options){
 const list=current(),notes=current(db.feel),info=dayInfo(),tracks=metrics();
 const W=744,limit=3400,scale=2,margin=34;
 const paper=document.createElement("canvas");paper.width=W*scale;paper.height=limit*scale;
 const c=paper.getContext("2d");c.scale(scale,scale);
 const pages=[];
 let pen=0;
 const navy="#122d51",blue="#076ee5",muted="#4c6584";
 function type(sz=17,bold=false){c.font=(bold?"bold ":"")+sz+'px "Microsoft YaHei","Segoe UI",sans-serif';c.textAlign="left"}
 function text(s,x,y,color=navy,sz=17,bold=false){type(sz,bold);c.fillStyle=color;c.fillText(s,x,y)}
 function box(x,y,w,h,r,color){c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 function begin(){
  c.fillStyle="white";c.fillRect(0,0,W,limit);
  box(0,0,W,6,0,blue);
  text("MYDOSE",margin,46,blue,23,true);text("用药日志",166,45,navy,20,true);
  text(date+"   ·   "+person,W-222,44,muted,18);
  pen=68;
 }
 function finish(){
  box(margin,pen+10,W-margin*2,1,0,"#d8e4f3");
  text("个人记录，仅供回顾。图示不能用于判断药效或安全剂量。",margin,pen+43,muted,15);
  text("MYDOSE   /   "+(pages.length+1),W-151,pen+43,blue,14,true);
  const out=document.createElement("canvas");out.width=paper.width;out.height=Math.ceil((pen+65)*scale);
  out.getContext("2d").drawImage(paper,0,0);pages.push(out);
 }
 function space(h){if(pen+h>limit-76){finish();begin()}}
 function paragraph(str,color=navy,size=17,bold=false,inset=0){
  const max=W-margin*2-inset;
  for(const raw of String(str).split("\n")){
   let line="";
   function output(){
    space(size+11);text(line,margin+inset,pen+size,color,size,bold);pen+=size+10;
   }
   type(size,bold);
   for(const ch of raw){
    if(line&&c.measureText(line+ch).width>max){output();line="";type(size,bold)}
    line+=ch;
   }
   output();
  }
 }
 function header(label){
  space(108);pen+=12;box(margin,pen,W-margin*2,40,8,"#edf5ff");box(margin+12,pen+10,4,20,2,blue);
  text(label,margin+28,pen+27,navy,19,true);pen+=50;
 }
 begin();
 if(info.name&&options.words)paragraph(info.name,navy,24,true);
 paragraph("用药 "+list.length+" 次     /     感受 "+notes.length+" 条     /     整体感受 "+(info.rating||"未评级"),muted,16);
 if(list.length){
  const plot=document.createElement("canvas");chart(list,plot,W-margin*2);
  c.drawImage(plot,margin,pen,W-margin*2,255);pen+=258;
  paragraph("每条线单独归一化，显示口服相对趋势。缺少参数时仅标时间。",muted,15);
 }
 header("用药记录");
 if(!list.length)paragraph("暂无用药记录",muted);
 for(const r of list){
  space(78);pen+=4;
  box(margin+2,pen+7,11,11,6,shade(r));
  paragraph(r.time.slice(11)+"    "+r.name+"    "+amount(r),navy,18,true,24);
  paragraph([r.route,r.food==="未记录"?"进食未记录":r.food,r.daily?"日常用药":"",r.purity?"纯度 "+r.purity+"%":"",r.end?"持续至 "+r.end.replace("T"," "):""].filter(Boolean).join("  ·  "),muted,16,false,24);
  if(options.memo&&r.note)paragraph("备注　"+r.note,muted,16,false,24);
 }
 header("感受记录");
 if(!notes.length)paragraph("暂无感受记录",muted);
 for(const n of notes){
  paragraph(n.time.slice(11)+"    "+(n.level||"未评级")+(options.words&&n.note?"    "+n.note:""),navy,17);
 }
 if(options.trend&&tracks.length){
  header("耐受性观察   /   近 "+span+" 天");
  paragraph("仅统计本次涉及的物质，圆点代表使用日期，不推算耐受程度。",muted,15);
  for(const t of tracks){
   space(90);paragraph(t.name+"    "+t.days.length+" 天 · "+t.count+" 次",navy,17,true);
   space(52);box(margin+4,pen+11,W-margin*2-8,2,0,"#dbe7f6");
   for(const d of t.days){
    const pos=1-Math.round((Date.parse(date)-Date.parse(d))/86400000)/(span-1);
    box(margin+4+pos*(W-margin*2-8)-5,pen+7,10,10,5,t.color);
   }
   text(addDays(date,1-span),margin,pen+40,muted,14);text(date,W-margin-82,pen+40,muted,14);pen+=52;
  }
 }
 header("整体感受");
 paragraph("主观评分    "+(info.rating||"未评级"),blue,17,true);
 if(options.words&&info.summary)paragraph(info.summary);
 header("本次总计");
 const sums=totals(list);
 if(!sums.length)paragraph("暂无用药记录",muted);
 for(const s of sums)paragraph(s,navy,18,true);
 if(options.kg){
  const w=rows(db.weights).filter(x=>x.time<=date).at(-1);
  paragraph(w?"最近体重　"+w.kg+" kg  ·  "+w.time:"未记录体重",muted);
 }
 finish();return pages;
}
function savePic(){
 popup("存成图片",'<div class="exportPanel"><p>预览本次日志。图片包含物质、用量、感受评分及总计，发送前请核对隐私信息。</p><form id="pictureForm">'+
 toggle("words","日志名称与感受文字",true)+toggle("trend","近 "+span+" 天频次观察",true)+toggle("memo","用药备注",false)+toggle("kg","最近体重",false)+
 '</form><div id="picPreview"></div><div class="jfoot" id="picButtons"></div></div>');
 const f=$("#pictureForm");
 function generate(){
  const options=Object.fromEntries(new FormData(f));
  const sheets=logPictures(options);
  $("#picPreview").replaceChildren(...sheets);
  $("#picButtons").innerHTML=sheets.map((_,i)=>btn("png",sheets.length===1?"保存 PNG 图片":"保存第 "+(i+1)+" 张","jbtn",i)).join("")+btn("close","关闭","jghost");
 }
 f.onchange=generate;generate();
}
function downloadSheet(index){
 const canvas=$("#picPreview").children[index];
 canvas.toBlob(blob=>{
   if(!blob)return alert("图片生成失败，请关闭部分可选内容后重试。");
   const a=document.createElement("a");a.download="MyDose-"+date+"-"+(+index+1)+".png";a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 },"image/png");
}

function share(){
 popup("分享此次日志",'<p>只生成本地摘要，请核对内容后自行发送。副本不能撤回或自动失效。</p><form id="shareForm">'+opts("scope",["此次日志","过去 24 小时"],"此次日志")+toggle("kg","包含最近体重",false)+toggle("daily","附上此前标记的日常用药",false)+'<textarea readonly id="summaryText" aria-label="分享预览"></textarea><div class="jlinks">'+btn("copy","复制摘要","jbtn")+btn("close","关闭","jghost")+'</div></form>');
 const f=$("#shareForm");
 function refresh(){
  const recent=f.elements.scope.value==="过去 24 小时";
  const end=recent?Date.now():Date.parse(date+"T23:59:59");
  const list=recent?rows().filter(r=>end-Date.parse(r.time)<=86400000&&Date.parse(r.time)<=end):current();
  const data=["MYDOSE · "+person+" · "+(recent?"过去 24 小时":date),"记录时间为本地时间",...list.map(r=>r.time.replace("T"," ")+"　"+r.name+"　"+amount(r)+"　"+r.route+(r.end?" 至 "+r.end.replace("T"," "):""))];
  if(!list.length)data.push("该时段无用药记录");
  if(f.elements.kg.checked){const w=rows(db.weights).filter(x=>x.time<=day(new Date(end))).at(-1);data.push(w?"体重 "+w.kg+" kg · "+w.time:"未记录体重")}
  if(f.elements.daily.checked){const names=[...new Set(rows().filter(x=>x.daily&&Date.parse(x.time)<=end).map(x=>x.name))];data.push("曾标记为日常用药（请核实现状）　"+(names.join("、")||"无"))}
  data.push("仅为个人记录，可能不完整。出现严重异常请立即求助急救服务。");
  $("#summaryText").value=data.join("\n");
 }
 f.onchange=refresh;refresh();
}
root.addEventListener("submit",event=>{
 event.preventDefault();
 const f=event.target,v=Object.fromEntries(new FormData(f));
 if(f.getAttribute("id")==="doseForm")return saveDose(f);
 let ok=false;
 if(f.getAttribute("id")==="kgForm"){
  ok=commit(x=>{x.weights=x.weights.filter(r=>r.time!==date||r.person!==person).concat({id:uid(),time:date,person,kg:+v.kg})});
 }
 if(f.getAttribute("id")==="sessionForm"){
  const id=uid(),name=v.name.trim();
  if(!name)return alert("请为新日志命名。");
  if(commit(x=>{x.days[bucket()+"/"+id]={name,rating:"",summary:""}}))openLog(bucket()+"/"+id,tab===1);
  return;
 }
 if(f.getAttribute("id")==="feelForm"||f.getAttribute("id")==="feelEditor"){
  if(!v.rating&&!v.memo.trim())return alert("请选择感受或写一句话。");
  const time=date+"T"+(v.when||hm(now()));
  if(Date.parse(time)>Date.now())return alert("感受时间不能晚于现在。");
  ok=commit(x=>{
   x.feel=x.feel.filter(n=>n.id!==v.existing);
   x.feel.push({id:v.existing||uid(),session:active,time,person,level:v.rating||"",note:v.memo.trim()});
  });
  if(ok&&modal.open)modal.close();
 }
 if(f.getAttribute("id")==="dayForm")ok=commit(x=>{x.days[code()]={name:v.scene.trim(),rating:v.overall||"",summary:v.summary.trim()}});
 if(ok){
  if(f.getAttribute("id")==="dayForm")selectedDraft.delete(code());
  paint();message("已保存在本机。");
 }
});
root.addEventListener("click",async e=>{
 const b=e.target.closest("[data-do]");if(!b)return;
 const {do:action,val}=b.dataset;
 switch(action){
  case "separate":return popup("另开日志",'<form id="sessionForm"><p>'+date+' · '+person+'　用药与感受单独保存</p><label>日志名称<input name="name" required maxlength="60" placeholder="请输入名称"></label><button class="jbtn">创建日志</button></form>');
  case "openLog":return openLog(val,true);
  case "backlogs":tab=1;fromHistory=false;break;
  case "feelEdit":return feeling(val);
  case "overall":{
   const info=dayInfo();
   return popup("整体感受",'<p>'+date+' · '+person+'</p><h3>'+esc(info.name||"当日日志")+'</h3><p>主观评分　'+esc(info.rating||"未评级")+'</p><p class="jmemo">'+esc(info.summary||"未填写文字")+'</p>'+btn("focusOverall","编辑","jbtn"));
  }
  case "focusOverall":modal.close();$("#dayForm textarea").focus();return;
  case "png":return downloadSheet(val);
  case "close":modal.close();draft=null;return;
  case "new":draft=null;return picker();
  case "favorites":draft=null;return picker(true);
  case "change":draft=readDose();return picker();
  case "prefill":return editor(val,draft||{});
  case "custom":return editor("",{...draft,name:""});
  case "fav":
   if(commit(x=>{x.fav=x.fav.includes(val)?x.fav.filter(u=>u!==val):x.fav.concat(val)})){
    b.textContent=db.fav.includes(val)?"♥":"♡";
    if($("#modal-heading").textContent==="我的最爱")picker(true);
    paint();
   }return;
  case "edit":{const r=db.doses.find(x=>x.id===val);if(r)editor(r.url,r);return}
  case "del":case "unfeel":case "unweight":{
   const k={del:"doses",unfeel:"feel",unweight:"weights"}[action];
   if(!confirm("确定删除这条记录吗？删除后无法恢复。"))return;
   if(!commit(x=>{x[k]=x[k].filter(r=>r.id!==val)}))return;if(modal.open)modal.close();break;
  }
  case "prev":active="";date=addDays(date,-1);break;
  case "today":active="";date=day(now());break;
  case "next":if(date<day(now())){active="";date=addDays(date,1)}break;
  case "span":span=+val;$(".jcalendar").outerHTML=calendar(tab===2);return;
  case "tab":tab=+val;fromHistory=false;break;
  case "jump":{
   const matches=logs().filter(x=>x.day===val&&x.doses.some(d=>d.name===b.dataset.name));
   if(matches.length===1)return openLog(matches[0].id,tab===1);
   if(matches.length>1)return popup("选择日志",matches.map(x=>btn("openLog",esc(logName(x.info,x.id)),"logcard",x.id)).join(""));
   return;
  }
  case "weight":active="";date=val;break;
  case "full":popup("日志大屏 · "+date,'<canvas id="bigplot"></canvas>'+graphNote+doseList(current())+title("感受记录")+current(db.feel).map(n=>'<p>'+esc(n.time.slice(11)+"　"+n.level+"　"+n.note)+'</p>').join("")+title("整体感受")+'<p class="jmemo">'+esc([dayInfo().rating,dayInfo().summary].join(" "))+'</p>'+title("本次总计")+totals(current()).map(n=>'<p>'+esc(n)+'</p>').join(""),true);chart(current(),$("#bigplot"));return;
  case "export":return savePic();
  case "share":return share();
  case "copy":
   try{await navigator.clipboard.writeText($("#summaryText").value);b.textContent="已复制"}
   catch{$("#summaryText").select();b.textContent="请手动复制"}return;
 }
 paint();
});
function resize(){
 if($("#jplot"))chart(current(),$("#jplot"));
 if(modal.open&&$("#bigplot"))chart(current(),$("#bigplot"));
}
window.addEventListener("resize",resize);
window.addEventListener("storage",e=>{if(e.key===key||e.key===null)message("其他页面修改了日志，请刷新后再操作。",true)});
setInterval(()=>{resize();if($("#doseForm"))for(const el of modal.querySelectorAll('[type=datetime-local]'))el.max=stamp(now())},30000);
modal.addEventListener("close",()=>{if(!modal.open){modal.replaceChildren();draft=null}});
if(loadBook()){
 try{
  const prev=sessionStorage.getItem("mydose.openlog");
  if(!location.search&&prev&&db.days[prev]&&prev.startsWith(date+"/")){
   const [,who,id]=prev.split("/");
   if(people.includes(who)){person=who;active=id||""}
  }
 }catch{}
 paint();
 const add=new URLSearchParams(location.search).get("add");
 if(library.some(a=>a.url===add)){editor(add);history.replaceState(null,"",location.pathname)}
}
})();


