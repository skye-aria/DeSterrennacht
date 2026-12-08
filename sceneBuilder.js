import * as THREE from 'three';

const rand=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const col=h=>new THREE.Color(h);
const dark=(c,f)=>c.clone().multiplyScalar(f);
const mix=(a,b,t)=>col(a).lerp(col(b),t);

export function populateScene(mesh,geo,TOTAL){
  const base=new Float32Array(TOTAL*3),alt=new Float32Array(TOTAL*3),
        seed=new Float32Array(TOTAL),kind=new Float32Array(TOTAL),rot=new Float32Array(TOTAL);
  geo.setAttribute('aColorBase',new THREE.InstancedBufferAttribute(base,3));
  geo.setAttribute('aColorAlt',new THREE.InstancedBufferAttribute(alt,3));
  geo.setAttribute('aSeed',new THREE.InstancedBufferAttribute(seed,1));
  geo.setAttribute('aKind',new THREE.InstancedBufferAttribute(kind,1));
  geo.setAttribute('aRotation',new THREE.InstancedBufferAttribute(rot,1));

  const dummy=new THREE.Object3D();let idx=0;
  const add=(x,y,z,sx,sy,ang,bc,ac,k)=>{
    if(idx>=TOTAL)return;
    dummy.position.set(x,y,z);dummy.rotation.set(0,0,0);dummy.scale.set(sx,sy,1);dummy.updateMatrix();
    mesh.setMatrixAt(idx,dummy.matrix);
    base[idx*3]=bc.r;base[idx*3+1]=bc.g;base[idx*3+2]=bc.b;
    alt[idx*3]=ac.r;alt[idx*3+1]=ac.g;alt[idx*3+2]=ac.b;
    seed[idx]=Math.random();kind[idx]=k;rot[idx]=ang;idx++;
  };

  // 1) 鋪滿夜空穹頂
  const skyPal=[0x0b1d45,0x1d4ed8,0x38bdf8,0x0b1d45,0x1d4ed8,0x2fb8a8];
  for(let i=0;i<138000&&idx<TOTAL;i++){
    const phi=Math.acos(1-Math.random()*1.42);          // cos phi ∈ [-0.42,1]
    const th=Math.random()*Math.PI*2;
    const R=30+Math.random()*7;
    const p=new THREE.Vector3(
      Math.sin(phi)*Math.cos(th)*R,
      5+Math.cos(phi)*R*0.9,
      -18+Math.sin(phi)*Math.sin(th)*R*0.85
    );
    const fx=Math.sin(p.y*0.3+p.z*0.2)+Math.cos(p.x*0.22);
    const fy=Math.cos(p.x*0.26+p.y*0.18);
    const ang=Math.atan2(fy,fx);
    const c=mix(pick(skyPal),pick([0x0b1d45,0x38bdf8]),Math.random()*0.55);
    add(p.x,p.y,p.z,rand(1.1,2.5),rand(0.4,0.8),ang,c,dark(c,0.4),0);
  }
  // S型雙渦旋高對比強化
  const vortex=[{cx:-7,cy:13,R:15,sgn:1,c:0x38bdf8},{cx:11,cy:14,R:8.5,sgn:-1,c:0xbfe9ff}];
  for(const v of vortex){
    for(let i=0;i<14000&&idx<TOTAL;i++){
      const rr=Math.pow(Math.random(),0.6)*v.R+0.9;
      const th=rr*(v.sgn>0?0.55:0.85)*v.sgn+Math.random()*0.2;
      const p=new THREE.Vector3(v.cx+Math.cos(th)*rr,v.cy+Math.sin(th)*rr*0.72,-20+rand(-2,2));
      const tx=-Math.sin(th)*v.sgn,ty=Math.cos(th)*v.sgn*0.72;
      const c=mix(v.c,pick([0x1d4ed8,0x5fd0d8,0xffffff]),Math.random()*0.5);
      add(p.x,p.y,p.z,rand(1.2,2.6),rand(0.42,0.82),Math.atan2(ty,tx),c,dark(c,0.42),0);
    }
  }
  // 銀河光帶
  for(let i=0;i<14000&&idx<TOTAL;i++){
    const x=rand(-36,36),y=1.3+Math.sin(x*0.11)*1.35+rand(-0.85,0.85);
    const c=Math.random()<0.5?col(pick([0xffd75a,0xfff3b0,0xffc23d])):col(pick([0xbfe9ff,0xd8fbff,0x7ee8e0]));
    add(x,y,-18+rand(-1.5,1.5),rand(1.7,3.4),rand(0.42,0.72),Math.atan2(Math.cos(x*0.11)*1.35*0.11,1)+rand(-0.18,0.18),c,dark(c,0.45),0);
  }

  // 金橘色新月（左亮右暗 C 字型）+ 柔和淡黃光暈
  const mc=new THREE.Vector3(16,18,-20);
  for(let i=0;i<4600&&idx<TOTAL;i++){
    const a=Math.random()*Math.PI*2,R=rand(0.3,2.7);
    const lx=Math.cos(a)*R,ly=Math.sin(a)*R;
    if(lx>1.35&&Math.random()<0.55)continue;           // 右側挖暗部
    const lit=lx<0.25;
    const c=lit?col(pick([0xffb347,0xff8f2e,0xffd75a,0xfff3b0])):col(pick([0x3a2410,0x2a1a0e]));
    add(mc.x+lx,mc.y+ly,mc.z+rand(-0.5,0.5),rand(1.0,1.9),rand(0.72,1.15),a+Math.PI/2+rand(-0.25,0.25),c,dark(c,0.5),1);
  }
  for(const R of [3.6,5.2,7.0]){
    const n=Math.floor(2600/3);
    for(let i=0;i<n&&idx<TOTAL;i++){
      const a=(i/n)*Math.PI*2+rand(-0.05,0.05),rr=R+rand(-0.4,0.4);
      const c=mix(col(0xfff3b0),col(0xbfe9ff),(R-3.6)/3.4*0.6);
      add(mc.x+Math.cos(a)*rr,mc.y+Math.sin(a)*rr,mc.z+rand(-1.0,1.0),rand(1.1,1.9),rand(0.34,0.55),a+Math.PI/2,c,dark(c,0.55),1);
    }
  }

  // 10 顆星辰（縮減 40% 光暈，緊密短筆觸）
  const stars=[[-22,20,3.2],[-8,23,2.4],[4,24,2.1],[26,9,2.4],[-24,6,2.2],[-11,4.5,2.5],[0,15,3.0],[12,7.5,2.3],[28,20,2.1],[3,2.5,4.2]];
  for(const [sx,sy,size] of stars){
    const sc=new THREE.Vector3(sx,sy,-20+rand(-1.2,1.2));
    for(let r=0;r<3&&idx<TOTAL;r++){
      const n=Math.floor(110+size*38-r*16);
      const rr=r===0?rand(0.2,0.55):(1.0+r*0.85+rand(-0.25,0.25))*0.62;
      for(let i=0;i<n&&idx<TOTAL;i++){
        const a=(i/Math.max(n,1))*Math.PI*2+rand(-0.06,0.06);
        const c=r===0?col(pick([0xffffff,0xfff7c8])):mix(col(0xffe98a),col(0xbfe9ff),r/3);
        add(sc.x+Math.cos(a)*rr,sc.y+Math.sin(a)*rr,sc.z+rand(-0.6,0.6),rand(0.7,1.35+size*0.16),rand(0.32,0.52),a+Math.PI/2,c,dark(c,0.5),1);
      }
    }
    for(let i=0;i<70&&idx<TOTAL;i++){
      add(sc.x+rand(-0.8,0.8),sc.y+rand(-0.8,0.8),sc.z,rand(1.1,1.8+size*0.22),rand(0.8,1.3),Math.random()*Math.PI,col(0xfff7c8),col(0xffb347),1);
    }
  }

  // 左前景絲柏樹（多股火焰分叉，上尖下寬）
  const treeX=-17;
  const flames=[{ox:-2.1,w:1.55},{ox:0.0,w:1.85},{ox:2.05,w:1.35}];
  for(const f of flames){
    for(let i=0;i<5200&&idx<TOTAL;i++){
      const y=rand(-4.4,25.0),t=(y+4.4)/29.4;
      const sway=Math.sin(y*0.24+f.ox)*1.85+Math.sin(y*0.63+1.3)*0.6-t*1.7;
      const x=treeX+f.ox+sway+rand(-1,1)*f.w*(1.4-t*0.85);
      const dx=Math.cos(y*0.24+f.ox)*1.85*0.24+Math.cos(y*0.63+1.3)*0.6*0.63-1.7/29.4;
      const c=mix(pick([0x0a1810,0x0d241c,0x071a12]),pick([0x4a2418,0x6b3a22,0x5c2a14]),Math.random()*0.5);
      add(x,y,10.5+rand(-2.4,2.6),rand(0.7,1.25),rand(2.4,4.8)*(1.3-t*0.55),Math.atan2(1,dx),c,dark(c,0.32),3);
    }
  }

  // 兩層山脈稜線
  const hillLayers=[
    {z:-2,y:-4.0,amp:3.0,f:0.052,cols:[0x241b54,0x1b164a,0x123c52],edge:0x9fd8c8},
    {z:6,y:-3.4,amp:3.4,f:0.072,cols:[0x123c52,0x155e54,0x0d2747],edge:0xbfe9ff}
  ];
  for(const L of hillLayers){
    for(let i=0;i<10000&&idx<TOTAL;i++){
      const x=rand(-48,48);
      const y=L.y+Math.sin(x*L.f+L.z)*L.amp+rand(-0.4,0.4);
      const dy=Math.cos(x*L.f+L.z)*L.amp*L.f;
      const c=mix(pick(L.cols),pick([0x155e54,0x2a1e4a]),Math.random()*0.5);
      add(x,y,L.z+rand(-1.6,1.6),rand(3.6,6.2),rand(1.3,2.15),Math.atan2(dy,1),c,dark(c,0.36),2);
    }
    for(let x=-46;x<46&&idx<TOTAL;x+=0.62){
      const y=L.y+Math.sin(x*L.f+L.z)*L.amp+0.35;
      const c=col(L.edge);
      add(x,y,L.z+rand(-0.8,0.8),rand(1.6,2.8),rand(0.26,0.42),Math.atan2(Math.cos(x*L.f+L.z)*L.amp*L.f,1),c,dark(c,0.45),2);
    }
  }

  // 右側教堂尖塔（細長三角）+ 小鎮 + 灌木叢
  const tx=12,tz=8.8;
  for(let i=0;i<2400&&idx<TOTAL;i++){
    const t=Math.random(),ty=-2.2+t*9.4,w=1.35-t*1.05;
    const c=t>0.82?col(pick([0xffd75a,0xfff3b0])):mix(col(0x3a4a6e),col(0x7fb4d8),Math.random()*0.5);
    add(tx+rand(-w,w)*0.5,ty,tz+rand(-0.4,0.4),rand(0.42,0.72),rand(1.0,1.9),rand(-0.05,0.05),c,dark(c,0.4),2);
  }
  for(let i=0;i<18&&idx<TOTAL;i++){
    const hx=rand(-14,10),hy=-2.35+rand(-0.35,0.6),hz=8.5+rand(-2.2,2.4);
    const w=rand(1.5,2.6);
    const roof=col(pick([0x7fb4d8,0x5f9fce,0x9fc8e0]));
    add(hx,hy+w*0.45,hz,w*1.25,0.42,rand(-0.06,0.06),roof,dark(roof,0.4),2);
    const wall=col(pick([0x17142e,0x1e1739]));
    add(hx,hy+w*0.1,hz+rand(-0.4,0.4),w*0.85,w*0.55,rand(-0.05,0.05),wall,dark(wall,0.4),2);
    const win=col(pick([0xffc23d,0xff9a3d,0xffd75a]));
    add(hx+rand(-0.5,0.5),hy+w*0.12,hz+0.7,0.34,0.46,0,win,col(0x7a3d18),1);
  }
  for(let i=0;i<4200&&idx<TOTAL;i++){
    const bx=rand(-15,14),by=-2.55+rand(-0.3,0.5),bz=9.2+rand(-2.0,2.0);
    const c=col(pick([0x0f3d3e,0x155e54,0x0b2f36]));
    add(bx,by,bz,rand(0.85,1.5),rand(0.6,1.05),rand(-0.4,0.4),c,dark(c,0.34),2);
  }

  // 填滿至 TOTAL
  while(idx<TOTAL){
    const x=rand(-48,48);
    const p=new THREE.Vector3(x,rand(-5.6,0.6),rand(-9,13));
    const c=col(pick([0x0d2747,0x1b164a,0x123c52,0x241b54]));
    add(p.x,p.y,p.z,rand(3.2,5.6),rand(1.25,2.05),Math.random()*Math.PI,c,dark(c,0.36),2);
  }

  geo.attributes.aColorBase.needsUpdate=true;
  geo.attributes.aColorAlt.needsUpdate=true;
  geo.attributes.aSeed.needsUpdate=true;
  geo.attributes.aKind.needsUpdate=true;
  geo.attributes.aRotation.needsUpdate=true;
  mesh.instanceMatrix.needsUpdate=true;
}