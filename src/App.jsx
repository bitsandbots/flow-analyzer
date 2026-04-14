import { useState, useRef, useEffect, useCallback, useMemo } from "react";

const COLORS = {
  infra:{fill:"#dbeafe",stroke:"#3b82f6",text:"#1e3a5f"},
  shared:{fill:"#ede9fe",stroke:"#7c3aed",text:"#3b1f6e"},
  engine:{fill:"#fef3c7",stroke:"#d97706",text:"#713f12"},
  tenant:{fill:"#d1fae5",stroke:"#059669",text:"#064e3b"},
  neutral:{fill:"#f1f5f9",stroke:"#64748b",text:"#1e293b"},
  api:{fill:"#e0f2fe",stroke:"#0284c7",text:"#0c4a6e"},
  data:{fill:"#fce7f3",stroke:"#db2777",text:"#831843"},
  auth:{fill:"#fef9c3",stroke:"#ca8a04",text:"#713f12"},
  ui:{fill:"#f0fdf4",stroke:"#16a34a",text:"#14532d"},
  logic:{fill:"#fff7ed",stroke:"#ea580c",text:"#7c2d12"},
  external:{fill:"#f5f3ff",stroke:"#7c3aed",text:"#4c1d95"},
  io:{fill:"#ecfeff",stroke:"#0891b2",text:"#164e63"},
  config:{fill:"#faf5ff",stroke:"#a855f7",text:"#581c87"},
  test:{fill:"#f0fdf4",stroke:"#22c55e",text:"#166534"},
};

// ═══ STATIC CODE ANALYSIS ENGINE ═══

const LANG_DETECT={py:"python",pyw:"python",js:"javascript",jsx:"javascript",mjs:"javascript",cjs:"javascript",ts:"typescript",tsx:"typescript",php:"php",rb:"ruby",go:"go",rs:"rust",java:"java",kt:"kotlin",c:"c",cpp:"cpp",h:"c",hpp:"cpp",cs:"csharp",swift:"swift",lua:"lua",sh:"shell",bash:"shell",sql:"sql",html:"html",css:"css",scss:"css",json:"config",yaml:"config",yml:"config",toml:"config",ini:"config",cfg:"config",env:"config",md:"docs",txt:"docs",rst:"docs",vue:"javascript",svelte:"javascript"};

