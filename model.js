const Model=(()=>{
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sig=x=>1/(1+Math.exp(-x));
const hash=(a,b=0)=>{let h=Math.imul(a|0,374761393)^Math.imul(b|0,668265263);h=Math.imul(h^h>>>13,1274126177);h^=h>>>16;h=Math.imul(h,2246822519);return((h^h>>>13)>>>0)/4294967296};
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const KG=2.2046;
/* days are whole numbers: days since 1 Jan 1970 of the local calendar date */
const toDay=(y,m,d)=>Math.round(Date.UTC(y,m-1,d)/864e5),dateOf=n=>new Date(n*864e5);
const doyOf=n=>{const d=dateOf(n);return n-Math.round(Date.UTC(d.getUTCFullYear(),0,1)/864e5)+1};
/* Puget Sound monthly normals, deg C and share of days with rain (rounded) */
const HI=[9,10,12,15,19,21.5,25.5,25.5,21.5,15.5,11,8.5],LO=[3,3,4,6,9,11.5,14,14,11.5,8,5,3],RN=[.58,.54,.54,.47,.35,.29,.15,.15,.28,.46,.6,.58];
const mon=(a,doy)=>{const x=(doy-15)/30.44,i=Math.floor(x),f=x-i,g=k=>a[(k%12+12)%12];return g(i)*(1-f)+g(i+1)*f};
const local=c=>Math.abs(c.lat-47.5)<3&&c.lon<-121&&c.lon>-125;
function weather(n,c){
  const real=c.wx&&c.wx[n];if(real)return real;
  let d=doyOf(n);const k=Math.round((c.lat+c.lon)*10);
  let nz=0;for(let i=-3;i<=3;i++)nz+=(hash(n+i,k)-.5)*(4-Math.abs(i));nz*=.9;
  let hi,lo,r;
  if(local(c)){hi=mon(HI,d);lo=mon(LO,d);r=mon(RN,d)}
  else{const a=Math.abs(c.lat),s=c.lat<0?d+182:d,m=28-.0082*a*a,amp=.27*a;const t=m-amp*Math.cos((s-22)/365*6.283);hi=t+6;lo=t-5;r=.3}
  const wet=hash(n,k+9)<r?1:0;
  return{hi:hi+nz*(wet?.4:1)-(wet?1.5:0),lo:lo+nz*.5+(wet?1:-.5),rain:wet?1+hash(n,k+5)*9:0,wind:5+hash(n,k+3)*(wet?24:14),cloud:wet?.75+.25*hash(n,k+2):hash(n,k+2)*.8,est:true}}
const tempAt=(w,h)=>{const m=(w.hi+w.lo)/2,a=(w.hi-w.lo)/2;return m+a*Math.cos((h-15.5)/(h>5.5&&h<15.5?10:14)*Math.PI*(h<5.5?(h+24-15.5)/(h-15.5):1))};
const rainAt=(w,n,h)=>w.rain>0&&hash(n,100+Math.floor(h/3))<clamp(w.rain/9,.25,.85)?clamp(w.rain/8,.25,1):0;
function sun(n,h,lat){const dc=-.4093*Math.cos(6.2832*(doyOf(n)+10)/365),ha=(h-12)*.2618,la=lat*.01745;
  const s=Math.sin(la)*Math.sin(dc)+Math.cos(la)*Math.cos(dc)*Math.cos(ha),el=Math.asin(s);
  const az=Math.atan2(Math.sin(ha),Math.cos(ha)*Math.sin(la)-Math.tan(dc)*Math.cos(la));return{el,az}}
/* share of foragers that will fly, 0 to 1, at solar hour h */
function flight(w,n,h,lat){const t=tempAt(w,h),el=sun(n,h,lat).el*57.3;
  return clamp((t-10)/7)*(t>37?.5:1)*clamp((el+1)/9)*(rainAt(w,n,h)?.04:1)*clamp(1-(w.wind-18)/25)}
const flightHours=(w,n,lat)=>{let s=0;for(let h=4.5;h<22;h++)s+=flight(w,n,h,lat);return s};
const sd=(d,c)=>c.lat<0?(d+182)%365:d;
const season=(d)=>{const s=sig((d-82)/13)*sig((232-d)/24);return s<.025?0:s};
const G=(d,m,s)=>Math.exp(-((d-m)**2)/(2*s*s));
/* relative nectar supply by day of year: maple, spring bloom, blackberry, summer, late fall */
const bloom=d=>.3*G(d,105,11)+.35*G(d,128,13)+G(d,166,15)+.4*G(d,203,18)+.16*G(d,255,15)+(d>80&&d<265?.05:0);
const pollenFlow=d=>clamp(.5*G(d,65,18)+.8*G(d,115,28)+.8*G(d,175,35)+.5*G(d,250,25));
const sum=(a,i=0,j=a.length)=>{let s=0;for(;i<j;i++)s+=a[i];return s};
/* frame conversions, deep frame, both sides */
const U={bees:2000,brood:5000,honey:6/KG,pollen:.9,medium:.66};
function fresh(b,c,r,n){ // b: baseline evaluation
  const d=sd(doyOf(n),c),s=season(d),z=()=>Math.exp((r()+r()+r()-1.5)*.35);
  const A=(b.bees??8)*U.bees*z(),cap=(b.capped??s*6)*U.brood*z(),op=(b.open??s*4)*U.brood*z(),m100=(b.mites??1.2)*(b.mites==null?z()**3:z()**1.5);
  const wf=d>250||d<60?clamp(sig((d-255)/9)+(d<60?1:0)):0;
  const p={W:new Float64Array(21),D:new Float64Array(24),Mw:new Float64Array(12),Md:new Float64Array(14),H:A*(1-wf)*.68,F:A*(1-wf)*.32,B:A*wf,sN:.0,sB:0,
    P:A*m100/100,honey:(b.honey??40)/KG*z(),pollen:(b.pollen??1)*U.pollen,deep:b.deeps??2,med:b.mediums??0,tr:null,dead:false,starved:false,
    q:.95*z()**.5,kF:z()**.8,kM:z()**.7,kV:z()**.6,gap:b.queen==='none'?30:0,dth:0};
  for(let i=0;i<9;i++)p.W[i]=op/9;for(let i=9;i<21;i++)p.W[i]=cap/12;
  const mb=p.P*1.6*clamp(cap/9000);for(let i=0;i<12;i++)p.Mw[i]=mb/12;
  if(d>95&&d<215)for(let i=0;i<24;i++)p.D[i]=cap/12*.06;
  p.sN=p.sB=clamp(m100/100*2.2,0,.6);return p}
const adults=p=>p.H+p.F+p.B,open=p=>sum(p.W,0,9),capped=p=>sum(p.W,9,21),m100=p=>{const a=adults(p);return a>50?clamp(100*p.P/a,0,60):0};
/* treatment strength: daily loss of exposed mites, daily loss in cells, days. Assumed values. */
const TR={oav:[.9,0,1,'Oxalic acid, single treatment'],oadrib:[.93,0,1,'Oxalic acid, dribble'],formic:[.17,.11,14,'Formic acid'],thymol:[.1,0,28,'Thymol'],amitraz:[.13,0,42,'Amitraz strips'],hops:[.09,0,21,'Hop acids']};
function manage(p,e){
  if(e.kind==='feed')p.honey+=(+e.lb||0)/KG/.8*(e.form==='dry'?.85:.95),p.pollen+=(+e.patty||0)/KG*.5;
  if(e.kind==='treat')p.tr={t:TR[e.product]||TR.oav,left:(TR[e.product]||TR.oav)[2]};
  if(e.kind==='harvest')p.honey=Math.max(0,p.honey-(+e.lb||0)/KG);
  if(e.kind==='boxes'){p.deep=+e.deeps;p.med=+e.mediums}
  if(e.kind==='swarm'){p.H*=.45;p.F*=.4;p.B*=.5;p.P*=.45;p.honey=Math.max(0,p.honey-2);p.gap=24}
  if(e.kind==='requeen'){p.q=.95;p.gap=4}
  if(e.kind==='queenloss')p.gap=e.days||30}
const RW=.72,RD=1.9;
function step(p,w,n,c,fh,fut){
  if(p.dead){p.dth=0;return}
  const d=sd(doyOf(n),c),s=season(d),A=adults(p),tm=(w.hi+w.lo)/2,N=p.H+p.F;
  const nurse=p.H+.6*p.B+.25*p.F,brood=sum(p.W)+sum(p.D);
  const cells=(p.deep*10*6600+p.med*10*4200)*.5;
  let eggs=1600*p.q*s*clamp(p.honey/3,.05,1)*clamp(.6+p.pollen/.8,.6,1);
  if(p.gap>0){p.gap--;eggs=0}
  eggs=Math.max(0,Math.min(eggs,3*nurse-brood,cells-brood));
  const over=brood>3*nurse?clamp(3*nurse/brood+.0,.6,1):1,pk=p.pollen<=0?.975:1;
  const eW=p.W[20]*.999,eD=p.D[23]*.998;
  for(let i=20;i>0;i--)p.W[i]=p.W[i-1]*(i<=3?.97:i<=9?.99*over*pk:.999);
  for(let i=23;i>0;i--)p.D[i]=p.D[i-1]*(i<=3?.93:i<=10?.98*over:.999);
  const dr=d>90&&d<205&&A>12000?.06:0;p.W[0]=eggs*(1-dr);p.D[0]=eggs*dr;
  /* varroa: emerge, age, then enter cells about to be capped */
  const mW=p.Mw[11],mD=p.Md[13],ew=Math.max(eW,1),ed=Math.max(eD,1),iw=1-Math.exp(-mW/ew);
  const r1=RW*p.kV/(1+.25*mW/ew),r2=RD*p.kV/(1+.12*mD/ed);
  for(let i=11;i>0;i--)p.Mw[i]=p.Mw[i-1];for(let i=13;i>0;i--)p.Md[i]=p.Md[i-1];
  p.P+=mW*(1+r1)*.7+mD*(1+r2)*.75;
  const cw=p.W[9],cd=p.D[10],g=Math.max(A,200)*.125,x=.56*cw+6.49*cd,inv=p.P*(1-Math.exp(-x/g));
  p.Mw[0]=x>1?inv*.56*cw/x:0;p.Md[0]=x>1?inv*6.49*cd/x:0;p.P-=x>1?inv:0;
  p.P*=1-(brood>500?.006:.002);if(d>205&&d<290)p.P+=1.5*p.kV*clamp(fh/4);
  if(p.tr){const[t1,t2]=p.tr.t;p.P*=1-t1;for(let i=0;i<12;i++)p.Mw[i]*=1-t2;for(let i=0;i<14;i++)p.Md[i]*=1-t2;if(--p.tr.left<=0)p.tr=null}
  /* adults */
  const wf=clamp(sig((d-252)/9)+(d<55?1:0)),sp=d<170?sig((d-72)/9):0,e=eW*(1-.2*iw),sick=.85*iw;
  p.sN=N>1?(p.sN*N+sick*e*(1-wf))/(N+e*(1-wf)):sick;p.sB=p.B>1?(p.sB*p.B+sick*e*wf)/(p.B+e*wf):sick;
  p.H+=e*(1-wf);p.B+=e*wf;
  const act=clamp(fh/4),T=p.H+p.F,R=T>0?clamp(.25-.75*p.F/T,0,.25)*act:0,rec=p.H*R;p.H-=rec;p.F+=rec;
  const toB=p.H*.05*wf;p.H-=toB;p.B+=toB;const out=p.B*.045*sp*act;p.B-=out;p.F+=out;
  const vN=1+2.5*p.sN,vB=1+4*p.sB,small=p.B+N<6000&&tm<9?.006*(1-(p.B+N)/6000):0;
  const dF=p.F*clamp((.0105*Math.min(fh,9)+.014)*p.kM*(.6+.4*vN)),dH=p.H*clamp(.004*vN*p.kM+small),dB=p.B*clamp(.004*vB*p.kM+.0012*fh+small);
  p.F-=dF;p.H-=dH;p.B-=dB;p.P*=1-.4*(dF+dH+dB)/Math.max(A,1);p.dth=dF*.04+dH+dB*.8;
  /* stores, kg */
  const A2=adults(p),lar=sum(p.W,3,9);
  p.honey+=(p.F+.3*p.B*sp)*fh*bloom(d)*1.35e-5*p.kF*(c.forage??1)-(A2*(.55e-5+.3e-5*clamp(brood/8000))+lar*1.9e-5+(tm<10?.0012*(10-tm):0));
  p.pollen+=p.F*fh*pollenFlow(d)*5.5e-6*p.kF-e*1.3e-4;p.pollen=clamp(p.pollen,0,5);
  const room=(p.deep*10*2.9+p.med*10*1.95)*.92-(brood/6600)*2.9+(fut?60:0);
  if(p.honey>room)p.honey=Math.max(room,0);
  if(p.honey<=0){p.honey=0;p.starved=true;p.H*=.7;p.F*=.7;p.B*=.7;p.dth+=A2*.3;for(let i=0;i<9;i++)p.W[i]*=.6}
  if(adults(p)<900){p.dead=true;p.H=p.F=p.B=0;p.W.fill(0);p.D.fill(0);p.Mw.fill(0);p.Md.fill(0);p.P=0}}
const perMin=(F,act)=>F*act*.011;
const KEY={bees:['Frames of bees',adults,U.bees,400],open:['Frames of open brood',open,U.brood,600],capped:['Frames of capped brood',capped,U.brood,600],honey:['Honey, pounds',p=>p.honey,1/KG,1],pollen:['Frames of pollen',p=>p.pollen,U.pollen,.2],mites:['Mites per 100 bees',m100,1,.4]};
const med=a=>{const b=[...a].sort((x,y)=>x-y);return b[b.length>>1]};
const clone=p=>({...p,W:p.W.slice(),D:p.D.slice(),Mw:p.Mw.slice(),Md:p.Md.slice(),tr:p.tr&&{...p.tr}});
function scaleA(p,k){p.H*=k;p.F*=k;p.B*=k}
function correct(P,ev,r){ // compare first, then weight, resample and pull the hive states toward what was found
  const keys=Object.keys(KEY).filter(k=>ev[k]!=null&&ev[k]!==''),err=[];
  if(!keys.length)return{P,err};const lw=P.map(()=>0);
  for(const k of keys){const[l,f,u,o]=KEY[k],ob=ev[k]*u,v=P.map(f);err.push({key:k,label:l,model:med(v)/u,found:+ev[k]});
    const s=k==='mites'?.6:.45;v.forEach((x,i)=>lw[i]-=clamp(Math.log((x+o)/(ob+o))**2/(2*s*s),0,6))}
  const mx=Math.max(...lw),w=lw.map(x=>Math.exp(x-mx)),tot=sum(w),Q=[];let u=r()/P.length,j=0,cu=w[0]/tot;
  for(let i=0;i<P.length;i++){while(u>cu&&j<P.length-1)cu+=w[++j]/tot;const p=clone(P[j]),z=()=>Math.exp((r()+r()-1)*.2);
    p.q*=z();p.kF*=z();p.kM*=z();p.kV*=z();
    for(const k of keys){const[,f,un,o]=KEY[k],ob=ev[k]*un,x=f(p),y=x*((ob+o)/(x+o))**.88*Math.exp((r()+r()-1)*(k==='mites'?.75:.32)),q=x>0?y/x:1;
      if(k==='bees'){const m=m100(p);scaleA(p,q);if(!keys.includes('mites'))p.P=m*adults(p)/100}
      if(k==='open'){if(x>50)for(let i=0;i<9;i++)p.W[i]*=q;else for(let i=0;i<9;i++)p.W[i]=ob/9}
      if(k==='capped'){if(x>50)for(let i=9;i<21;i++)p.W[i]*=q;else for(let i=9;i<21;i++)p.W[i]=ob/12}
      if(k==='honey')p.honey=x<.1?ob:y;if(k==='pollen')p.pollen=ob*.9+x*.1;
      if(k==='mites'){const t=adults(p)*(y||ob)/100,h=p.P>1?t/p.P:1;p.P=t;for(let i=0;i<12;i++)p.Mw[i]*=h;for(let i=0;i<14;i++)p.Md[i]*=h;p.sN=p.sB=clamp(y/100*2.2,p.sB*.5,.7)}}
    if(p.dead&&keys.includes('bees')&&ev.bees>0)Object.assign(p,fresh(ev,{lat:47},r,ev.day));
    if(ev.queen==='none')p.gap=Math.max(p.gap||0,30);if(ev.queen==='seen'&&p.gap>6)p.gap=3;
    Q.push(p);u+=1/P.length}
  return{P:Q,err}}
function run(c,events,today,horizon=270,size=60,truth){
  const ev=[...events].sort((a,b)=>a.day-b.day||(a.at||0)-(b.at||0)),b=ev.find(e=>e.kind==='start');if(!b)return null;
  const r=rng(c.seed||7),start=b.day,end=today+horizon,out=[],errs=[],obs=[];
  let P=Array.from({length:size},()=>fresh(b,c,r,start));
  if(truth)P=[Object.assign(fresh(b,c,()=>.5,start),truth)];
  const q=(a,f)=>a[Math.min(a.length-1,Math.floor(f*a.length))];
  for(let n=start;n<=end;n++){
    const w=weather(n,c),fh=flightHours(w,n,c.lat);
    if(n>start)for(const p of P)step(p,w,n,c,fh,n>today);
    for(const e of ev)if(e.day===n&&e!==b){
      if(e.kind==='inspect'){const z=correct(P,e,r);P=z.P;errs.push({id:e.id,day:n,err:z.err});if(e.deeps)for(const p of P){p.deep=+e.deeps;p.med=+(e.mediums??p.med)}}
      else if(e.kind==='watch'){const act=flight(w,n,e.hour??13,c.lat),x=perMin(med(P.map(p=>p.F+.12*p.B)),act);let ratio=null;
        if(e.count!=null&&e.count!==''&&(x>4||+e.count>8)){ratio=(+e.count+2)/(x+2);const k=clamp(ratio,.25,4)**.22;for(const p of P)scaleA(p,k)}
        obs.push({id:e.id,day:n,expected:x,count:e.count,ratio,signs:e.signs||[]})}
      else for(const p of P)manage(p,e)}
    const rec={n,w,fh};
    for(const[k,f]of[['bees',adults],['open',open],['capped',capped],['honey',p=>p.honey*KG],['mites',m100],['forage',p=>p.F+.12*p.B],['pollen',p=>p.pollen],['dth',p=>p.dth]]){const v=P.map(f).sort((x,y)=>x-y);rec[k]=[q(v,.1),q(v,.5),q(v,.9)]}
    rec.deep=P[0].deep;rec.med=P[0].med;const fr=f=>P.filter(f).length/P.length;
    rec.pDead=fr(p=>p.dead);rec.pStarve=fr(p=>p.starved);rec.pWeak=fr(p=>adults(p)<4000);rec.pMite=fr(p=>m100(p)>3);rec.pLow=fr(p=>p.honey*KG<15);rec.pCrowd=fr(p=>adults(p)>(p.deep*10*2000+p.med*10*1300)*.95);
    out.push(rec)}
  return{start,today,end,out,errs,obs,at:n=>out[clamp(n-start,0,out.length-1)]}}
return{run,weather,tempAt,rainAt,sun,flight,flightHours,perMin,season,bloom,pollenFlow,toDay,dateOf,doyOf,hash,rng,clamp,TR,KEY,U,KG,sd}})();
if(typeof module!=='undefined')module.exports=Model;
