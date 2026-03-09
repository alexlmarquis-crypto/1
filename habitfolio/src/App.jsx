import { useState, useCallback, useRef, useEffect } from "react";

/* ── localStorage helpers ── */
function load(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function usePersistedState(key, init) {
  const [state, setState] = useState(() => load(key, typeof init === "function" ? init() : init));
  const set = useCallback((v) => {
    setState(prev => {
      const next = typeof v === "function" ? v(prev) : v;
      save(key, next);
      return next;
    });
  }, [key]);
  return [state, set];
}

/* ── Constants ── */
const SECTORS = [
  { id:"physical",     label:"Physical",     emoji:"💪", color:"#16a34a" },
  { id:"mental",       label:"Mental",       emoji:"🧠", color:"#4f46e5" },
  { id:"nutrition",    label:"Nutrition",    emoji:"🥗", color:"#d97706" },
  { id:"social",       label:"Social",       emoji:"🤝", color:"#0891b2" },
  { id:"productivity", label:"Productivity", emoji:"⚡", color:"#7c3aed" },
  { id:"custom",       label:"Custom",       emoji:"✦",  color:"#db2777" },
];
const SM = Object.fromEntries(SECTORS.map(s => [s.id, s]));

const MILESTONES = [
  { pts:10,   label:"First Steps", emoji:"🌱" },
  { pts:50,   label:"Momentum",    emoji:"⚡" },
  { pts:100,  label:"Century",     emoji:"💯" },
  { pts:250,  label:"Quarter K",   emoji:"🚀" },
  { pts:500,  label:"Half Stack",  emoji:"💎" },
  { pts:1000, label:"Grand Slam",  emoji:"🏆" },
];

const TODAY     = new Date();
const dateKey   = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const TODAY_KEY = dateKey(TODAY);
const DAYS      = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const MONTHS    = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const gt        = n => n.replace(/[^a-zA-Z]/g,"").toUpperCase().slice(0,4) || "HBIT";
const uid       = () => Math.random().toString(36).slice(2,8);

const INIT_HABITS = [
  { id:1, name:"Morning Run",     ticker:"RUN",  sector:"physical",     points:20, weight:30, price:120.44, done:false, doneVariant:null, streak:3,  pts:60, hist:[95,97,98,100,103,106,109,112,115,117,119,120.44], variants:[{id:"v1a",label:"2 mile run",points:10},{id:"v1b",label:"5 mile run",points:20},{id:"v1c",label:"Rest day",points:5}], log:[] },
  { id:2, name:"Read 30 Min",     ticker:"READ", sector:"mental",       points:10, weight:25, price:95.20,  done:false, doneVariant:null, streak:7,  pts:70, hist:[80,81,83,84,85,87,88,90,91,93,94,95.20],           variants:[{id:"v2a",label:"Fiction",points:8},{id:"v2b",label:"Non-fiction",points:10},{id:"v2c",label:"Textbook",points:15}], log:[] },
  { id:3, name:"Meditation",      ticker:"ZEN",  sector:"mental",       points:15, weight:20, price:72.80,  done:false, doneVariant:null, streak:1,  pts:15, hist:[68,68,69,70,71,71,72,72,72,72,73,72.80],           variants:[{id:"v3a",label:"5 min",points:5},{id:"v3b",label:"15 min",points:12},{id:"v3c",label:"30 min",points:20}], log:[] },
  { id:4, name:"Drink Water",     ticker:"H2O",  sector:"nutrition",    points:5,  weight:15, price:51.60,  done:false, doneVariant:null, streak:12, pts:60, hist:[44,45,46,47,47,48,49,50,50,51,51,51.60],           variants:[], log:[] },
  { id:5, name:"No Social Media", ticker:"NSM",  sector:"productivity", points:25, weight:10, price:38.90,  done:false, doneVariant:null, streak:0,  pts:0,  hist:[50,48,46,44,43,42,41,41,40,39,39,38.90],           variants:[{id:"v5a",label:"Half day off",points:12},{id:"v5b",label:"Full day off",points:25}], log:[] },
];

const makeInitSchedule = () => {
  const s = {};
  const plans = [[1,"v1b"],[1,"v1a"],[1,"v1c"],[1,"v1b"],[1,"v1a"],[2,"v2b"],[2,"v2a"],[2,"v2c"],[3,"v3b"],[3,"v3c"],[3,"v3b"],[5,"v5b"],[5,"v5a"]];
  plans.forEach(([hid,vid],i) => {
    const dd = new Date(TODAY); dd.setDate(dd.getDate()+i*2+1);
    const k = dateKey(dd);
    if (!s[k]) s[k] = [];
    s[k].push({habitId:hid, variantId:vid});
  });
  return s;
};

/* ── Auto-reset: mark done=false on new day ── */
function useDailyReset(habits, setHabits) {
  useEffect(() => {
    const lastReset = load("hf_lastReset", "");
    if (lastReset !== TODAY_KEY) {
      setHabits(p => p.map(h => ({...h, done:false, doneVariant:null})));
      save("hf_lastReset", TODAY_KEY);
    }
  }, []);
}

/* ─── Pie helpers ─── */
function polarToXY(cx,cy,r,deg){const rad=(deg-90)*Math.PI/180;return[cx+r*Math.cos(rad),cy+r*Math.sin(rad)];}
function arcPath(cx,cy,r,s,e){const[x1,y1]=polarToXY(cx,cy,r,s),[x2,y2]=polarToXY(cx,cy,r,e);return`M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${e-s>180?1:0} 1 ${x2} ${y2} Z`;}
function angleOf(cx,cy,x,y){let a=Math.atan2(y-cy,x-cx)*180/Math.PI+90;if(a<0)a+=360;return a;}

/* ─── Sparkline ─── */
function Spark({data,h=28,w=56}){
  if(!data||data.length<2)return null;
  const mn=Math.min(...data),mx=Math.max(...data),rng=mx-mn||1,p=1;
  const xs=data.map((v,i)=>[p+(i/(data.length-1))*(w-p*2),p+(1-(v-mn)/rng)*(h-p*2)]);
  const d=xs.map((x,i)=>(i===0?`M${x[0]},${x[1]}`:`L${x[0]},${x[1]}`)).join(" ");
  return(<svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{display:"block",opacity:.7}}><path d={d} fill="none" stroke={data[data.length-1]>=data[0]?"#16a34a":"#dc2626"} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>);
}
function BigSpark({data,h=90}){
  if(!data||data.length<2)return null;
  const W=600,mn=Math.min(...data)*.994,mx=Math.max(...data)*1.006,rng=mx-mn||1;
  const xs=data.map((v,i)=>[(i/(data.length-1))*W,4+(1-(v-mn)/rng)*(h-8)]);
  const d=xs.map((x,i)=>(i===0?`M${x[0]},${x[1]}`:`L${x[0]},${x[1]}`)).join(" ");
  const area=`${d} L${xs[xs.length-1][0]},${h} L0,${h} Z`;
  const c=data[data.length-1]>=data[0]?"#16a34a":"#dc2626";
  return(<svg width="100%" viewBox={`0 0 ${W} ${h}`} preserveAspectRatio="none" style={{display:"block"}}><defs><linearGradient id="G" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c} stopOpacity=".07"/><stop offset="100%" stopColor={c} stopOpacity="0"/></linearGradient></defs><path d={area} fill="url(#G)"/><path d={d} fill="none" stroke={c} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"/></svg>);
}

