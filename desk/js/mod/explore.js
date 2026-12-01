import*as G from"../geom.js";import{C,FONT,fl}from"../geom.js";import*as K from"./kit.js";import*as lb from"../wallet.js";

const DROPS=[
  {id:"cohort-01",tag:"LIVE · COHORT 01",tagBg:"#10B981",title:"NOCTURNE ($NOCT)",tier:"OPEN",desc:"Genesis syndicate key. Unlocks NOCT/OS, tiered vault NFTs, and priority access to upcoming team and partner drops."},
  {id:"partner-02",tag:"TIER II+ · UPCOMING",tagBg:"#A855F7",title:"PROJECT VESPERS · PARTNER DROP",tier:"TIER II+",desc:"Curated nocturnal release incubated by the Nocturne team and partner builders. Early access reserved for Operator+ holders."},
  {id:"partner-03",tag:"TIER III · CLASSIFIED",tagBg:"#22D3EE",title:"BLACKBOX LABS · INNER CIRCLE",tier:"TIER III",desc:"Closed-door syndicate release. Reserved exclusively for Inner Circle holders."}
];

export function createExplore({desk}){
  let scroll=0,maxScroll=0,selected=DROPS[0].id;
  return{
    title:"Alpha · Team & Partner Drops",
    chrome:"none",
    wheel(dy){scroll=Math.max(0,Math.min(maxScroll,scroll+dy))},
    paint(p,o){
      const c=p.ctx,s=K.sizes(p,o);
      const top=K.strip(p,o,"Alpha · Team & Partner Drops","network",()=>desk.close())+s.pad*.4;
      const bottom=o.y+o.h-s.pad*.4;
      const x=o.x+s.pad,w=o.w-s.pad*2;
      const padX=Math.max(s.fs*.9,s.pad*.65);
      const narrow=!!o.phone||w<s.fs*32;

      K.clipRect(c,o.x,top,o.w,bottom-top);
      const R0=p.regions.length;
      K.dragScroll(p,"al:drag",{x:o.x,y:top,w:o.w,h:bottom-top},()=>scroll,v=>{scroll=Math.max(0,Math.min(maxScroll,v))});

      let y=top-scroll+s.pad*.4;
      K.txt(c,"CURATED LAUNCHES (TEAM & PARTNERS ONLY)",x,y,s.sm,C.inkMuted,s.fr,{weight:600,family:FONT.plex});
      y+=fl(s.fs*1.5);
      y=K.para(c,"Nocturne does not allow unvetted public coin creation. Every drop below is curated and launched directly by the core team and strategic partners for qualified holders.",x,y,Math.min(w,s.fs*46),s.fs,s.lh,C.inkSoft,s.fr)+s.pad*.6;

      const ws=lb.current();
      const descLh=fl(s.sm*1.42);
      for(const d of DROPS){
        const active=selected===d.id;
        const innerW=w-padX*2;
        const dLines=K.linesOf(c,d.desc,innerW,s.sm,FONT.ui).length;
        const titleSz=narrow?s.fs*1.1:s.lg*0.82;
        const ch=fl(s.fs*3.8)+dLines*descLh+fl(s.fs*.85);
        G.fillRR(c,x,y,w,ch,fl(s.fs*.45),active?C.bgAlt:"rgba(255,255,255,0.03)");
        G.strokeRR(c,x,y,w,ch,fl(s.fs*.45),active?"#A855F7":"rgba(139,92,246,0.25)",Math.max(1,fl(s.dpr)));
        K.pill(c,x+padX,y+fl(s.fs*.75),d.tag,s.sm,s.fr,"#07080E",d.tagBg);
        K.txt(c,`REQ: ${d.tier}`,x+w-padX,y+fl(s.fs*.85),s.sm,C.inkMuted,s.fr,{weight:600,family:FONT.plex,align:"right"});
        K.txt(c,K.fit(c,d.title,innerW,titleSz,FONT.serif,600),x+padX,y+fl(s.fs*2.35),titleSz,C.ink,s.fr,{weight:600,family:FONT.serif});
        K.para(c,d.desc,x+padX,y+fl(s.fs*3.85),innerW,s.sm,descLh,C.inkSoft,s.fr,FONT.ui);
        p.region({id:"al:"+d.id,x,y,w,h:ch,cursor:"pointer",onClick:()=>{selected=d.id}});
        y+=ch+fl(s.fs*.6);
      }

      const bh=fl(s.fs*2.4),bw=narrow?w:fl(s.fs*13.5);
      K.btn(p,"al:wal",{x,y:y+s.pad*.2,w:bw,h:bh},ws?`Wallet Linked (${lb.short(ws.wallet)})`:"Connect Wallet to Unlock",true,()=>{
        if(!ws)desk.open("wallet",{next:"explore"});
      });
      y+=bh+s.pad;

      c.restore();
      K.clipRegions(p,R0,top,bottom);
      maxScroll=Math.max(0,y+scroll-bottom);
    }
  };
}
