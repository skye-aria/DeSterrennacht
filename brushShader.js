import * as THREE from 'three';

export function createBrushMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: true, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uLightDir: { value: new THREE.Vector3(0.45, 0.9, 0.55).normalize() } },
    vertexShader: `
      attribute vec3 aColorBase; attribute vec3 aColorAlt;
      attribute float aSeed; attribute float aKind; attribute float aRotation;
      varying vec3 vBase; varying vec3 vAlt; varying float vSeed; varying vec2 vUv; varying float vFar;
      uniform float uTime;
      void main() {
        vBase=aColorBase; vAlt=aColorAlt; vSeed=aSeed; vUv=uv;
        vec4 o4 = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        vec3 origin = o4.xyz;
        float sx = length(instanceMatrix[0].xyz);
        float sy = length(instanceMatrix[1].xyz);
        if (aKind < 0.5) {
          origin.x += sin(uTime*0.24 + aSeed*6.2831)*1.05;
          origin.y += cos(uTime*0.19 + aSeed*12.566)*0.55;
        } else if (aKind > 2.5 && aKind < 3.5) {
          origin.x += sin(uTime*0.45 + aSeed*6.2831)*0.18;
        }
        vec3 toCam = normalize(cameraPosition - origin);
        vec3 up = vec3(0.0,1.0,0.0);
        vec3 right = normalize(cross(up,toCam));
        vec3 trueUp = cross(toCam,right);
        vec2 corner = uv - 0.5;
        float ca=cos(aRotation), sa=sin(aRotation);
        corner = vec2(corner.x*ca-corner.y*sa, corner.x*sa+corner.y*ca);
        float dist = length(cameraPosition - origin);
        float lod = 1.0 - smoothstep(38.0, 155.0, dist);
        float scale = mix(0.5, 1.05, lod);
        vec3 pos = origin + right*(corner.x*sx*scale) + trueUp*(corner.y*sy*scale);
        vFar = 1.0 - lod;
        gl_Position = projectionMatrix * viewMatrix * vec4(pos,1.0);
      }`,
    fragmentShader: `
      varying vec3 vBase; varying vec3 vAlt; varying float vSeed; varying vec2 vUv; varying float vFar;
      uniform vec3 uLightDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
      float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*vnoise(p); p*=2.13; a*=0.5; } return s; }
      void main() {
        vec2 uv = vUv - 0.5;
        float edge = fbm(vUv*7.5 + vSeed*44.0);
        float vignette = 1.0 - smoothstep(0.30, 0.5, length(uv)*(0.85+edge*1.05));
        if (vignette < 0.16) discard;
        float wob = fbm(vUv*vec2(2.6,8.4)+vSeed*25.0);
        float ridge = sin((vUv.x*6.0 + wob*1.7)*6.2831);
        float h = clamp(0.5+0.5*ridge,0.0,1.0)*0.72 + fbm(vUv*13.0+vSeed*31.0)*0.28;
        vec3 n = normalize(vec3(-dFdx(h)*16.0, -dFdy(h)*16.0, 0.58));
        float diff = max(dot(n,uLightDir),0.0);
        float spec = pow(max(dot(reflect(-uLightDir,n), vec3(0.0,0.0,1.0)),0.0),26.0);
        vec3 col = mix(vBase, vAlt, clamp(1.0-h,0.0,1.0)*0.86);
        col = col*(0.52+0.82*diff) + spec*vec3(1.0,0.93,0.72)*0.62;
        float alpha = (1.0-vFar*0.48)*vignette;
        gl_FragColor = vec4(col, alpha);
      }`,
  });
}