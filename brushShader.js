import * as THREE from 'three';

/**
 * 油畫筆觸材質 (Instanced Billboard + 程序化雜訊)
 *  Instanced attributes:
 *    aColorBase vec3  主色 / aColorAlt vec3 副色(暗部) / aSeed float 隨機種子 / aFlow float 氣流開關
 *  Vertex : 面向相機的 Billboard、依 aSeed 旋轉筆觸角度、依相機距離做 LOD 尺寸與透明度淡出
 *  Fragment: 6 條立體刷毛(微法線) + 方向光高光(厚塗 Impasto) + 雙色油彩交融 + 雜訊裁切筆形
 */
export function createBrushMaterial() {
  const uniforms = {
    uTime:      { value: 0 },
    uLightDir:  { value: new THREE.Vector3(0.45, 0.70, 0.55).normalize() },
    uFadeStart: { value: 120 },
    uFadeEnd:   { value: 340 },
  };

  const vertexShader = `
uniform float uTime, uFadeStart, uFadeEnd;
uniform vec3  uLightDir;
attribute vec3  aColorBase;
attribute vec3  aColorAlt;
attribute float aSeed;
attribute float aFlow;
varying vec2  vLocal;
varying vec2  vAxis;
varying vec3  vBase, vAlt, vLight, vViewPos;
varying float vSeed, vAlpha, vLen, vWid;

void main(){
  vec3  center = instanceMatrix[3].xyz;
  float len = length(instanceMatrix[0].xyz);
  float wid = length(instanceMatrix[1].xyz);

  if (aFlow > 0.5) {                                  // 星空筆觸：緩慢流動的氣流
    float sw = (0.010 + 0.024 * aSeed) * uTime;
    float c = cos(sw), s = sin(sw);
    center.xz = mat2(c, s, -s, c) * center.xz;
    center.y += sin(uTime * 0.19 + aSeed * 24.0) * 1.1;
  }

  vec4  mv   = modelViewMatrix * vec4(center, 1.0);
  float dist = -mv.z;
  float lod  = 1.0 - smoothstep(uFadeStart, uFadeEnd, dist);   // LOD 抗閃爍

  vec3 axW = instanceMatrix[0].xyz / max(len, 1e-5);
  vec3 axV = (modelViewMatrix * vec4(axW, 0.0)).xyz;
  vec2 a2 = (dot(axV.xy, axV.xy) > 1e-8) ? normalize(axV.xy) : vec2(1.0, 0.0);
  float ang = (aSeed - 0.5) * 0.65;                  // 依 aSeed 旋轉筆觸角度
  float ca = cos(ang), sa = sin(ang);
  a2 = vec2(a2.x * ca - a2.y * sa, a2.x * sa + a2.y * ca);
  vec2 b2 = vec2(-a2.y, a2.x);

  float sc = mix(0.68, 1.0, lod);                     // 遠景微縮 + 淡出，避免摩爾紋
  mv.xy += a2 * (position.x * len * sc) + b2 * (position.y * wid * sc);

  vLocal   = position.xy;
  vAxis    = a2;
  vBase    = aColorBase;
  vAlt     = aColorAlt;
  vSeed    = aSeed;
  vAlpha   = lod;
  vLen     = len;
  vWid     = wid;
  vViewPos = mv.xyz;
  vLight   = normalize((modelViewMatrix * vec4(uLightDir, 0.0)).xyz);
  gl_Position = projectionMatrix * mv;
}
`;

  const fragmentShader = `
varying vec2  vLocal;
varying vec2  vAxis;
varying vec3  vBase, vAlt, vLight, vViewPos;
varying float vSeed, vAlpha, vLen, vWid;

float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float bayer2(vec2 a){ a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }

void main(){
  vec2  p = vLocal;                                  // [-0.5, 0.5] 筆觸局部座標
  float X = p.x * vLen, Y = p.y * vWid;
  float sd = vSeed;

  // 1) 邊緣雜訊裁切 -> 自然不規則的筆刷形狀
  float cap = vWid * 0.46;
  float ex  = max(abs(X) - (vLen * 0.5 - cap), 0.0);
  float ey  = max(abs(Y) - (vWid * 0.5 - cap * 0.5), 0.0);
  float d   = length(vec2(ex, ey)) - cap;
  d += (vnoise(vec2(p.x * 4.0 + sd * 27.0, p.y * 4.0)) - 0.5) * vWid * 1.15;
  if (d > 0.0) discard;

  // 2) 六條立體刷毛 (bristle ridges) + 沿筆畫方向的油彩起伏
  float u  = p.y + 0.5 + (vnoise(vec2(p.x * 3.0 + sd * 11.0, sd * 9.0)) - 0.5) * 0.10;
  float th = u * 37.6991118 + sd * 6.2831853;         // 2pi * 6 條
  float b  = 0.5 + 0.5 * cos(th);
  float ridge = b * b;
  float n1 = vnoise(vec2(p.x * 8.0 + sd * 31.0, sd * 7.0));
  float n2 = vnoise(vec2(p.x * 8.0 + 0.55 + sd * 31.0, sd * 7.0));
  float mfac = 0.5 + 0.5 * n1;
  float h = ridge * mfac;

  // 3) 微法線（由刷毛高度場推導）+ 方向光高光 -> 厚塗油畫反光
  float dhdu = -37.6991118 * b * sin(th) * mfac;
  float dhdx = ridge * 0.5 * (n2 - n1) / 0.55;
  float relief = vWid * 0.30;
  vec3 nl = normalize(vec3(-relief * dhdx / max(vLen, 0.001),
                            -relief * dhdu / max(vWid, 0.001), 1.0));
  vec3 N = normalize(vec3(nl.x * vAxis.x - nl.y * vAxis.y,
                           nl.x * vAxis.y + nl.y * vAxis.x, nl.z));
  vec3 V = normalize(-vViewPos);
  vec3 H = normalize(vLight + V);
  float spec = pow(max(dot(N, H), 0.0), 42.0) * (0.30 + 0.90 * ridge);

  // 4) 雙色油彩交融 (aColorBase <-> aColorAlt)
  float t = clamp(0.32 + 0.50 * n1 + 0.34 * (1.0 - ridge), 0.0, 1.0);
  vec3 col = mix(vBase, vAlt, t * 0.9);
  col *= 0.72 + 0.46 * ridge;                        // 溝槽變暗、刷脊提亮
  col += spec * vec3(1.0, 0.94, 0.78);

  // 5) 距離 LOD：有序抖動淡出，避免遠景閃爍
  if (vAlpha < 0.995 && bayer4(gl_FragCoord.xy) > vAlpha) discard;

  gl_FragColor = vec4(col, 1.0);
}
`;

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
    transparent: false,
    depthTest: true,
    depthWrite: true,
  });
  material.name = 'OilBrushMaterial';
  return material;
}
