/* 3D view. One unit is 10 cm. The hive front faces +z. Bees cross the entrance at the model's real rate. */
function HiveScene(canvas,opts={}){
const T=THREE;T.ColorManagement.legacyMode=false;
const R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;
const S=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.5,900),C=h=>new T.Color(h),rnd=Model.rng(42),lerp=(a,b,t)=>a+(b-a)*t,clamp=Model.clamp,V=(x,y,z)=>new T.Vector3(x,y,z);
const small=Math.min(innerWidth,innerHeight)<560;
S.fog=new T.Fog(0xffffff,60,330);
const uT={value:0},uW={value:.3};
/* ---------- sky ---------- */
const skyU={top:{value:C('#3a7fc4')},hor:{value:C('#cfe4ee')},sun:{value:V(0,1,0)},sc:{value:C('#fff')},night:{value:0},cloud:{value:.3},cc:{value:C('#fff')},t:uT};
const sky=new T.Mesh(new T.SphereGeometry(700,40,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:skyU,
vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 d;uniform vec3 top,hor,sun,sc,cc;uniform float night,cloud,t;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+7.;a*=.5;}return s;}
void main(){vec3 n=normalize(d);float y=max(n.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.45,y),.55));
float m=max(dot(n,normalize(sun)),0.);c+=sc*(pow(m,900.)*3.+pow(m,40.)*.28+pow(m,6.)*.16);
vec3 mo=normalize(vec3(-.42,.36,-.83));float mm=dot(n,mo);c+=night*(vec3(.9,.93,1.)*smoothstep(.99962,.9997,mm)*1.1+vec3(.25,.33,.5)*pow(max(mm,0.),60.)*.35);
vec2 g=n.xz/(n.y+.35)*95.;vec2 id=floor(g);float r=h2(id);vec2 q=fract(g)-.5-(vec2(h2(id+3.),h2(id+9.))-.5)*.6;c+=night*step(.955,r)*smoothstep(.12,.0,length(q))*(.4+.6*h2(id+5.))*smoothstep(.02,.25,n.y);
vec2 p=n.xz/(n.y+.14)*1.15+vec2(t*.006,0.);float f=fb(p+fb(p*1.7)*.6),cv=smoothstep(.72-cloud*.52,.98-cloud*.42,f)*smoothstep(0.,.12,n.y);
float sh=fb(p*1.3+vec2(.25,.2));c=mix(c,cc*(1.08-.42*sh),cv*(.55+.42*cloud));
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}`}));S.add(sky);
/* ---------- lights ---------- */
const sunL=new T.DirectionalLight(0xffffff,2),hemi=new T.HemisphereLight(0xffffff,0x556633,.7);sunL.castShadow=true;const sc=sunL.shadow;sc.mapSize.set(small?1024:2048,small?1024:2048);Object.assign(sc.camera,{left:-22,right:22,top:15,bottom:-13,near:5,far:330});sc.radius=3.5;sc.bias=-.0006;sc.normalBias=.04;S.add(sunL,sunL.target,hemi);
/* ---------- land ---------- */
const ground=(x,z)=>{const r=Math.hypot(x,z),f=clamp((r-9)/30);return f*(Math.sin(x*.07+1)*1.1+Math.cos(z*.06)*1.2+Math.sin((x+z)*.03)*1.8)-f*.8+.5*Math.min(Math.max(0,-6-z),40)+.15*Math.max(0,-46-z)-.36*Math.max(0,z-34)};
const uMark={value:1},uMarkG={value:1},mark=(m,u)=>{const old=m.onBeforeCompile;m.onBeforeCompile=(sh,rr)=>{if(old)old(sh,rr);sh.uniforms.uMk=u;sh.fragmentShader='uniform float uMk;\n'+sh.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\n gl_FragColor.a=uMk;')};return m};
const wind=(m,k)=>{m.onBeforeCompile=s=>{s.uniforms.uT=uT;s.uniforms.uW=uW;s.vertexShader='uniform float uT,uW;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.);float sw=sin(uT*1.7+ip.x*.35+ip.z*.22)+.5*sin(uT*3.9+ip.x*1.3+ip.z);transformed.x+=sw*uW*${k}*position.y*position.y;transformed.z+=sw*uW*${k}*.4*position.y*position.y;`)};return m};
const uCut={value:0},cut=m=>{const old=m.onBeforeCompile;m.onBeforeCompile=(sh,rr)=>{if(old)old(sh,rr);sh.uniforms.uCut=uCut;sh.fragmentShader='uniform float uCut;\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if(vViewPosition.z<uCut)discard;')};return m};
const gm=new T.MeshLambertMaterial({color:0xffffff,vertexColors:true});
{const g=new T.PlaneGeometry(420,420,110,110);g.rotateX(-Math.PI/2);const p=g.attributes.position,c=[];for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,ground(x,z)-.02);const n=.82+.18*Math.sin(x*.21+Math.sin(z*.17)*2)*Math.cos(z*.13)+rnd()*.08;c.push(n,n,n)}g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();const m=new T.Mesh(g,gm);m.receiveShadow=true;S.add(m)}
/* distant ridges and a snow peak */
const ridges=[];
function ridge(rad,base,amp,seed,freq,snow){const g=new T.BufferGeometry(),p=[],c=[],ix=[],N=220;for(let i=0;i<=N;i++){const a=i/N*Math.PI*2,y=base+amp*(.5+.5*Math.sin(a*freq+seed))*(.6+.4*Math.sin(a*freq*2.7+seed*2))+amp*.12*Math.sin(a*freq*9+seed)+amp*.05*Math.sin(a*freq*23);
 p.push(Math.sin(a)*rad,-8,Math.cos(a)*rad,Math.sin(a)*rad,y,Math.cos(a)*rad);if(i<N){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}}
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,fog:false}));S.add(m);m.material.fog=false;ridges.push(m);return m}
ridge(420,16,26,2.1,5);ridge(330,9,17,4.4,7);ridge(230,4,10,1.2,9);
const peak=new T.Group();{const N=46,M=16,p=[],c=[],ix=[];for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){const u=i/N*2-1,v=j/M,w=Math.max(0,1-Math.pow(Math.abs(u),.92)),jag=(Math.sin(i*2.3)+Math.sin(i*5.1+1))*.025*w;const top=Math.min(.86,w+jag)*1;p.push(u*150,v*top*92,0);const s=v*top,line=.34+.09*Math.sin(i*1.9)+.05*Math.sin(i*4.3);const face=.5+.5*Math.sin(i*1.1+v*2.2);const k=s>line?1:0;c.push(k?lerp(.78,1,face):.30,k?lerp(.84,1,face):.38,k?lerp(.95,1,face):.5)}
 for(let j=0;j<M;j++)for(let i=0;i<N;i++){const k=j*(N+1)+i;ix.push(k,k+1,k+N+1,k+1,k+N+2,k+N+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);
 const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false,transparent:true}));peak.add(m);peak.mat=m.material;peak.position.set(-120,2,-470);S.add(peak)}
