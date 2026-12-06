let site={ca:"0x0000000000000000000000000000000000000000",x:"Nocturne_OS",tg:"Nocturne_Token",dc:""};
let started=false;
async function read(fetchImpl=globalThis.fetch){
  try{
    const r=await fetchImpl("api/site",{cache:"no-store"});
    if(!r.ok)return;
    const j=await r.json();
    const next={
      ca:typeof j?.ca==="string"&&j.ca?j.ca:site.ca,
      x:typeof j?.x==="string"?j.x.replace(/^@/,""):site.x,
      tg:typeof j?.tg==="string"?j.tg.replace(/^@/,""):site.tg,
      dc:typeof j?.dc==="string"?j.dc:site.dc
    };
    if(next.ca===site.ca&&next.x===site.x&&next.tg===site.tg&&next.dc===site.dc)return;
    site=next;
    const desk=globalThis.window?.__modDesk;
    if(desk)desk.dirty=true;
  }catch{}
}
const short=a=>a.length>12?`${a.slice(0,6)}…${a.slice(-4)}`:a;
function siteRows(copiedAt=0,now=Date.now()){
  if(!started){started=true;void read();setInterval(read,6e4)}
  return[
    {id:"site:x",icon:"xbrand",label:"X",right:site.x?"@"+site.x:"TBD",href:site.x?"https://x.com/"+site.x:"https://x.com"},
    {id:"site:tg",icon:"telegram",label:"Telegram",right:site.tg?"@"+site.tg:"TBD",href:site.tg?"https://t.me/"+site.tg:"https://t.me"},
    {id:"site:dc",icon:"discord",label:"Discord",right:site.dc?"JOIN":"TBD",href:site.dc||"https://discord.com"},
    {id:"site:ca",label:"$NOCT CA",right:now-copiedAt<1500?"COPIED":short(site.ca),copy:site.ca}
  ];
}
async function copyText(text){try{await navigator.clipboard.writeText(text);return true}catch{return false}}
export{copyText,siteRows};