/* ─── Draggable Pie ─── */
function DraggablePie({habits,onWeightChange}){
  const svgRef=useRef(null);const drag=useRef(null);const[hov,setHov]=useState(null);const[act,setAct]=useState(null);
  const SIZE=340,CX=170,CY=170,R=138,RI=72,RH=150;
  const total=habits.reduce((s,h)=>s+h.weight,0)||1;let cur=0;
  const slices=habits.map(h=>{const deg=(h.weight/total)*360,sl={...h,s:cur,e:cur+deg,deg};cur+=deg;return sl;});
  const svgPt=e=>{const r=svgRef.current.getBoundingClientRect(),cx=e.touches?e.touches[0].clientX:e.clientX,cy=e.touches?e.touches[0].clientY:e.clientY;return[(cx-r.left)*(SIZE/r.width),(cy-r.top)*(SIZE/r.height)];};
  const onDown=(e,idx)=>{e.preventDefault();e.stopPropagation();const[mx,my]=svgPt(e);drag.current={idx,startAngle:angleOf(CX,CY,mx,my),startW:habits.map(h=>h.weight)};setAct(idx);};
  useEffect(()=>{
    const mv=e=>{if(!drag.current)return;const{idx,startAngle,startW}=drag.current;const[mx,my]=svgPt(e);let delta=angleOf(CX,CY,mx,my)-startAngle;if(delta>180)delta-=360;if(delta<-180)delta+=360;const wT=startW.reduce((s,w)=>s+w,0),wD=(delta/360)*wT;const prev=((idx-1)+habits.length)%habits.length,next=idx%habits.length;let nP=startW[prev]+wD,nN=startW[next]-wD;const MIN=2;if(nP<MIN){nN+=nP-MIN;nP=MIN;}if(nN<MIN){nP+=nN-MIN;nN=MIN;}nP=Math.round(nP);nN=Math.round(nN);if(nP>=MIN&&nN>=MIN){onWeightChange(habits[prev].id,nP);onWeightChange(habits[next].id,nN);}};
    const up=()=>{drag.current=null;setAct(null);};
    window.addEventListener("mousemove",mv);window.addEventListener("mouseup",up);window.addEventListener("touchmove",mv,{passive:true});window.addEventListener("touchend",up);
    return()=>{window.removeEventListener("mousemove",mv);window.removeEventListener("mouseup",up);window.removeEventListener("touchmove",mv);window.removeEventListener("touchend",up);};
  },[habits,onWeightChange]);
  return(<svg ref={svgRef} width="100%" viewBox={`0 0 ${SIZE} ${SIZE}`} style={{display:"block",userSelect:"none",touchAction:"none"}}><defs><filter id="sh"><feDropShadow dx="0" dy="1" stdDeviation="3" floodOpacity=".09"/></filter><filter id="sha"><feDropShadow dx="0" dy="3" stdDeviation="7" floodOpacity=".17"/></filter></defs>{slices.map((s,i)=>{const sec=SM[s.sector||"custom"],isH=hov===i,rO=isH?R+6:R;return(<path key={s.id} d={arcPath(CX,CY,rO,s.s,s.e)} fill={sec.color} opacity={s.done?.55:1} stroke="white" strokeWidth="2" filter={isH?"url(#sh)":"none"} style={{cursor:"default",transition:"d .12s,opacity .2s"}} onMouseEnter={()=>setHov(i)} onMouseLeave={()=>setHov(null)}/>);})}<circle cx={CX} cy={CY} r={RI} fill="white"/><text x={CX} y={CY-10} textAnchor="middle" fontSize="10" fontWeight="500" fill="#9ca3af" fontFamily="Inter" letterSpacing=".5">INDEX</text><text x={CX} y={CY+12} textAnchor="middle" fontSize="22" fontWeight="600" fill="#111" fontFamily="Inter" letterSpacing="-1">{total}%</text><text x={CX} y={CY+29} textAnchor="middle" fontSize="10" fill="#9ca3af" fontFamily="Inter">{total===100?"allocated":total<100?`${100-total}% free`:`+${total-100}% over`}</text>{slices.map((s,i)=>{if(s.deg<18)return null;const[lx,ly]=polarToXY(CX,CY,(RI+R)/2,s.s+s.deg/2);return(<text key={`l${s.id}`} x={lx} y={ly+4} textAnchor="middle" fontSize="11" fontWeight="600" fill="white" fontFamily="Inter" style={{pointerEvents:"none"}}>{Math.round((s.weight/total)*100)}%</text>);})}{slices.map((s,i)=>{const[hx,hy]=polarToXY(CX,CY,RH,s.s),isA=act===i;return(<g key={`d${i}`} onMouseDown={e=>onDown(e,i)} onTouchStart={e=>onDown(e,i)} style={{cursor:"ew-resize"}}><circle cx={hx} cy={hy} r={isA?9:6} fill="white" stroke={isA?"#111":"#d1d5db"} strokeWidth={isA?2:1.5} filter={isA?"url(#sha)":"url(#sh)"} style={{transition:"r .1s"}}/><circle cx={hx} cy={hy} r={16} fill="transparent"/></g>);})} {hov!==null&&slices[hov]&&(()=>{const s=slices[hov],sec=SM[s.sector||"custom"],[lx,ly]=polarToXY(CX,CY,R+26,s.s+s.deg/2),tx=Math.max(44,Math.min(SIZE-44,lx)),ty=Math.max(20,Math.min(SIZE-12,ly));return(<g style={{pointerEvents:"none"}}><rect x={tx-44} y={ty-18} width={88} height={28} rx={6} fill={sec.color} opacity=".92"/><text x={tx} y={ty-5} textAnchor="middle" fontSize="9" fontWeight="600" fill="white" fontFamily="Inter">{s.name}</text><text x={tx} y={ty+8} textAnchor="middle" fontSize="11" fontWeight="700" fill="white" fontFamily="Inter">{s.weight}%</text></g>);})()}</svg>);
}

/* ─── Variant Picker ─── */
function VariantPicker({habit,onComplete}){
  const[open,setOpen]=useState(false);const sec=SM[habit.sector||"custom"];
  if(habit.done)return(<span style={{fontSize:11,color:sec.color,fontWeight:500}}>{habit.doneVariant?habit.doneVariant.label:"Done"} ✓</span>);
  if(!habit.variants||habit.variants.length===0)return(<button className="cbtn" onClick={()=>onComplete(habit.id,null)}>Done</button>);
  return(<div style={{position:"relative"}}><button className="cbtn" onClick={()=>setOpen(o=>!o)}>Log ▾</button>{open&&(<div className="vdrop">{habit.variants.map(v=>(<button key={v.id} className="vdrop-item" onClick={()=>{onComplete(habit.id,v);setOpen(false);}}><span>{v.label}</span><span style={{fontSize:11,fontWeight:600,color:sec.color}}>+{v.points}pts</span></button>))}</div>)}</div>);
}

/* ─── Variant Editor ─── */
function VariantEditor({habit,onChange}){
  const sec=SM[habit.sector||"custom"];
  const add=()=>onChange(habit.id,"variants",[...habit.variants,{id:uid(),label:"New variant",points:10}]);
  const upd=(vid,f,v)=>onChange(habit.id,"variants",habit.variants.map(v2=>v2.id===vid?{...v2,[f]:v}:v2));
  const del=vid=>onChange(habit.id,"variants",habit.variants.filter(v=>v.id!==vid));
  return(<div style={{marginTop:10,paddingTop:10,borderTop:"1px solid #f3f4f6"}}><div style={{fontSize:10,fontWeight:500,color:"#9ca3af",letterSpacing:.5,textTransform:"uppercase",marginBottom:8}}>Variants</div>{habit.variants.map(v=>(<div key={v.id} style={{display:"flex",alignItems:"center",gap:6,marginBottom:6}}><input value={v.label} onChange={e=>upd(v.id,"label",e.target.value)} style={{flex:1,background:"#f9fafb",border:"none",borderRadius:4,padding:"5px 8px",fontFamily:"Inter",fontSize:12,color:"#111",outline:"none"}}/><input value={v.points} type="number" min={0} max={200} onChange={e=>upd(v.id,"points",+e.target.value)} style={{width:44,background:"#f9fafb",border:"none",borderRadius:4,padding:"5px 6px",fontFamily:"Inter",fontSize:12,fontWeight:600,color:sec.color,outline:"none",textAlign:"right"}}/><span style={{fontSize:10,color:"#9ca3af"}}>pts</span><button onClick={()=>del(v.id)} style={{background:"none",border:"none",color:"#d1d5db",cursor:"pointer",fontSize:12,padding:"2px 4px"}} onMouseEnter={e=>e.currentTarget.style.color="#dc2626"} onMouseLeave={e=>e.currentTarget.style.color="#d1d5db"}>✕</button></div>))}<button onClick={add} style={{background:"none",border:"none",fontFamily:"Inter",fontSize:12,color:sec.color,cursor:"pointer",padding:"2px 0"}}>+ add variant</button></div>);
}