const im=(g,m,n,cast)=>{const o=new T.InstancedMesh(g,m,n);o.frustumCulled=false;o.castShadow=!!cast;S.add(o);return o},O=new T.Object3D();
function merge(list){const p=[],n=[],c=[];for(const[g0,col]of list){const g=g0.index?g0.toNonIndexed():g0;const a=g.attributes.position,b=g.attributes.normal;for(let i=0;i<a.count;i++){p.push(a.getX(i),a.getY(i),a.getZ(i));n.push(b.getX(i),b.getY(i),b.getZ(i));const k=typeof col==='function'?col(a.getX(i),a.getY(i),a.getZ(i)):col;c.push(k.r,k.g,k.b)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g}
const at=(g,x,y,z)=>(g.translate(x,y,z),g);
/* conifers */
{const w=C('#fff'),g=merge([[at(new T.CylinderGeometry(.06,.1,.5,5),0,.2,0),C('#6b4a33')],...[0,1,2,3,4,5,6].map(i=>{const c=new T.ConeGeometry(.42-i*.052,.52,9,1,true),p=c.attributes.position;for(let j=0;j<p.count;j++)if(p.getY(j)<0){const k=j%2?1.12:.8;p.setX(j,p.getX(j)*k);p.setZ(j,p.getZ(j)*k);p.setY(j,p.getY(j)-(j%2)*.07)}c.computeVertexNormals();return[at(c,0,.42+i*.265,0),(x,y)=>C('#ffffff').multiplyScalar(.62+.4*clamp((y-.1-i*.265)/.5))]})]);
 const m=im(g,cut(new T.MeshLambertMaterial({vertexColors:true})),small?208:368);let k=0;for(let i=0;i<m.count;i++){const a=rnd()*6.283,r=84+Math.pow(rnd(),.7)*110,big=i<(small?18:28);let x=Math.sin(a)*r,z=Math.cos(a)*r,s=8+rnd()*8;if(big){x=(rnd()-.5)*130;z=-16-rnd()*56;if(Math.abs(x)<26&&z>-26)z-=16;if(x>-21&&x<3&&z>-36)z-=22;s=44+rnd()*36}else if(z>55&&rnd()<.6){x=(rnd()-.5)*320;z=150+rnd()*48;s=44+rnd()*30}O.position.set(x,ground(x,z)-.4,z);O.scale.set(s*.8,s,s*.8);O.rotation.set(0,rnd()*6,0);O.updateMatrix();m.setMatrixAt(k,O.matrix);m.setColorAt(k++,C('#2c4a38').lerp(C('#526b48'),rnd()))}}
/* grass */
const pathX=z=>1.2+Math.sin(z*.16)*2.2+(z-9)*.1;
const GN=small?11000:26000,gg=new T.BufferGeometry();gg.setAttribute('position',new T.Float32BufferAttribute([-.3,0,0,.3,0,0,-.5,.55,.1,.5,.55,.1,0,1,.3],3));gg.setIndex([0,1,2,1,3,2,2,3,4]);gg.setAttribute('normal',new T.Float32BufferAttribute([0,1,.2,0,1,.2,0,1,.2,0,1,.2,0,1,.2],3));gg.setAttribute('color',new T.Float32BufferAttribute([.44,.44,.44,.44,.44,.44,.82,.82,.82,.82,.82,.82,1.3,1.3,1.3],3));
const grassM=mark(wind(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),'.5'),uMarkG),grass=im(gg,grassM,GN);grass.receiveShadow=true;
const arc=x=>.012*x*x,inStraw=(x,z,k)=>((x-1)/8.5)**2+((z-10.5)/7)**2<k;
const HILL=[-9,-17],onHill=(x,z,k)=>Math.hypot(x-HILL[0],z-HILL[1])<k,terrace=(x,z)=>false;
const row=[];{let k=0;while(k<GN){const a=rnd()*6.283,r=1.5+Math.pow(rnd(),.72)*44,x=Math.sin(a)*r,z=Math.cos(a)*r;if(Math.abs(x)<21.8&&z>-3.8&&z<9)row.push([k,x,z]);else if(onHill(x,z,4.8))row.push([k,x,z]);const straw=false;const pdx=Math.abs(x-pathX(z)),path=z>8.5&&pdx<2.4?.12+.3*clamp((pdx-1)/1.4):Math.abs(x)<2.6&&z>0&&z<12?.45:1;const far=1+r*.018;O.position.set(x,ground(x,z)-.04,z);O.rotation.set((rnd()-.5)*1.1,rnd()*6.283,(rnd()-.5)*1.1);O.scale.set(.3*far*(1+rnd()*.5),(.55+rnd()*.95)*path*far*.56*(straw?.5:1),.7);O.updateMatrix();grass.setMatrixAt(k,O.matrix);const h=.5+.5*Math.sin(x*.22+Math.sin(z*.19)*2);grass.setColorAt(k++,straw?C().setRGB(1.45,.9,1.5).multiplyScalar(.75+rnd()*.45):C('#ffffff').lerp(C('#c9d98a'),h*.5+rnd()*.35).multiplyScalar(.8+rnd()*.35))}}
{const P=[],I=[],N=40;for(let i=0;i<=N;i++){const z=9+i*(34-9)/N,w=.75+i*.035+Math.sin(i*1.7)*.12,x=pathX(z);for(const q of[-1,1])P.push(x+q*w,ground(x+q*w,z)+.05,z);if(i<N){const a=i*2;I.push(a,a+2,a+1,a+1,a+2,a+3)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshLambertMaterial({color:C('#8a6238'),side:T.DoubleSide}));m.receiveShadow=true;S.add(m)}
const grass0=grass.instanceMatrix.array.slice();
function applyGrass(xs){const a=grass.instanceMatrix.array;for(const[k,x,z]of row){if(xs.some(q=>Math.abs(x-q[0])<3.3&&z>q[1]-3.7&&z<q[1]+4.6))a.fill(0,k*16,k*16+16);else a.set(grass0.subarray(k*16,k*16+16),k*16)}grass.instanceMatrix.needsUpdate=true}
/* flowers: [petal, center, first day, last day, number, size, petals] */
const FL=[['#ffd92e','#f2b705',62,140,150,.17,11],['#ffffff','#ffd23f',128,236,330,.2,9],['#8f6fe0','#5b3fb0',158,240,300,.15,5],['#ff7fa8','#ffd23f',140,205,150,.18,6],['#c47be8','#ffc400',222,292,220,.18,12]].map(([a,b,d0,d1,n,s,pt])=>{
 if(small)n=n>>1;const pet=[];for(let i=0;i<pt;i++){const g=new T.CircleGeometry(.34,6);g.scale(.62,1.25,1);g.translate(0,.56,0);g.rotateZ(i/pt*6.283);g.rotateX(-Math.PI/2+.25);g.translate(0,1,0);pet.push([g,C(a)])}
 const ce=new T.SphereGeometry(.26,7,5);ce.scale(1,.55,1);ce.translate(0,1.05,0);const g=merge([...pet,[ce,C(b)]]);const m=im(g,mark(wind(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),'.0'),uMarkG),n);
 const st=im(new T.CylinderGeometry(.02,.025,1,4).translate(0,.5,0),mark(new T.MeshLambertMaterial({color:C('#5f8a3a')}),uMarkG),n);
 for(let i=0;i<n;i++){let x,z;do{const A=rnd()*6.283,r=3.6+Math.pow(rnd(),.8)*26,cl=Math.floor(rnd()*7);x=Math.sin(A)*r*.6+Math.sin(cl*2.4+s*90)*9;z=Math.cos(A)*r*.6+Math.cos(cl*1.7+s*70)*9}while((Math.abs(x)<21.5&&z>-3.4&&z<9)||onHill(x,z,4.2)||(Math.abs(x)<2.9&&z>-3.4&&z<9));
  const h=.75+rnd()*.8,y=ground(x,z);O.position.set(x,y+h-s,z);O.rotation.set((rnd()-.3)*.7,rnd()*6,(rnd()-.5)*.6);O.scale.setScalar(s*(.8+rnd()*.5));O.updateMatrix();m.setMatrixAt(i,O.matrix);O.position.y=y;O.rotation.set(0,0,0);O.scale.set(1,h,1);O.updateMatrix();st.setMatrixAt(i,O.matrix)}
 return{m,st,d0,d1,n}});
/* fence */
{const wood=new T.MeshLambertMaterial({color:C('#8d8478')}),F=new T.Group();for(let i=-7;i<=7;i++){const p=new T.Mesh(new T.BoxGeometry(.75,8.6,.75),wood);const x=i*13,z=-27-Math.abs(i)*.35;p.position.set(x,ground(x,z)+3.6,z);p.rotation.z=(rnd()-.5)*.05;p.castShadow=true;F.add(p);if(i<7)for(const h of[3.2,6.2]){const r=new T.Mesh(new T.BoxGeometry(13.4,.8,.28),wood),x2=x+6.5,z2=-27-Math.abs(i+.5)*.35;r.position.set(x2,(ground(x,z)+ground(x+13,z))/2+h+(rnd()-.5)*.25,z2);r.rotation.z=Math.atan2(ground(x+13,z)-ground(x,z),13);F.add(r)}}}
{const hx=-25,hz=142,hy=ground(hx,hz)-4,wall=new T.Mesh(new T.BoxGeometry(116,44,72),new T.MeshLambertMaterial({color:C('#e3d58c')}));wall.position.set(hx,hy+4,hz);S.add(wall);const rg=new T.CylinderGeometry(.32,1,1,4,1);rg.rotateY(Math.PI/4);const roof=new T.Mesh(rg,new T.MeshLambertMaterial({color:C('#74797a')}));roof.scale.set(92,20,61);roof.position.set(hx,hy+36,hz);S.add(roof)}
/* tree */
const tips=[];{const bark=cut(new T.MeshLambertMaterial({color:C('#6d5a4c')})),G=new T.Group();(function br(p,d,l,r,n){const e=p.clone().addScaledVector(d,l),m=new T.Mesh(new T.CylinderGeometry(r*.68,r,l,7),bark);m.position.copy(p).lerp(e,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d);m.castShadow=true;G.add(m);if(n<=2)tips.push(e);if(!n)return;const k=n>3?3:2;for(let i=0;i<k;i++){const a=i/k*6.283+rnd()*1.6,q=d.clone().add(V(Math.cos(a)*.75,.22+rnd()*.25,Math.sin(a)*.75)).normalize();br(e,q,l*(.68+rnd()*.14),r*.64,n-1)}})(V(0,-.5,0),V(.06,1,.02).normalize(),6.4,.85,5);G.position.set(-15,ground(-15,-13),-13)}
const LN=small?2200:5200,leafG=new T.BufferGeometry();leafG.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.27,.2,.05,.27,.2,.05,-.36,.48,.07,.36,.48,.07,-.24,.78,.04,.24,.78,.04,0,1,0],3));leafG.setIndex([0,2,1,1,2,4,1,4,3,3,4,6,3,6,5,5,6,7]);leafG.setAttribute('normal',new T.Float32BufferAttribute([0,.8,.6,-.3,.9,.3,.3,.9,.3,-.3,.9,.3,.3,.9,.3,-.2,.95,.2,.2,.95,.2,0,1,0],3));
const leafM=cut(wind(new T.MeshLambertMaterial({side:T.DoubleSide}),'.12')),leaves=im(leafG,leafM,LN,true);for(let i=0;i<LN;i++){const p=tips[Math.floor(rnd()*tips.length)],f=V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(3.1);O.position.set(p.x-15+f.x,p.y+ground(-15,-13)+f.y,p.z-13+f.z);O.rotation.set(rnd()*6,rnd()*6,rnd()*6);O.scale.setScalar(.6+rnd()*.5);O.updateMatrix();leaves.setMatrixAt(i,O.matrix);leaves.setColorAt(i,C('#ffffff').multiplyScalar(.68+rnd()*.45))}
/* forest clearing: tall trunks, branches, canopy and shrubs behind the hives and at the sides. The front stays open. */
const blobG=(()=>{const g=new T.IcosahedronGeometry(1,small?1:2),p=g.attributes.position,n=[],c=[];for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=1+.26*Math.sin(x*5.1+y*3.3)*Math.cos(z*4.7+x*2.1)+.13*Math.sin(x*11.3+z*9.1+y*4)*Math.cos(y*10.7-z*6.3);p.setXYZ(i,x*f,y*f*.82,z*f);const l=Math.hypot(x,y,z);n.push(x/l,y/l,z/l);const k=(.5+.56*(y*.5+.5))*(1+.3*Math.sin(x*9+z*7)*Math.cos(y*8-x*3)+.2*Math.sin(y*15+x*12+z*5));c.push(k,k,k)}g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g})();
const decM=cut(new T.MeshLambertMaterial({vertexColors:true})),evM=cut(new T.MeshLambertMaterial({vertexColors:true})),DN=small?330:560,EN=small?110:190;
const dec=im(blobG,decM,DN,true),ever=im(blobG,evM,EN,true);dec.receiveShadow=ever.receiveShadow=true;let dk=0,ek=0;
const clumps=[];const blob=(m,k,x,y,z,rad,col,hid)=>{if(!hid)clumps.push([m===ever,x,y,z,rad]);col.multiplyScalar(.62);O.quaternion.identity();O.position.set(x,y,z);O.rotation.set(rnd()*.5,rnd()*6.283,rnd()*.5);O.scale.set(rad*(.85+rnd()*.4),rad*(.8+rnd()*.35),rad*(.85+rnd()*.4));O.updateMatrix();m.setMatrixAt(k,O.matrix);m.setColorAt(k,col)};
const barkT=(()=>{const c=document.createElement('canvas');c.width=128;c.height=256;const g=c.getContext('2d'),q=Model.rng(41);g.fillStyle='#b4b4b4';g.fillRect(0,0,128,256);for(let i=0;i<150;i++){const v=q()<.55?40+q()*70:190+q()*65;g.fillStyle=`rgba(${v|0},${v|0},${v|0},${.3+q()*.5})`;const x=q()*128,y=q()*256,w=2+q()*9,h=30+q()*120;g.fillRect(x,y,w,h);g.fillRect(x-128,y,w,h);g.fillRect(x,y-256,w,h)}const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,9);t.encoding=T.sRGBEncoding;return t})();
{const TN=small?26:42,cyl=new T.CylinderGeometry(.74,1,1,8).translate(0,.5,0),trunks=im(cyl,cut(new T.MeshLambertMaterial({color:0xffffff,map:barkT})),TN,true),limbs=im(cyl,cut(new T.MeshLambertMaterial({color:0xffffff})),TN*4,true);let lk=0;
 for(let i=0;i<TN;i++){let x,z;do{x=(rnd()-.5)*124;z=3-rnd()*72}while((Math.abs(x)<24&&z>-10)||(z>-4&&Math.abs(x)<27)||terrace(x,z));const rad=.8+rnd()*1.3,h=120+rnd()*60,y=ground(x,z)-1,bark=rnd()<.4?C('#6a6c5f').multiplyScalar(.8+rnd()*.25):C('#43321f').lerp(C('#63492f'),rnd());
  O.position.set(x,y,z);O.rotation.set((rnd()-.5)*.07,rnd()*6,(rnd()-.5)*.07);O.scale.set(rad,h,rad);O.updateMatrix();trunks.setMatrixAt(i,O.matrix);trunks.setColorAt(i,bark);
  for(let j=0;j<4;j++){const a=rnd()*6.283,up=.35+rnd()*.5,d=V(Math.cos(a),up,Math.sin(a)).normalize(),hy=30+rnd()*60,len=20+rnd()*22;O.position.set(x,y+hy,z);O.quaternion.setFromUnitVectors(V(0,1,0),d);O.scale.set(rad*.3,len,rad*.3);O.updateMatrix();limbs.setMatrixAt(lk,O.matrix);limbs.setColorAt(lk++,bark);
   if(dk<DN-150)blob(dec,dk++,x+d.x*len*.9,y+hy+d.y*len*.9,z+d.z*len*.9,8+rnd()*7,C('#ffffff').multiplyScalar(.72+rnd()*.4))}
  if(dk<DN-150)blob(dec,dk++,x+(rnd()-.5)*10,y+58+rnd()*40,z+(rnd()-.5)*10,10+rnd()*7,C('#ffffff').multiplyScalar(.72+rnd()*.4))}
 limbs.count=lk;
 /* a few clumps above the clearing, out of view, so sunlight reaches the hives in patches */
 for(let i=0;i<5;i++)blob(dec,dk++,(rnd()-.5)*40,64+rnd()*20,-4+rnd()*20,6+rnd()*3.5,C('#ffffff'),true);
 /* shrubs: each is a few stacked clumps, 1 to 2.5 m tall */
 while(dk<DN||ek<EN){let x,z;if(rnd()<.72){x=(rnd()-.5)*104;z=-9.5-Math.pow(rnd(),1.4)*34}else{x=(rnd()<.5?-1:1)*(25+rnd()*26);z=-9+rnd()*13}if(terrace(x,z))continue;const evg=rnd()<.42,n=2+Math.floor(rnd()*3),R=2.6+rnd()*3.2,near=z>-16?1:1.25,g0=ground(x,z);
  for(let j=0;j<n;j++){const col=evg?C('#2f6a3c').lerp(C('#4f8a46'),rnd()):C('#ffffff').multiplyScalar(.78+rnd()*.38),bx=x+(rnd()-.5)*R*1.3,bz=z+(rnd()-.5)*R,by=g0+R*.55+j*R*.75*rnd(),rr=R*near*(1-j*.14);if(evg){if(ek<EN)blob(ever,ek++,bx,by,bz,rr,col)}else if(dk<DN)blob(dec,dk++,bx,by,bz,rr,col)}}}
