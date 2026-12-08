import * as THREE from 'three';

const rand=(a,b)=>a+Math.random()*(b-a);
const pick=arr=>arr[Math.floor(Math.random()*arr.length)];
const col=h=>new THREE.Color(h);
const dark=(c,f)=>c.clone().multiplyScalar(f);
const mixC=(a,b,t)=>col(a).lerp(col(b),t);

export function populateScene(mesh, geo, TOTAL){
  const base=new Float32Array(TOTAL*3), alt=new Float32Array(TOTAL*3),
        seed=new Float32Array(TOTAL), kind=new Float32Array(TOTAL), rot=new Float32Array(TOTAL);
  geo.setAttribute('aColorBase', new THREE.InstancedBufferAttribute(base,3));
  geo.setAttribute('aColorAlt', new THREE.InstancedBufferAttribute(alt,3));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed,1));
  geo.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind,1));
  geo.setAttribute('aRotation', new THREE.InstancedBufferAttribute(rot,1));

  const dummy=new THREE.Object3D(); let idx=0;
  const add=(p,sx,sy,ang,bc,ac,k)=>{
    if(idx>=TOTAL) return;
    dummy.position.copy(p); dummy.rotation.set(0,0,0); dummy.scale.set(sx,sy,1); dummy.updateMatrix();
    mesh.setMatrixAt(idx,dummy.matrix);
    base[idx*3]=bc.r; base[idx*3+1]=bc.g; base[idx*3+2]=bc.b;
    alt[idx*3]=ac.r; alt[idx*3+1]=ac.g; alt[idx*3+2]=ac.b;
    seed[idx]=Math.random(); kind[idx]=k; rot[idx]=ang; idx++;
  };

  // S-shaped double vortex sky
  const skyPal=[0x2a6cff,0x1f3fbf,0x2fb8a8,0xbfe9ff,0x1747c8,0x5fd0d8];
  for(let i=0;i<118000 && idx<TOTAL;i++){
    const main=Math.random()<0.68;
    const cx=main?-7:11, cy=main?13:14, Rmax=main?15:8.5;
    const rr=Math.pow(Math.random(),0.62)*Rmax+0.8;
    const sign=main?1:-1;
    const th=rr*(main?0.55:0.85)*sign+Math.random()*0.22;
    const p=new THREE.Vector3(cx+Math.cos(th)*rr, cy+Math.sin(th)*rr*0.72, -24+rand(-2.5,2.5));
    const tang=new THREE.Vector3(-Math.sin(th)*sign, Math.cos(th)*sign*0.72, 0);
    const c=mixC(pick(skyPal), pick([0xbfe9ff,0x5fd0d8]), Math.random()*0.45);
    add(p, rand(1.2,2.7), rand(0.42,0.85), Math.atan2(tang.y,tang.x), c, dark(c,0.38), 0);
  }
  // galaxy band across horizon
  for(let i=0;i<21000 && idx<TOTAL;i++){
    const x=rand(-34,34), y=1.2+Math.sin(x*0.12)*1.3+rand(-0.9,0.9);
    const p=new THREE.Vector3(x,y,-19+rand(-1.5,1.5));
    const c=Math.random()<0.55?col(pick([0xffd75a,0xfff3b0,0xffc23d])):col(pick([0xbfe9ff,0xd8fbff,0x7ee8e0]));
    add(p, rand(1.7,3.4), rand(0.42,0.72), Math.atan2(Math.cos(x*0.12)*1.3*0.12,1)+rand(-0.18,0.18), c, dark(c,0.45), 0);
  }

  // Crescent moon + layered halo rings
  const mc=new THREE.Vector3(17,19,-21);
  for(let i=0;i<5200 && idx<TOTAL;i++){
    const a=Math.random()*Math.PI*2, R=rand(1.5,2.7);
    const p=mc.clone().add(new THREE.Vector3(Math.cos(a)*R, Math.sin(a)*R, rand(-0.5,0.5)));
    const cut=p.clone().sub(mc.clone().add(new THREE.Vector3(1.05,0.75,0)));
    if(cut.length()<2.05 && Math.random()<0.82) continue;
    const c=col(pick([0xffb347,0xff8f2e,0xffd75a,0xfff3b0]));
    add(p, rand(1.0,1.9), rand(0.72,1.15), a+Math.PI/2+rand(-0.25,0.25), c, dark(c,0.5), 1);
  }
  for(const R of [4.3,6.2,8.8,12.0]){
    const n=Math.floor(6200/4);
    for(let i=0;i<n && idx<TOTAL;i++){
      const a=(i/n)*Math.PI*2+rand(-0.035,0.035);
      const rr=R+rand(-0.55,0.55);
      const p=mc.clone().add(new THREE.Vector3(Math.cos(a)*rr, Math.sin(a)*rr, rand(-1.1,1.1)));
      const c=col(pick([0xffd75a,0xffe98a,0xfff7d8,0xffffff]));
      add(p, rand(1.25,2.15), rand(0.36,0.62), a+Math.PI/2, c, dark(c,0.55), 1);
    }
  }

  // 10 bright stars + concentric halo rings (incl. biggest gold star lower-center)
  const starDefs=[[-22,21,3.4],[-8,24,2.5],[4,25,2.2],[28,10,2.6],[-25,7,2.3],[-12,5,2.7],[0,16,3.1],[13,8,2.4],[31,22,2.2],[3,3,4.4]];
  for(const [sx,sy,size] of starDefs){
    const sc=new THREE.Vector3(sx,sy,-21+rand(-1.5,1.5));
    for(let r=0;r<4 && idx<TOTAL;r++){
      const n=Math.floor(70+size*55-r*10);
      const rr=r===0?rand(0.25,0.7):1.1+r*1.35+rand(-0.3,0.3);
      for(let i=0;i<n && idx<TOTAL;i++){
        const a=(i/Math.max(n,1))*Math.PI*2+rand(-0.08,0.08);
        const p=sc.clone().add(new THREE.Vector3(Math.cos(a)*rr, Math.sin(a)*rr, rand(-0.7,0.7)));
        const c=col(r===0?pick([0xfff7c8,0xffe98a]):pick([0xffd75a,0xffe98a,0xffffff]));
        add(p, rand(0.85,1.55+size*0.18), rand(0.34,0.58), a+Math.PI/2, c, dark(c,0.5), 1);
      }
    }
    for(let i=0;i<70 && idx<TOTAL;i++){
      const p=sc.clone().add(new THREE.Vector3(rand(-0.9,0.9),rand(-0.9,0.9),0));
      add(p, rand(1.2,1.9+size*0.25), rand(0.85,1.35), Math.random()*Math.PI, col(0xfff7c8), col(0xffb347), 1);
    }
  }

  // Left foreground cypress tree: vertical wavy flame-like silhouette
  for(let i=0;i<15000 && idx<TOTAL;i++){
    const y=rand(-4.2,25.5), t=(y+4.2)/29.7;
    const x=-16.5+Math.sin(y*0.24)*1.9+Math.sin(y*0.63+1.3)*0.65-t*1.8;
    const width=rand(0.75,1.55)*(1.35-t*0.85);
    const p=new THREE.Vector3(x+rand(-width,width), y, 10.5+rand(-2.4,2.6));
    const dx=Math.cos(y*0.24)*1.9*0.24+Math.cos(y*0.63+1.3)*0.65*0.63-1.8/29.7;
    const c=mixC(pick([0x061d16,0x0b241c,0x10231a,0x1a130e]), pick([0x4a2418,0x6b3a22]), Math.random()*0.38);
    add(p, rand(0.72,1.28), rand(2.35,4.7)*(1.25-t*0.55), Math.atan2(1,dx), c, dark(c,0.32), 3);
  }

  // Foreground rolling hills
  const hillRows=[{z:12,y:-3.8,a:2.4,f:0.052,c:0x0d2747},{z:6,y:-3.2,a:3.2,f:0.075,c:0x1b164a},{z:0,y:-3.8,a:4.1,f:0.050,c:0x123c52},{z:-8,y:-3.1,a:4.9,f:0.043,c:0x241b54}];
  const perHill=Math.floor(20500/hillRows.length);
  for(const row of hillRows){
    for(let i=0;i<perHill && idx<TOTAL;i++){
      const x=rand(-48,48);
      const y=row.y+Math.sin(x*row.f+row.z)*row.a+rand(-0.45,0.45);
      const dy=Math.cos(x*row.f+row.z)*row.a*row.f;
      const c=mixC(row.c,pick([0x123c52,0x2a1e4a,0x155e54]),Math.random()*0.55);
      add(new THREE.Vector3(x,y,row.z+rand(-1.7,1.7)), rand(3.5,6.2), rand(1.25,2.15), Math.atan2(dy,1), c, dark(c,0.34), 2);
    }
  }

  // Village + church tower + trees at hill base
  const villageX=rand(-13,15), villageY=-2.45+rand(-0.4,0.8);
  for(let i=0;i<5200 && idx<TOTAL;i++){
    const bx=villageX+rand(-14,14), by=villageY+rand(-0.7,1.15), bz=8.5+rand(-2.2,2.4);
    const r=Math.random();
    if(r<0.42){ // horizontal roof/base
      const c=col(pick([0x17142e,0x20183c,0x241b45]));
      add(new THREE.Vector3(bx,by+rand(-0.2,0.75),bz), rand(1.7,3.4), rand(0.42,0.72), rand(-0.08,0.08), c, dark(c,0.38), 2);
    } else if(r<0.72){ // vertical wall
      const c=col(pick([0x14132a,0x1e1739]));
      add(new THREE.Vector3(bx+rand(-0.6,0.6),by+rand(0.0,0.65),bz+rand(-0.5,0.5)), rand(0.42,0.62), rand(1.15,2.05), rand(-0.06,0.06), c, dark(c,0.38), 2);
    } else if(r<0.88){ // warm lit window
      const c=col(pick([0xff9a3d,0xffc23d,0xffd75a]));
      add(new THREE.Vector3(bx+rand(-0.7,0.7),by+rand(-0.1,0.55),bz+rand(0.6,1.0)), rand(0.26,0.4), rand(0.34,0.52), rand(-0.15,0.15), c, col(0x7a3d18), 2);
    } else { // green round tree strokes
      const c=col(pick([0x14524a,0x1e6b52,0x0f3d3e]));
      add(new THREE.Vector3(bx+rand(-1.2,1.2),by+rand(0.35,1.05),bz+rand(-0.8,0.8)), rand(0.75,1.35), rand(0.55,1.0), rand(-0.4,0.4), c, dark(c,0.34), 2);
    }
  }

  // Church tower: tall spire rising into the night sky
  const towerX=villageX+rand(-3.5,3.5), towerBaseY=-2.3, towerZ=8.9+rand(-0.6,0.6);
  for(let i=0;i<2600 && idx<TOTAL;i++){
    const t=Math.random(), ty=towerBaseY+t*10.5;
    const width=1.5-t*1.15;
    const c=mixC(pick([0x17142e,0x241b45]), pick([0xff9a3d,0xffd75a]), t>0.55?0.35:0.08);
    add(new THREE.Vector3(towerX+rand(-width,width)*0.5, ty, towerZ+rand(-0.4,0.4)), rand(0.55,0.95), rand(1.15,2.05), rand(-0.06,0.06), c, dark(c,0.38), 2);
    if(t>0.82){ // glowing tip / cross accent
      const cc=col(pick([0xffd75a,0xfff3b0]));
      add(new THREE.Vector3(towerX+rand(-0.2,0.2), ty+0.8, towerZ), rand(0.4,0.6), rand(0.55,0.85), 0, cc, dark(cc,0.45), 1);
    }
  }

  // Fill remainder with hills/ground to reach TOTAL
  while(idx<TOTAL){
    const x=rand(-48,48);
    const p=new THREE.Vector3(x, rand(-5.6,0.4), rand(-9,13));
    const c=col(pick([0x0d2747,0x1b164a,0x123c52,0x241b54]));
    add(p, rand(3.2,5.6), rand(1.25,2.05), Math.random()*Math.PI, c, dark(c,0.36), 2);
  }

  geo.attributes.aColorBase.needsUpdate=true;
  geo.attributes.aColorAlt.needsUpdate=true;
  geo.attributes.aSeed.needsUpdate=true;
  geo.attributes.aKind.needsUpdate=true;
  geo.attributes.aRotation.needsUpdate=true;
  mesh.instanceMatrix.needsUpdate=true;
}