/* ─── Calendar ─── */
function CalendarView({habits,schedule,onSchedule,completed}){
  const[viewDate,setViewDate]=useState(new Date(TODAY.getFullYear(),TODAY.getMonth(),1));
  const[selected,setSelected]=useState(null);
  const[planModal,setPlanModal]=useState(false);
  const[pendingHabit,setPendingHabit]=useState(null);
  const[pendingVariant,setPendingVariant]=useState(null);
  const year=viewDate.getFullYear(),month=viewDate.getMonth();
  const firstDow=new Date(year,month,1).getDay(),daysInMonth=new Date(year,month+1,0).getDate();
  const prev=()=>setViewDate(new Date(year,month-1,1));
  const next=()=>setViewDate(new Date(year,month+1,1));
  const cells=[];for(let i=0;i<firstDow;i++)cells.push(null);for(let d=1;d<=daysInMonth;d++)cells.push(d);
  const selKey=selected,selItems=selKey?(schedule[selKey]||[]):[],selCompleted=selKey?(completed[selKey]||[]):[];
  const habitById=id=>habits.find(h=>h.id===id);
  const variantById=(hab,vid)=>hab?.variants?.find(v=>v.id===vid);
  const addEntry=()=>{if(!pendingHabit||!selKey)return;onSchedule(selKey,[...(schedule[selKey]||[]),{habitId:pendingHabit.id,variantId:pendingVariant?.id||null}]);setPendingHabit(null);setPendingVariant(null);setPlanModal(false);};
  const removeEntry=idx=>{const arr=[...(schedule[selKey]||[])];arr.splice(idx,1);onSchedule(selKey,arr);};
  const dayDots=dk=>{const sc=schedule[dk]||[],co=completed[dk]||[],colors=new Set();sc.forEach(e=>{const h=habitById(e.habitId);if(h)colors.add(SM[h.sector||"custom"].color);});co.forEach(e=>{const h=habitById(e.habitId);if(h)colors.add(SM[h.sector||"custom"].color);});return[...colors].slice(0,4);};
  const isToday=d=>d&&year===TODAY.getFullYear()&&month===TODAY.getMonth()&&d===TODAY.getDate();
  const isPast=d=>{if(!d)return false;const t=new Date(year,month,d);t.setHours(0,0,0,0);const n=new Date(TODAY);n.setHours(0,0,0,0);return t<n;};
  const selDateObj=selKey?new Date(selKey+"T00:00:00"):null;
  const selLabel=selDateObj?selDateObj.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"}):null;
  const getCompletionStatus=(habitId,variantId)=>selCompleted.some(c=>c.habitId===habitId&&(variantId?c.variantId===variantId:true));
  return(
    <div style={{display:"grid",gridTemplateColumns:"1fr 260px",gap:32,alignItems:"start"}}>
      <div>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20}}>
          <div style={{fontSize:18,fontWeight:500,letterSpacing:"-.4px"}}>{MONTHS[month]} {year}</div>
          <div style={{display:"flex",gap:6}}>
            <button className="btn btn-g" onClick={prev} style={{padding:"4px 10px",fontSize:13}}>‹</button>
            <button className="btn btn-g" onClick={()=>{setViewDate(new Date(TODAY.getFullYear(),TODAY.getMonth(),1));setSelected(TODAY_KEY);}} style={{padding:"4px 10px",fontSize:12}}>Today</button>
            <button className="btn btn-g" onClick={next} style={{padding:"4px 10px",fontSize:13}}>›</button>
          </div>
        </div>
        <div className="cal-grid">{DAYS.map(d=><div key={d} className="cal-dow">{d}</div>)}</div>
        <div className="cal-grid cal-cells">
          {cells.map((d,i)=>{
            if(!d)return<div key={`e${i}`}/>;
            const dk=`${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
            const dots=dayDots(dk),isTod=isToday(d),isPas=isPast(d),isSel=selKey===dk,hasComp=(completed[dk]||[]).length>0;
            return(<div key={dk} className={`cal-day ${isTod?"tod":""} ${isPas?"past":""} ${isSel?"sel":""}`} onClick={()=>setSelected(isSel?null:dk)}>
              <span className="cal-dn">{d}</span>
              {hasComp&&<div className="cal-done-ring"/>}
              <div className="cal-dots">{dots.map((c,j)=><div key={j} style={{width:4,height:4,borderRadius:"50%",background:c,opacity:isPas?.7:1}}/>)}</div>
            </div>);
          })}
        </div>
        <div style={{display:"flex",gap:16,marginTop:16,flexWrap:"wrap"}}>
          <div style={{display:"flex",alignItems:"center",gap:5,fontSize:11,color:"var(--t2)"}}><div style={{width:8,height:8,borderRadius:"50%",border:"1.5px solid #16a34a"}}/>Completed</div>
          <div style={{display:"flex",alignItems:"center",gap:5,fontSize:11,color:"var(--t2)"}}><div style={{width:6,height:6,borderRadius:"50%",background:"#d1d5db"}}/>Scheduled</div>
        </div>
      </div>
      <div>
        {!selected?(<div style={{textAlign:"center",padding:"40px 0",color:"var(--t2)",fontSize:13}}>Select a day to view<br/>or schedule habits</div>):(
          <div>
            <div style={{fontSize:13,fontWeight:600,marginBottom:2,letterSpacing:"-.2px"}}>{selLabel}</div>
            <div style={{fontSize:11,color:"var(--t2)",marginBottom:16}}>{selItems.length} scheduled · {selCompleted.length} completed</div>
            {selCompleted.length>0&&(<div style={{marginBottom:16}}><div className="panel-sec-lbl">Completed</div>{selCompleted.map((c,i)=>{const h=habitById(c.habitId),v=variantById(h,c.variantId),sec=h?SM[h.sector||"custom"]:null;return h?(<div key={i} className="plan-item" style={{borderColor:sec.color+"33",background:sec.color+"08"}}><div className="plan-dot" style={{background:sec.color}}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:12,fontWeight:500,color:"#111"}}>{h.name}</div>{v&&<div style={{fontSize:11,color:sec.color}}>{v.label}</div>}</div><span style={{fontSize:11,fontWeight:600,color:sec.color}}>+{c.pts}pts ✓</span></div>):null;})}</div>)}
            {selItems.length>0&&(<div style={{marginBottom:16}}><div className="panel-sec-lbl">Scheduled</div>{selItems.map((e,i)=>{const h=habitById(e.habitId),v=variantById(h,e.variantId),sec=h?SM[h.sector||"custom"]:null,done=getCompletionStatus(e.habitId,e.variantId);return h?(<div key={i} className={`plan-item ${done?"plan-done":""}`}><div className="plan-dot" style={{background:done?sec.color:"var(--t3)"}}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:12,fontWeight:500,color:done?"var(--t2)":"#111"}}>{h.name}</div>{v?<div style={{fontSize:11,color:done?"var(--t3)":sec.color}}>{v.label}</div>:<div style={{fontSize:11,color:"var(--t2)"}}>any variant</div>}</div>{done?<span style={{fontSize:10,color:"var(--green)"}}>✓</span>:<button style={{background:"none",border:"none",color:"var(--t3)",cursor:"pointer",fontSize:12,padding:"0 4px"}} onClick={()=>removeEntry(i)} onMouseEnter={e=>e.currentTarget.style.color="#dc2626"} onMouseLeave={e=>e.currentTarget.style.color="var(--t3)"}>✕</button>}</div>):null;})}</div>)}
            <button className="add-btn" onClick={()=>{setPendingHabit(null);setPendingVariant(null);setPlanModal(true);}}>+ Schedule habit</button>
            {planModal&&(<div style={{background:"#f9fafb",borderRadius:8,padding:14,marginTop:10,border:"1px solid var(--div)"}}><div style={{fontSize:12,fontWeight:600,marginBottom:10,color:"#111"}}>Add to {selLabel}</div><div style={{marginBottom:10}}><div style={{fontSize:10,fontWeight:500,color:"var(--t2)",letterSpacing:.4,textTransform:"uppercase",marginBottom:6}}>Habit</div><div style={{display:"flex",flexDirection:"column",gap:4}}>{habits.map(h=>{const sec=SM[h.sector||"custom"];return(<button key={h.id} onClick={()=>{setPendingHabit(h);setPendingVariant(null);}} style={{display:"flex",alignItems:"center",gap:8,background:pendingHabit?.id===h.id?sec.color+"12":"#fff",border:`1px solid ${pendingHabit?.id===h.id?sec.color:"var(--div)"}`,borderRadius:6,padding:"7px 10px",cursor:"pointer",fontFamily:"Inter",textAlign:"left",transition:"all .1s"}}><div style={{width:6,height:6,borderRadius:"50%",background:sec.color,flexShrink:0}}/><span style={{fontSize:12,fontWeight:500,color:"#111",flex:1}}>{h.name}</span></button>);})}</div></div>{pendingHabit&&pendingHabit.variants.length>0&&(<div style={{marginBottom:10}}><div style={{fontSize:10,fontWeight:500,color:"var(--t2)",letterSpacing:.4,textTransform:"uppercase",marginBottom:6}}>Variant (optional)</div><div style={{display:"flex",flexWrap:"wrap",gap:4}}><button onClick={()=>setPendingVariant(null)} style={{fontSize:11,fontWeight:500,padding:"4px 10px",borderRadius:20,border:`1px solid ${!pendingVariant?"#111":"var(--div)"}`,background:!pendingVariant?"#111":"#fff",color:!pendingVariant?"#fff":"var(--t2)",cursor:"pointer",fontFamily:"Inter",transition:"all .1s"}}>Any</button>{pendingHabit.variants.map(v=>{const sec=SM[pendingHabit.sector||"custom"];return(<button key={v.id} onClick={()=>setPendingVariant(v)} style={{fontSize:11,fontWeight:500,padding:"4px 10px",borderRadius:20,border:`1px solid ${pendingVariant?.id===v.id?sec.color:"var(--div)"}`,background:pendingVariant?.id===v.id?sec.color+"12":"#fff",color:pendingVariant?.id===v.id?sec.color:"var(--t2)",cursor:"pointer",fontFamily:"Inter",transition:"all .1s"}}>{v.label}</button>);})}</div></div>)}<div style={{display:"flex",gap:6,marginTop:10}}><button className="btn btn-g" style={{fontSize:12,padding:"5px 12px"}} onClick={()=>setPlanModal(false)}>Cancel</button><button className="btn btn-p" style={{fontSize:12,padding:"5px 12px"}} onClick={addEntry} disabled={!pendingHabit}>Add</button></div></div>)}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Weekly Strip ─── */
function WeekStrip({habits,schedule,completed}){
  const days=Array.from({length:7},(_,i)=>{const d=new Date(TODAY);d.setDate(d.getDate()+i);return d;});
  return(<div style={{display:"flex",gap:6,marginBottom:28,overflowX:"auto",paddingBottom:4}}>{days.map((d,i)=>{const dk=dateKey(d),sc=schedule[dk]||[],co=completed[dk]||[],isT=i===0,totalSched=sc.length,totalDone=co.length,pct=totalSched>0?Math.min(100,Math.round((totalDone/totalSched)*100)):null;return(<div key={dk} style={{flex:"0 0 auto",width:72,background:isT?"#111":"#f9fafb",borderRadius:10,padding:"10px 8px",textAlign:"center",border:isT?"none":"1px solid var(--div)"}}><div style={{fontSize:10,fontWeight:500,color:isT?"rgba(255,255,255,.5)":"var(--t2)",marginBottom:4,textTransform:"uppercase",letterSpacing:.5}}>{DAYS[d.getDay()]}</div><div style={{fontSize:16,fontWeight:600,color:isT?"#fff":"#111",marginBottom:8}}>{d.getDate()}</div><div style={{display:"flex",flexWrap:"wrap",gap:2,justifyContent:"center",minHeight:16}}>{sc.map((e,j)=>{const h=habits.find(h=>h.id===e.habitId),done=co.some(c=>c.habitId===e.habitId),col=h?SM[h.sector||"custom"].color:"#d1d5db";return(<div key={j} style={{width:5,height:5,borderRadius:"50%",background:done?col:isT?"rgba(255,255,255,.2)":"var(--t3)",border:done?"none":`1px solid ${col}`,transition:"background .2s"}}/>);})} {sc.length===0&&<div style={{fontSize:10,color:isT?"rgba(255,255,255,.3)":"var(--t3)"}}>–</div>}</div>{pct!==null&&<div style={{fontSize:10,marginTop:5,fontWeight:600,color:isT?"rgba(255,255,255,.7)":pct===100?"#16a34a":"var(--t2)"}}>{pct}%</div>}</div>);})}</div>);
}

/* ══════════════ CSS ══════════════ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{--bg:#fff;--text:#111;--t2:#6b7280;--t3:#d1d5db;--div:#f3f4f6;--green:#16a34a;--red:#dc2626;--font:'Inter',sans-serif}
html,body,#root{height:100%;background:var(--bg)}
body{color:var(--text);font-family:var(--font);-webkit-font-smoothing:antialiased}

.nav{display:flex;align-items:center;padding:0 20px;padding-left:max(20px,env(safe-area-inset-left));padding-right:max(20px,env(safe-area-inset-right));height:52px;border-bottom:1px solid var(--div);position:sticky;top:0;z-index:50;background:rgba(255,255,255,.94);backdrop-filter:blur(10px)}
.logo{font-size:15px;font-weight:600;letter-spacing:-.3px;margin-right:20px}.logo b{color:var(--green)}
.tabs{display:flex;flex:1;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none}.tabs::-webkit-scrollbar{display:none}
.tab{background:none;border:none;font-family:var(--font);font-size:13px;color:var(--t2);padding:0 10px;height:52px;cursor:pointer;border-bottom:1.5px solid transparent;margin-bottom:-1px;transition:color .1s,border-color .1s;white-space:nowrap;-webkit-tap-highlight-color:transparent}
.tab:hover{color:var(--text)}.tab.on{color:var(--text);font-weight:500;border-bottom-color:var(--text)}
.nav-r{display:flex;gap:6px;margin-left:auto;flex-shrink:0}

.btn{font-family:var(--font);font-size:13px;font-weight:500;padding:6px 14px;border-radius:6px;cursor:pointer;transition:all .1s;border:none;-webkit-tap-highlight-color:transparent}
.btn-p{background:var(--text);color:#fff}.btn-p:hover{opacity:.82}.btn-p:disabled{opacity:.4;cursor:default}
.btn-g{background:none;color:var(--t2);border:1px solid var(--div)}.btn-g:hover{color:var(--text);border-color:var(--t3)}
.btn-ic{background:none;border:none;color:var(--t2);font-family:var(--font);font-size:12px;cursor:pointer;padding:4px 8px;border-radius:4px}
.btn-ic:hover{background:var(--div);color:var(--text)}
.btn-d{background:none;border:none;color:var(--t3);font-family:var(--font);font-size:12px;cursor:pointer;padding:4px 8px;border-radius:4px}
.btn-d:hover{color:var(--red);background:#fef2f2}

.app{max-width:760px;margin:0 auto;padding:28px 20px;padding-left:max(20px,env(safe-area-inset-left));padding-right:max(20px,env(safe-area-inset-right));padding-bottom:max(28px,env(safe-area-inset-bottom))}

.hero-val{font-size:40px;font-weight:300;letter-spacing:-2px;line-height:1;margin-bottom:4px}
.hero-chg{font-size:13px;color:var(--t2);margin-bottom:20px;display:flex;gap:6px}
.hero-chg .up{color:var(--green)}.hero-chg .dn{color:var(--red)}
.tpills{display:flex;gap:1px;background:var(--div);border-radius:6px;padding:2px;width:fit-content;margin-top:12px;margin-bottom:28px}
.tpill{background:none;border:none;font-family:var(--font);font-size:12px;font-weight:500;color:var(--t2);padding:4px 10px;border-radius:4px;cursor:pointer;transition:all .1s}
.tpill:hover{color:var(--text)}.tpill.on{background:#fff;color:var(--text);box-shadow:0 1px 2px rgba(0,0,0,.06)}

.srow{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid var(--div);border-radius:8px;overflow:hidden;margin-bottom:28px}
.sc{padding:12px 14px;border-right:1px solid var(--div)}.sc:last-child{border-right:none}
.sc-l{font-size:10px;color:var(--t2);margin-bottom:3px;font-weight:500;letter-spacing:.4px;text-transform:uppercase}
.sc-v{font-size:17px;font-weight:500;letter-spacing:-.4px}
.sc-v.g{color:var(--green)}.sc-v.a{color:#d97706}
.sc-s{font-size:11px;color:var(--t3);margin-top:1px}
@media(max-width:480px){.srow{grid-template-columns:1fr 1fr}.sc:nth-child(2){border-right:none}.sc:nth-child(3){border-top:1px solid var(--div)}}

.frow{display:flex;gap:5px;margin-bottom:14px;flex-wrap:wrap}
.fpill{background:none;border:1px solid var(--div);color:var(--t2);font-family:var(--font);font-size:12px;padding:3px 10px;border-radius:20px;cursor:pointer;transition:all .1s}
.fpill:hover{color:var(--text);border-color:var(--t3)}.fpill.on{border-color:var(--text);color:var(--text);font-weight:500}

.sec-lbl{font-size:10px;font-weight:500;color:var(--t2);letter-spacing:.5px;text-transform:uppercase;margin:18px 0 6px;display:flex;align-items:center;gap:8px}
.sec-lbl::after{content:'';flex:1;height:1px;background:var(--div)}

.hcard{border-bottom:1px solid var(--div)}.hcard:last-child{border-bottom:none}
.hrow{display:flex;align-items:center;gap:10px;padding:10px 0;transition:opacity .15s;cursor:pointer;-webkit-tap-highlight-color:transparent}
.hrow.done{opacity:.38}
.sdot{width:6px;height:6px;border-radius:50%;flex-shrink:0}
.hrow-main{flex:1;min-width:0}
.hrow-name{font-size:14px;font-weight:500;letter-spacing:-.2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hrow-sub{font-size:11px;color:var(--t2);display:flex;gap:4px;flex-wrap:wrap;margin-top:1px}
.hrow-price{text-align:right;flex-shrink:0}
.hrow-pv{font-size:13px;font-weight:500;letter-spacing:-.3px}
.hrow-pc{font-size:11px}.hrow-pc.up{color:var(--green)}.hrow-pc.dn{color:var(--red)}
.cbtn{background:none;border:1px solid var(--div);color:var(--t2);font-family:var(--font);font-size:11px;font-weight:500;padding:4px 11px;border-radius:20px;cursor:pointer;transition:all .1s;white-space:nowrap;flex-shrink:0;-webkit-tap-highlight-color:transparent}
.cbtn:hover{border-color:var(--green);color:var(--green)}.cbtn.on{border-color:var(--green);color:var(--green);background:#f0fdf4}
.acts{display:flex;gap:2px;opacity:0;transition:opacity .1s;flex-shrink:0}
.hrow:hover .acts{opacity:1}
.vdrop{position:absolute;right:0;top:calc(100% + 4px);background:#fff;border:1px solid var(--div);border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.1);z-index:20;min-width:160px;overflow:hidden}
.vdrop-item{display:flex;align-items:center;justify-content:space-between;width:100%;padding:9px 14px;background:none;border:none;border-bottom:1px solid #f9fafb;font-family:Inter;font-size:13px;color:#111;cursor:pointer;gap:12px;text-align:left}
.vdrop-item:hover{background:#f9fafb}.vdrop-item:last-child{border-bottom:none}

.hdetail{padding:0 0 14px 16px;animation:fadeSlide .15s ease}
@keyframes fadeSlide{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:translateY(0)}}
.hdetail-row{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px}
.hd-stat{background:#f9fafb;border-radius:6px;padding:10px 12px}
.hd-stat-l{font-size:10px;color:var(--t2);font-weight:500;letter-spacing:.3px;text-transform:uppercase;margin-bottom:3px}
.hd-stat-v{font-size:15px;font-weight:600;letter-spacing:-.3px}
.hd-log-title{font-size:10px;font-weight:500;color:var(--t2);letter-spacing:.5px;text-transform:uppercase;margin-bottom:7px}
.var-grid{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}
.var-card{border:1px solid var(--div);border-radius:6px;padding:8px 12px;cursor:pointer;transition:all .1s;background:#fff;font-family:var(--font);text-align:left}
.var-card:hover{border-color:#d1d5db}.var-card.done-v{opacity:.5;cursor:default}
.var-lbl{font-size:12px;font-weight:500;color:#111;margin-bottom:2px}
.var-pts{font-size:11px;font-weight:600}
.log-list{display:flex;flex-direction:column;gap:4px}
.log-item{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--t2)}
.log-dot{width:5px;height:5px;border-radius:50%;flex-shrink:0}
.log-date{color:var(--t3);font-size:11px;min-width:60px}
.log-label{color:var(--text);font-weight:500}
.log-pts{margin-left:auto;font-weight:600;font-size:11px}

.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:2px}
.cal-dow{font-size:10px;font-weight:500;color:var(--t2);text-align:center;padding:4px 0;letter-spacing:.4px}
.cal-cells{margin-top:4px;gap:3px}
.cal-day{position:relative;border-radius:8px;padding:6px 4px 8px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;border:1.5px solid transparent;min-height:54px;transition:all .1s;background:#fff;-webkit-tap-highlight-color:transparent}
.cal-day:hover{background:#f9fafb;border-color:var(--div)}
.cal-day.tod{background:#111;border-color:#111}.cal-day.tod .cal-dn{color:#fff}
.cal-day.past{opacity:.6}.cal-day.sel{border-color:#111;background:#f9fafb}.cal-day.sel.tod{background:#111}
.cal-dn{font-size:12px;font-weight:500;color:#111}
.cal-done-ring{position:absolute;top:5px;right:5px;width:5px;height:5px;border-radius:50%;background:var(--green)}
.cal-dots{display:flex;gap:2px;flex-wrap:wrap;justify-content:center;min-height:10px}
.panel-sec-lbl{font-size:10px;font-weight:500;color:var(--t2);letter-spacing:.5px;text-transform:uppercase;margin-bottom:7px}
.plan-item{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--div);border-radius:7px;margin-bottom:5px;transition:opacity .15s}
.plan-item.plan-done{opacity:.5}
.plan-dot{width:6px;height:6px;border-radius:50%;flex-shrink:0}
.add-btn{display:flex;align-items:center;gap:5px;font-size:13px;font-weight:500;color:var(--green);cursor:pointer;padding:8px 0 4px;background:none;border:none;font-family:var(--font);transition:opacity .1s}
.add-btn:hover{opacity:.7}
@media(max-width:600px){
  .cal-detail{display:none}
  .cal-grid-wrap{grid-column:1/-1}
}

.edit-page{display:grid;grid-template-columns:1fr 300px;gap:44px;align-items:start}
@media(max-width:640px){.edit-page{grid-template-columns:1fr}}
.pie-wrap{position:sticky;top:68px}
.pie-title{font-size:10px;font-weight:500;color:var(--t2);letter-spacing:.5px;text-transform:uppercase;margin-bottom:10px}
.edit-list-title{font-size:10px;font-weight:500;color:var(--t2);letter-spacing:.5px;text-transform:uppercase;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between}
.alloc-status{font-size:12px;padding:7px 10px;border-radius:6px;margin-bottom:14px}
.alloc-status.g{background:#f0fdf4;color:#15803d}.alloc-status.y{background:#fefce8;color:#92400e}.alloc-status.r{background:#fef2f2;color:#b91c1c}
.erow{padding:12px 0;border-bottom:1px solid var(--div);display:flex;align-items:flex-start;gap:10px}.erow:last-of-type{border-bottom:none}
.erow-drag{color:var(--t3);cursor:grab;font-size:14px;flex-shrink:0;user-select:none;padding-top:2px}.erow-drag:active{cursor:grabbing}
.erow-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;margin-top:3px}
.erow-body{flex:1;min-width:0}
.erow-top{display:flex;align-items:center;gap:8px;margin-bottom:8px}
.ein{background:none;border:none;font-family:var(--font);font-size:13px;font-weight:500;color:var(--text);outline:none;padding:0;width:100%;border-bottom:1px solid transparent;transition:border-color .1s}
.ein:focus{border-bottom-color:var(--t3)}
.wt-in{background:none;border:none;font-family:var(--font);font-size:13px;font-weight:600;color:var(--text);text-align:right;width:40px;outline:none;padding:0;-moz-appearance:textfield}
.wt-in::-webkit-inner-spin-button,.wt-in::-webkit-outer-spin-button{-webkit-appearance:none}
.erow-sec{display:flex;gap:3px;margin-bottom:6px}
.sec-em-btn{background:none;border:none;cursor:pointer;font-size:13px;padding:1px 2px;border-radius:3px;transition:opacity .1s}

.lbrow{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--div)}.lbrow:last-child{border-bottom:none}
.lbrk{font-size:13px;color:var(--t3);font-weight:600;width:20px;text-align:center;flex-shrink:0}
.lbnm{font-size:14px;font-weight:500;letter-spacing:-.2px}
.lbmt{font-size:11px;color:var(--t2);display:flex;align-items:center;gap:4px;margin-top:1px}
.lbbar{flex:2;height:3px;background:var(--div);border-radius:2px;overflow:hidden}
.lbbf{height:100%;border-radius:2px;transition:width .4s}
.lbpts{font-size:12px;font-weight:600;color:var(--t2);min-width:44px;text-align:right}

.mgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:20px}
@media(max-width:420px){.mgrid{grid-template-columns:1fr 1fr}}
.mcard{border:1px solid var(--div);border-radius:8px;padding:14px;text-align:center;opacity:.3}
.mcard.on{opacity:1;border-color:#d1fae5;background:#f0fdf4}
.mem{font-size:22px;margin-bottom:4px}.mnm{font-size:12px;font-weight:600;margin-bottom:2px}
.mpt{font-size:11px;color:var(--t2)}.mck{font-size:10px;color:var(--green);font-weight:600;margin-top:4px;text-transform:uppercase;letter-spacing:.3px}
.strk{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px}
.sbadge{font-size:11px;font-weight:500;padding:2px 8px;border-radius:20px;border:1px solid var(--div);color:var(--t2)}
.sbadge.on{border-color:#fde68a;background:#fefce8;color:#92400e}

.ov{position:fixed;inset:0;background:rgba(0,0,0,.25);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;z-index:100;padding:20px}
.modal{background:#fff;border-radius:12px;padding:22px;width:100%;max-width:400px;box-shadow:0 12px 40px rgba(0,0,0,.1);max-height:90vh;overflow-y:auto}
.modal-t{font-size:16px;font-weight:600;letter-spacing:-.3px;margin-bottom:16px}
.mf{margin-bottom:12px}
.mflbl{font-size:10px;font-weight:500;color:var(--t2);margin-bottom:3px;display:block;letter-spacing:.4px;text-transform:uppercase}
.mfin{width:100%;background:var(--div);border:none;color:var(--text);font-family:var(--font);font-size:14px;padding:8px 10px;border-radius:5px;outline:none}
.mfin:focus{background:#eaeaea}
.mfrow{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.mfsec{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
.mfsopt{display:flex;flex-direction:column;align-items:center;gap:3px;background:var(--div);border:1.5px solid transparent;border-radius:6px;padding:7px 4px;cursor:pointer;font-family:var(--font);font-size:10px;font-weight:600;color:var(--t2);transition:all .1s}
.mfsopt:hover{color:var(--text)}.mfsopt.on{color:#fff;border-color:transparent}
.mfsopt-em{font-size:15px}
.mffoot{display:flex;gap:6px;margin-top:14px;justify-content:flex-end}

.toast{position:fixed;bottom:max(22px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);background:var(--text);color:#fff;font-family:var(--font);font-size:13px;font-weight:500;padding:9px 16px;border-radius:20px;z-index:200;animation:tin .2s cubic-bezier(.34,1.56,.64,1);box-shadow:0 4px 14px rgba(0,0,0,.13);white-space:nowrap}
@keyframes tin{from{opacity:0;transform:translateX(-50%) translateY(6px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}
.empty{text-align:center;padding:40px 0;color:var(--t2);font-size:13px}
`;

/* ══════════════ MAIN APP ══════════════ */
export default function App() {
  const [habits, setHabits]         = usePersistedState("hf_habits", INIT_HABITS);
  const [schedule, setSchedule]     = usePersistedState("hf_schedule", makeInitSchedule);
  const [completed, setCompleted]   = usePersistedState("hf_completed", {});
  const [portHist, setPortHist]     = usePersistedState("hf_portHist", [820,835,828,850,862,875,880,890,910,920,935,947]);
  const [tab, setTab]               = useState("home");
  const [filter, setFilter]         = useState("all");
  const [modal, setModal]           = useState(false);
  const [editId, setEditId]         = useState(null);
  const [form, setForm]             = useState({name:"",ticker:"",points:10,weight:10,sector:"physical"});
  const [toast, setToast]           = useState(null);
  const [tp, setTp]                 = useState("1W");
  const [expanded, setExpanded]     = useState(null);
  const dragSrc = useRef(null);

  useDailyReset(habits, setHabits);

  const fire = useCallback(m=>{setToast(m);setTimeout(()=>setToast(null),2100);},[]);

  /* Derived */
  const tw=habits.reduce((s,h)=>s+h.weight,0);
  const todayComp=completed[TODAY_KEY]||[];
  const todayPts=todayComp.reduce((s,c)=>s+c.pts,0);
  const allPts=habits.reduce((s,h)=>s+h.pts,0);
  const doneN=habits.filter(h=>h.done).length;
  const idx=habits.reduce((s,h)=>s+h.price*(h.weight/100),0);
  const prev=portHist[portHist.length-2]||portHist[0];
  const chg=idx-prev,chgPct=(chg/prev)*100;
  const bestStreak=Math.max(0,...habits.map(h=>h.streak));
  const earned=MILESTONES.filter(m=>allPts>=m.pts);
  const sc=Object.fromEntries(SECTORS.map(s=>[s.id,habits.filter(h=>(h.sector||"custom")===s.id).length]));
  const vis=filter==="all"?habits:habits.filter(h=>(h.sector||"custom")===filter);
  const grouped=SECTORS.map(s=>({s,items:vis.filter(h=>(h.sector||"custom")===s.id)})).filter(g=>g.items.length>0);
  const lb=[...habits].sort((a,b)=>b.pts-a.pts);
  const maxPts=lb[0]?.pts||1;
  const wtColor=tw===100?"var(--green)":tw<100?"#d97706":"var(--red)";
  const todaySchedule=schedule[TODAY_KEY]||[];

  const complete=(id,variant)=>{
    const pts=variant?variant.points:(habits.find(h=>h.id===id)?.points||0);
    const logEntry={date:new Date().toLocaleDateString("en-US",{month:"short",day:"numeric"}),label:variant?variant.label:"Completed",points:pts};
    setHabits(p=>p.map(h=>{
      if(h.id!==id||h.done)return h;
      const np=+(h.price*(1+pts/500+Math.random()*.01)).toFixed(2);
      return{...h,done:true,doneVariant:variant||null,streak:h.streak+1,pts:h.pts+pts,price:np,hist:[...h.hist.slice(-11),np],log:[logEntry,...(h.log||[])].slice(0,20)};
    }));
    setCompleted(p=>({...p,[TODAY_KEY]:[...(p[TODAY_KEY]||[]),{habitId:id,variantId:variant?.id||null,pts}]}));
    const h=habits.find(h=>h.id===id);
    fire(`${h?.name} · +${pts} pts`);
    setPortHist(p=>{const l=p[p.length-1];return[...p.slice(-11),+(l+pts*.8+Math.random()*2).toFixed(2)];});
  };

  const saveModal=()=>{
    if(!form.name.trim())return;
    if(editId!=null){setHabits(p=>p.map(h=>h.id===editId?{...h,...form,points:+form.points,weight:+form.weight,ticker:form.ticker||gt(form.name)}:h));fire("Saved");}
    else{setHabits(p=>[...p,{id:Date.now(),name:form.name,ticker:form.ticker||gt(form.name),points:+form.points,weight:+form.weight,sector:form.sector,price:50,done:false,doneVariant:null,streak:0,pts:0,hist:Array.from({length:12},(_,i)=>50+i*.4+(Math.random()-.5)*2),variants:[],log:[]}]);fire("Habit added");}
    setForm({name:"",ticker:"",points:10,weight:10,sector:"physical"});setEditId(null);setModal(false);
  };

  const del=id=>{setHabits(p=>p.filter(h=>h.id!==id));fire("Removed");};
  const openEdit=(h,e)=>{if(e)e.stopPropagation();setForm({name:h.name,ticker:h.ticker,points:h.points,weight:h.weight,sector:h.sector||"physical"});setEditId(h.id);setModal(true);};
  const reset=()=>{setHabits(p=>p.map(h=>({...h,done:false,doneVariant:null})));fire("New day");};
  const updW=useCallback((id,v)=>setHabits(p=>p.map(h=>h.id===id?{...h,weight:Math.max(2,Math.min(98,v))}:h)),[]);
  const updH=(id,f,v)=>setHabits(p=>p.map(h=>h.id===id?{...h,[f]:v}:h));
  const move=(from,to)=>setHabits(p=>{const a=[...p];const[x]=a.splice(from,1);a.splice(to,0,x);return a;});
  const addNew=()=>{setHabits(p=>[...p,{id:Date.now(),name:"New Habit",ticker:"NEW",points:10,weight:5,sector:"custom",price:50,done:false,doneVariant:null,streak:0,pts:0,hist:Array.from({length:12},(_,i)=>50+i*.4+(Math.random()-.5)*2),variants:[],log:[]}]);fire("Habit added");};
  const onSchedule=(dk,entries)=>setSchedule(p=>({...p,[dk]:entries}));

  return(
    <>
      <style>{CSS}</style>
      <nav className="nav">
        <div className="logo">Habit<b>Folio</b></div>
        <div className="tabs">
          {["home","calendar","edit","leaderboard","milestones"].map(t=>(
            <button key={t} className={`tab ${tab===t?"on":""}`} onClick={()=>setTab(t)}>{t[0].toUpperCase()+t.slice(1)}</button>
          ))}
        </div>
        <div className="nav-r">
          <button className="btn btn-g" onClick={reset} style={{fontSize:12,padding:"5px 10px"}}>Reset</button>
          <button className="btn btn-p" style={{fontSize:12,padding:"5px 10px"}} onClick={()=>{setEditId(null);setForm({name:"",ticker:"",points:10,weight:10,sector:"physical"});setModal(true);}}>+ Add</button>
        </div>
      </nav>

      <div className="app">
        {tab==="home"&&<>
          <div>
            <div style={{fontSize:11,color:"var(--t2)",marginBottom:5,fontWeight:500,letterSpacing:.5,textTransform:"uppercase"}}>Portfolio Index</div>
            <div className="hero-val">{idx.toFixed(2)}</div>
            <div className="hero-chg"><span className={chg>=0?"up":"dn"}>{chg>=0?"↑":"↓"} {Math.abs(chg).toFixed(2)} ({Math.abs(chgPct).toFixed(2)}%)</span><span>today</span></div>
            <BigSpark data={portHist}/>
            <div className="tpills">{["1D","1W","1M","3M","YTD"].map(p=>(<button key={p} className={`tpill ${tp===p?"on":""}`} onClick={()=>setTp(p)}>{p}</button>))}</div>
          </div>
          <div className="srow">
            <div className="sc"><div className="sc-l">Today</div><div className="sc-v g">+{todayPts}</div><div className="sc-s">{doneN}/{habits.length}</div></div>
            <div className="sc"><div className="sc-l">All-time</div><div className="sc-v">{allPts}</div><div className="sc-s">{earned.length} milestones</div></div>
            <div className="sc"><div className="sc-l">Streak</div><div className="sc-v a">🔥{bestStreak}</div><div className="sc-s">days</div></div>
            <div className="sc"><div className="sc-l">Allocated</div><div className="sc-v" style={{color:wtColor,fontSize:16}}>{tw}%</div><div className="sc-s">{tw===100?"full":tw<100?`${100-tw}% free`:`+${tw-100}%`}</div></div>
          </div>
          <div style={{fontSize:11,fontWeight:500,color:"var(--t2)",letterSpacing:.5,textTransform:"uppercase",marginBottom:10}}>This Week</div>
          <WeekStrip habits={habits} schedule={schedule} completed={completed}/>
          {todaySchedule.length>0&&(<div style={{marginBottom:24}}><div style={{fontSize:11,fontWeight:500,color:"var(--t2)",letterSpacing:.5,textTransform:"uppercase",marginBottom:10}}>Today's Plan</div><div style={{display:"flex",flexDirection:"column",gap:6}}>{todaySchedule.map((e,i)=>{const h=habits.find(h=>h.id===e.habitId),v=h?.variants?.find(v=>v.id===e.variantId),sec=h?SM[h.sector||"custom"]:null,done=todayComp.some(c=>c.habitId===e.habitId);return h?(<div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 12px",border:`1px solid ${done?sec.color+"33":"var(--div)"}`,borderRadius:8,background:done?sec.color+"06":"#fff",transition:"all .2s"}}><div style={{width:6,height:6,borderRadius:"50%",background:done?sec.color:"var(--t3)",flexShrink:0}}/><div style={{flex:1}}><div style={{fontSize:13,fontWeight:500,color:done?"var(--t2)":"#111"}}>{h.name}</div>{v&&<div style={{fontSize:11,color:done?"var(--t3)":sec.color}}>{v.label}</div>}</div>{done?<span style={{fontSize:11,color:sec.color,fontWeight:500}}>✓ done</span>:<button className="cbtn" onClick={()=>complete(h.id,v||null)}>{v?v.label:"Done"}</button>}</div>):null;})}</div></div>)}
          <div className="frow">
            <button className={`fpill ${filter==="all"?"on":""}`} onClick={()=>setFilter("all")}>All ({habits.length})</button>
            {SECTORS.filter(s=>sc[s.id]>0).map(s=>(<button key={s.id} className={`fpill ${filter===s.id?"on":""}`} style={filter===s.id?{borderColor:s.color,color:s.color}:{}} onClick={()=>setFilter(p=>p===s.id?"all":s.id)}>{s.emoji} {s.label}</button>))}
          </div>
          {vis.length===0?<div className="empty">No habits yet</div>:grouped.map(({s,items})=>(
            <div key={s.id}>
              <div className="sec-lbl" style={{color:s.color}}>{s.emoji} {s.label} · {items.filter(h=>h.done).length}/{items.length}</div>
              {items.map(h=>{
                const c=(h.hist[h.hist.length-1]||0)-(h.hist[h.hist.length-2]||0),cp=((c/(h.hist[h.hist.length-2]||1))*100).toFixed(1),up=c>=0,sec=SM[h.sector||"custom"],isExp=expanded===h.id;
                return(<div key={h.id} className="hcard">
                  <div className={`hrow ${h.done?"done":""}`} onClick={()=>setExpanded(isExp?null:h.id)}>
                    <span className="sdot" style={{background:sec.color}}/>
                    <div className="hrow-main">
                      <div className="hrow-name">{h.name}{h.variants?.length>0&&<span style={{fontSize:10,color:"var(--t3)",marginLeft:5}}>{h.variants.length} variants</span>}</div>
                      <div className="hrow-sub"><span>${h.ticker}</span><span>·</span><span>{h.weight}%</span><span>·</span>{h.doneVariant?<span style={{color:sec.color,fontWeight:500}}>{h.doneVariant.label}</span>:<span>{h.points}pts</span>}{h.streak>0&&<><span>·</span><span>🔥{h.streak}</span></>}</div>
                    </div>
                    <Spark data={h.hist}/>
                    <div className="hrow-price"><div className="hrow-pv">{h.price.toFixed(2)}</div><div className={`hrow-pc ${up?"up":"dn"}`}>{up?"↑":"↓"}{Math.abs(cp)}%</div></div>
                    <div onClick={e=>e.stopPropagation()}><VariantPicker habit={h} onComplete={complete}/></div>
                    <div className="acts" onClick={e=>e.stopPropagation()}><button className="btn-ic" onClick={e=>openEdit(h,e)}>Edit</button><button className="btn-d" onClick={()=>del(h.id)}>✕</button></div>
                  </div>
                  {isExp&&(<div className="hdetail">
                    <div className="hdetail-row">
                      <div className="hd-stat"><div className="hd-stat-l">All-time pts</div><div className="hd-stat-v" style={{color:sec.color}}>{h.pts}</div></div>
                      <div className="hd-stat"><div className="hd-stat-l">Streak</div><div className="hd-stat-v">🔥 {h.streak}d</div></div>
                      <div className="hd-stat"><div className="hd-stat-l">Price</div><div className="hd-stat-v" style={{color:up?"var(--green)":"var(--red)"}}>{h.price.toFixed(2)}</div></div>
                    </div>
                    {h.variants?.length>0&&(<div><div className="hd-log-title">Log today</div><div className="var-grid">{h.variants.map(v=>(<button key={v.id} className={`var-card ${h.done&&h.doneVariant?.id===v.id?"sel":""} ${h.done?"done-v":""}`} style={{color:sec.color,borderColor:h.done&&h.doneVariant?.id===v.id?sec.color:"var(--div)"}} disabled={h.done} onClick={()=>complete(h.id,v)}><div className="var-lbl">{v.label}</div><div className="var-pts" style={{color:sec.color}}>+{v.points} pts</div></button>))}</div></div>)}
                    {h.log?.length>0&&(<div><div className="hd-log-title">History</div><div className="log-list">{h.log.slice(0,6).map((l,i)=>(<div key={i} className="log-item"><div className="log-dot" style={{background:sec.color}}/><span className="log-date">{l.date}</span><span className="log-label">{l.label}</span><span className="log-pts" style={{color:sec.color}}>+{l.points}</span></div>))}</div></div>)}
                  </div>)}
                </div>);
              })}
            </div>
          ))}
        </>}

        {tab==="calendar"&&<CalendarView habits={habits} schedule={schedule} onSchedule={onSchedule} completed={completed}/>}

        {tab==="edit"&&(<div className="edit-page">
          <div>
            <div className="edit-list-title"><span>Habits</span><button className="add-btn" onClick={addNew}>+ Add</button></div>
            <div className={`alloc-status ${tw===100?"g":tw<100?"y":"r"}`}>{tw===100?"✓ Fully allocated":tw<100?`${100-tw}% unallocated`:`${tw-100}% over budget`}</div>
            {habits.map((h,i)=>{const sec=SM[h.sector||"custom"];return(
              <div key={h.id} className="erow" draggable onDragStart={()=>{dragSrc.current=i;}} onDragOver={e=>e.preventDefault()} onDrop={()=>{if(dragSrc.current!=null&&dragSrc.current!==i){move(dragSrc.current,i);dragSrc.current=null;}}}>
                <span className="erow-drag">⠿</span><div className="erow-dot" style={{background:sec.color}}/>
                <div className="erow-body">
                  <div className="erow-top"><input className="ein" value={h.name} onChange={e=>updH(h.id,"name",e.target.value)} style={{flex:1}}/><input className="wt-in" type="number" min={2} max={98} value={h.weight} onChange={e=>updW(h.id,+e.target.value)} style={{color:sec.color}}/><span style={{fontSize:11,color:"var(--t2)"}}>%</span></div>
                  <div className="erow-sec">{SECTORS.map(s=>(<button key={s.id} className="sec-em-btn" style={{opacity:(h.sector||"custom")===s.id?1:.25}} onClick={()=>updH(h.id,"sector",s.id)} title={s.label}>{s.emoji}</button>))}<span style={{marginLeft:6,fontSize:11,color:"var(--t2)"}}>pts:</span><input type="number" min={1} max={200} value={h.points} onChange={e=>updH(h.id,"points",+e.target.value)} style={{width:40,background:"none",border:"none",fontFamily:"Inter",fontSize:11,fontWeight:600,color:sec.color,outline:"none",padding:"0 2px"}}/></div>
                  <VariantEditor habit={h} onChange={updH}/>
                </div>
                <button className="btn-d" onClick={()=>del(h.id)}>✕</button>
              </div>
            );})}
          </div>
          <div className="pie-wrap"><div className="pie-title">Drag to resize</div><DraggablePie habits={habits} onWeightChange={updW}/></div>
        </div>)}

        {tab==="leaderboard"&&<>
          <div style={{marginBottom:18}}><div style={{fontSize:20,fontWeight:500,letterSpacing:-.5,marginBottom:2}}>Top Performers</div><div style={{fontSize:13,color:"var(--t2)"}}>All-time points</div></div>
          {lb.map((h,i)=>{const s=SM[h.sector||"custom"];return(<div className="lbrow" key={h.id}><div className="lbrk">{i===0?"🥇":i===1?"🥈":i===2?"🥉":i+1}</div><div style={{flex:1,minWidth:0}}><div className="lbnm">{h.name}</div><div className="lbmt"><span className="sdot" style={{background:s.color}}/>{s.label} · 🔥{h.streak}</div></div><div className="lbbar"><div className="lbbf" style={{width:`${(h.pts/maxPts)*100}%`,background:s.color}}/></div><div className="lbpts">{h.pts}pts</div></div>);})}
        </>}

        {tab==="milestones"&&<>
          <div style={{marginBottom:18}}><div style={{fontSize:20,fontWeight:500,letterSpacing:-.5,marginBottom:2}}>Milestones</div><div style={{fontSize:13,color:"var(--t2)"}}>{allPts} pts · {earned.length}/{MILESTONES.length} unlocked</div></div>
          <div className="mgrid">{MILESTONES.map(m=>{const on=allPts>=m.pts;return(<div key={m.pts} className={`mcard ${on?"on":""}`}><div className="mem">{m.emoji}</div><div className="mnm">{m.label}</div><div className="mpt">{m.pts} pts</div>{on&&<div className="mck">Unlocked</div>}</div>);})}</div>
          {habits.map(h=>{const s=SM[h.sector||"custom"];return(<div key={h.id} style={{paddingBottom:12,marginBottom:12,borderBottom:"1px solid var(--div)"}}><div style={{fontSize:13,fontWeight:500,marginBottom:5,display:"flex",alignItems:"center",gap:6}}><span className="sdot" style={{background:s.color}}/>{h.name}<span style={{fontSize:11,color:"var(--t2)",fontWeight:400}}>· {h.pts}pts · {h.streak}d</span></div><div className="strk">{[7,14,30,60,100].map(n=>(<span key={n} className={`sbadge ${h.streak>=n?"on":""}`}>🔥{n}d</span>))}</div></div>);})}
        </>}
      </div>

      {modal&&(<div className="ov" onClick={e=>e.target===e.currentTarget&&setModal(false)}><div className="modal"><div className="modal-t">{editId!=null?"Edit habit":"New habit"}</div><div className="mfrow"><div className="mf"><label className="mflbl">Name</label><input className="mfin" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value,ticker:f.ticker||gt(e.target.value)}))} placeholder="Morning Run"/></div><div className="mf"><label className="mflbl">Ticker</label><input className="mfin" value={form.ticker} onChange={e=>setForm(f=>({...f,ticker:e.target.value.toUpperCase().slice(0,5)}))} placeholder="RUN" maxLength={5}/></div></div><div className="mf"><label className="mflbl">Sector</label><div className="mfsec">{SECTORS.map(s=>(<button key={s.id} className={`mfsopt ${form.sector===s.id?"on":""}`} style={form.sector===s.id?{background:s.color}:{}} onClick={()=>setForm(f=>({...f,sector:s.id}))}><span className="mfsopt-em">{s.emoji}</span>{s.label}</button>))}</div></div><div className="mfrow"><div className="mf"><label className="mflbl">Base points</label><input className="mfin" type="number" min={1} max={200} value={form.points} onChange={e=>setForm(f=>({...f,points:e.target.value}))}/></div><div className="mf"><label className="mflbl">Weight %</label><input className="mfin" type="number" min={1} max={100} value={form.weight} onChange={e=>setForm(f=>({...f,weight:e.target.value}))}/></div></div><div className="mffoot"><button className="btn btn-g" onClick={()=>setModal(false)}>Cancel</button><button className="btn btn-p" onClick={saveModal}>{editId!=null?"Save":"Add"}</button></div></div></div>)}
      {toast&&<div className="toast">{toast}</div>}
    </>
  );
}