const FN=small?6500:17000,folD=im(leafG,cut(wind(new T.MeshLambertMaterial({side:T.DoubleSide}),'.05')),FN,false),folE=im(leafG,cut(wind(new T.MeshLambertMaterial({side:T.DoubleSide}),'.04')),Math.round(FN*.45),false);let fd=0,fe=0;
{const per=FN/(clumps.length*.75);for(const[ev,x,y,z,rad]of clumps){const m=ev?folE:folD,n=Math.round(per*(z>-30?1.25:.7)*(rad>7?1.3:1));for(let i=0;i<n;i++){const k=ev?fe:fd;if(k>=m.count)break;const u=V(rnd()-.5,rnd()-.35,rnd()-.5).normalize(),q=rad*(.86+rnd()*.24);O.position.set(x+u.x*q,y+u.y*q*.82,z+u.z*q);O.quaternion.setFromUnitVectors(V(0,1,0),V(u.x+(rnd()-.5)*.9,u.y*.5-.35+(rnd()-.5)*.6,u.z+(rnd()-.5)*.9).normalize());O.scale.setScalar(clamp(rad*.3,1.2,3.2)*(.75+rnd()*.6));O.updateMatrix();m.setMatrixAt(k,O.matrix);const b=(.6+.62*clamp(u.y*.5+.5))*(.66+rnd()*.7);m.setColorAt(k,ev?C('#33684a').lerp(C('#5b9052'),rnd()).multiplyScalar(b):C('#ffffff').multiplyScalar(b));if(ev)fe++;else fd++}}folD.count=fd;folE.count=fe}
{const lich=(()=>{const c=document.createElement('canvas');c.width=128;c.height=512;const g=c.getContext('2d'),q=Model.rng(77);g.fillStyle='#6f7069';g.fillRect(0,0,128,512);for(let i=0;i<90;i++){g.fillStyle=`rgba(${q()<.6?'226,228,220':'70,70,64'},${.35+q()*.5})`;g.beginPath();g.ellipse(q()*128,q()*512,3+q()*16,2+q()*9,q()*3,0,6.3);g.fill()}const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t})();
 const one=(x,z,r0,r1,h,col,lean)=>{const m=new T.Mesh(new T.CylinderGeometry(r0,r1,h,12),cut(new T.MeshLambertMaterial(lean?{map:lich}:{color:C(col)})));m.position.set(x+lean*h*.5,ground(x,z)+h/2-1,z);m.rotation.z=-lean;m.castShadow=true;S.add(m)};one(-25,-23,3.3,4.3,170,'#6b5046',0);one(9.5,-9.5,.75,1.05,95,'#8f9189',.1);one(23,-13,.8,1.1,110,'#878981',-.05)}
{const bx=(w,h,d,m,x,y,z,p)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;p.add(o);return o},ch=new T.Group(),cm=new T.MeshLambertMaterial({color:C('#878c90')}),fm=new T.MeshLambertMaterial({color:C('#3a3d42')});bx(4.4,.25,4,cm,0,4.2,0,ch);const bk=bx(4.4,4.2,.25,cm,0,6.6,-2.2,ch);bk.rotation.x=-.18;for(const x of[-2.1,2.1]){for(const z of[-1.8,1.8])bx(.2,4.2,.2,fm,x,2.1,z,ch);bx(.2,.2,4,fm,x,5.2,0,ch)}ch.position.set(3.5,ground(3.5,-10.5),-10.5);ch.rotation.y=.35;S.add(ch)}
/* sword ferns and bramble leaves on the ground */
const frondG=(()=>{const p=[],c=[],ix=[],N=7;for(let i=0;i<=N;i++){const t=i/N,w=.17*Math.sin(Math.PI*Math.pow(t,.6))*(1-.5*t)+.004,y=1.05*t-.95*t*t,k=.55+.6*t;p.push(-w,y,t,w,y,t);c.push(k,k,k,k,k,k);if(i<N){const q=i*2;ix.push(q,q+1,q+2,q+1,q+3,q+2)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();return g})();
const FC=small?28:52,ferns=im(frondG,cut(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})),FC*10,false);{let k=0;for(let i=0;i<FC;i++){let x=(rnd()<.62?1:-1)*(7+rnd()*30),z=-10+rnd()*13;if(Math.abs(x)<22&&z>arc(x)-4.5)z=arc(x)-4.5-rnd()*4;if(i<5){x=(i%2?-1:1)*(27+rnd()*8);z=-5+rnd()*6}if(terrace(x,z))x-=14;const len=5.5+rnd()*4,col=C('#ffffff').multiplyScalar(.75+rnd()*.4),g0=ground(x,z);for(let j=0;j<10;j++){O.position.set(x,g0+.1,z);O.rotation.set(-.15-rnd()*.5,j/10*6.283+rnd()*.5,0,'YXZ');O.scale.set(len*1.1,len*(.8+rnd()*.4),len*(.85+rnd()*.3));O.updateMatrix();ferns.setMatrixAt(k,O.matrix);ferns.setColorAt(k++,col.clone().multiplyScalar(.8+rnd()*.4))}}}
const BN2=small?1700:4600,bram=im(leafG,cut(wind(new T.MeshLambertMaterial({side:T.DoubleSide}),'.04')),BN2,false);{let k=0,guard=0;while(k<BN2&&guard++<BN2*30){const x=(rnd()-.5)*80,z=-10+rnd()*42;if(inStraw(x,z,1.12)||terrace(x,z)||(Math.abs(x)<21.5&&z>-3.5&&z<arc(x)+4.3))continue;const front=z>arc(x)+4&&Math.abs(x)<26;if(rnd()>(front?.3:1)*(.3+.7*(Math.sin(x*.41+1)*Math.cos(z*.33)>-.1?1:0)))continue;O.position.set(x,ground(x,z)+.2+rnd()*rnd()*(front?.7:2.6),z);O.rotation.set(-1.25+rnd()*.9,rnd()*6.283,(rnd()-.5)*.9);O.scale.setScalar(1+rnd()*1.1);O.updateMatrix();bram.setMatrixAt(k,O.matrix);bram.setColorAt(k++,C('#ffffff').multiplyScalar(.7+rnd()*.5))}bram.count=k}
const FK=[[0,'#9c6038'],[112,'#9c6038'],[142,'#568f3c'],[250,'#4e8438'],[288,'#b98c3c'],[318,'#9c6038'],[366,'#9c6038']];
const GL=[[0,'#4f6a3c'],[95,'#63ad47'],[250,'#529c40'],[325,'#5a7a42'],[366,'#4f6a3c']];
const DF=[[84,'#b9de6c'],[126,'#8fd14e'],[165,'#4f9c3a'],[245,'#58933a'],[278,'#c9a530'],[305,'#b96a2c'],[322,'#8a5a30']];
/* ---------- hive ---------- */
function paint(hex,seed){const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d'),r=Model.rng(seed);x.fillStyle=hex;x.fillRect(0,0,512,256);for(let i=0;i<420;i++){x.fillStyle=`rgba(${r()<.5?'255,255,255':'60,50,40'},${r()*.05})`;x.fillRect(r()*512-60,r()*256,60+r()*260,1+r()*1.6)}
 for(let i=0;i<34;i++){x.fillStyle=`rgba(150,118,84,${.25+r()*.4})`;const e=r()<.5;x.fillRect(e?(r()<.5?0:506-r()*5):r()*512,e?r()*256:(r()<.5?0:252),e?2+r()*8:8+r()*36,e?4+r()*22:2+r()*3)}
 for(const X of[128,384]){}const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;return t}
