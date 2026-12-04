import*as G from"../geom.js";import{C,FONT,fl}from"../geom.js";import*as K from"./kit.js";import*as lb from"../wallet.js";

const TIERS=[
  {id:"T1",name:"TIER I · INITIATE",req:"TIER I",color:"#22D3EE",perk:"Terminal Dossier, Alpha Feed & Private Memos"},
  {id:"T2",name:"TIER II · OPERATOR",req:"TIER II",color:"#A855F7",perk:"Team & Partner Drops + Genesis NFT Vault Claims"},
  {id:"T3",name:"TIER III · INNER CIRCLE",req:"TIER III",color:"#10B981",perk:"Priority Allocations, Hardware Drops & Desk Access"}
];

const TOKENOMICS=[
  {name:"Genesis Burn",amount:"700,000,000",pct:"70.0%",share:0.70,color:"#A855F7"},
  {name:"Uniswap V4 LP",amount:"150,000,000",pct:"15.0%",share:0.15,color:"#22D3EE"},
  {name:"Burn Incentives Vault",amount:"75,000,000",pct:"7.5%",share:0.075,color:"#10B981"},
  {name:"Treasury / Admin Vault",amount:"75,000,000",pct:"7.5%",share:0.075,color:"#F472B6"}
];

const PREVIEW_PTS=[18,21,19,25,29,27,34,39,36,44,48,53,51,60,68,72,79,86];

