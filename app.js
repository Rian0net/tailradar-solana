"use strict";
const API="https://api.coingecko.com/api/v3";
const MARKETS=API+"/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=250&page=1&price_change_percentage=24h,7d,30d";
const TRENDING=API+"/search/trending";
const EXCLUDE=new Set(["usdt","usdc","usd1","usdg","usds","usde","dai","pyusd","fdusd","tusd","usdd","eurc","usdx","susd","cbbtc","wbtc","wsol","weth","steth","wsteth","reth","cbeth","sol"]);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const num=v=>(typeof v==="number"&&isFinite(v))?v:0;
let COINS=[],TREND=new Set(),FILTER="all",QUERY="",SOURCE="";

function score(c){
  const p24=num(c.price_change_percentage_24h_in_currency),p7=num(c.price_change_percentage_7d_in_currency);
  const mcap=num(c.market_cap),vol=num(c.total_volume),ath=num(c.ath_change_percentage);
  const ratio=mcap>0?vol/mcap:0, rank=c.market_cap_rank;
  const parts={
    momentum24:clamp((p24+10)/40,0,1)*20,
    momentum7:clamp((p7+20)/80,0,1)*15,
    volumeRatio:clamp(Math.log10(ratio*100+1)/2,0,1)*25,
    athDistance:15*(1-clamp(Math.abs(Math.abs(ath)-70)/70,0,1)),
    tailRank:rank==null?8:(rank>500?10:rank>200?8:rank>100?6:rank>50?3:0),
    liquidity:clamp((Math.log10(Math.max(vol,1))-4)/4,0,1)*10,
    trending:TREND.has(c.id)?5:0
  };
  const total=Object.values(parts).reduce((a,b)=>a+b,0);
  const why=[];
  if(p24>=10)why.push("+"+p24.toFixed(1)+"% in 24h");
  if(p7>=25)why.push("+"+p7.toFixed(1)+"% this week");
  if(ratio>=0.3)why.push("turnover "+ratio.toFixed(2)+"× market cap");
  else if(ratio>=0.1)why.push("healthy turnover "+ratio.toFixed(2)+"×");
  if(ath<=-50&&ath>=-95)why.push(Math.abs(ath).toFixed(0)+"% below ATH — room to run");
  if(rank==null)why.push("unranked deep tail");
  else if(rank>200)why.push("rank #"+rank+" long tail");
  if(TREND.has(c.id))why.push("CoinGecko trending now");
  if(!why.length)why.push("quiet tail token, watching");
  return{total:Math.round(total*10)/10,parts,why,ratio,p24,p7,ath};
}
function fmtUsd(v){if(!v)return"—";if(v>=1e9)return"$"+(v/1e9).toFixed(2)+"B";if(v>=1e6)return"$"+(v/1e6).toFixed(1)+"M";if(v>=1e3)return"$"+(v/1e3).toFixed(1)+"K";return"$"+v.toFixed(2)}
function fmtPrice(v){if(!v)return"—";if(v>=1)return"$"+v.toLocaleString(undefined,{maximumFractionDigits:2});if(v>=0.01)return"$"+v.toFixed(4);return"$"+v.toPrecision(3)}
function pct(v){return (v>=0?"+":"")+v.toFixed(1)+"%"}
function esc(s){return String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]))}