const std=(o)=>mark(new T.MeshStandardMaterial({roughness:.82,...o}),uMark),HW=4.1,HD=5.1,BY=2.35;
const woodM=std({color:C('#b98f60')}),dark=new T.MeshBasicMaterial({color:C('#120b06')}),metal=std({color:C('#cfd4d6'),metalness:.55,roughness:.38}),cement=std({color:C('#a8a49c')}),snowM=std({color:C('#f4f8fc'),roughness:1});
const PA=['#a9c3d6','#dfe2e2','#5d4d40','#d3bf95','#8fb2cf','#c18c4c'].map((h,i)=>std({map:paint(h,i+3)})),HC=['#7f98aa','#b0b4b4','#3c3029','#a59270','#6a8aa5','#946635'],JC=['#9bb5c8','#d0d4d4','#52433a','#c5b188','#82a5c2','#b37f42'];
const standM=std({color:C('#8a6a45')}),roofM=std({color:C('#9c8468'),roughness:.9}),copperM=std({color:C('#b98a7e'),metalness:.35,roughness:.55}),redM=std({color:C('#c23b34')}),roofG=(()=>{const w=HW+1.2,sh=new T.Shape();sh.moveTo(-w/2,0);sh.lineTo(w/2,0);sh.lineTo(w/2,.14);sh.lineTo(0,1.25);sh.lineTo(-w/2,.14);sh.closePath();const g=new T.ExtrudeGeometry(sh,{depth:HD+1.2,bevelEnabled:false});g.translate(0,0,-(HD+1.2)/2);return g})();
const box=(w,h,d,m,x,y,z,p)=>{const b=new T.Mesh(new T.BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.castShadow=b.receiveShadow=true;p.add(b);return b};
const gableM=std({map:paint('#a58d6f',21),roughness:.9}),cuM=std({map:paint('#7a4f44',22),metalness:.1,roughness:.7}),cuDark=std({color:C('#4a2c25'),metalness:.1,roughness:.7});
const triG=(()=>{const w=HW+.36,sh=new T.Shape();sh.moveTo(-w/2,0);sh.lineTo(w/2,0);sh.lineTo(0,.82);sh.closePath();const g=new T.ExtrudeGeometry(sh,{depth:.18,bevelEnabled:false});g.translate(0,0,-.09);return g})();
function mkRoof(snow){const g=new T.Group(),w=HW+.36,d=HD+.36,rise=.82,hw=w/2+.4,tan=rise/(w/2),ang=Math.atan(tan),sl=hw/Math.cos(ang),yR=.57+rise;
 if(!snow){box(w,.8,d,gableM,0,.15,0,g);for(const q of[-1,1]){const t=new T.Mesh(triG,gableM);t.position.set(0,.55,q*(d/2-.09));t.castShadow=true;g.add(t);box(w+.04,.07,.05,cuDark,0,.56,q*(d/2+.02),g)}
  const rc=new T.Mesh(new T.CylinderGeometry(.12,.12,d+.9,8),cuDark);rc.rotation.x=Math.PI/2;rc.position.y=yR+.05;g.add(rc)}
 for(const q of[-1,1]){const m=new T.Mesh(new T.BoxGeometry(sl,snow?.2:.06,d+.84),snow?snowM:cuM);m.position.set(q*hw/2,yR-hw*tan/2+(snow?.14:.03),0);m.rotation.z=-q*ang;m.castShadow=m.receiveShadow=true;g.add(m);
  if(!snow){for(const z of[-1,1]){const k=new T.Mesh(new T.BoxGeometry(sl,.17,.09),cuDark);k.position.set(q*hw/2,yR-hw*tan/2-.03,z*(d/2+.42));k.rotation.z=-q*ang;g.add(k)}const e=new T.Mesh(new T.BoxGeometry(.09,.2,d+.9),cuDark);e.position.set(q*(hw-.01),yR-hw*tan-.02,0);e.rotation.z=-q*ang;g.add(e)}}
 return g}
function mkHive(ci){const g=new T.Group(),base=new T.Group(),stack=new T.Group();g.add(base,stack);S.add(g);
if(ci%3===1)box(4,1.85,4.7,redM,0,.92,0,base);else if(ci%3===2){for(const x of[-1.3,1.3])for(const z of[-1.5,1.5])box(1.6,1.85,1.9,cement,x,.92,z,base)}else{for(const x of[-1.75,1.75])for(const z of[-2.1,2.1])box(.42,1.85,.42,standM,x,.92,z,base);for(const x of[-1.75,1.75])box(.3,.5,4.6,standM,x,1.55,0,base);for(const z of[-2.1,2.1])box(3.9,.5,.3,standM,0,1.55,z,base)}
box(HW+.1,.24,HD+.1,woodM,0,1.97,0,base);box(HW,.16,HD+1.5,woodM,0,BY-.2,.75,base);
for(const s of[-1,1])box(.2,.34,HD,woodM,s*(HW/2-.1),BY-.0+.02,0,base);box(HW,.34,.2,woodM,0,BY+.02,-HD/2+.1,base);
const slot=new T.Mesh(new T.PlaneGeometry(HW-.4,.3),dark);slot.position.set(0,BY+.02,HD/2-.35);base.add(slot);
const reducer=new T.Group();for(const s of[-1,1])box(1.42,.26,.2,woodM,s*1.13,BY+.02,HD/2-.1,reducer);base.add(reducer);const brd=mkBeard();base.add(brd.b);
let lidY=0,front=HD/2,key='';
const lidSnow=mkRoof(true);lidSnow.receiveShadow=true;
function build(deep,med){const k=deep+','+med;if(k===key)return;key=k;stack.clear();let y=BY+.2;const L=[...Array(deep).fill(2.44),...Array(med).fill(1.68)];
 L.forEach((h,i)=>{const ix=i===L.length-1&&L.length>2?2:[0,1,3,4,5][(i*2+ci)%5],m=PA[ix];box(HW,h-.03,HD,m,0,y+h/2,0,stack);for(const[a,b]of[[0,1],[0,-1]]){const g=new T.Group();box(1.15,.3,.06,std({color:m.map?C(HC[ix]):0}),0,0,0,g);box(1.25,.07,.12,m,0,.19,.02,g);g.position.set(0,y+h*.66,b*(HD/2+.005));if(b<0)g.rotation.y=Math.PI;stack.add(g)}
  for(const s of[-1,1]){const g=new T.Group();box(1.15,.3,.06,std({color:C(HC[ix])}),0,0,0,g);g.position.set(s*(HW/2+.005),y+h*.66,0);g.rotation.y=Math.PI/2;stack.add(g)}
  /* corner joints */const jm=std({color:C(JC[ix])}),n=Math.round(h/.38);for(let q=0;q<n;q+=2)for(const s of[-1,1])box(.2,h/n*.94,.02,jm,s*(HW/2-.1),y+h/n*(q+.5),HD/2+.004,stack);y+=h});
 const rf=mkRoof(false);rf.position.y=y;stack.add(rf);lidY=y+1.5;lidSnow.position.set(0,y,0);stack.add(lidSnow)}
 return{g,build,reducer,beard:brd.b,beardU:brd.uS,lidSnow,lid:()=>lidY,acc:[0,0],st:null,x:0,y:0,z:0,c:1,s:0,q:new T.Quaternion()}}
/* ---------- beard: one moving mass of bees on the hive front, with single bees around its edge ---------- */
const beardT=(()=>{const N=512,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d'),q=Model.rng(77);g.fillStyle='#3a260f';g.fillRect(0,0,N,N);
 const bee=(x,y,a)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle='rgba(8,4,0,.36)';g.beginPath();g.ellipse(2,5,13,32,0,0,7);g.fill();
  g.save();g.beginPath();g.ellipse(0,13,10,20,0,0,7);g.clip();g.fillStyle='#e6aa42';g.fillRect(-12,-9,24,44);g.fillStyle='#2a1808';for(let k=0;k<4;k++)g.fillRect(-12,2+k*8.5,24,3.6+k*.5);g.fillRect(-12,29,24,6);g.restore();
  g.fillStyle='#a8834a';g.beginPath();g.arc(0,-8,9,0,7);g.fill();g.fillStyle='#c49d5c';g.beginPath();g.arc(-2,-10,5,0,7);g.fill();
  g.fillStyle='#1c120a';g.beginPath();g.ellipse(0,-20,7,5.5,0,0,7);g.fill();
  g.fillStyle='rgba(225,232,245,.3)';for(const s2 of[-1,1]){g.beginPath();g.ellipse(s2*6,10,5,19,s2*.22,0,7);g.fill()}g.restore()};
 for(let i=0;i<520;i++){const x=q()*N,y=q()*N,a=(q()<.85?(q()-.5)*1.1:q()*6.283);for(const dx of[-N,0,N])for(const dy of[-N,0,N])if(x+dx>-40&&x+dx<N+40&&y+dy>-40&&y+dy<N+40)bee(x+dx,y+dy,a)}
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;t.anisotropy=4;return t})();
const beardZ=(sx,u)=>Math.sqrt(Math.max(0,1-sx*sx))*Math.pow(Math.max(0,1-u),.55)*(.6+.4*Math.sin(sx*2.3+1)*Math.sin(u*4+.5)*.5+.2);
const beardG=(()=>{const NX=26,NY=22,p=[],e=[],ix=[];for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){const sx=i/NX*2-1,u=j/NY;p.push(sx*(1-.6*u),u,beardZ(sx,u));e.push(Math.min((1-Math.abs(sx))*2.6,(1-u)*3.2,1))}
 for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const a=j*(NX+1)+i;ix.push(a,a+1,a+NX+1,a+1,a+NX+2,a+NX+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('aE',new T.Float32BufferAttribute(e,1));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array((NX+1)*(NY+1)*2),2));g.setIndex(ix);g.computeVertexNormals();return g})();
