// Satu sumber adegan (meter) untuk Three.js dan preview. 109 detik.
import CUES from './cues.mjs';
export const FPS=30, DURATION=3274;
const clamp=t=>Math.max(0,Math.min(1,t)), ease=t=>{t=clamp(t);return t*t*(3-2*t)}, lerp=(a,b,t)=>a+(b-a)*t, mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const STARTS=[8,17.8,24,38.4,57.9,65,83,97.4,105];
export const sceneAt=T=>STARTS.filter(x=>T>=x).length;
// kilat: [mulai, x, z, tinggi sasaran]
const BOLTS=[[8.6,-14,-55,0],[10.4,18,-60,0],[18.2,-9,-40,0],[20.8,11,-30,0],[49,-4.5,-6,6.6],[55,9,-22,0]];
const rnd=i=>{const v=Math.sin(i*91.7)*43758.5;return v-Math.floor(v);};
export function buildScene(f){
  const T=f/FPS,S=sceneAt(T),o=[];
  const box=(p,s,c,e=0)=>o.push({k:'box',p,s,c,rz:0,e});
  const ball=(p,s,c,e=0)=>o.push({k:'ball',p,s:Array.isArray(s)?s:[s,s,s],c,e});
  const rod=(a,b,r,c,r2=r,e=0)=>o.push({k:'rod',a,b,r,r2,c,e});
  const tri=(a,b,d,c)=>o.push({k:'tri',v:[a,b,d],c});
  const quad=(a,b,c,d,col)=>{tri(a,b,c,col);tri(a,c,d,col);};
  const path=(p,r,c,e=0)=>p.slice(1).forEach((q,i)=>rod(p[i],q,r,c,r,e));
  const cross=(p,s)=>{for(const d of [-1,1]) rod([p[0]-s,p[1]-s*d,p[2]],[p[0]+s,p[1]+s*d,p[2]],s*.14,'#ff2d2d',s*.14,1);};
  const dots=(pts,c,n,v,r)=>{for(let i=0;i<n;i++){const u=((i/n+T*v)%1)*(pts.length-1),k=Math.floor(u);ball(mix(pts[k],pts[k+1],u-k),r,c,1);}};

  const gloss=(g,fn)=>{const n=o.length; fn(); for(let i=n;i<o.length;i++) o[i].g=g;};
  const shade=(c,k)=>'#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(c.slice(i,i+2),16)*k))).toString(16).padStart(2,'0')).join('');
  // kilat fraktal bercabang: inti putih + halo (e=2)
  const bolt=(a,b,seed,r=.05,grow=1,branch=true)=>{let p=[a,b];
    for(let k=0,j=Math.hypot(...a.map((v,i)=>v-b[i]))*.16;k<5;k++,j*=.52) p=p.slice(1).flatMap((q,i)=>{const m=mix(p[i],q,.5); m[0]+=(rnd(seed+i*7+k*131)-.5)*j*2; m[1]+=(rnd(seed+i*3+k*57)-.5)*j*.5; m[2]+=(rnd(seed+i*5+k*91)-.5)*j*.4; return i?[m,q]:[p[0],m,q];});
    const n=Math.max(1,Math.floor((p.length-1)*clamp(grow)));
    for(let i=0;i<n;i++){const w=r*(1-.45*i/p.length); rod(p[i],p[i+1],w,'#ffffff',w,1); rod(p[i],p[i+1],w*3.2,'#8fb4ff',w*3.2,2);
      if(branch&&i%6===3){const q=p[i]; bolt(q,[q[0]+(rnd(seed+i)-.5)*(a[1]-b[1])*.45,q[1]-(a[1]-b[1])*(.1+rnd(seed+i+1)*.12),q[2]],seed+i*17,r*.4,1,false);}}
  };
  // sawah basah, pematang, rumpun padi (menguning), bukit, awan
  const village=S===5||(S===8&&T>=101.2), field=S!==7&&!village;
  if(field){
    box([0,-.3,-20],[90,.5,100],'#6f6a3c');
    gloss(1,()=>{for(const [cx,w] of [[-5.6,6.5],[1.2,6.5],[8,6.5]]) box([cx,-.043,-10],[w,.01,30],'#5b5f46');});
    for(const x of [-9,-2.2,4.6,11.4]) box([x,.03,-18],[.45,.22,60],'#8a6a45');
    for(const z of [3.2,-9,-21,-33]) box([0,.02,z],[40,.2,.4],'#8a6a45');
    // padi berbaris: petak Pak Darto sudah dipanen kecuali sisa kecil di kirinya; petak tetangga masih berdiri
    let i=0; const wind=S>=3&&S<7;
    for(let gx=-9;gx<=11;gx+=.42) for(let gz=-22;gz<=4;gz+=(gz<-9?.75:.42)){ i++;
      const x=gx+(rnd(i)-.5)*.12, z=gz+(rnd(i+999)-.5)*.12;
      if([-9,-2.2,4.6,11.4].some(v=>Math.abs(x-v)<.3)||(x>2.5&&x<8&&z>-9.5&&z<-4)||(x<-3&&x>-6&&z>-7.5&&z<-4.5)) continue;
      const mine=x>-2.2&&x<4.6&&z>-9, left=x<-.75&&z>-2.6&&z<1.6;
      if(mine&&!left&&S!==9){ for(const d of [-1,0,1]) tri([x-.02,0,z],[x+.02,0,z],[x+d*.05,.09+rnd(i+d)*.04,z],'#c2a86a'); continue; }
      const h=.42+rnd(i+5)*.16, w=Math.sin(T*(wind?3:1.4)+x+z)*(wind?.1:.035);
      for(const d of [-2,-1,0,1,2]) tri([x-.022+d*.022,0,z],[x+.022+d*.022,0,z],[x+d*.085+w,h-Math.abs(d)*.06,z+(rnd(i+d+7)-.5)*.14],d%2?'#a99a38':'#c9ad42');
      if(i%3===0) rod([x+w,h,z],[x+w*1.6+.06,h-.09,z],.022,'#e3c25a',.006);
    }
    // ikatan padi hasil panen di pematang
    for(let n=0;n<4;n++){const bx=4.6,bz=1.8-n*.75; rod([bx-.3,.22,bz],[bx+.3,.25,bz+.1],.11,'#c7a94c',.15); rod([bx,.235,bz+.03],[bx+.04,.238,bz+.06],.14,'#6e4f24');}
    if(T>40&&T<101) for(let n=0;n<70;n++){const x=-2+rnd(n)*6.4,z=-6+rnd(n+77)*9, p=(T*2.4+rnd(n+5))%1; ball([x,.012,z],[.1+rnd(n+3)*.22,.004,.09+rnd(n+8)*.14],'#8794a6'); ball([x,.02+p*.07,z],.012*(1-p),'#dce8f5',1);}
  }
  if(S!==7){
    // dua lapis pegunungan berkontur dan berhutan
    for(const [zc,amp,seed,cols] of [[-100,21,11,['#3f5a5c','#55707a','#6d8590']],[-72,11,57,['#2f4a2c','#3d5c34','#527040']]]){
      const nx=64,nz=7, noise=(u,sd)=>{const i=Math.floor(u),t=ease(u-i);return lerp(rnd(i+sd),rnd(i+1+sd),t);};
      const P=(i,j)=>{const x=-80+i*160/nx, v=j/nz, ridge=amp*(.3+.75*noise(x/19+9,seed)+.28*noise(x/6+30,seed+5)+.1*noise(x/2+50,seed+9));
        return [x+(rnd(i*31+j+seed)-.5)*1.2, Math.max(0,ridge*Math.sin(v*Math.PI/2)**1.3+(j&&j<nz?(rnd(i*7+j*53+seed)-.5)*amp*.13:0))-.2, zc+14*(1-v)+(noise(i/3+j,seed)-.5)*5];};
      for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){const c=cols[Math.min(2,Math.floor(j/2.5+rnd(i*5+j+seed)))];
        tri(P(i,j),P(i+1,j),P(i+1,j+1),c); tri(P(i,j),P(i+1,j+1),P(i,j+1),cols[Math.min(2,Math.floor(rnd(i*3+j*11)*3))]);}
    }
    // deretan pohon di batas sawah
    for(let i=0;i<70;i++){const x=-32+i*.93+rnd(i)*.6, z=-38-rnd(i+4)*9, h=1.1+rnd(i+9)*2.2; rod([x,0,z],[x,h,z],.09,'#4a3a28');
      for(let k=0;k<4;k++) ball([x+(rnd(i*9+k)-.5)*1.3,h+(rnd(i+k*17)-.3)*.8,z+(rnd(i+k)-.5)],[.55+rnd(k+i)*.35,.45+rnd(k*3+i)*.3,.5],['#2f5227','#3b6330','#456f35','#27461f'][(i+k)%4]);}
  }
  // pohon kelapa tunggal
  const palm=[-4.5,6.6,-6];
  if(field){
    path([[-4.8,0,-6],[-4.75,2.2,-6],[-4.62,4.4,-6],palm],.19,'#7a5a3a');
    for(let n=1;n<14;n++) ball([-4.8+.022*n,n*.45,-6],[.22,.05,.22],'#5f452c');
    for(let n=0;n<9;n++){const a=n*.7, pt=t=>[palm[0]+Math.cos(a)*2.6*t, palm[1]+1.1*t-1.9*t*t, palm[2]+Math.sin(a)*2.6*t];
      path([0,1,2,3,4].map(i=>pt(i/4)),.04,'#3f6b2c');
      for(let i=1;i<9;i++){const p=pt(i/9);for(const d of [-1,1]) tri(p,pt((i+.8)/9),[p[0]-Math.sin(a)*d*.55,p[1]-.28,p[2]+Math.cos(a)*d*.55],i%2?'#4f8136':'#457530');}}
    for(const d of [-.2,.15]) ball([palm[0]+d,6.35,-5.85],.17,'#8a9a3a');
  }
  // saung bambu: tiang, lantai panggung, atap rumbia
  if(field){
    const x=4.8,z=-6.5;
    for(const dx of [-1.2,1.2]) for(const dz of [-1,1]){rod([x+dx,0,z+dz],[x+dx,2.35,z+dz],.07,'#c2a052'); for(const y of [.6,1.3,2]) rod([x+dx,y,z+dz],[x+dx,y+.03,z+dz],.082,'#8a6c30');}
    for(let n=0;n<13;n++) rod([x-1.25,.62,z-1+n*.165],[x+1.25,.62,z-1+n*.165],.06,n%2?'#b99548':'#c9a85a');
    for(const d of [-1,1]){quad([x+d*1.75,2.2,z-1.45],[x+d*1.75,2.2,z+1.45],[x,3.35,z+1.45],[x,3.35,z-1.45],d<0?'#8d7340':'#9d8249');
      for(let n=0;n<22;n++) rod([x+d*1.75,2.21,z-1.4+n*.133],[x+d*.05,3.36,z-1.4+n*.133],.015,'#6e5730');}
  }
  // rumah tembok tertutup & mobil beratap logam
  const house=(x,z)=>{
    box([x,1.45,z],[4.4,2.6,3],'#e3d7bd');
    // pondasi batu bata
    for(let r=0;r<3;r++) for(let i=0;i<17;i++) box([x-2.1+i*.26+(r%2)*.1,.06+r*.11,z+1.53],[.24,.095,.05],shade('#a45a42',.85+rnd(i+r*31)*.3));
    // atap pelana dengan genteng tanah liat satu per satu
    for(const d of [-1,1]) for(let r=0;r<11;r++) for(let i=0;i<24;i++){
      const at=t=>[x+d*2.6*(1-t),2.7+1.45*t+.035], zz=z-1.82+i*.155, A=at(r/11), B=at((r+1.18)/11), c=shade('#b0503a',.8+rnd(i*13+r*7+d)*.38);
      quad([A[0],A[1]+.045,zz],[A[0],A[1]+.045,zz+.135],[B[0],B[1],zz+.135],[B[0],B[1],zz],c);
      rod([A[0],A[1]+.05,zz+.067],[B[0],B[1]+.012,zz+.067],.034,shade(c,1.12),.028);}
    for(let i=0;i<20;i++) rod([x,4.2,z-1.85+i*.186],[x,4.2,z-1.67+i*.186],.085,shade('#8f3a28',.85+rnd(i)*.3),.07);
    for(const d of [-1,1]){tri([x-2.2,2.75,z+d*1.5],[x+2.2,2.75,z+d*1.5],[x,4,z+d*1.5],'#d6c8a8');
      rod([x+d*2.6,2.68,z-1.85],[x+d*2.6,2.68,z+1.85],.055,'#8b9298');
      rod([x+d*2.25,2.7,z+1.54],[x+d*2.25,.05,z+1.54],.045,'#8b9298');
      for(const e of [-1,1]) rod([x+d*2.62,2.68,z+e*1.84],[x,4.17,z+e*1.84],.06,'#6a432c');}
    for(let i=-4;i<=4;i++) box([x+i*.09,3.35,z+1.53],[.05,.34,.04],'#5b3b28');
    // jendela: kusen, daun jendela terbuka, kaca, teralis
    for(const d of [-1,1]){const wx=x+d*1.35;
      box([wx,1.55,z+1.51],[1.06,1.06,.04],'#6a432c'); gloss(1,()=>box([wx,1.55,z+1.54],[.9,.9,.03],'#2c4756'));
      for(const e of [-.47,0,.47]){box([wx+e,1.55,z+1.57],[.06,.98,.04],'#7a5034'); box([wx,1.55+e,z+1.57],[1,.06,.04],'#7a5034');}
      for(let n=-3;n<=3;n++) rod([wx+n*.12,1.12,z+1.6],[wx+n*.12,1.98,z+1.6],.012,'#2b2b2b');
      box([wx,.99,z+1.6],[1.18,.07,.16],'#b9ae98'); box([wx,2.14,z+1.63],[1.2,.06,.24],'#8f3a28');}
    // pintu panel, gagang, lampu teras, lantai keramik, tiang
    box([x,1.2,z+1.52],[1.02,1.95,.04],'#4a2b1c'); for(const dx of [-.23,.23]) for(const y of [.68,1.25,1.78]) box([x+dx,y,z+1.55],[.34,.42,.025],'#6b4029');
    gloss(1,()=>ball([x+.36,1.18,z+1.6],.035,'#d9b45a')); ball([x,2.38,z+1.6],[.09,.11,.09],'#fff0b8',1);
    for(let i=0;i<12;i++) for(let k=0;k<3;k++) box([x-2.2+i*.4,.27,z+1.75+k*.3],[.385,.08,.29],(i+k)%2?'#b9b3a6':'#a7a092');
    for(const d of [-.72,.72]){box([x+d,.4,z+2.4],[.2,.18,.2],'#8b8378'); rod([x+d,.45,z+2.4],[x+d,2.5,z+2.4],.055,'#6a432c');}
    quad([x-1,2.72,z+1.5],[x+1,2.72,z+1.5],[x+1,2.45,z+2.6],[x-1,2.45,z+2.6],'#9c4531');
  };
  // sedan: profil samping diekstrusi, semua kaca tertutup, atap logam
  const car=(x,z)=>{
    const slab=(pts,z0,z1,col)=>{const P=(p,w)=>[x+p[0],p[1],z+w]; const c=pts.reduce((a,p)=>[a[0]+p[0]/pts.length,a[1]+p[1]/pts.length],[0,0]);
      pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length]; quad(P(p,z0),P(q,z0),P(q,z1),P(p,z1),col); for(const w of [z0,z1]) tri(P(c,w),P(p,w),P(q,w),col);});};
    gloss(1,()=>{
      slab([[-1.25,.34],[-1.3,.6],[-1.2,.76],[-.72,.84],[.62,.86],[1.18,.79],[1.29,.62],[1.25,.34]],-.54,.54,'#2870a8');
      slab([[-.72,.83],[-.4,1.27],[-.22,1.36],[.35,1.36],[.55,1.27],[.82,.85]],-.49,.49,'#2870a8');
      for(const w of [.5,-.5]){slab([[-.62,.87],[-.36,1.24],[-.22,1.29],[.02,1.29],[.02,.87]],w-.005,w+.005,'#1d2b35'); slab([[.09,.87],[.09,1.29],[.33,1.29],[.49,1.22],[.71,.88]],w-.005,w+.005,'#1d2b35');}
      for(const d of [-.82,.82]){rod([x+d,.32,z+.42],[x+d,.32,z+.63],.31,'#151517'); rod([x+d,.32,z+.63],[x+d,.32,z+.645],.2,'#c4c9ce'); rod([x+d,.32,z+.645],[x+d,.32,z+.655],.165,'#40454b');
        for(let k=0;k<5;k++){const a=k*1.2566; rod([x+d,.32,z+.665],[x+d+Math.cos(a)*.17,.32+Math.sin(a)*.17,z+.665],.022,'#d5d9dd');} ball([x+d,.32,z+.67],.05,'#d5d9dd');
        path([...Array(9)].map((_,k)=>[x+d+Math.cos(k*Math.PI/8)*.36,.32+Math.sin(k*Math.PI/8)*.36,z+.55]),.035,'#1d2b35');}
      for(const d of [.02,-.5]) box([x+d+.12,.72,z+.555],[.13,.025,.02],'#d5d9dd'); path([[x+.06,.84,z+.546],[x+.06,.42,z+.546]],.006,'#123247');
      box([x-.66,.93,z+.6],[.12,.09,.14],'#2870a8'); ball([x-1.25,.64,z+.36],[.06,.075,.13],'#fff6c8',1); ball([x+1.26,.64,z+.36],[.05,.08,.13],'#d8362c',1);
      box([x-1.29,.42,z],[.08,.14,1.1],'#22262b'); box([x+1.27,.42,z],[.08,.14,1.1],'#22262b'); box([x+1.32,.5,z],[.02,.11,.34],'#f2f2ee');
    });
  };
  if(village){ box([0,-.3,-8],[60,.5,60],'#8d7a62'); box([0,-.03,2.6],[60,.08,2.4],'#5d5a5c');
    for(let n=-30;n<=30;n++){const x=n*.3; if(Math.abs(x)>3.2&&Math.abs(x)<8) rod([x,0,-.4],[x,.75,-.4],.03,'#b99548');}
    for(const x of [-4.4,.9]){rod([x,0,-3],[x,.35,-3],.16,'#9a4f32',.21); for(let n=0;n<8;n++){const g=n*.8; tri([x-.03,.33,-3],[x+.03,.33,-3],[x+Math.cos(g)*.3,.75,-3+Math.sin(g)*.3],'#4f8136');}}
    house(-8.5,-7); house(6.5,-9); }
  if(S===5){
    house(-1.8,-4);
    car(1,-1);
  }
  if(S===8&&village) house(-1.5,-5);

  // orang: proporsi manusia dengan siku & lutut. pose: tegak | tuai | jongkok | jalan | rebah | berlutut
  const person=(x,z,{pose='tegak',yaw=0,shirt='#8b6b3f',hat=1,hands,talk=0,worry=0,ghost}={})=>{
    const cs=Math.cos(yaw), sn=Math.sin(yaw), P=(a,b,c)=>[x+a*cs+c*sn,b,z-a*sn+c*cs];
    const col=c=>ghost||c, skin=col('#c98e66'), cloth=col(shirt), pants=col('#2e3440');
    let hipY=.9, chest=[0,1.42,0], head=[0,1.68,.02], knee, foot, hd;
    const walk=Math.sin(T*6);
    foot=d=>[d*.14,.07,0]; knee=d=>[d*.13,.49,.02]; hd=d=>[d*.34,.82,.06];
    if(pose==='jalan'){foot=d=>[d*.13,.07+Math.max(0,walk*d)*.12,walk*d*.28]; knee=d=>[d*.13,.5,walk*d*.14+.05]; hd=d=>[d*.33,.85,-walk*d*.2];}
    if(pose==='tuai'){hipY=.78; chest=[0,1.1,.34]; head=[0,1.3,.55]; knee=d=>[d*.17,.45,.14]; hd=d=>d>0?[.28+Math.sin(T*4)*.12,.5,.68]:[-.16,.55,.62];}
    if(pose==='jongkok'){hipY=.34; chest=[0,.7,.14]; head=[0,.9,.27]; foot=d=>[d*.07,.07,0]; knee=d=>[d*.11,.45,.38]; hd=d=>[d*.13,.9,.27];}
    if(pose==='berlutut'){hipY=.55; chest=[0,.98,.2]; head=[0,1.23,.3]; knee=d=>[d*.17,.1,.2]; foot=d=>[d*.17,.08,-.3];}
    for(const d of [-1,1]){const h=P(d*.1,hipY,0), k=P(...knee(d)), ft=P(...foot(d));
      rod(h,k,.085,pants,.065); ball(k,.065,pants); rod(k,ft,.062,pants,.048); ball(P(foot(d)[0],foot(d)[1]-.02,foot(d)[2]+.06),[.07,.05,.11],col('#4a3527'));}
    ball(P(0,hipY,0),[.17,.13,.13],pants);
    const c=P(...chest), w=P(0,hipY+.03,0); rod(w,c,.16,cloth,.2); ball(c,[.22,.13,.15],cloth);
    if(!ghost) for(let n=-3;n<=3;n++){const a=n*.3, s=(r,p)=>P(p[0]+Math.sin(a)*r,p[1],p[2]+Math.cos(a)*r); rod(s(.166,[0,hipY+.04,0]),s(.206,chest),.009,'#3f2d1c');}
    for(const d of [-1,1]){const sh=[chest[0]+d*.23,chest[1]+.01,chest[2]], h=hands?hands(d):hd(d);
      const el=[(sh[0]+h[0])/2+d*.1,(sh[1]+h[1])/2-.07,(sh[2]+h[2])/2-.04];
      rod(P(...sh),P(...el),.07,cloth,.052); ball(P(...el),.052,cloth); rod(P(...el),P(...h),.045,skin,.033); ball(P(...h),[.045,.055,.045],skin);
      for(let n=-1;n<=1;n++) rod(P(...h),P(h[0]+n*.025,h[1]-.075,h[2]+.035),.012,skin);
      if(pose==='tuai'&&d>0&&S!==1) path([[0,0,0],[.02,-.08,.1],[-.08,-.1,.2],[-.18,-.08,.18]].map(q=>P(h[0]+q[0],h[1]+q[1],h[2]+q[2])),.012,'#8d949a');}
    const H=(a,b,cz)=>P(head[0]+a,head[1]+b,head[2]+cz);
    rod(c,H(0,-.1,0),.06,skin); ball(H(0,0,0),[.14,.17,.14],skin); ball(H(0,.06,-.03),[.15,.14,.145],col('#8f8a86'));
    if(!ghost){
      for(const d of [-1,1]){ball(H(d*.14,-.01,0),[.025,.045,.03],skin); ball(H(d*.05,.015,.13),pose==='rebah'?[.022,.004,.008]:[.018,.022,.012],'#17110d');
        rod(H(d*.022,worry?.072:.058,.137),H(d*.085,worry?.045:.06,.122),.008,'#57514d'); rod(H(0,-.062,.14),H(d*.062,-.078,.128),.011,'#6c6661',.004);}
      rod(H(0,.02,.13),H(0,-.035,.165),.016,'#b97e58',.024); ball(H(0,-.1,.122),[.034,talk&&f%10<5?.024:.007,.012],'#5a2420');
    }
    if(hat===1) { rod(H(0,.1,0),H(0,.27,0),.36,col('#d7b46a'),.015); rod(H(0,.1,0),H(0,.112,0),.37,col('#a8833f'),.355); }
    if(hat===3){ const c0=P(chest[0],chest[1]+.03,chest[2]-.19); rod(c0,P(chest[0],chest[1]+.03,chest[2]-.3),.3,'#d7b46a',.015); }
    if(hat===2) for(let i=0;i<34;i++){const a=rnd(i)*6.28,r=rnd(i+9)*.13; rod(H(Math.cos(a)*r,.14,Math.sin(a)*r*.8),H(Math.cos(a)*r*2.3+Math.sin(f+i)*.008,.3+rnd(i+2)*.08,Math.sin(a)*r*2),.005,'#b5b0aa');}
    return {P,H};
  };
  const umbrella=(hx,hy,hz)=>{const top=[hx-.18,2.52,hz-.05]; rod([hx,hy-.12,hz],top,.018,'#3b3b40'); rod(top,[top[0],2.66,top[2]],.012,'#c9ccd0');
    for(let n=0;n<10;n++){const q=i=>{const a=i*.6283;return [top[0]+Math.cos(a)*.72,2.27,top[2]+Math.sin(a)*.72];}; tri(top,q(n),q(n+1),n%2?'#1f4e8c':'#2b64ad'); rod(top,q(n),.007,'#14325a');}
    return [top[0],2.66,top[2]];};
  const hold=d=>d>0?[.2,1.22,.24]:[-.34,.82,.06];

  if(S===0) person(0,0,{pose:'tuai',yaw:-.5});
  const sickle=()=>path([[-.75,.05,.5],[-.6,.05,.55],[-.45,.05,.48],[-.42,.05,.34]],.018,'#8d949a');
  if(S>=1&&S<=4) sickle();
  if(S===1){ if(T<12.3){ person(0,0,{pose:T>11.3?'tuai':'tegak',hands:T>11.3?(d=>d>0?[.45,.42,.5]:[-.16,.55,.55]):undefined});
      const g=T>11.9?.55:.14; rod([.2,g,.6],[.95,g,.55],.06,'#1f4e8c',.015); rod([.05,g,.61],[.2,g,.6],.018,'#3b3b40'); } else {person(0,0,{hat:3,hands:hold,talk:T>14.5&&T<16.6}); umbrella(.2,1.22,.24);} }
  if(S===2){person(0,0,{hat:3,hands:hold,worry:1}); umbrella(.2,1.22,.24);}
  if(S===3){person(0,0,{hat:3,hands:hold,worry:1}); const tip=umbrella(.2,1.22,.24);
    for(let y=0;y<2.66;y+=.18) rod([1.15,y,0],[1.15,y+.09,0],.012,'#ffd23a',.012,1); rod([.95,2.66,0],[1.35,2.66,0],.015,'#ffd23a',.015,1);
    for(let y=.15;y<.6;y+=.3) rod([-1.5,y,0],[1.15,y,0],.004,'#ffffff',.004,1);
    if(T>26.3&&T<37.2){const u=(T-26.3)%2.2; if(u<1.1) bolt([-1.5,9,-1],[tip[0],tip[1]+.15,tip[2]],Math.floor(T/2.2)*13+Math.floor(f/3)%2,.022,u/.7);}}
  if(S===4){person(0,0,{hat:3,hands:hold,worry:1,yaw:T<42?-.4:T<46?.4:0}); umbrella(.2,1.22,.24);
    if(T>46.3&&T<48.4){cross([-3.6,2.6,-3.5],.75); cross([3.6,2,-3.5],.75);}
    if(T>48.4&&T<53.4){person(-3.5,-5.6,{ghost:'#dfe8f0',hat:0}); cross([-3.5,2.5,-5.4],.25); if(T>50.3){const k=Math.floor(f/3); bolt(palm,[-4.6,1.9,-5.75],k,.035,1,false); bolt([-4.6,1.9,-5.75],[-3.5,1.25,-5.5],k+40,.028,1,false); bolt([-3.5,1.25,-5.5],[-3.5,.05,-5.5],k+80,.018,1,false);}}
    if(T>53.6){person(4.8,-5.6,{ghost:'#dfe8f0',hat:0}); cross([4.8,2.55,-3.8],.35);}
  }
  if(S===5){ for(let n=0;n<3;n++){const p=[[-1.8,3.0,-2.3],[1.5,2.15,-.5]][n%2]; if(n<2&&T>(n?61.2:58.3)) {path([[p[0]-.3,p[1]+2,p[2]],[p[0]-.05,p[1]+1.7,p[2]],[p[0]+.3,p[1]+2.25,p[2]]],.07,'#3ddc6a',1);}} }
  if(S===6){
    if(T<72) {person(0,0,{hat:2,worry:1}); if(T>68) for(let i=0;i<40;i++) ball([(rnd(i+f%7)-.5)*.8,.6+rnd(i+20+f%5)*1.2,.2+rnd(i+50)*.1],.008,'#9fe8ff',1);}
    else person(0,0,{pose:'jongkok',hat:0,worry:1,yaw:.55});
    if(T>72) {rod([1.2,0,.6],[1.2,.01,.6],.5,'#c8b48a'); }
    if(T>78.1&&T<79.5) cross([0,1.75,.3],.4);
  }
  if(S===7){ // di dalam ruangan yang aman
    box([0,-.1,0],[12,.2,9],'#9a7a58'); box([0,1.8,-2.6],[12,3.8,.2],'#cfc2a6'); box([-1.8,1.7,-2.47],[1.2,1.1,.06],'#26303f'); box([-1.8,1.7,-2.43],[.06,1.1,.03],'#e8e0cf');
    box([0,.02,.2],[3,.05,1.8],'#7a5a44');
    // korban telentang
    rod([-.75,.2,.2],[-.1,.2,.2],.17,'#5f7d8c',.16); ball([-.95,.22,.2],[.16,.15,.15],'#c98e66'); ball([-1.02,.2,.2],[.14,.16,.16],'#1d1a18');
    for(const d of [-.1,.1]){rod([-.08,.18,.2+d],[.85,.11,.2+d*1.5],.09,'#2e3440',.055); ball([.9,.13,.2+d*1.5],[.08,.1,.06],'#c98e66'); rod([-.7,.2,.2+d*2],[-.05,.07,.2+d*3.4],.055,'#c98e66',.035);}
    const cpr=T>90.6&&T<94.3, push=cpr?Math.abs(Math.sin(T*Math.PI*110/60))*.06:0, ph=T<87.3;
    person(-.45,-.45,{pose:'berlutut',hat:0,worry:1,talk:ph,hands:d=>ph?(d>0?[.14,1.2,.4]:[-.3,.7,.3]):cpr?[d*.025,.43-push,.64]:[d*.3,.7,.4]});
    if(ph){box([-.3,1.21,-.02],[.07,.15,.03],'#141414');}
  }
  if(S===8){const u=ease((T-97.4)/5);
    if(T<101.2) person(lerp(3.5,-.2,u),lerp(1,-2,u),{pose:'jalan',yaw:-2.25,worry:1});
    else {person(-.3,-2.7,{}); }
  }
  if(S===9) person(0,0,{pose:'tuai',yaw:-.5});

  // kilat
  for(const [t0,x,z,h] of BOLTS) if(T>=t0&&T<t0+.35){
    bolt([x+2,22,z],[x,h,z],Math.floor(t0*10)+Math.floor((T-t0)*14),.1);
    if(h) ball([x,h,z],.45,'#ffffff',1);
  }
  // hujan
  if(T>38.4&&T<97.4&&S!==5&&S!==7) for(let i=0;i<260;i++){const x=-6+rnd(i)*12,z=-9+rnd(i+300)*13,y=6-((rnd(i+600)*6+T*9)%6); rod([x,y,z],[x-.05,y-.28,z],.004,'#cfdcec');}
  return o;
}
// kamera: [akhir, posisi awal, akhir, sasaran awal, akhir, fov]
const CAM=[
 [8,[3,3,8],[1.6,2,5],[-.5,1.3,-8],[0,1.3,-4],58],
 [17.8,[.3,1.7,5],[.2,1.7,3.8],[0,2,-6],[0,1.7,-1],52],
 [24,[1.6,.6,3.6],[1.2,.7,3.2],[-.3,2.3,-2],[-.2,2.2,-2],62],
 [38.4,[0,2.3,9.5],[.3,2.6,8.4],[0,2.5,0],[0,2.2,0],48],
 [57.9,[0,2.8,10],[0,2.4,8.6],[0,2.4,-4],[0,2.4,-5],66],
 [65,[.4,2.2,7.5],[0,2,6.2],[0,1.6,-2],[0,1.5,-2],62],
 [83,[1.3,1.8,3.8],[2,1.3,3],[0,1.25,0],[0,.8,0],46],
 [97.4,[.9,2,3.4],[.3,1.6,2.8],[-.3,.6,0],[-.3,.6,0],48],
 [105,[1,2,7],[-.2,1.9,4.5],[.6,1.4,-3],[-.6,1.4,-4],56],
 [110,[2,1.8,5],[3.5,3.2,8],[0,1.1,-2],[0,1.5,-8],56]];