export function createLaunch({desk}){
  let scroll=0,maxScroll=0,tab="overview";
  return{
    title:"$NOCT · Flagship",
    chrome:"none",
    wheel(dy){scroll=Math.max(0,Math.min(maxScroll,scroll+dy))},
    paint(p,o){
      const c=p.ctx,s=K.sizes(p,o);
      const top=K.strip(p,o,"$NOCT · Flagship","rocket",()=>desk.close())+s.pad*.4;
      const bottom=o.y+o.h-s.pad*.4;
      const x=o.x+s.pad,w=o.w-s.pad*2;
      const padX=Math.max(s.fs*.9,s.pad*.75);
      const narrow=!!o.phone||w<s.fs*32;

      const thTabs=K.tabs(p,x,top,[["overview","Overview"],["tokenomics","Tokenomics"],["chart","Chart & Market"]],tab,id=>{if(id!==tab){tab=id;scroll=0}},narrow?s.sm*.9:s.sm,"fl:tab:");
      const bodyTop=top+thTabs+fl(s.fs*.7);
      c.fillStyle="rgba(255,255,255,0.08)";
      c.fillRect(o.x,bodyTop-fl(s.fs*.35),o.w,Math.max(1,fl(s.dpr)));

      K.clipRect(c,o.x,bodyTop,o.w,bottom-bodyTop);
      const R0=p.regions.length;
      K.dragScroll(p,"fl:drag",{x:o.x,y:bodyTop,w:o.w,h:bottom-bodyTop},()=>scroll,v=>{scroll=Math.max(0,Math.min(maxScroll,v))});

      let y=bodyTop-scroll+s.pad*.3;

      if(tab==="tokenomics"){
        K.pill(c,x,y,"TOTAL SUPPLY · 1,000,000,000 $NOCT",s.sm,s.fr,"#FFFFFF","#6D28D9");
        y+=fl(s.sm*2.3);
        K.txt(c,"$NOCT TOKENOMICS",x,y,narrow?s.lg:s.xl,C.ink,s.fr,{weight:700,family:FONT.serif});
        y+=fl((narrow?s.lg:s.xl)*1.25);

        // Proportional Distribution Bar
        const barH=fl(s.fs*1.05),barGap=fl(s.fs*.25);
        let bx=x;
        const availW=w-barGap*(TOKENOMICS.length-1);
        for(const item of TOKENOMICS){
          const sw=Math.max(fl(s.fs*.6),fl(availW*item.share));
          G.fillRR(c,bx,y,sw,barH,fl(barH*.45),item.color);
          bx+=sw+barGap;
        }
        y+=barH+s.pad*.85;

        // Allocation Rows
        for(const item of TOKENOMICS){
          const rh=narrow?fl(s.fs*4.2):fl(s.fs*3.2);
          G.fillRR(c,x,y,w,rh,fl(s.fs*.45),C.bgAlt);
          G.strokeRR(c,x,y,w,rh,fl(s.fs*.45),"rgba(139,92,246,0.28)",Math.max(1,fl(s.dpr)));

          const dotR=fl(s.fs*.36);
          c.fillStyle=item.color;
          c.beginPath();
          c.arc(x+padX+dotR,y+(narrow?fl(s.fs*1.2):rh/2),dotR,0,Math.PI*2);
          c.fill();

          if(narrow){
            K.txt(c,item.name,x+padX+dotR*2+fl(s.fs*.6),y+fl(s.fs*1.2),s.fs,C.ink,s.fr,{weight:600,family:FONT.serif,baseline:"middle"});
            K.txt(c,item.pct,x+w-padX,y+fl(s.fs*1.2),s.sm,item.color,s.fr,{weight:700,family:FONT.plex,align:"right",baseline:"middle"});
            K.txt(c,`${item.amount} $NOCT`,x+padX+dotR*2+fl(s.fs*.6),y+fl(s.fs*2.95),s.sm,C.inkSoft,s.fr,{family:FONT.plex,baseline:"middle"});
          }else{
            K.txt(c,item.name,x+padX+dotR*2+fl(s.fs*.7),y+rh/2,s.fs,C.ink,s.fr,{weight:600,family:FONT.serif,baseline:"middle"});
            K.txt(c,item.pct,x+w-padX,y+rh/2,s.sm,item.color,s.fr,{weight:700,family:FONT.plex,align:"right",baseline:"middle"});
            K.txt(c,`${item.amount} $NOCT`,x+w-padX-fl(s.fs*5.5),y+rh/2,s.sm,C.inkSoft,s.fr,{family:FONT.plex,align:"right",baseline:"middle"});
          }
          y+=rh+fl(s.fs*.55);
        }
        y+=s.pad*.3;
      }else if(tab==="chart"){
        K.txt(c,"$NOCT / ETH MARKET",x,y,narrow?s.lg:s.xl,C.ink,s.fr,{weight:700,family:FONT.serif});
        y+=fl((narrow?s.lg:s.xl)*1.35);

        const chH=fl(s.fs*(narrow?10.5:12.5));
        G.fillRR(c,x,y,w,chH,fl(s.fs*.5),C.bgAlt);
        G.strokeRR(c,x,y,w,chH,fl(s.fs*.5),"rgba(139,92,246,0.35)",Math.max(1,fl(s.dpr)));
        K.txt(c,"$NOCT · SIGNAL",x+padX,y+fl(s.fs*.85),s.sm,C.inkMuted,s.fr,{weight:600,family:FONT.plex});
        K.txt(c,"AWAITING CA",x+w-padX,y+fl(s.fs*.85),s.sm,"#22D3EE",s.fr,{weight:600,family:FONT.plex,align:"right"});
        K.spark(c,PREVIEW_PTS,x+padX,y+fl(s.fs*2.8),w-padX*2,chH-fl(s.fs*4.0),"#A855F7",Math.max(2,fl(s.dpr*1.6)));
        y+=chH+s.pad*.8;

        const bh=fl(s.fs*2.4),bw=narrow?fl((w-s.fs*.6)/2):fl(s.fs*12);
        K.btn(p,"fl:dex",{x,y,w:bw,h:bh},"DexScreener",true,()=>window.open("https://dexscreener.com/base","_blank","noopener"));
        K.btn(p,"fl:uni",{x:x+bw+s.fs*.6,y,w:bw,h:bh},"Buy NOCT",false,()=>window.open("https://app.uniswap.org/","_blank","noopener"));
        y+=bh+s.pad;
      }else{
        K.pill(c,x,y,"COHORT 01 · NOCTURNE",s.sm,s.fr,"#FFFFFF","#6D28D9");
        y+=fl(s.sm*2.3);
        K.txt(c,"NOCTURNE ($NOCT)",x,y,narrow?s.lg:s.xl,C.ink,s.fr,{weight:700,family:FONT.serif});
        y+=fl((narrow?s.lg:s.xl)*1.25);
        y=K.para(c,"The genesis key to The Clandestine Accelerator. No public launchpad noise: only curated team & partner drops, gated NFTs, and private syndicate access.",x,y,Math.min(w,s.fs*46),s.fs,s.lh,C.inkSoft,s.fr)+s.pad*.7;

        const ws=lb.current();
        const bw=narrow?w-padX*2:fl(s.fs*12.5),bh=fl(s.fs*2.4);
        const msgStr=ws?"Active Tier: TIER I · INITIATE (Syncing on-chain status...)":"Connect your wallet to verify your $NOCT holder tier and unlock gated drops.";
        const textW=narrow?w-padX*2:Math.max(s.fs*10,w-bw-padX*3);
        const msgLines=K.linesOf(c,msgStr,textW,s.fs,FONT.serif).length;
        const textBlockH=fl(s.fs*1.5)+msgLines*s.lh;
        const cardH=narrow?fl(s.fs*1.1)+textBlockH+fl(s.fs*.9)+bh+fl(s.fs*1.0):Math.max(fl(s.fs*5.4),fl(s.fs*1.0)+textBlockH+fl(s.fs*1.0));

        G.fillRR(c,x,y,w,cardH,fl(s.fs*.5),C.bgAlt);
        G.strokeRR(c,x,y,w,cardH,fl(s.fs*.5),ws?"#22D3EE":"rgba(139,92,246,0.45)",Math.max(1,fl(s.dpr)));
        K.txt(c,ws?`WALLET: ${lb.short(ws.wallet)}`:"WALLET STATUS: NOT CONNECTED",x+padX,y+fl(s.fs*.95),s.sm,ws?"#22D3EE":C.inkMuted,s.fr,{weight:600,family:FONT.plex});
        K.para(c,msgStr,x+padX,y+fl(s.fs*2.3),textW,s.fs,s.lh,C.ink,s.fr);
        const bx=narrow?x+padX:x+w-bw-padX;
        const by=narrow?y+cardH-bh-fl(s.fs*.9):y+fl((cardH-bh)/2);
        K.btn(p,"fl:wal",{x:bx,y:by,w:bw,h:bh},ws?"Disconnect":"Connect Wallet",!ws,()=>{
          if(ws)lb.disconnect();else desk.open("wallet",{next:"launch"});
          desk.invalidate();
        });
        y+=cardH+s.pad*.8;

        K.txt(c,"HOLDER TIERS (CATEGORIZED ACCESS)",x,y,s.sm,C.inkMuted,s.fr,{weight:600,family:FONT.plex});
        y+=fl(s.fs*1.6);
        for(const t of TIERS){
          const perkW=w-padX*2;
          const pLines=K.linesOf(c,t.perk,perkW,s.fs,FONT.serif).length;
          const th=fl(s.fs*2.9)+pLines*s.lh+fl(s.fs*.75);
          G.fillRR(c,x,y,w,th,fl(s.fs*.45),"rgba(255,255,255,0.03)");
          G.strokeRR(c,x,y,w,th,fl(s.fs*.45),"rgba(139,92,246,0.28)",Math.max(1,fl(s.dpr)));
          K.pill(c,x+padX,y+fl(s.fs*.75),t.name,s.sm,s.fr,"#07080E",t.color);
          K.txt(c,t.req,x+w-padX,y+fl(s.fs*.9),s.sm,C.ink,s.fr,{weight:600,family:FONT.plex,align:"right"});
          K.para(c,t.perk,x+padX,y+fl(s.fs*2.75),perkW,s.fs,s.lh,C.inkSoft,s.fr);
          y+=th+fl(s.fs*.6);
        }
        y+=s.pad*.4;

        K.txt(c,"ECOSYSTEM UTILITY",x,y,s.sm,C.inkMuted,s.fr,{weight:600,family:FONT.plex});
        y+=fl(s.fs*1.5);
        y=K.para(c,"• $NOCT is the community utility key for NOCT/OS, Alpha Drops, and the NFT Vault.\n• Higher holder tiers unlock deeper syndicate allocations, private memos, and partner releases.",x,y,Math.min(w,s.fs*46),s.fs,s.lh,C.inkSoft,s.fr)+s.pad*.6;

        const qbw=narrow?fl((w-s.fs*.6)/2):fl(s.fs*11.5);
        K.btn(p,"fl:alpha",{x,y,w:qbw,h:bh},"Alpha Drops",true,()=>desk.open("explore"));
        K.btn(p,"fl:vault",{x:x+qbw+s.fs*.6,y,w:qbw,h:bh},"NFT Vault",false,()=>desk.open("market"));
        y+=bh+s.pad;
      }

      c.restore();
      K.clipRegions(p,R0,bodyTop,bottom);
      maxScroll=Math.max(0,y+scroll-bottom);
    }
  };
}