function mkBeard(){const uS={value:new T.Vector2(1,1)},m=std({map:beardT,roughness:.75,side:T.DoubleSide,emissive:C('#ffffff'),emissiveMap:beardT,emissiveIntensity:.16}),old=m.onBeforeCompile;
 m.onBeforeCompile=(sh,rr)=>{old(sh,rr);sh.uniforms.uT=uT;sh.uniforms.uS=uS;
  sh.vertexShader='uniform float uT;uniform vec2 uS;attribute float aE;varying float vE;\n'+sh.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vUv=position.xy*uS/2.05;vE=aE;').replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.z+=.07*aE*sin(position.x*9.+uT*1.3)*sin(position.y*11.-uT*1.1);');
  sh.fragmentShader='uniform float uT;varying float vE;\n'+sh.fragmentShader.replace('#include <map_fragment>',`vec2 bu=vUv+.011*vec2(sin(vUv.y*46.+uT*2.1)+sin(vUv.x*31.-uT*1.3),cos(vUv.x*43.+uT*1.7)+sin(vUv.y*29.+uT*.9));
   vec4 tA=texture2D(map,bu),tB=texture2D(map,bu*1.09+vec2(.37,.11+uT*.011));float mk=smoothstep(.3,.7,sin(vUv.x*5.+uT*.23)*sin(vUv.y*4.3-uT*.19)*.5+.5);
   if(vE<.2*(sin(vUv.x*45.)*sin(vUv.y*55.)*.5+.5)+.3*(sin(vUv.x*7.3+1.)*sin(vUv.y*5.9+2.)*.5+.5)+.02)discard;diffuseColor*=mix(tA,tB,mk);`)};
 const b=new T.Mesh(beardG,m);b.position.set(0,BY+.2,HD/2+.02);b.castShadow=true;b.visible=false;return{b,uS}}
const pool=[];let nH=0,act=0,curHv=0,ck='';
/* ---------- bees ---------- */
const BN=small?900:2400,beeParts=(()=>{const ab=new T.SphereGeometry(.5,12,14);ab.rotateX(Math.PI/2);ab.scale(.5,.47,1.15);ab.translate(0,-.04,-.62);const th=new T.SphereGeometry(.33,9,7);const hd=new T.SphereGeometry(.22,8,6);hd.scale(1.1,.95,.7);hd.translate(0,-.03,.42);const setA=[],setB=[],seg=(p,q,w)=>{const d=V(q[0]-p[0],q[1]-p[1],q[2]-p[2]),L=d.length(),g=new T.CylinderGeometry(w,w*.75,L,4);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));g.translate((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2);return[g,C('#2a1a0c')]};
 /* each leg has a thigh that goes out and slightly up to a knee, then a shin down to the foot; front legs reach forward, hind legs back */
 for(const s of[-1,1])for(let i=0;i<3;i++){const z0=.16-i*.19,fz=[.34,.02,-.34][i],hip=[s*.2,-.2,z0],knee=[s*.44,-.1,z0+fz*.45],foot=[s*.5,-.5,z0+fz];((i+(s>0?1:0))%2?setB:setA).push(seg(hip,knee,.034),seg(knee,foot,.027))}
 const a=C('#c08a35'),b=C('#2b1a0b');return{body:[[ab,(x,y,z)=>z<-1.02?b:Math.sin(z*24+1)>.05?a:b],[th,C('#8a6a3a')],[hd,C('#21160c')]],A:setA,B:setB}})(),beeG=merge(beeParts.body),legGA=merge(beeParts.A),legGB=merge(beeParts.B),deadG=merge([...beeParts.body,...beeParts.A,...beeParts.B]);