const EXTRACTORS={
  python:{
    functions:/^(?:async\s+)?def\s+(\w+)\s*\(/gm,
    classes:/^class\s+(\w+)[\s(:]/gm,
    imports:/^(?:from\s+([\w.]+)\s+)?import\s+([\w., ]+)/gm,
    decorators:/@(\w+(?:\.\w+)*)\s*(?:\(|$)/gm,
    routes:/@(?:app|router|bp|blueprint)\s*\.\s*(get|post|put|delete|patch|route)\s*\(\s*['"](.*?)['"]/gm,
    dbCalls:/\b(?:session|db|cursor|conn(?:ection)?|query|execute|commit|rollback|fetchall|fetchone|\.filter|\.all|\.first|\.get)\s*\(/gm,
    conditionals:/^\s*(?:if|elif|else)\s+/gm,
    errorHandling:/^\s*(?:try|except|raise|finally)\s*/gm,
    dataIO:/\b(?:open|read|write|json\.(?:load|dump)|request(?:s)?\.(?:get|post|put)|send|recv|emit)\s*\(/gm,
  },
  javascript:{
    functions:/(?:(?:async\s+)?function\s+(\w+)|(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?\(?)/gm,
    classes:/class\s+(\w+)/gm,
    imports:/(?:import\s+.*?from\s+['"](.+?)['"]|require\s*\(\s*['"](.+?)['"]\s*\))/gm,
    routes:/\b(?:app|router)\s*\.\s*(get|post|put|delete|patch|use)\s*\(\s*['"](.*?)['"]/gm,
    exports:/(?:module\.exports|export\s+(?:default\s+)?(?:function|class|const|let|var)\s+(\w+))/gm,
    dbCalls:/\b(?:\.query|\.find|\.findOne|\.create|\.update|\.delete|\.save|\.exec|prisma\.|mongoose\.|knex|sequelize)\s*[.(]/gm,
    conditionals:/^\s*(?:if|else\s+if|else|switch)\s*[\s(]/gm,
    errorHandling:/^\s*(?:try|catch|throw|finally)\s*[{(]/gm,
    dataIO:/\b(?:fetch|axios|XMLHttpRequest|fs\.|readFile|writeFile|createReadStream|res\.(?:send|json|render)|req\.(?:body|params|query))\s*[.(]/gm,
    components:/(?:function|const)\s+([A-Z]\w+)\s*(?:=\s*(?:\(|React)|[\s(].*?(?:=>|{))/gm,
  },
  php:{
    functions:/function\s+(\w+)\s*\(/gm,
    classes:/class\s+(\w+)/gm,
    imports:/(?:use\s+([\w\\]+)|require(?:_once)?\s+['"](.+?)['"]|include(?:_once)?\s+['"](.+?)['"])/gm,
    routes:/(?:Route|->)\s*(?:::)?\s*(get|post|put|delete|patch|match)\s*\(\s*['"](.*?)['"]/gm,
    dbCalls:/\b(?:mysqli_|\$(?:pdo|db|conn|stmt)|->(?:query|prepare|execute|fetch)|PDO|DB::)/gm,
    conditionals:/^\s*(?:if|elseif|else|switch)\s*[\s(]/gm,
    dataIO:/\b(?:file_get_contents|fopen|fwrite|fread|curl_|json_(?:encode|decode)|echo|print_r)\s*\(/gm,
  },
  go:{
    functions:/^func\s+(?:\(\w+\s+\*?\w+\)\s+)?(\w+)\s*\(/gm,
    classes:/^type\s+(\w+)\s+struct/gm,
    imports:/import\s+(?:\(\s*([\s\S]*?)\s*\)|"(.+?)")/gm,
    routes:/\b(?:Handle(?:Func)?|Get|Post|Put|Delete|Route)\s*\(\s*"(.+?)"/gm,
    dbCalls:/\b(?:db\.|sql\.|\.Query|\.Exec|\.Scan|\.Prepare|gorm\.)\s*/gm,
    conditionals:/^\s*(?:if|else\s+if|else|switch)\s+/gm,
    errorHandling:/\berr\s*[!=]/gm,
  },
  ruby:{
    functions:/^\s*def\s+(\w+[\w?!]*)/gm,
    classes:/^class\s+(\w+)/gm,
    imports:/^(?:require|require_relative|include|extend)\s+['"]?(\w[\w/.]*)/gm,
    routes:/\b(?:get|post|put|patch|delete|resources?|root)\s+['":](\w[\w/]*)/gm,
    dbCalls:/\b(?:\.where|\.find|\.create|\.save|\.update|\.destroy|ActiveRecord|\.execute)/gm,
  },
  rust:{
    functions:/^\s*(?:pub\s+)?(?:async\s+)?fn\s+(\w+)/gm,
    classes:/^\s*(?:pub\s+)?(?:struct|enum|trait)\s+(\w+)/gm,
    imports:/^use\s+([\w:]+)/gm,
  },
  java:{
    functions:/(?:public|private|protected)\s+(?:static\s+)?(?:\w+\s+)+(\w+)\s*\(/gm,
    classes:/(?:public\s+)?(?:abstract\s+)?class\s+(\w+)/gm,
    imports:/^import\s+([\w.]+)/gm,
    routes:/@(?:Get|Post|Put|Delete|Patch|RequestMapping)\s*\(\s*(?:value\s*=\s*)?['"](.*?)['"]/gm,
    dbCalls:/\b(?:EntityManager|Repository|JdbcTemplate|\.save|\.findBy|\.query|@Query)\s*/gm,
  },
};
EXTRACTORS.typescript=EXTRACTORS.javascript;
EXTRACTORS.kotlin=EXTRACTORS.java;
EXTRACTORS.csharp=EXTRACTORS.java;

function detectLang(fn){return LANG_DETECT[fn.split(".").pop().toLowerCase()]||"unknown";}

function extractFeatures(content,lang){
  const ext=EXTRACTORS[lang]||{};
  const f={functions:[],classes:[],imports:[],routes:[],decorators:[],exports:[],components:[],hasConds:false,hasDB:false,hasIO:false,hasErrors:false,lineCount:content.split("\n").length};
  for(const[key,regex]of Object.entries(ext)){
    if(!regex)continue;const r=new RegExp(regex.source,regex.flags);let m;
    while((m=r.exec(content))!==null){
      const v=m[1]||m[2]||m[3]||"";
      if(key==="functions"&&v)f.functions.push(v);
      else if(key==="classes"&&v)f.classes.push(v);
      else if(key==="imports")f.imports.push(v);
      else if(key==="routes")f.routes.push({method:m[1],path:m[2]||v});
      else if(key==="decorators")f.decorators.push(v);
      else if(key==="exports"&&v)f.exports.push(v);
      else if(key==="components"&&v)f.components.push(v);
      else if(key==="conditionals")f.hasConds=true;
      else if(key==="dbCalls")f.hasDB=true;
      else if(key==="dataIO")f.hasIO=true;
      else if(key==="errorHandling")f.hasErrors=true;
    }
  }
  return f;
}

function classifyFile(path,features){
  const l=path.toLowerCase(),n=l.split("/").pop();
  if(n.match(/^(main|app|index|server|manage|wsgi|asgi)\./))return"entry";
  if(l.match(/route|controller|handler|endpoint/))return"routes";
  if(l.match(/model|schema|entity|migration/))return"models";
  if(l.match(/middleware|interceptor|guard|filter/))return"middleware";
  if(l.match(/config|setting|env|\.env/))return"config";
  if(l.match(/util|helper|lib|shared|common/))return"utils";
  if(l.match(/service|manager|provider|engine/))return"services";
  if(l.match(/test|spec|__test__|_test\./))return"tests";
  if(l.match(/template|component|page|layout|view/))return"ui";
  if(l.match(/auth|login|session|jwt|permission|rbac/))return"auth";
  if(l.match(/database|db|store|repository|dao/))return"database";
  if(l.match(/api|client|connector|adapter|integration/))return"api";
  if(l.match(/readme|doc|changelog|license/))return"docs";
  if(l.match(/\.css|\.scss|style/))return"styles";
  if(features.routes.length>0)return"routes";
  if(features.hasDB)return"database";
  if(features.classes.length>2)return"models";
  if(features.components?.length>0)return"ui";
  return"logic";
}

const ROLE_META={
  entry:{group:"infra",shape:"terminal",label:"Entry Points"},
  routes:{group:"api",shape:"process",label:"Routes / Controllers"},
  models:{group:"data",shape:"data",label:"Models / Schema"},
  middleware:{group:"shared",shape:"decision",label:"Middleware"},
  config:{group:"config",shape:"document",label:"Configuration"},
  utils:{group:"shared",shape:"subroutine",label:"Utilities"},
  services:{group:"engine",shape:"process",label:"Services"},
  tests:{group:"test",shape:"subroutine",label:"Tests"},
  ui:{group:"ui",shape:"process",label:"UI / Templates"},
  auth:{group:"auth",shape:"decision",label:"Authentication"},
  database:{group:"data",shape:"database",label:"Database"},
  api:{group:"api",shape:"subroutine",label:"API / Connectors"},
  docs:{group:"neutral",shape:"document",label:"Documentation"},
  styles:{group:"ui",shape:"document",label:"Styles"},
  logic:{group:"logic",shape:"process",label:"Business Logic"},
};

const FLOW_ORDER=["entry","config","auth","middleware","routes","services","logic","models","database","api","utils","ui"];

function buildFlowchart(files){
  const analyzed=files.map(f=>{const lang=detectLang(f.name);const features=extractFeatures(f.content,lang);return{...f,lang,features,role:classifyFile(f.path,features)};});
  const groups={};analyzed.forEach(f=>{if(!groups[f.role])groups[f.role]=[];groups[f.role].push(f);});
  const flowRoles=Object.keys(groups).filter(r=>!["docs","styles","tests"].includes(r)||Object.keys(groups).length<=3);
  const sorted=flowRoles.sort((a,b)=>{const ai=FLOW_ORDER.indexOf(a),bi=FLOW_ORDER.indexOf(b);return(ai===-1?99:ai)-(bi===-1?99:bi);});

  const t1Nodes=sorted.map(role=>{const meta=ROLE_META[role]||ROLE_META.logic;const fc=groups[role].length;const fnc=groups[role].reduce((s,f)=>s+f.features.functions.length,0);
    return{id:`t1-${role}`,label:meta.label,shape:meta.shape,group:meta.group,desc:`${fc} file${fc!==1?"s":""}, ${fnc} function${fnc!==1?"s":""}`};});

  const t1Conns=[];const cs=new Set();
  analyzed.forEach(f=>{f.features.imports.forEach(imp=>{if(!imp)return;
    const target=analyzed.find(o=>o.path!==f.path&&(o.path.includes(imp.replace(/\./g,"/"))||o.name.replace(/\.\w+$/,"")===(imp.split(/[./]/).pop()||"")));
    if(target&&f.role!==target.role){const k=`${f.role}->${target.role}`;if(!cs.has(k)){cs.add(k);t1Conns.push({from:`t1-${f.role}`,to:`t1-${target.role}`,label:""});}}});});
  if(t1Conns.length<2){for(let i=0;i<sorted.length-1;i++)t1Conns.push({from:`t1-${sorted[i]}`,to:`t1-${sorted[i+1]}`,label:""});}

  const children={};
  sorted.forEach(role=>{
    const rf=groups[role];if(!rf||rf.length===0)return;
    const t2N=rf.slice(0,8).map((f,i)=>{const meta=ROLE_META[role]||ROLE_META.logic;
      let shape="process";if(f.features.hasDB)shape="database";else if(f.features.routes.length>0)shape="process";else if(f.features.hasConds)shape="decision";else if(f.features.hasIO)shape="data";else if(f.features.functions.length===0&&f.lang==="config")shape="document";
      return{id:`t2-${role}-${i}`,label:f.name.replace(/\.\w+$/,""),shape,group:meta.group,desc:`${f.features.functions.length} funcs, ${f.features.classes.length} classes, ${f.features.lineCount} lines`};});
    const t2C=[];for(let i=0;i<t2N.length-1&&t2N.length<=5;i++)t2C.push({from:t2N[i].id,to:t2N[i+1].id,label:""});

    const t2Ch={};
    rf.slice(0,8).forEach((f,fi)=>{
      const items=[];
      f.features.routes.forEach((rt,ri)=>{items.push({id:`t3-${role}-${fi}-rt${ri}`,label:`${(rt.method||"").toUpperCase()} ${rt.path||""}`.trim().slice(0,20)||`route_${ri}`,shape:"process",group:"api",desc:`${rt.method?.toUpperCase()||"ROUTE"} handler`});});
      f.features.classes.forEach((cls,ci)=>{items.push({id:`t3-${role}-${fi}-cls${ci}`,label:cls.slice(0,20),shape:"data",group:(ROLE_META[role]||ROLE_META.logic).group,desc:"Class definition"});});
      const fns=f.features.functions.filter(fn=>!fn.startsWith("_")||fn==="__init__").slice(0,6-items.length);
      fns.forEach((fn,fni)=>{let shape="process";const fl=fn.toLowerCase();
        if(fl.match(/^(is_|has_|can_|check|valid|verify|should)/))shape="decision";
        else if(fl.match(/^(get|fetch|load|read|find|query|search)/))shape="data";
        else if(fl.match(/^(save|write|store|insert|update|delete|create)/))shape="database";
        else if(fl.match(/^(send|emit|notify|dispatch|publish)/))shape="subroutine";
        else if(fl.match(/^(init|setup|configure|__init__)/))shape="terminal";
        else if(fl.match(/^(log|print|render|format|display)/))shape="document";
        items.push({id:`t3-${role}-${fi}-fn${fni}`,label:fn.slice(0,20),shape,group:(ROLE_META[role]||ROLE_META.logic).group,desc:`Function in ${f.name}`});});
      if(items.length>=2){const t3C=[];for(let i=0;i<items.length-1;i++)t3C.push({from:items[i].id,to:items[i+1].id,label:""});
        t2Ch[`t2-${role}-${fi}`]={id:`t2-${role}-${fi}`,label:f.name,nodes:items,connections:t3C,children:{}};}});
    children[`t1-${role}`]={id:`t1-${role}`,label:(ROLE_META[role]||ROLE_META.logic).label,nodes:t2N,connections:t2C,children:t2Ch};
  });

  return{id:"root",label:guessName(files),nodes:t1Nodes,connections:t1Conns,children};
}

function guessName(files){
  const pkg=files.find(f=>f.name==="package.json");
  if(pkg){try{const j=JSON.parse(pkg.content);if(j.name)return j.name;}catch{}}
  const pp=files.find(f=>f.name==="pyproject.toml");
  if(pp){const m=pp.content.match(/name\s*=\s*"(.+?)"/);if(m)return m[1];}
  if(files[0]?.path?.includes("/"))return files[0].path.split("/")[0];
  return"Project";
}

// ═══ OPTIONAL AI ENHANCE ═══

const AI_PROMPT=`You are a software architect. Improve this flowchart JSON by fixing labels (2-4 words), adding meaningful edge labels, improving descriptions. Return ONLY improved JSON, same schema, same ids. Do not add/remove nodes.`;

async function aiEnhance(flowData,files){
  const summary=files.slice(0,15).map(f=>{const feat=extractFeatures(f.content,detectLang(f.name));return`${f.path}: ${feat.functions.slice(0,5).join(", ")}`;}).join("\n");
  const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:4096,system:AI_PROMPT,messages:[{role:"user",content:`FLOWCHART:\n${JSON.stringify(flowData)}\n\nFILES:\n${summary}`}]})});
  if(!r.ok)throw new Error(`API ${r.status}`);
  const res=await r.json();const txt=res.content.map(b=>b.text||"").join("").replace(/```json\s*/g,"").replace(/```\s*/g,"").trim();
  const m=txt.match(/\{[\s\S]*\}/);return JSON.parse(m?m[0]:txt);
}

// ═══ SVG SHAPES ═══

function ShapePath({shape,w,h}){
  const hw=w/2,hh=h/2;
  switch(shape){
    case"decision":return<polygon points={`0,${-hh} ${hw},0 0,${hh} ${-hw},0`}/>;
    case"data":return<polygon points={`${-hw+14},${-hh} ${hw},${-hh} ${hw-14},${hh} ${-hw},${hh}`}/>;
    case"database":{const ry=7;return(<g><path d={`M${-hw},${-hh+ry} L${-hw},${hh-ry}`}/><path d={`M${hw},${-hh+ry} L${hw},${hh-ry}`}/><ellipse cx="0" cy={-hh+ry} rx={hw} ry={ry}/><ellipse cx="0" cy={hh-ry} rx={hw} ry={ry}/><rect x={-hw} y={-hh+ry} width={w} height={h-ry*2} strokeWidth="0"/></g>);}
    case"terminal":return<rect x={-hw} y={-hh} width={w} height={h} rx={hh}/>;
    case"document":return<path d={`M${-hw},${-hh} L${hw},${-hh} L${hw},${hh-7} Q${hw*.5},${hh-14} 0,${hh-4} Q${-hw*.5},${hh+6} ${-hw},${hh-7} Z`}/>;
    case"subroutine":return(<g><rect x={-hw} y={-hh} width={w} height={h} rx="2"/><line x1={-hw+8} y1={-hh} x2={-hw+8} y2={hh}/><line x1={hw-8} y1={-hh} x2={hw-8} y2={hh}/></g>);
    default:return<rect x={-hw} y={-hh} width={w} height={h} rx="2"/>;
  }
}

// ═══ LAYOUT ═══

function layoutNodes(nodes,cW,cH){
  const n=nodes.length;if(n===0)return[];
  const cols=n<=5?1:n<=8?2:3,rows=Math.ceil(n/cols);
  const gX=Math.min(260,(cW-60)/cols),gY=Math.min(110,(cH-40)/rows);
  const oX=cW/2-((cols-1)*gX)/2,oY=55;
  return nodes.map((nd,i)=>{const w=nd.shape==="decision"?160:150,h=nd.shape==="decision"?56:48;
    return{...nd,x:oX+(i%cols)*gX,y:oY+Math.floor(i/cols)*gY,w,h};});
}

function Arrow({from,to,label,allNodes}){
  const f=allNodes.find(n=>n.id===from),t=allNodes.find(n=>n.id===to);
  if(!f||!t)return null;
  const dx=t.x-f.x,dy=t.y-f.y,ax=Math.abs(dx),ay=Math.abs(dy),mid=`ah-${from}-${to}`;
  let x1,y1,x2,y2,mp=[];
  if(ay>ax*0.4){const d=dy>0?1:-1;x1=f.x;y1=f.y+d*f.h/2;x2=t.x;y2=t.y-d*t.h/2;if(ax>8){const m=(y1+y2)/2;mp=[{x:x1,y:m},{x:x2,y:m}];}}
  else{const d=dx>0?1:-1;x1=f.x+d*f.w/2;y1=f.y;x2=t.x-d*t.w/2;y2=t.y;if(ay>8){const m=(x1+x2)/2;mp=[{x:m,y:y1},{x:m,y:y2}];}}
  const pts=[{x:x1,y:y1},...mp,{x:x2,y:y2}],d=pts.map((p,i)=>`${i===0?'M':'L'}${p.x},${p.y}`).join(' ');
  const lp=mp.length>0?{x:(mp[0].x+(mp[1]?.x??x2))/2,y:(mp[0].y+(mp[1]?.y??y2))/2}:{x:(x1+x2)/2,y:(y1+y2)/2};
  return(<g>
    <defs><marker id={mid} markerWidth="7" markerHeight="5" refX="6" refY="2.5" orient="auto"><polygon points="0 0, 7 2.5, 0 5" fill="#64748b"/></marker></defs>
    <path d={d} fill="none" stroke="#7d8491" strokeWidth="1.5" markerEnd={`url(#${mid})`} strokeLinejoin="round"/>
    {label&&(<g><rect x={lp.x-label.length*3.5-5} y={lp.y-9} width={label.length*7+10} height={18} rx="3" fill="white" stroke="#a8adb6" strokeWidth="1"/>
    <text x={lp.x} y={lp.y+3.5} textAnchor="middle" fontSize="10.5" fill="#3a404a" fontFamily="'IBM Plex Mono', monospace" fontWeight="500">{label}</text></g>)}
  </g>);
}

function FlowNode({node,onClick,hovered,onHover,canDrill}){
  const c=COLORS[node.group]||COLORS.neutral,isH=hovered===node.id;
  return(<g transform={`translate(${node.x},${node.y})`} onClick={()=>canDrill&&onClick(node.id)} onMouseEnter={()=>onHover(node.id)} onMouseLeave={()=>onHover(null)} style={{cursor:canDrill?"pointer":"default"}}>
    <g fill={isH&&canDrill?c.stroke+"18":c.fill} stroke={c.stroke} strokeWidth={isH&&canDrill?"2.5":"1.5"} style={{transition:"all 0.15s",filter:isH&&canDrill?`drop-shadow(0 2px 8px ${c.stroke}55)`:"none"}}><ShapePath shape={node.shape} w={node.w} h={node.h}/></g>
    <text y={node.shape==="database"?3:1} textAnchor="middle" dominantBaseline="central" fontSize="11.5" fontWeight="600" fill={c.text} fontFamily="'Plus Jakarta Sans', sans-serif" style={{pointerEvents:"none"}}>{node.label.length>18?node.label.slice(0,16)+"…":node.label}</text>
    {canDrill&&<text x={node.w/2-8} y={-node.h/2+12} fontSize="11" fill={c.stroke} fontWeight="700" style={{pointerEvents:"none",opacity:isH?1:0.35,transition:"opacity 0.2s"}}>↘</text>}
  </g>);
}

function ShapeLegend(){
  const items=[{shape:"process",label:"Process"},{shape:"decision",label:"Decision"},{shape:"data",label:"Data"},{shape:"database",label:"Storage"},{shape:"terminal",label:"Terminal"},{shape:"subroutine",label:"Subroutine"},{shape:"document",label:"Document"}];
  return(<div style={{display:"flex",flexWrap:"wrap",gap:"4px 14px",padding:"7px 20px",background:"#cdd1d8",borderBottom:"1px solid #e2e8f0",alignItems:"center"}}>
    <span style={{fontSize:9.5,color:"#7d8491",fontFamily:"'IBM Plex Mono', monospace",letterSpacing:"0.8px",textTransform:"uppercase",marginRight:2}}>Shapes</span>
    {items.map(it=>(<div key={it.shape} style={{display:"flex",alignItems:"center",gap:4}}>
      <svg width="26" height="18" viewBox="-13 -9 26 18"><g fill="#f1f5f9" stroke="#64748b" strokeWidth="1"><ShapePath shape={it.shape} w={22} h={14}/></g></svg>
      <span style={{fontSize:10,color:"#64748b",fontFamily:"'Plus Jakarta Sans', sans-serif"}}>{it.label}</span></div>))}
  </div>);
}

// ═══ VIEWER ═══

function FlowchartViewer({data,onBack,onAiEnhance,enhancing}){
  const[path,setPath]=useState([]);const[hovered,setHovered]=useState(null);const[dims,setDims]=useState({w:800,h:480});const wr=useRef(null);
  useEffect(()=>{const ro=new ResizeObserver(e=>{for(const en of e)setDims({w:en.contentRect.width,h:Math.max(320,en.contentRect.height)});});if(wr.current)ro.observe(wr.current);return()=>ro.disconnect();},[]);
  const cur=useMemo(()=>{let v=data;for(const s of path){if(v.children?.[s])v=v.children[s];else break;}return v;},[path,data]);
  const tier=path.length;
  const pos=useMemo(()=>layoutNodes(cur.nodes||[],dims.w,dims.h),[cur,dims.w,dims.h]);
  const drill=useMemo(()=>{const s=new Set();if(cur.children)Object.keys(cur.children).forEach(k=>s.add(k));return s;},[cur]);
  const crumbs=useMemo(()=>{const c=[{label:data.label,idx:0}];let v=data;for(let i=0;i<path.length;i++){if(v.children?.[path[i]]){v=v.children[path[i]];c.push({label:v.label,idx:i+1});}}return c;},[path,data]);
  const hovN=pos.find(n=>n.id===hovered);
  const tc=["#3b82f6","#7c3aed","#059669"],tl=["Tier 1 — System","Tier 2 — Module","Tier 3 — Detail"];

  return(<div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
    <div style={{padding:"10px 20px",borderBottom:"2px solid #e2e8f0",display:"flex",alignItems:"center",justifyContent:"space-between",background:"#fff",flexShrink:0}}>
      <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
        <button onClick={onBack} style={{background:"#d8dbe1",border:"1px solid #e2e8f0",borderRadius:6,padding:"5px 12px",cursor:"pointer",fontSize:12,color:"#3a404a",fontFamily:"'IBM Plex Mono', monospace"}}>← Files</button>
        {tier>0&&<button onClick={()=>{setPath(p=>p.slice(0,-1));setHovered(null);}} style={{background:"#d8dbe1",border:"1px solid #e2e8f0",borderRadius:6,padding:"5px 12px",cursor:"pointer",fontSize:12,color:"#3a404a",fontFamily:"'IBM Plex Mono', monospace"}}>↑ Up</button>}
        <div style={{display:"flex",alignItems:"center",gap:5}}>
          {crumbs.map((cr,i)=>(<span key={i} style={{display:"flex",alignItems:"center",gap:5}}>
            {i>0&&<span style={{color:"#b8bcc4",fontWeight:700,fontSize:13}}>/</span>}
            <button onClick={()=>{setPath(p=>p.slice(0,cr.idx));setHovered(null);}} style={{background:"none",border:"none",cursor:"pointer",fontFamily:"'Plus Jakarta Sans', sans-serif",fontSize:i===crumbs.length-1?15:13,fontWeight:i===crumbs.length-1?800:500,color:i===crumbs.length-1?"#1e232b":"#7d8491",padding:"2px 3px"}}>{cr.label}</button>
          </span>))}
        </div>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:8}}>
        {onAiEnhance&&<button onClick={onAiEnhance} disabled={enhancing} style={{background:enhancing?"#f1f5f9":"#fefce8",border:"1px solid #fde68a",borderRadius:6,padding:"5px 12px",cursor:enhancing?"default":"pointer",fontSize:11,fontWeight:600,color:enhancing?"#7d8491":"#92400e",fontFamily:"'IBM Plex Mono', monospace"}}>{enhancing?"Enhancing...":"✦ AI Enhance"}</button>}
        <div style={{display:"inline-flex",alignItems:"center",gap:6,background:tc[tier]+"10",border:`1px solid ${tc[tier]}30`,borderRadius:20,padding:"4px 14px"}}>
          <span style={{width:7,height:7,borderRadius:"50%",background:tc[tier]}}/><span style={{fontSize:11.5,fontWeight:700,color:tc[tier],fontFamily:"'Plus Jakarta Sans', sans-serif"}}>{tl[tier]}</span></div>
      </div>
    </div>
    <ShapeLegend/>
    <div ref={wr} style={{flex:1,position:"relative"}}>
      <svg width={dims.w} height={dims.h} style={{display:"block"}}>
        <defs><pattern id="dotgrid" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="0.6" fill="#d4d8dd"/></pattern></defs>
        <rect width={dims.w} height={dims.h} fill="url(#dotgrid)"/>
        {(cur.connections||[]).map((c,i)=><Arrow key={`${c.from}-${c.to}-${i}`} from={c.from} to={c.to} label={c.label} allNodes={pos}/>)}
        {pos.map(n=><FlowNode key={n.id} node={n} onClick={id=>{setPath(p=>[...p,id]);setHovered(null);}} hovered={hovered} onHover={setHovered} canDrill={drill.has(n.id)}/>)}
      </svg>
      {hovN&&(<div style={{position:"absolute",left:Math.min(hovN.x+hovN.w/2+14,dims.w-210),top:Math.max(hovN.y-hovN.h/2-8,8),background:"white",border:"1px solid #e2e8f0",borderLeft:`3px solid ${(COLORS[hovN.group]||COLORS.neutral).stroke}`,borderRadius:6,padding:"10px 14px",boxShadow:"0 4px 20px rgba(0,0,0,0.08)",maxWidth:200,pointerEvents:"none",zIndex:10}}>
        <div style={{fontWeight:700,fontSize:13,color:"#1e232b",marginBottom:3}}>{hovN.label}</div>
        <div style={{fontSize:11,color:"#64748b",fontFamily:"'IBM Plex Mono', monospace",lineHeight:1.5}}>{hovN.desc}</div>
        <div style={{marginTop:6,fontSize:9.5,color:"#7d8491",fontFamily:"'IBM Plex Mono', monospace",display:"flex",alignItems:"center",gap:6}}>
          <svg width="18" height="12" viewBox="-9 -6 18 12"><g fill={(COLORS[hovN.group]||COLORS.neutral).fill} stroke={(COLORS[hovN.group]||COLORS.neutral).stroke} strokeWidth="1"><ShapePath shape={hovN.shape} w={16} h={10}/></g></svg>
          {hovN.shape}{drill.has(hovN.id)&&<span style={{color:"#3b82f6",fontWeight:600}}>· drill down</span>}
        </div>
      </div>)}
      <div style={{position:"absolute",bottom:8,right:14,fontSize:10,color:"#b0b8c4",fontFamily:"'IBM Plex Mono', monospace"}}>{pos.length} nodes · {(cur.connections||[]).length} edges{drill.size>0&&` · ${drill.size} drillable`}</div>
    </div>
  </div>);
}

// ═══ FILE UTILS ═══

const TEXT_EXT=new Set(["js","jsx","ts","tsx","py","rb","go","rs","java","kt","swift","c","cpp","h","hpp","cs","php","html","css","scss","less","vue","svelte","json","yaml","yml","toml","xml","sql","sh","bash","lua","r","ex","exs","hs","clj","scala","zig","md","txt","ini","cfg","conf","env","makefile","dockerfile","prisma","graphql","proto"]);
function isText(n){const e=n.split(".").pop().toLowerCase(),b=n.split("/").pop().toLowerCase();return TEXT_EXT.has(e)||["makefile","dockerfile","gemfile","rakefile","procfile"].includes(b);}
function FileIcon({name}){const e=name.split(".").pop().toLowerCase();let c="#64748b";if(["js","jsx","ts","tsx"].includes(e))c="#eab308";else if(e==="py")c="#3b82f6";else if(e==="rb")c="#dc2626";else if(e==="go")c="#06b6d4";else if(e==="rs")c="#ea580c";else if(["java","kt"].includes(e))c="#f97316";else if(e==="php")c="#7c3aed";else if(["html","css","scss"].includes(e))c="#e11d48";else if(["json","yaml","yml","toml"].includes(e))c="#059669";
  return(<svg width="14" height="16" viewBox="0 0 14 16" style={{flexShrink:0}}><path d="M1 1.5A1.5 1.5 0 012.5 0h5.59a1.5 1.5 0 011.06.44l3.41 3.41a1.5 1.5 0 01.44 1.06v9.59A1.5 1.5 0 0111.5 16h-9A1.5 1.5 0 011 14.5z" fill="none" stroke={c} strokeWidth="1.2"/><text x="7" y="11.5" textAnchor="middle" fontSize="5.5" fill={c} fontFamily="'IBM Plex Mono', monospace" fontWeight="600">{e.slice(0,3).toUpperCase()}</text></svg>);}

// ═══ MAIN APP ═══

export default function App(){
  const[screen,setScreen]=useState("upload");const[files,setFiles]=useState([]);const[flowData,setFlowData]=useState(null);
  const[error,setError]=useState(null);const[enhancing,setEnhancing]=useState(false);const[dragOver,setDragOver]=useState(false);
  const dirRef=useRef(null),fileRef=useRef(null);

  // ─── Server browse state ─────────────────────────────────────────────────
  const[serverRoot,setServerRoot]=useState(null);  // null = no server API
  const[showBrowser,setShowBrowser]=useState(false);
  const[browseEntries,setBrowseEntries]=useState([]);
  const[browsePath,setBrowsePath]=useState("");
  const[browseLoading,setBrowseLoading]=useState(false);
  const[browseError,setBrowseError]=useState(null);
  const[browseHistory,setBrowseHistory]=useState([]);

  // Detect server support on mount
  useEffect(()=>{
    fetch("/api/project-root").then(r=>r.ok?r.json():null).then(d=>{if(d?.root)setServerRoot(d);}).catch(()=>{});
  },[]);

  /**
   * Fetch directory listing from server.
   * @param {string} relPath - Path relative to project root
   */
  const fetchDirectory=useCallback(async(relPath)=>{
    setBrowseLoading(true);setBrowseError(null);
    try{
      const r=await fetch(`/api/browse?path=${encodeURIComponent(relPath)}`);
      if(!r.ok)throw new Error(await r.text());
      const d=await r.json();
      setBrowseEntries(d.entries||[]);
      setBrowsePath(relPath);
    }catch(e){setBrowseError(e.message);}
    setBrowseLoading(false);
  },[]);

  const openBrowser=useCallback(()=>{
    setShowBrowser(true);setBrowseHistory([]);
    fetchDirectory("");
  },[fetchDirectory]);

  const browseInto=useCallback((entry)=>{
    if(!entry.isDir||entry.skip)return;
    setBrowseHistory(h=>[...h,browsePath]);
    fetchDirectory(entry.path);
  },[browsePath,fetchDirectory]);

  const browseBack=useCallback(()=>{
    if(browseHistory.length===0)return;
    const prev=browseHistory[browseHistory.length-1];
    setBrowseHistory(h=>h.slice(0,-1));
    fetchDirectory(prev);
  },[browseHistory,fetchDirectory]);

  /**
   * Load all source files from the selected server directory.
   * @param {string} relPath
   */
  const loadServerProject=useCallback(async(relPath)=>{
    setShowBrowser(false);setBrowseLoading(true);setError(null);
    try{
      const r=await fetch("/api/load-project",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:relPath})});
      if(!r.ok)throw new Error(await r.text());
      const d=await r.json();
      if(!d.files?.length)throw new Error("No source files found in that directory.");
      setFiles(d.files);
    }catch(e){setError("Server load failed: "+e.message);}
    setBrowseLoading(false);
  },[]);

  const processFiles=useCallback(async(fileList)=>{const nf=[];for(const file of fileList){const path=file.webkitRelativePath||file.name;if(!isText(path)||file.size>500000)continue;if(path.match(/node_modules\/|\.git\/|__pycache__\/|vendor\/|\.next\/|dist\/|build\/|\.egg-info\//))continue;try{nf.push({name:file.name,path,content:await file.text(),size:file.size});}catch{}}setFiles(p=>{const ex=new Set(p.map(f=>f.path));return[...p,...nf.filter(f=>!ex.has(f.path))];});},[]);

  const handleDrop=useCallback(async(e)=>{e.preventDefault();setDragOver(false);
    if(e.dataTransfer.items){const all=[];
      const readEntry=async(entry,base="")=>{if(entry.isFile)await new Promise(r=>entry.file(f=>{Object.defineProperty(f,'webkitRelativePath',{value:base+f.name});all.push(f);r();}));
        else if(entry.isDirectory){const dr=entry.createReader();const ents=await new Promise(r=>dr.readEntries(r));for(const c of ents)await readEntry(c,base+entry.name+"/");}};
      for(const item of e.dataTransfer.items){const en=item.webkitGetAsEntry?.();if(en)await readEntry(en);}
      if(all.length>0)await processFiles(all);else await processFiles(e.dataTransfer.files);
    }else await processFiles(e.dataTransfer.files);},[processFiles]);

  const analyze=useCallback(()=>{if(files.length===0)return;setError(null);try{setFlowData(buildFlowchart(files));setScreen("viewer");}catch(err){setError("Analysis failed: "+err.message);}},[files]);

  const handleAiEnhance=useCallback(async()=>{if(!flowData||enhancing)return;setEnhancing(true);try{setFlowData(await aiEnhance(flowData,files));}catch(err){setError("AI enhance failed: "+err.message);}setEnhancing(false);},[flowData,files,enhancing]);

  const fileTree=useMemo(()=>{const dirs={};files.forEach(f=>{const d=f.path.includes("/")?f.path.split("/").slice(0,-1).join("/"):".";if(!dirs[d])dirs[d]=[];dirs[d].push(f);});return Object.entries(dirs).sort(([a],[b])=>a.localeCompare(b));},[files]);
  const totalSize=files.reduce((s,f)=>s+f.size,0);const fmt=b=>b<1024?b+"B":b<1048576?(b/1024).toFixed(1)+"KB":(b/1048576).toFixed(1)+"MB";

  const stats=useMemo(()=>{if(files.length===0)return null;const langs={};let tf=0,tc=0;
    files.forEach(f=>{const l=detectLang(f.name);langs[l]=(langs[l]||0)+1;const feat=extractFeatures(f.content,l);tf+=feat.functions.length;tc+=feat.classes.length;});
    return{langs,totalFuncs:tf,totalClasses:tc};},[files]);

  return(<div style={{width:"100%",height:"100vh",display:"flex",flexDirection:"column",fontFamily:"'Plus Jakarta Sans', sans-serif",background:"#c5c9d0",overflow:"hidden"}}>
    <style>{`@import url('https://fonts.googleapis.com/css2?family=Exo+2:wght@300;400;500;600;700;800&family=IBM+Plex+Mono:wght@300;400;500;600&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap');
      @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}`}</style>

    {screen==="viewer"&&flowData&&<FlowchartViewer data={flowData} onBack={()=>setScreen("upload")} onAiEnhance={handleAiEnhance} enhancing={enhancing}/>}

    {screen==="upload"&&(<div style={{flex:1,display:"flex",flexDirection:"column"}}>
      <div style={{padding:"16px 24px",borderBottom:"2px solid #e2e8f0",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0}}>
        <div><h1 style={{margin:0,fontSize:20,fontWeight:800,color:"#1e232b",letterSpacing:"-0.3px"}}>Flow Analyzer</h1>
          <p style={{margin:"2px 0 0",fontSize:12,color:"#7d8491",fontFamily:"'IBM Plex Mono', monospace"}}>Upload source → static analysis → 3-tier flowchart</p></div>
        {files.length>0&&<button onClick={analyze} style={{background:"#3b82f6",color:"white",border:"none",borderRadius:8,padding:"10px 24px",fontSize:14,fontWeight:700,fontFamily:"'Plus Jakarta Sans', sans-serif",cursor:"pointer",boxShadow:"0 2px 8px rgba(59,130,246,0.3)"}}
          onMouseEnter={e=>e.target.style.background="#2563eb"} onMouseLeave={e=>e.target.style.background="#3b82f6"}>Analyze {files.length} file{files.length!==1?"s":""} →</button>}
      </div>

      <div style={{flex:1,display:"flex",overflow:"hidden"}}>
        <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
          <div onDragOver={e=>{e.preventDefault();setDragOver(true);}} onDragLeave={()=>setDragOver(false)} onDrop={handleDrop}
               style={{margin:"16px 20px 8px",padding:files.length>0?"14px":"48px 24px",border:`2px dashed ${dragOver?"#3b82f6":"#b8bcc4"}`,borderRadius:12,textAlign:"center",cursor:"pointer",background:dragOver?"#eff6ff":"#cdd1d8",transition:"all 0.2s",flexShrink:0}}
               onClick={()=>dirRef.current?.click()}>
            <input ref={dirRef} type="file" webkitdirectory="" style={{display:"none"}} onChange={e=>processFiles(e.target.files)}/>
            <input ref={fileRef} type="file" multiple style={{display:"none"}} onChange={e=>processFiles(e.target.files)}/>
            {files.length===0?(<>
              <div style={{fontSize:36,marginBottom:8}}>📂</div>
              <div style={{fontSize:16,fontWeight:700,color:"#1e232b",marginBottom:4}}>Drop a project folder or files here</div>
              <div style={{fontSize:12,color:"#7d8491",fontFamily:"'IBM Plex Mono', monospace",marginBottom:10}}>or click to browse a directory</div>
              <div style={{display:"flex",gap:8,justifyContent:"center",flexWrap:"wrap"}}>
                <button onClick={e=>{e.stopPropagation();fileRef.current?.click();}} style={{background:"none",border:"1px solid #e2e8f0",borderRadius:6,padding:"6px 16px",cursor:"pointer",fontSize:12,color:"#64748b",fontFamily:"'IBM Plex Mono', monospace"}}>or select individual files</button>
                {serverRoot&&<button onClick={e=>{e.stopPropagation();openBrowser();}} style={{background:"#0a0e27",border:"1px solid #00ff41",borderRadius:6,padding:"6px 16px",cursor:"pointer",fontSize:12,color:"#00ff41",fontFamily:"'IBM Plex Mono', monospace",fontWeight:600}}>🖥 Browse Server</button>}
              </div>
            </>):(<div style={{display:"flex",alignItems:"center",gap:8,justifyContent:"center"}}>
              <div style={{fontSize:12,color:"#64748b",fontFamily:"'IBM Plex Mono', monospace"}}>+ Drop more files or click to add</div>
              {serverRoot&&<button onClick={e=>{e.stopPropagation();openBrowser();}} style={{background:"#0a0e27",border:"1px solid #00ff41",borderRadius:6,padding:"4px 12px",cursor:"pointer",fontSize:11,color:"#00ff41",fontFamily:"'IBM Plex Mono', monospace",fontWeight:600}}>🖥 Browse Server</button>}
            </div>)}
          </div>

          {error&&<div style={{margin:"0 20px 8px",padding:"10px 16px",background:"#fef2f2",border:"1px solid #fecaca",borderRadius:8,fontSize:12,color:"#991b1b",fontFamily:"'IBM Plex Mono', monospace"}}>⚠ {error}</div>}

          {stats&&(<div style={{margin:"0 20px 8px",display:"flex",gap:8,flexWrap:"wrap"}}>
            <div style={{padding:"6px 12px",background:"#d8dbe1",border:"1px solid #e2e8f0",borderRadius:6,fontSize:11,color:"#3a404a",fontFamily:"'IBM Plex Mono', monospace"}}>{files.length} files · {fmt(totalSize)}</div>
            <div style={{padding:"6px 12px",background:"#d8dbe1",border:"1px solid #e2e8f0",borderRadius:6,fontSize:11,color:"#3a404a",fontFamily:"'IBM Plex Mono', monospace"}}>{stats.totalFuncs} functions · {stats.totalClasses} classes</div>
            <div style={{padding:"6px 12px",background:"#d8dbe1",border:"1px solid #e2e8f0",borderRadius:6,fontSize:11,color:"#3a404a",fontFamily:"'IBM Plex Mono', monospace"}}>{Object.entries(stats.langs).filter(([l])=>l!=="unknown"&&l!=="config"&&l!=="docs").map(([l,c])=>`${l}:${c}`).join(" · ")||"detecting..."}</div>
          </div>)}

          {files.length>0&&(<div style={{flex:1,overflow:"auto",padding:"4px 20px 16px"}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8,padding:"0 4px"}}>
              <span style={{fontSize:11,color:"#7d8491",fontFamily:"'IBM Plex Mono', monospace"}}>Queued files</span>
              <button onClick={()=>setFiles([])} style={{background:"none",border:"none",cursor:"pointer",fontSize:11,color:"#ef4444",fontFamily:"'IBM Plex Mono', monospace"}}>Clear all</button></div>
            {fileTree.map(([dir,dF])=>(<div key={dir} style={{marginBottom:8,animation:"fadeUp 0.3s ease"}}>
              {dir!=="."&&<div style={{fontSize:10.5,color:"#7d8491",fontFamily:"'IBM Plex Mono', monospace",padding:"4px 8px",background:"#d8dbe1",borderRadius:4,marginBottom:2}}>📁 {dir}/</div>}
              {dF.map(f=>(<div key={f.path} style={{display:"flex",alignItems:"center",gap:8,padding:"5px 8px",borderRadius:4,fontSize:12,color:"#334155"}} onMouseEnter={e=>e.currentTarget.style.background="#d8dbe1"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                <FileIcon name={f.name}/><span style={{flex:1,fontFamily:"'IBM Plex Mono', monospace",fontSize:11.5}}>{f.name}</span>
                <span style={{fontSize:10,color:"#b8bcc4",fontFamily:"'IBM Plex Mono', monospace"}}>{fmt(f.size)}</span>
                <button onClick={()=>setFiles(p=>p.filter(x=>x.path!==f.path))} style={{background:"none",border:"none",cursor:"pointer",color:"#b8bcc4",fontSize:14,padding:"0 4px"}} onMouseEnter={e=>e.target.style.color="#ef4444"} onMouseLeave={e=>e.target.style.color="#b8bcc4"}>×</button>
              </div>))}
            </div>))}
          </div>)}
        </div>

        <div style={{width:280,borderLeft:"1px solid #e2e8f0",padding:"20px",flexShrink:0,overflow:"auto",background:"#cdd1d8"}}>
          <h3 style={{margin:"0 0 12px",fontSize:13,fontWeight:800,color:"#1e232b"}}>How it works</h3>
          {[{n:"1",t:"Upload",d:"Drop a project folder or select source files. Supports 40+ languages."},{n:"2",t:"Analyze",d:"Client-side static analysis extracts functions, classes, imports, routes, and data flow — no API needed."},{n:"3",t:"Explore",d:"Navigate the auto-generated 3-tier flowchart. Optionally use AI Enhance for better labels."}].map(s=>(
            <div key={s.n} style={{display:"flex",gap:10,marginBottom:14}}>
              <div style={{width:22,height:22,borderRadius:"50%",background:"#3b82f6",color:"white",fontSize:11,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{s.n}</div>
              <div><div style={{fontWeight:700,fontSize:12.5,color:"#1e232b",marginBottom:1}}>{s.t}</div><div style={{fontSize:11,color:"#64748b",lineHeight:1.45}}>{s.d}</div></div>
            </div>))}

          <div style={{marginTop:16,padding:"12px",background:"white",border:"1px solid #e2e8f0",borderRadius:8}}>
            <div style={{fontSize:10.5,fontWeight:700,color:"#3a404a",marginBottom:6,letterSpacing:"0.3px",textTransform:"uppercase",fontFamily:"'IBM Plex Mono', monospace"}}>Analysis engine</div>
            <div style={{fontSize:11,color:"#64748b",lineHeight:1.6}}>All analysis runs in your browser. Regex extractors detect functions, classes, imports, routes, DB calls, conditionals, and I/O for Python, JS/TS, PHP, Go, Ruby, Rust, Java, and more.</div></div>

          <div style={{marginTop:12,padding:"12px",background:"#fefce8",border:"1px solid #fde68a",borderRadius:8}}>
            <div style={{fontSize:10.5,fontWeight:700,color:"#92400e",marginBottom:6,letterSpacing:"0.3px",textTransform:"uppercase",fontFamily:"'IBM Plex Mono', monospace"}}>✦ AI Enhance (optional)</div>
            <div style={{fontSize:11,color:"#78716c",lineHeight:1.6}}>After generating the flowchart, optionally use Claude to improve labels and edge annotations. This is the only step that calls an API.</div></div>

          <div style={{marginTop:12,padding:"12px",background:"white",border:"1px solid #e2e8f0",borderRadius:8}}>
            <div style={{fontSize:10.5,fontWeight:700,color:"#3a404a",marginBottom:6,letterSpacing:"0.3px",textTransform:"uppercase",fontFamily:"'IBM Plex Mono', monospace"}}>Privacy</div>
            <div style={{fontSize:11,color:"#64748b",lineHeight:1.6}}>Files are read in your browser. Nothing leaves your machine unless you tap AI Enhance.</div></div>
        </div>
      </div>
    </div>)}

    {/* ─── Server Browse Modal ─── */}
    {showBrowser&&(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:1000}} onClick={()=>setShowBrowser(false)}>
      <div style={{background:"#0a0e27",border:"1px solid #00ff41",borderRadius:10,width:540,maxHeight:"70vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 8px 40px rgba(0,255,65,0.15)"}} onClick={e=>e.stopPropagation()}>
        {/* Header */}
        <div style={{padding:"12px 16px",borderBottom:"1px solid #00ff4130",display:"flex",alignItems:"center",gap:8}}>
          {browseHistory.length>0&&<button onClick={browseBack} style={{background:"none",border:"1px solid #00ff4140",borderRadius:4,padding:"3px 8px",cursor:"pointer",fontSize:11,color:"#00ff41",fontFamily:"'IBM Plex Mono', monospace"}}>← back</button>}
          <span style={{flex:1,fontSize:12,color:"#00ff41",fontFamily:"'IBM Plex Mono', monospace",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
            {serverRoot?.label}/{browsePath||""}
          </span>
          <button onClick={()=>setShowBrowser(false)} style={{background:"none",border:"none",cursor:"pointer",color:"#64748b",fontSize:18,lineHeight:1,padding:"0 4px"}}>×</button>
        </div>

        {/* Error */}
        {browseError&&<div style={{padding:"8px 16px",background:"#2d0a0a",color:"#f87171",fontSize:11,fontFamily:"'IBM Plex Mono', monospace"}}>⚠ {browseError}</div>}

        {/* Entries */}
        <div style={{flex:1,overflowY:"auto",padding:"8px 0"}}>
          {browseLoading?(<div style={{padding:"24px",textAlign:"center",color:"#00ff4180",fontSize:12,fontFamily:"'IBM Plex Mono', monospace"}}>Loading…</div>):
          browseEntries.length===0?(<div style={{padding:"24px",textAlign:"center",color:"#64748b",fontSize:12,fontFamily:"'IBM Plex Mono', monospace"}}>Empty directory</div>):
          browseEntries.map((e,i)=>(<div key={i}
            onClick={()=>e.isDir&&!e.skip?browseInto(e):null}
            style={{display:"flex",alignItems:"center",gap:10,padding:"7px 16px",cursor:e.isDir&&!e.skip?"pointer":"default",opacity:e.skip?0.35:1,transition:"background 0.1s"}}
            onMouseEnter={ev=>{if(e.isDir&&!e.skip)ev.currentTarget.style.background="#00ff410d";}}
            onMouseLeave={ev=>ev.currentTarget.style.background="transparent"}>
            <span style={{fontSize:14}}>{e.isDir?"📁":"📄"}</span>
            <span style={{flex:1,fontSize:12,color:e.isDir?"#00ff41":"#7d8491",fontFamily:"'IBM Plex Mono', monospace"}}>{e.name}{e.skip?" (skipped)":""}</span>
            {e.isDir&&!e.skip&&(<button onClick={ev=>{ev.stopPropagation();loadServerProject(e.path);}}
              style={{background:"#00ff4115",border:"1px solid #00ff4140",borderRadius:4,padding:"2px 10px",cursor:"pointer",fontSize:10,color:"#00ff41",fontFamily:"'IBM Plex Mono', monospace",fontWeight:600}}>Load</button>)}
          </div>))}
        </div>

        {/* Footer: load current dir */}
        <div style={{padding:"10px 16px",borderTop:"1px solid #00ff4130",display:"flex",justifyContent:"flex-end",gap:8}}>
          <button onClick={()=>setShowBrowser(false)} style={{background:"none",border:"1px solid #334155",borderRadius:6,padding:"6px 16px",cursor:"pointer",fontSize:12,color:"#64748b",fontFamily:"'IBM Plex Mono', monospace"}}>Cancel</button>
          <button onClick={()=>loadServerProject(browsePath)} style={{background:"#00ff41",border:"none",borderRadius:6,padding:"6px 18px",cursor:"pointer",fontSize:12,color:"#0a0e27",fontFamily:"'IBM Plex Mono', monospace",fontWeight:700}}>Load this folder</button>
        </div>
      </div>
    </div>)}
  </div>);
}
