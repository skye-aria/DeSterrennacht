const W=120,H=75,Z0=-40,Z1=-25,CX=0;
for(let i=0;i<138000&&idx<TOTAL;i++){
  const u=Math.random()*2-1, v=Math.random()*2-1;   // [-1,1]²
  const x=u*W*0.5, y=8+v*H*0.5;
  const z=Z0+(Math.random()*(Z1-Z0)) - 5*Math.cos(u*Math.PI*0.5); // 微弧向+Z
  // 順流場旋轉
  const fx=Math.sin(y*0.22+x*0.13)+Math.cos(x*0.2), fy=Math.cos(x*0.24+y*0.16);
  const c=mix(pick([0x0b1d45,0x1d4ed8,0x38bdf8,0x2fb8a8]),pick([0x0b1d45,0x38bdf8]),Math.random()*0.55);
  add(x,y,z,rand(1.1,2.5),rand(0.4,0.8),Math.atan2(fy,fx),c,dark(c,0.4),0);
}