const wingG=(()=>{const g=[];for(const s of[-1,1]){const a=new T.CircleGeometry(.5,9);a.scale(.42,1.12,1);a.rotateX(-Math.PI/2);a.translate(s*.2,0,-.5);a.rotateY(-s*.9);a.rotateZ(s*.5);a.translate(s*.12,.25,.12);g.push([a,C('#ffffff')])}return merge(g)})();
const bodies=im(beeG,std({vertexColors:true,roughness:.6}),BN,true),wings=im(wingG,new T.MeshBasicMaterial({color:C('#eef4ff'),transparent:true,opacity:.42,side:T.DoubleSide,depthWrite:false}),BN),loads=im(new T.SphereGeometry(.17,6,5),new T.MeshLambertMaterial({color:0xffffff}),BN*2),legM=new T.MeshLambertMaterial({vertexColors:true}),legsA=im(legGA,legM,BN),legsB=im(legGB,legM,BN);
const PCOL=['#f7c325','#f08a24','#f4ead0','#c9d75a','#b5562a'].map(C);
const bees=Array.from({length:BN},()=>({r:0})),corpses=im(deadG,std({vertexColors:true,color:C('#a09080')}),300),CL=[];
for(let i=0;i<60;i++){const b=i<14;CL.push([(rnd()-.5)*(b?3.4:5),b?BY-.02:.08,b?HD/2+.3+rnd()*1.1:HD/2+1.8+rnd()*2.2,Math.PI*(rnd()<.6?1:0)+rnd()*.5,rnd()*6])}corpses.count=0;
function setCorpses(){const sig=pool.slice(0,nH).map(p=>Math.min(60,Math.round(p.st.corpses))).join()+'/'+nH;if(sig===ck)return;ck=sig;let k=0;for(let i=0;i<nH;i++){const p=pool[i],c=Math.min(60,Math.round(p.st.corpses));for(let j=0;j<c;j++){const q=CL[j];O.position.set(q[0]*p.c+q[2]*p.s+p.x,q[1]+p.y,-q[0]*p.s+q[2]*p.c+p.z);O.rotation.set(q[3],q[4],0);O.scale.setScalar(.095);O.updateMatrix();corpses.setMatrixAt(k++,O.matrix)}}corpses.count=k;corpses.instanceMatrix.needsUpdate=true}
const boardY=BY-.12+.1;
const free=()=>bees.find(b=>!b.r);
const far=()=>{const a=(Math.random()-.5)*2.2,r=45+Math.random()*30;return V(Math.sin(a)*r,7+Math.random()*17,Math.cos(a)*r)};
const door=h=>V((Math.random()-.5)*(h.reducer.visible?.7:2.6),boardY,HD/2+.5+Math.random()*.7);
function spawn(r,o){const b=free();if(b)Object.assign(b,{r,t:0,ph:Math.random()*9,load:null,sp:1,hv:curHv},o);return b}
let st=null,time=0;
const tmp=V(0,0,0),t2=V(0,0,0),q=new T.Quaternion(),X=V(1,0,0),M4=new T.Matrix4(),W4=new T.Matrix4(),S4=new T.Matrix4(),one=V(1,1,1);
const count=(r,hv)=>{let n=0;for(const b of bees)if(b.r===r&&b.hv===hv)n++;return n};
function bez(b,t,o){const u=1-t;return o.set(u*u*b.a.x+2*u*t*b.c.x+t*t*b.z.x,u*u*b.a.y+2*u*t*b.c.y+t*t*b.z.y,u*u*b.a.z+2*u*t*b.c.z+t*t*b.z.z)}
/* roles: 1 leaving, 2 returning, 3 orientation flight, 4 on the board, 5 bearding, 6 crawling on the ground, 7 fanning, 8 walking out to take off, 9 guard */
const BH=Math.PI,ehw=P=>P.reducer.visible?.3:1.25;
function moveBees(dt){if(!st)return;
 if(dt>0)for(let hv=0;hv<nH;hv++){curHv=hv;const H=pool[hv],s=H.st,acc=H.acc,rate=s.perMin/60;for(const k of[0,1]){acc[k]+=rate*dt*(.7+.6*Math.random());while(acc[k]>=1){acc[k]--;if(k===0)spawn(8,{p:V((Math.random()-.5)*2*ehw(H),boardY,HD/2-.18),h:(Math.random()-.5)*.6,out:.3+Math.random()*.95,life:9});else{const d=door(H),a=far(),z=V(d.x+(Math.random()-.5)*1.6,d.y+.5+Math.random()*.9,d.z+1+Math.random()*1.4);spawn(2,{a,z,d,hov:.3+Math.random()*.7,c:V(z.x+(a.x-z.x)*.25+(Math.random()-.5)*3,z.y+(a.y-z.y)*.18,z.z+(a.z-z.z)*.25),dur:a.distanceTo(z)/(16+Math.random()*7),load:Math.random()<s.pollenShare?PCOL[(Math.random()*5*Math.random()+st.doy/55|0)%5]:null})}}}
 {const f=clamp(s.beard/240),on=s.beard>12;H.beard.visible=on;if(on){const W=.45+f*1.1,Hh=.35+f*1.7;H.beard.scale.set(W,Hh,.1+.36*f);H.beardU.value.set(W,Hh)}}const G=s.board>0?Math.min(H.reducer.visible?2:6,Math.round(2+s.board/5)):0;for(const[r,n]of[[3,s.orient],[4,s.board],[5,Math.round(s.beard*.3)],[6,s.crawl],[7,s.fan],[9,G]]){let k=count(r,hv);if(k<n&&(r===5||Math.random()<dt*6)){for(let i=0;i<(r===5?n-k:1);i++){
   if(r===3)spawn(3,{p:V((Math.random()-.5)*3,BY+.4+Math.random()*2,HD/2+1+Math.random()*1.6),sp:1.6+Math.random()*.9,life:8+Math.random()*11});
   if(r===4)spawn(4,{p:V((Math.random()-.5)*3.6,boardY,HD/2+.15+Math.random()*1.2),h:Math.random()*6,life:6+Math.random()*16});
   if(r===5){const f=clamp(s.beard/240),W=.45+f*1.1,Hh=.35+f*1.7,u=Math.pow(Math.random(),1.3)*1.15,sx=(Math.random()*2-1)*1.25,xx=sx*W*(1-.6*Math.min(u,1)),zz=s.beard>12&&Math.abs(sx)<1&&u<1?(.1+.36*f)*beardZ(sx,u)+.03:0;spawn(5,{p:V(xx,BY+.2+Hh*u,HD/2+.055+zz),h:BH+(Math.random()-.5)*1.2,life:1e9})}
   if(r===6)spawn(6,{p:V((Math.random()-.5)*6,.22,HD/2+1.9+Math.random()*3),h:Math.random()*6,life:20+Math.random()*20});
   if(r===9)spawn(9,{p:V((Math.random()-.5)*2*ehw(H),boardY,HD/2+.08+Math.random()*.16),h:(Math.random()-.5)*.7,life:40+Math.random()*60});
   if(r===7)spawn(7,{p:V((i+k-n/2+.5)*.42,boardY,HD/2+.45+Math.random()*.15),h:0,life:20+Math.random()*30})}}
  else if(k>n)for(const b of bees)if(b.r===r&&b.hv===hv&&k>n){b.r=0;k--}}}
 let n=0,ln=0;const size=.1;
 for(const b of bees){if(!b.r)continue;if(b.hv>=nH){b.r=0;continue}b.t+=dt;let flap=0,surf=false,yaw=0,walk=0;
  if(b.r<3){const u=Math.min(1,b.t/b.dur);
   if(b.r===2&&u>=1){const k=Math.min(1,(b.t-b.dur)/b.hov),e=k*k*(3-2*k);tmp.lerpVectors(b.z,b.d,e);tmp.x+=Math.sin(b.t*8+b.ph)*.42*(1-e);tmp.y+=Math.sin(b.t*12+b.ph)*.09*(1-e);q.setFromEuler(new T.Euler(-.2,Math.PI+Math.cos(b.t*8+b.ph)*.35*(1-e),0,'YXZ'));flap=1;
    if(k>=1){b.r=4;b.p=b.d.clone();b.h=Math.PI+(Math.random()-.5);b.go=1;b.t=0;b.life=8;b.wait=.1+Math.random()*.7;b.gx=(Math.random()-.5)*1.8*ehw(pool[b.hv]);tmp.copy(b.p);surf=true;yaw=b.h;flap=0}}
   else if(u>=1){b.r=0;continue}
   else{const e=b.r===1?u*(.55+.45*u):1-Math.pow(1-u,2.2);bez(b,e,tmp);const wob=.05*Math.min(1,u*8);tmp.x+=Math.sin(b.t*9+b.ph)*wob;tmp.y+=Math.sin(b.t*13+b.ph*2)*wob;bez(b,Math.min(1,e+.02),t2);t2.sub(tmp);if(t2.lengthSq()>1e-8)t2.normalize();else t2.set(0,0,1);q.setFromEuler(new T.Euler(-.2-t2.y*.5,Math.atan2(t2.x,t2.z),0,'YXZ'));flap=1}}
  else if(b.r===3){const w=b.t*b.sp,g=Math.min(1,b.t/b.life),R=.9+g*3.2;tmp.set(b.p.x+Math.sin(w*1.3+b.ph)*R+Math.sin(w*4.7+b.ph*3)*.22,b.p.y+g*g*6+Math.sin(w*2.6+b.ph)*.3*R+Math.sin(w*5.9+b.ph)*.16,b.p.z+g*4.5+Math.cos(w*.9+b.ph)*.4*R);q.setFromEuler(new T.Euler(-.3,Math.PI+Math.atan2(tmp.x,tmp.z-HD/2)*.8,Math.cos(w*1.3+b.ph)*.25,'YXZ'));flap=1;if(b.t>b.life){b.r=0;continue}}
  else{surf=true;if(b.r===8){walk=50;b.h+=Math.sin(b.t*5+b.ph)*dt*.9;b.p.x+=Math.sin(b.h)*dt*.95;b.p.z+=Math.cos(b.h)*dt*.95;if(b.p.z>HD/2+b.out){const a=V(b.p.x,b.p.y+.06,b.p.z),z=far();Object.assign(b,{r:1,t:0,a,z,c:V(a.x+(z.x-a.x)*.22+(Math.random()-.5)*2.5,a.y+(z.y-a.y)*.3+.6+Math.random()*1.2,a.z+(z.z-a.z)*.22),dur:a.distanceTo(z)/(20+Math.random()*9)})}}
   if(b.r===9){b.h+=Math.sin(b.t*.8+b.ph)*dt*.35;b.p.x+=Math.sin(b.t*.6+b.ph*2)*dt*.05}
   if(b.r===4){if(b.go){if(b.t>b.wait){walk=46;const dx=b.gx-b.p.x,dz=HD/2-.4-b.p.z,L=Math.hypot(dx,dz)||1;b.h=Math.atan2(dx,dz)+Math.sin(b.t*6+b.ph)*.22;b.p.x+=dx/L*dt*.85;b.p.z+=dz/L*dt*.85}}else if(Math.sin(b.t*.9+b.ph*3)<.5){walk=24;b.h+=(Math.sin(b.t*1.7+b.ph)*1.5+(Math.random()-.5)*3)*dt;b.p.x+=Math.sin(b.h)*dt*.34;b.p.z+=Math.cos(b.h)*dt*.34;if(Math.abs(b.p.x)>1.9||b.p.z>HD/2+1.4||b.p.z<HD/2+.02)b.h+=Math.PI*dt*5;b.p.x=clamp(b.p.x,-1.95,1.95);b.p.z=clamp(b.p.z,HD/2-.05,HD/2+1.42)}}
   if(b.r===6){walk=14;b.h+=(Math.random()-.5)*dt*5;b.p.x+=Math.sin(b.h)*dt*.12;b.p.z+=Math.cos(b.h)*dt*.12}
   if(b.r===5&&Math.random()<dt*.3)b.h+=(Math.random()-.5)*.8;if(b.r===7)flap=1;
   if(b.t>b.life||(b.go&&b.p.z<HD/2-.3)){b.r=0;continue}tmp.copy(b.p);yaw=b.h}
  if(surf){if(b.r===5)q.setFromEuler(new T.Euler(Math.PI/2,b.h,0,'XYZ'));else q.setFromEuler(new T.Euler(b.r===7?.25:b.r===9?-.2:0,b.r===7?Math.PI:yaw,(b.r===4||b.r===8)?Math.sin(b.t*21+b.ph)*.07:0,'YXZ'));tmp.y+=b.r===5?0:b.r===9?.075:.05}
  {const P=pool[b.hv],x=tmp.x,z=tmp.z;tmp.x=x*P.c+z*P.s+P.x;tmp.z=-x*P.s+z*P.c+P.z;tmp.y+=P.y;q.premultiply(P.q)}M4.compose(tmp,q,t2.set(size,size,size));bodies.setMatrixAt(n,M4);
  const up=flap?(Math.sin(time*70+b.ph*7)>0?1:-.55):.16;S4.makeScale(flap?1.25:.62,up,flap?1.1:1.15);W4.multiplyMatrices(M4,S4);wings.setMatrixAt(n,W4);if(flap&&!surf){S4.makeScale(.8,.6,.85);W4.multiplyMatrices(M4,S4);legsA.setMatrixAt(n,W4);legsB.setMatrixAt(n,W4)}else{const f=b.t*walk+b.ph,sw=walk?Math.sin(f)*.13:0,cw=walk?Math.cos(f):0;S4.makeTranslation(0,Math.max(0,cw)*.06,sw);W4.multiplyMatrices(M4,S4);legsA.setMatrixAt(n,W4);S4.makeTranslation(0,Math.max(0,-cw)*.06,-sw);W4.multiplyMatrices(M4,S4);legsB.setMatrixAt(n,W4)}n++;
  if(b.load)for(const s2 of[-1,1]){S4.makeTranslation(s2*.34,-.3,-.25);W4.multiplyMatrices(M4,S4);loads.setMatrixAt(ln,W4);loads.setColorAt(ln++,b.load)}}
 bodies.count=wings.count=legsA.count=legsB.count=n;legsA.instanceMatrix.needsUpdate=legsB.instanceMatrix.needsUpdate=true;loads.count=ln;bodies.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=loads.instanceMatrix.needsUpdate=true;if(loads.instanceColor)loads.instanceColor.needsUpdate=true}
