import*as G from"../geom.js";import{C,FONT,fl}from"../geom.js";import*as K from"./kit.js";

export function createStudio({desk}){
  return{
    title:"Partner · Team Desk",
    chrome:"none",
    paint(p,o){
      const c=p.ctx,s=K.sizes(p,o);
      const top=K.strip(p,o,"Partner · Team Desk","home",()=>desk.close())+s.pad*.5;
      const x=o.x+s.pad,w=Math.min(o.w-s.pad*2,s.fs*46);
      const narrow=!!o.phone||w<s.fs*32;
      let y=top;

      K.pill(c,x,y,"TEAM & PARTNER INTAKE ONLY",s.sm,s.fr,"#FFFFFF","#6D28D9");
      y+=fl(s.sm*2.4);

      const hSz=narrow?s.lg:s.xl;
      c.font=`700 ${hSz}px ${FONT.serif}`;
      for(const line of G.wrap(c,"Partner With The Syndicate",w)){
        K.txt(c,line,x,y,hSz,C.ink,s.fr,{weight:700,family:FONT.serif});
        y+=fl(hSz*1.15);
      }
      y+=fl(s.fs*.4);

      y=K.para(c,"Nocturne is a closed-door accelerator. Public self-serve token creation is disabled by design, all cohorts, NFTs, and alpha drops are vetted and deployed directly by the Nocturne team and partner developers.",x,y,w,s.fs,s.lh,C.inkSoft,s.fr)+s.pad*.7;

      y=K.para(c,"REQUIREMENTS FOR PARTNER LAUNCHES:\n• Base / EVM native deployment with verified source\n• Tiered allocation or perk for $NOCT holders\n• Transparent ETH liquidity & anti-rug guardrails",x,y,w,s.fs,s.lh,C.ink,s.fr,FONT.plex)+s.pad*.8;

      const bh=fl(s.fs*2.4),bw=narrow?fl((w-s.fs*.6)/2):fl(s.fs*12.5);
      K.btn(p,"pt:alpha",{x,y,w:bw,h:bh},"Active Drops",true,()=>desk.open("explore"));
      K.btn(p,"pt:docs",{x:x+bw+s.fs*.6,y,w:bw,h:bh},"Read Dossier",false,()=>desk.open("docs"));
    }
  };
}