export function camera(f){const T=f/FPS,i=Math.min(sceneAt(T),CAM.length-1),c=CAM[i],s=i?STARTS[i-1]:0,t=ease((T-s)/(c[0]-s));
  return {pos:mix(c[1],c[2],t),target:mix(c[3],c[4],t),fov:c[5]};}
const BADGE=[[0,null],[8.5,'GUNTUR DI KEJAUHAN'],[17.8,'DENGAR GUNTUR = WASPADA'],[26,'SIMULASI: TITIK TERTINGGI'],[38.4,null],[46.3,'JANGAN DUA-DUANYA'],[48.4,'SIMULASI: LOMPATAN ARUS'],[53.6,'SAUNG TIDAK MENAHAN PETIR'],[57.9,'LEBIH AMAN: TERTUTUP'],[65,'TANDA BAHAYA'],[72,'JALAN TERAKHIR, BUKAN AMAN'],[78.1,'JANGAN TIARAP'],[83,'DARURAT: 112'],[90.6,'RJP / CPR'],[94.3,'AMANKAN DIRI DULU'],[97.4,null],[101.2,'TUNGGU 30 MENIT'],[105,'KEESOKAN HARINYA']];
const wrap=s=>s.split('\n').flatMap(l=>l.split(' ').reduce((a,w)=>{const x=a.at(-1);if(x&&(x+' '+w).length<=28)a[a.length-1]=x+' '+w;else a.push(w);return a;},[])).join('\n');
const hex=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)), blend=(a,b,t)=>'#'+mix(hex(a),hex(b),t).map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
export function overlay(f){
  const T=f/FPS, word=wrap((CUES.filter(c=>T>=c[0]).at(-1)||CUES[0])[1]);
  const storm=ease((T-2)/30)*(1-ease((T-103)/3)), flash=BOLTS.some(b=>T>=b[0]&&T<b[0]+.2);
  return {storm,flash,word,hot:/guntur|petir|Jangan|satu satu|Nyawa|mulai hitam/i.test(word),badge:BADGE.filter(b=>T>=b[0]).at(-1)[1],
    sky:[blend('#8fb8e6','#232a3b',storm),blend('#f7dcae','#6a7283',storm)],dim:flash?1.45:lerp(1,.68,storm)};
}