/* ---------- rain and snow ---------- */
const RN=900,rp=new Float32Array(RN*6);for(let i=0;i<RN;i++){const x=(rnd()-.5)*44,y=rnd()*24,z=(rnd()-.5)*44;rp.set([x,y,z,x+.06,y+.75,z],i*6)}
const rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(rp,3));const rain=new T.LineSegments(rg,new T.LineBasicMaterial({color:C('#dbe8f2'),transparent:true,opacity:.34}));rain.frustumCulled=false;S.add(rain);
const sp=new Float32Array(1500);for(let i=0;i<500;i++)sp.set([(rnd()-.5)*40,rnd()*22,(rnd()-.5)*40],i*3);const sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(sp,3));const snow=new T.Points(sg,new T.PointsMaterial({color:0xffffff,size:.17,transparent:true,opacity:.9}));snow.frustumCulled=false;S.add(snow);
/* ---------- state from the model ---------- */
const mix=(k,x)=>{let i=0;while(i<k.length-2&&x>k[i+1][0])i++;const[a,c]=k[i],[b,d]=k[i+1];return C(c).lerp(C(d),clamp((x-a)/(b-a)))};
const TOP=[[-16,'#060d22'],[-7,'#16264f'],[-1,'#3d5f95'],[6,'#4d87bf'],[22,'#2f7ad0'],[60,'#2168c8']],HOR=[[-16,'#101b36'],[-8,'#3a4468'],[-2,'#e58f6b'],[3,'#ffc98c'],[12,'#cfe0ea'],[30,'#a6cdee']],SUN=[[-4,'#f2906a'],[3,'#ffba85'],[14,'#ffdcae'],[35,'#fff4e2']];
const GR=[[0,'#5d7442'],[60,'#67883f'],[115,'#6da238'],[170,'#6f9d36'],[212,'#84a244'],[248,'#8c9e48'],[285,'#869049'],[330,'#627a45'],[366,'#5d7442']],LF=[[84,'#f9dfe6'],[112,'#fbe9ec'],[126,'#9ccb4e'],[160,'#4f8f35'],[245,'#5a8a35'],[275,'#d09a2c'],[300,'#c9582a'],[320,'#96502c']];
const spot=(i,n)=>{const x=(i-(n-1)/2)*7;return[x,arc(x)]};
function set(s){st=s;const e=s.sunEl*57.3,d=s.doy,day=clamp((e+6)/16),cl=s.cloud,night=clamp((-e-3)/9);
 const dir=V(-Math.sin(s.sunAz),Math.sin(s.sunEl),Math.cos(s.sunAz)*.9);/* south light falls on the hive front */
 const grey=lerp(.03,.72,day),gc=C('#b9c4cc').multiplyScalar(grey);skyU.top.value.copy(mix(TOP,e)).lerp(gc.clone().multiplyScalar(.8),cl*cl*.8);skyU.hor.value.copy(mix(HOR,e)).lerp(gc,cl*.62);skyU.sun.value.copy(dir);skyU.sc.value.copy(mix(SUN,e)).multiplyScalar(clamp((e+5)/6)*(1-cl*.85));skyU.night.value=night*(1-cl*.8);skyU.cloud.value=cl;skyU.cc.value.copy(mix(HOR,e)).lerp(C('#ffffff').multiplyScalar(day),.6).lerp(gc.clone().multiplyScalar(1.1),cl*.55);
 const hz=skyU.hor.value;S.fog.color.copy(hz).lerp(mix(GL,d).clone().multiplyScalar(.42*day),.5);if(post)post.pm.uniforms.glow.value=day*(1-cl)*(1-s.rain);S.fog.near=lerp(24,20,s.rain);S.fog.far=lerp(250,210,s.rain);
 const moon=e<-3;sunL.position.copy(moon?V(-26,30,32):dir.clone().setY(Math.max(dir.y,.1)).normalize().multiplyScalar(150));sunL.color.copy(moon?C('#8fb0ee'):mix(SUN,e));sunL.intensity=moon?.55*(1-.5*cl):clamp((e+3)/13)*3.1*(1-cl*.72);
 hemi.color.copy(skyU.top.value).lerp(C('#ffffff').multiplyScalar(day),.55).lerp(C('#6f8fd0'),night*.8);hemi.groundColor.copy(mix(GR,d)).multiplyScalar(.6);hemi.intensity=lerp(.5,.72+.95*clamp(1-e/30),day);R.toneMappingExposure=lerp(1.25,1.02,day);
 const g=mix(GR,d);if(s.snowDepth>0)g.lerp(C('#eef3f8'),s.snowDepth);grassM.color.copy(g).multiplyScalar(1.05);gm.color.copy(g).multiplyScalar(s.snowDepth>.2?1:.62);grass.scale.y=1-.7*s.snowDepth;
 const bk=lerp(.05,1,day);[['#8fa9bd',.72],['#6f8f94',.5],['#4e7560',.3]].forEach(([h,f],i)=>ridges[i].material.color.copy(C(h).multiplyScalar(bk)).lerp(hz,f));peak.mat.color.copy(C('#ffffff').multiplyScalar(bk)).lerp(mix(SUN,e),.3*day).lerp(C('#24365f').multiplyScalar(.5),night);peak.mat.opacity=clamp(1-cl*1.15);peak.visible=false;
 FL.forEach(f=>{const a=clamp(Math.min((d-f.d0)/18,(f.d1-d)/18))*(1-s.snowDepth);f.m.count=f.st.count=Math.round(f.n*a)});
 const lf=clamp(Math.min((d-84)/30,(326-d)/34));leaves.count=0;dec.count=Math.round(dk*lf);decM.color.copy(mix(DF,d)).multiplyScalar(.62);folD.count=Math.round(fd*lf);folD.material.color.copy(mix(DF,d)).multiplyScalar(1.12);folE.material.color.set(s.snowDepth>.3?'#dfe8e4':'#ffffff');bram.material.color.copy(mix(GL,d)).lerp(C('#eef3f8'),s.snowDepth*.8);ferns.material.color.copy(mix(FK,d)).lerp(C('#e6ece8'),s.snowDepth*.7);evM.color.set(s.snowDepth>.3?'#c9d4cf':'#ffffff');leafM.color.copy(mix(LF,d)).multiplyScalar(1.25);
 const hv=s.hives,n=hv.length;if(n!==nH){nH=n;for(const b of bees)b.r=0;applyGrass(hv.map((_,i)=>spot(i,n)));ck=''}
 hv.forEach((q,i)=>{const p=pool[i]||(pool[i]=mkHive(i));p.g.visible=true;const sp=spot(i,n);p.x=sp[0];p.z=sp[1];p.y=ground(p.x,p.z);p.g.position.set(p.x,p.y,p.z);{const ph=-Math.atan(.024*p.x)*.9;p.g.rotation.y=ph;p.c=Math.cos(ph);p.s=Math.sin(ph);p.q.setFromAxisAngle(V(0,1,0),ph)}p.st=q;p.build(q.deep,q.med);p.reducer.visible=d>275||d<95;p.lidSnow.visible=s.snowDepth>.05;0});for(let i=n;i<pool.length;i++)pool[i].g.visible=false;act=clamp(s.active|0,0,n-1);selX=pool[act].x;selZ=pool[act].z;selY=pool[act].y;{let sx=0;for(let i=0;i<n;i++)sx+=pool[i].x;cenX=sx/n-1;cenZ=1.5}setCorpses();
 rain.visible=s.rain>0&&s.temp>1.2;snow.visible=s.rain>0&&s.temp<=1.2;rain.geometry.setDrawRange(0,Math.round(RN*2*clamp(.3+s.rain)));uW.value=clamp(s.wind/26,.12,1.2);}