function ranked(){return COINS.filter(c=>!EXCLUDE.has((c.symbol||"").toLowerCase())).map(c=>({c,s:score(c)})).sort((a,b)=>b.s.total-a.s.total)}
function visible(){
  let list=ranked();
  if(FILTER==="momentum")list=list.filter(x=>x.s.p24>5||x.s.p7>15);
  if(FILTER==="volume")list=list.filter(x=>x.s.ratio>=0.15);
  if(FILTER==="ath")list=list.filter(x=>x.s.ath<=-60);
  if(FILTER==="trending")list=list.filter(x=>TREND.has(x.c.id));
  if(QUERY){const q=QUERY.toLowerCase();list=list.filter(x=>x.c.name.toLowerCase().includes(q)||x.c.symbol.toLowerCase().includes(q))}
  return list;
}
function render(){
  const list=visible(),board=document.getElementById("board");
  document.getElementById("empty").hidden=list.length>0;
  board.innerHTML=list.slice(0,60).map(({c,s},i)=>`
   <button class="tok" data-id="${esc(c.id)}">
    <div class="top"><img src="${esc(c.image)}" alt="" loading="lazy" onerror="this.style.display='none'">
      <div><div class="nm">${i+1}. ${esc(c.name)}${TREND.has(c.id)?'<span class="badge">trending</span>':""}</div>
      <div class="sym">${esc(c.symbol)} · rank ${c.market_cap_rank??"—"}</div></div>
      <div class="score">${s.total.toFixed(0)}</div></div>
    <div class="bar"><i style="width:${clamp(s.total,0,100)}%"></i></div>
    <div class="row"><span>Price <b>${fmtPrice(c.current_price)}</b></span><span class="${s.p24>=0?"up":"down"}">${pct(s.p24)} 24h</span></div>
    <div class="row"><span>MCap <b>${fmtUsd(c.market_cap)}</b></span><span class="${s.p7>=0?"up":"down"}">${pct(s.p7)} 7d</span></div>
    <div class="row"><span>Volume <b>${fmtUsd(c.total_volume)}</b></span><span>ATH <b>${s.ath.toFixed(0)}%</b></span></div>
    <div class="why">${esc(s.why.slice(0,3).join(" · "))}</div>
   </button>`).join("");
  board.querySelectorAll(".tok").forEach(el=>el.onclick=()=>detail(el.dataset.id));
  const all=ranked(),tail=all.filter(x=>(x.c.market_cap_rank??9999)>100).length;
  const vol=all.reduce((a,x)=>a+num(x.c.total_volume),0);
  document.getElementById("stats").innerHTML=`
    <div class="stat"><b>${COINS.length}</b><span>Solana tokens scanned</span></div>
    <div class="stat"><b>${tail}</b><span>ranked below #100 (the tail)</span></div>
    <div class="stat"><b>${fmtUsd(vol)}</b><span>24h volume tracked</span></div>
    <div class="stat"><b>${all[0]?esc(all[0].c.symbol.toUpperCase()):"—"}</b><span>top Tail Score right now</span></div>`;
  document.getElementById("srcLine").textContent=SOURCE;
}
function detail(id){
  const x=ranked().find(y=>y.c.id===id);if(!x)return;const{c,s}=x;
  const rows=Object.entries(s.parts).map(([k,v])=>`<div class="row"><span>${k}</span><b>${v.toFixed(1)} pts</b></div>`).join("");
  const d=document.getElementById("detail");d.hidden=false;
  d.innerHTML=`<h2>${esc(c.name)} <span class="sym">(${esc(c.symbol.toUpperCase())})</span> — Tail Score ${s.total.toFixed(1)}</h2>
   <p class="note">${esc(s.why.join(" · "))}. Price ${fmtPrice(c.current_price)} · Market cap ${fmtUsd(c.market_cap)} · 24h volume ${fmtUsd(c.total_volume)} · Turnover ${s.ratio.toFixed(3)}× · ${pct(s.p24)} 24h · ${pct(s.p7)} 7d · ${s.ath.toFixed(1)}% from ATH.</p>
   ${rows}
   <p class="links"><a target="_blank" rel="noopener" href="https://solscan.io/search?q=${encodeURIComponent(c.symbol)}">Search on Solscan ↗</a>
   <a target="_blank" rel="noopener" href="https://www.coingecko.com/en/coins/${encodeURIComponent(c.id)}">CoinGecko coin page ↗</a></p>
   <p class="note">Verify the mint address on Solscan before swapping on Jupiter or any Solana DEX — long-tail symbols are easy to spoof.</p>`;
  d.scrollIntoView({behavior:"smooth",block:"nearest"});
}
function brief(){
  const list=ranked();
  return{
    agent:"TailRadar",version:"1.0",generated_at:new Date().toISOString(),
    purpose:"Rank Solana-ecosystem long-tail tokens by transparent momentum/turnover score for AI agents and humans.",
    data_source:"CoinGecko API /coins/markets?category=solana-ecosystem (250 tokens) + /search/trending",
    source_mode:SOURCE,scanned:COINS.length,ranked:list.length,
    score_formula:{momentum24:"0-20",momentum7:"0-15",volumeRatio:"0-25 log turnover",athDistance:"0-15 sweet spot -70%",tailRank:"0-10 rank>100 bonus",liquidity:"0-10 log volume",trending:"0-5"},
    top_movers:list.slice(0,15).map(({c,s})=>({id:c.id,symbol:c.symbol.toUpperCase(),name:c.name,rank:c.market_cap_rank,
      price_usd:c.current_price,market_cap_usd:c.market_cap,volume_24h_usd:c.total_volume,
      change_24h_pct:+s.p24.toFixed(2),change_7d_pct:+s.p7.toFixed(2),ath_change_pct:+s.ath.toFixed(1),
      turnover_ratio:+s.ratio.toFixed(4),tail_score:s.total,reasons:s.why,
      verify:"https://solscan.io/search?q="+encodeURIComponent(c.symbol)})),
    disclaimer:"Attention/momentum ranking only. Not financial advice. Verify mint addresses before trading."
  };
}
let lastBrief=null;
function showBrief(){
  lastBrief=brief();
  document.getElementById("briefPre").textContent=JSON.stringify(lastBrief,null,2);
  const b=document.getElementById("briefBox");b.hidden=false;b.scrollIntoView({behavior:"smooth"});
}
async function load(force){
  const cacheKey="tailradar-cache-v1";
  if(!force){try{const c=JSON.parse(localStorage.getItem(cacheKey)||"null");
    if(c&&Date.now()-c.t<10*60*1000){COINS=c.coins;TREND=new Set(c.trend);SOURCE="Live CoinGecko data (cached "+new Date(c.t).toLocaleTimeString()+", refreshes every 10 min).";render();return}}catch(e){}}
  try{
    const[m,t]=await Promise.all([fetch(MARKETS),fetch(TRENDING)]);
    if(!m.ok)throw new Error("markets "+m.status);
    COINS=await m.json();
    if(t.ok){const tj=await t.json();TREND=new Set((tj.coins||[]).map(x=>x.item.id))}
    SOURCE="Live data from CoinGecko API · "+new Date().toLocaleString();
    try{localStorage.setItem(cacheKey,JSON.stringify({t:Date.now(),coins:COINS,trend:[...TREND]}))}catch(e){}
  }catch(e){
    const snap=window.TAILRADAR_SNAPSHOT;
    COINS=snap.coins;TREND=new Set(snap.trending_ids||[]);
    SOURCE="Showing bundled CoinGecko snapshot captured "+new Date(snap.captured_at).toLocaleString()+" — press Refresh for live data.";
  }
  render();
}
document.getElementById("filters").addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  document.querySelectorAll("#filters button").forEach(x=>x.classList.toggle("on",x===b));
  FILTER=b.dataset.f;render();
});
document.getElementById("search").addEventListener("input",e=>{QUERY=e.target.value.trim();render()});
document.getElementById("briefBtn").onclick=showBrief;
document.getElementById("refreshBtn").onclick=()=>load(true);
document.getElementById("copyBrief").onclick=async e=>{
  await navigator.clipboard.writeText(JSON.stringify(lastBrief||brief(),null,2));
  e.target.textContent="Copied ✓";setTimeout(()=>e.target.textContent="Copy JSON",1500);
};
document.getElementById("dlBrief").onclick=()=>{
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(lastBrief||brief(),null,2)],{type:"application/json"}));
  a.download="tailradar-agent-brief.json";a.click();URL.revokeObjectURL(a.href);
};
load(false).then(()=>{const d=new URLSearchParams(location.search).get("demo");if(!d)return;
 if(d==="momentum"||d==="volume"||d==="ath"||d==="trending"){document.querySelector(`#filters button[data-f="${d}"]`).click();window.scrollTo(0,520)}
 if(d==="board")window.scrollTo(0,520);
 if(d==="detail"){const t=document.querySelector(".tok");if(t)t.click();document.querySelector(".hero").style.display="none";document.getElementById("board").style.display="none";document.querySelector(".controls").style.display="none";window.scrollTo(0,0)}
 if(d==="brief"){showBrief();document.querySelector(".hero").style.display="none";document.getElementById("board").style.display="none";document.querySelector(".controls").style.display="none";window.scrollTo(0,0)}
 if(d==="method"){document.querySelector(".hero").style.display="none";document.getElementById("board").style.display="none";document.querySelector(".controls").style.display="none";window.scrollTo(0,0)}
});
