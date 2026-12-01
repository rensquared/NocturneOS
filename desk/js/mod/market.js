import*as G from"../geom.js";import{C,FONT,fl}from"../geom.js";import*as K from"./kit.js";import*as lb from"../wallet.js";

const VAULT_ITEMS=[
  {id:"nft-sigil",badge:"TIER II+ · NFT",color:"#A855F7",title:"Nocturne Genesis Sigil (ERC-721)",desc:"On-chain membership crest. Unlocks gated partner drops and physical-redeemable syndicate artifacts."},
  {id:"nft-key",badge:"TIER I+ · PASS",color:"#22D3EE",title:"Midnight Terminal Pass",desc:"Tier I+ holders unlock encrypted research memos, private channels, and community utilities."},
  {id:"alloc-02",badge:"TIER III · ALLOCATION",color:"#10B981",title:"Cohort 02 Priority Seat",desc:"Guaranteed priority access for upcoming team and partner launches."},
  {id:"merch-drop",badge:"TIER III · ARTIFACT",color:"#F472B6",title:"Syndicate Hardware & Merch Drop",desc:"Limited physical collectibles redeemable exclusively by Inner Circle holders."}
];

export function createMarket({desk}){
  let scroll=0,maxScroll=0,filter="ALL";
  return{
    title:"Vault · Tiered NFTs & Perks",
    chrome:"none",
    wheel(dy){scroll=Math.max(0,Math.min(maxScroll,scroll+dy))},
    paint(p,o){
      const c=p.ctx,s=K.sizes(p,o);
      const top=K.strip(p,o,"Vault · Tiered NFTs & Perks","store",()=>desk.close())+s.pad*.4;
      const bottom=o.y+o.h-s.pad*.4;
      const x=o.x+s.pad,w=o.w-s.pad*2;
      const padX=Math.max(s.fs*.9,s.pad*.65);
      const narrow=!!o.phone||w<s.fs*32;

      K.clipRect(c,o.x,top,o.w,bottom-top);
      const R0=p.regions.length;
      K.dragScroll(p,"vt:drag",{x:o.x,y:top,w:o.w,h:bottom-top},()=>scroll,v=>{scroll=Math.max(0,Math.min(maxScroll,v))});

      let y=top-scroll+s.pad*.2;
      y=K.chips(p,x,y,w,[["ALL","All Vault"],["TIER I+","Tier I+"],["TIER II+","Tier II+"],["TIER III","Tier III"]],filter,id=>{filter=id},s.sm,"vt:f:")+s.pad*.6;

      const ws=lb.current();
      const descLh=fl(s.sm*1.42);
      for(const it of VAULT_ITEMS){
        if(filter!=="ALL"&&!it.badge.includes(filter))continue;
        const innerW=w-padX*2;
        const dLines=K.linesOf(c,it.desc,innerW,s.sm,FONT.ui).length;
        const ch=fl(s.fs*3.8)+dLines*descLh+fl(s.fs*.85);
        G.fillRR(c,x,y,w,ch,fl(s.fs*.45),C.bgAlt);
        G.strokeRR(c,x,y,w,ch,fl(s.fs*.45),"rgba(139,92,246,0.30)",Math.max(1,fl(s.dpr)));
        K.pill(c,x+padX,y+fl(s.fs*.75),it.badge,s.sm,s.fr,"#07080E",it.color);
        K.txt(c,K.fit(c,it.title,innerW,s.fs*1.05,FONT.serif,600),x+padX,y+fl(s.fs*2.35),s.fs*1.05,C.ink,s.fr,{weight:600,family:FONT.serif});
        K.para(c,it.desc,x+padX,y+fl(s.fs*3.85),innerW,s.sm,descLh,C.inkSoft,s.fr,FONT.ui);
        y+=ch+fl(s.fs*.55);
      }

      const bh=fl(s.fs*2.4),bw=narrow?w:fl(s.fs*13.5);
      K.btn(p,"vt:wal",{x,y:y+s.pad*.2,w:bw,h:bh},ws?`Verified: ${lb.short(ws.wallet)}`:"Connect Wallet to Claim",true,()=>{
        if(!ws)desk.open("wallet",{next:"market"});
      });
      y+=bh+s.pad;

      c.restore();
      K.clipRegions(p,R0,top,bottom);
      maxScroll=Math.max(0,y+scroll-bottom);
    }
  };
}
