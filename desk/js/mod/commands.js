import{usd}from"./format.js";import{ensure,ready,coins,coin}from"./data.js";
const NOT_UP="The desktop is not up yet: type startx (or press F11) first.";
const desktopUp=()=>!window.__retro||window.__retro.mode==="desktop";
const col=(s,n)=>(s.length>n-1?s.slice(0,n-2)+"…":s).padEnd(n);
function addModCommands(add,C){
  add("manifesto","read the Nocturne manifesto",()=>[
    [{t:"NOCTURNE · THE CLANDESTINE ACCELERATOR",c:C.yellow}],
    [{t:"Not a public launchpad. A closed door.",c:C.cyan}],
    [{t:"Built after midnight. Settled on-chain.",c:C.fg}],
    [{t:"Cohort 01 ($NOCT) is the key to the desk.",c:C.dim}]
  ]);
  add("cohort","inspect Cohort 01 ($NOCT)",()=>{
    if(!desktopUp())return NOT_UP;
    window.__modDesk?.open("launch");
    return"Opening Cohort 01 ($NOCT)..."
  });
  add("apply","open Syndicate Intake",()=>{
    if(!desktopUp())return NOT_UP;
    window.__modDesk?.open("studio");
    return"Opening Syndicate Intake..."
  });
  add("ca","print $NOCT contract status",()=>[
    [{t:"$NOCT Contract: ",c:C.dim},{t:"Pending deployment (Base)",c:C.cyan}],
    [{t:"Use Settings -> $NOCT CA to copy once live.",c:C.dim}]
  ]);
  add("coins","list syndicate cohorts & tokens",()=>{
    ensure();
    if(!ready())return"Syncing syndicate ledger. Try again in a second.";
    const list=coins({sort:"cap"});
    if(!list.length)return"No cohorts listed yet. Cohort 01 ($NOCT) initializes first.";
    return list.map(k=>[{t:col("$"+k.symbol,9),c:C.cyan},{t:col(k.name,16),c:C.fg},{t:usd(k.market_cap_usd).padStart(9),c:C.yellow},{t:k.sample?"  cohort":"",c:C.dim}])
  });
  add("coin","open a cohort token: coin <TICKER>",a=>{
    ensure();
    const k=coin(a[0]||"");
    if(!k)throw new Error(a[0]?`${a[0]}: no such cohort`:"usage: coin <TICKER>");
    if(!desktopUp())return NOT_UP;
    window.__modDesk?.open("coin",k.mint);
    return`Opening $${k.symbol}.`
  });
  add("launch","open Cohort 01 terminal",()=>{
    if(!desktopUp())return NOT_UP;
    window.__modDesk?.open("launch");
    return"Opening Cohort 01."
  });
}
export{addModCommands};