/* ---------- camera ---------- */
const view={a:-.55,e:.22,r:22,ty:5.5,tx:0,tz:0,gy:0};let selX=0,selZ=0,selY=0,cenX=0,cenZ=0;let goal={...view};
function place(dt){{const w=clamp((goal.r-9)/8);goal.tx=lerp(selX,cenX,w);goal.tz=lerp(selZ+2.3,cenZ,w);goal.gy=lerp(selY,0,w)}const k=1-Math.exp(-dt*6);for(const q of['a','e','r','ty','tx','tz','gy'])view[q]+=(goal[q]-view[q])*(dt?k:1);const wf=clamp((view.r-9)/8),h=pool[act]?lerp(8,pool[act].lid(),wf):8,ty=view.ty+view.gy,r=view.r*(1+clamp((h-8)/14))*(view.r>12?1+.13*Math.max(0,nH-1):1)*Math.max(1,1.18/Math.max(cam.aspect,.6));cam.position.set(Math.sin(view.a)*Math.cos(view.e)*r,ty+Math.sin(view.e)*r,Math.cos(view.a)*Math.cos(view.e)*r+.4);{const w=Math.atan2(Math.sin(view.a),Math.cos(view.a)),bf=clamp((Math.abs(w)-.95)/.5);uCut.value=bf*Math.max(0,r-4-((nH-1)*3.5+3)*Math.abs(Math.sin(w)))}cam.position.x+=view.tx;cam.position.z+=view.tz;cam.position.y=Math.max(cam.position.y,ground(cam.position.x,cam.position.z)+3.5);cam.lookAt(view.tx,ty+clamp((h-8)/2,0,3),.4+view.tz)}
const ptr=new Map();let pinch=0;
canvas.addEventListener('pointerdown',e=>{ptr.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;if(ptr.size===1){goal.a=goal.a-(e.clientX-p[0])*.006;goal.e=clamp(goal.e+(e.clientY-p[1])*.004,-.06,1.1)}p[0]=e.clientX;p[1]=e.clientY;if(ptr.size===2){const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoom(pinch/d);pinch=d}});
for(const n of['pointerup','pointercancel'])canvas.addEventListener(n,e=>{ptr.delete(e.pointerId);pinch=0});
function zoom(k){goal.r=clamp(goal.r*k,5.5,34);goal.ty=lerp(3,5,clamp((goal.r-6)/9))}
canvas.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.shiftKey&&document.activeElement!==canvas)return;e.preventDefault();zoom(Math.exp(e.deltaY*.0012))},{passive:false});
/* painterly pass: the picture is drawn to a texture, then every pixel takes the average colour of the calmest patch beside it, which gives flat dabs with clean edges. Bees, rain and snow are drawn afterwards so they stay sharp. */
let post=null;
if(R.capabilities.isWebGL2&&(R.extensions.has('EXT_color_buffer_float')||R.extensions.has('EXT_color_buffer_half_float'))){try{
 const rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,samples:4});rt.depthTexture=new T.DepthTexture(4,4);
 const pm=new T.ShaderMaterial({defines:{KR:small?3:4},uniforms:{tD:{value:rt.texture},tZ:{value:rt.depthTexture},px:{value:new T.Vector2()},amt:{value:1},glow:{value:0},nf:{value:new T.Vector2(1,1000)}},depthFunc:T.AlwaysDepth,toneMapped:false,
  vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 u;uniform sampler2D tD,tZ;uniform vec2 px,nf;uniform float amt,glow;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){vec3 best=vec3(0.);float ws=0.;
 for(int q=0;q<4;q++){vec3 s=vec3(0.);float s2=0.;vec2 d=vec2((q==0||q==2)?-1.:1.,q<2?-1.:1.);
  for(int i=0;i<=KR;i++)for(int j=0;j<=KR;j++){vec3 c=min(texture2D(tD,u+vec2(float(i),float(j))*d*px).rgb,vec3(6.));s+=c;float l=lum(c);s2+=l*l;}
  float n=float((KR+1)*(KR+1));s/=n;float l=lum(s),v=abs(s2/n-l*l)/(l*l+.002),w=1./(1.+pow(v*90.,3.));best+=s*w;ws+=w;}
 best/=max(ws,1e-5);
 vec4 o=texture2D(tD,u);vec3 c=mix(o.rgb,best,amt*mix(.1,1.,smoothstep(.25,.6,o.a)));
 float zd=texture2D(tZ,u).x,dist=nf.x*nf.y/(nf.y-zd*(nf.y-nf.x)),nearK=1.-smoothstep(140.,300.,dist);
 float l=lum(c);c=mix(vec3(l),c,1.14);c*=mix(vec3(1.),mix(vec3(.74,.9,.92),vec3(1.1,1.06,.86),smoothstep(.03,.6,l)),nearK);
 float gw=glow*smoothstep(.95,0.,distance(u*vec2(1.3,1.),vec2(1.25,.82)));c*=1.+gw*mix(vec3(.16),vec3(.42,.34,.03),nearK);c=mix(c,c*vec3(.8,.93,.9),.5*(1.-gw)*nearK);vec2 e=u-vec2(.56,.47);c*=1.-mix(.6,1.5,nearK)*dot(e,e);
 gl_FragColor=vec4(c,1.);gl_FragDepth=zd;
 #include <encodings_fragment>
}`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),pm);quad.frustumCulled=false;const ps=new T.Scene();ps.add(quad);
 post={rt,pm,ps,pc:new T.Camera(),on:true};for(const o of[bodies,wings,loads,legsA,legsB,corpses,rain,snow])o.layers.set(1);sunL.layers.enableAll();hemi.layers.enableAll()}catch(e){post=null}}
R.shadowMap.autoUpdate=false;
function draw(){R.shadowMap.needsUpdate=true;if(post&&post.on){post.pm.uniforms.nf.value.set(cam.near,cam.far);cam.layers.set(0);uMark.value=.1;uMarkG.value=.36;R.setRenderTarget(post.rt);R.render(S,cam);R.setRenderTarget(null);uMark.value=uMarkG.value=1;R.render(post.ps,post.pc);R.autoClear=false;cam.layers.set(1);R.render(S,cam);R.autoClear=true}else{cam.layers.enableAll();R.render(S,cam)}}
let pr=Math.min(devicePixelRatio||1,small?1.5:1.75),slow=0;
function size(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;R.setPixelRatio(pr);R.setSize(w,h,false);if(post){post.rt.setSize(Math.round(w*pr),Math.round(h*pr));const k=clamp(h*pr/900,1,1.5);post.pm.uniforms.px.value.set(k/(w*pr),k/(h*pr))}cam.aspect=w/h;cam.updateProjectionMatrix()}
function frame(dt){time+=dt;uT.value=time;place(dt);
 if(rain.visible&&dt)for(let i=0;i<RN;i++){const k=i*6;let y=rp[k+1]-dt*26;if(y<0)y+=24;rp[k+1]=y;rp[k+4]=y+.75}if(rain.visible)rg.attributes.position.needsUpdate=true;
 if(snow.visible&&dt)for(let i=0;i<500;i++){let y=sp[i*3+1]-dt*1.7;if(y<0)y+=22;sp[i*3+1]=y;sp[i*3]+=Math.sin(time+i)*dt*.35}if(snow.visible)sg.attributes.position.needsUpdate=true;
 moveBees(dt);draw();
 if(dt>.045){if(++slow>50){slow=0;if(pr>1){pr=Math.max(1,pr*.8);size()}else if(post&&post.on)post.on=false;else if(pr>.8){pr*=.8;size()}}}else slow=Math.max(0,slow-1)}
return{paint:v=>{if(post)post.on=v},painted:()=>!!(post&&post.on),tags:()=>{const w=canvas.clientWidth,h=canvas.clientHeight,o=[];for(let i=0;i<nH;i++){const p=pool[i];tmp.set(p.x,p.y+p.lid()+1.5,p.z).project(cam);o.push({x:(tmp.x+1)/2*w,y:(1-tmp.y)/2*h,ok:tmp.z<1&&Math.abs(tmp.x)<1.45})}return o},set,frame,size,zoom,view:(a,e,r,ty)=>{goal={a,e,r,ty:ty??5.5,tx:goal.tx,tz:goal.tz,gy:goal.gy}},turn:a=>goal.a+=a,renderer:R,settle:()=>{Object.assign(view,goal)}}}
