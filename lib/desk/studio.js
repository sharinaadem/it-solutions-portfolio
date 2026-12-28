/* One big softbox, a cool fill and a rim: the same light Blender used for the desk bake.
   Everything is computed from numbers. No environment texture is generated, because the
   browser wipes it when the graphics card resets, and the character then loses all of her fill light. */
import * as T from "three";

const CARDS = [
  // direction, half width, half height, brightness, tint
  { p: [-4, 3.4, 4.2], w: 2.5, h: 2, i: 4.6, c: [1, 0.985, 0.96] },
  { p: [5.5, 1.5, 1.5], w: 1.5, h: 2.5, i: 1.5, c: [0.87, 0.92, 1] },
  { p: [1.5, 4.5, -5], w: 3, h: 0.75, i: 4, c: [1, 1, 1] },
];
const SKY = [0.6, 0.63, 0.73],
  GROUND = [0.74, 0.76, 0.82];
const norm = (a) => {
    const l = Math.hypot(...a);
    return a.map((x) => x / l);
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const L = CARDS.map((k) => {
  const d = norm(k.p),
    u = norm(cross([0, 1, 0], d)),
    v = cross(d, u),
    r = Math.hypot(...k.p);
  return { d, u, v, hu: k.w / r, hv: k.h / r, c: k.c.map((x) => x * k.i) };
});
const ss = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function radiance(n) {
  const t = ss(-0.35, 0.25, n[1]),
    o = [0, 1, 2].map((i) => GROUND[i] * (1 - t) + SKY[i] * t);
  for (const k of L) {
    const z = dot(n, k.d);
    if (z <= 0.05) continue;
    const m = ss(k.hu + 0.04, k.hu - 0.04, Math.abs(dot(n, k.u) / z)) * ss(k.hv + 0.04, k.hv - 0.04, Math.abs(dot(n, k.v) / z));
    for (let i = 0; i < 3; i++) o[i] += (k.c[i] - o[i]) * m;
  }
  return o;
}
const f = (x) => x.toFixed(4),
  v3 = (a) => `vec3(${a.map(f)})`;
/** Shader function: what the studio looks like in direction d, blurred by roughness r. */
export const studioGLSL = `uniform float uEnv;
float studioCard(vec3 d,vec3 c,vec3 u,vec3 v,vec2 h,float s){float z=dot(d,c);if(z<=.02)return 0.;vec2 q=abs(vec2(dot(d,u),dot(d,v))/z);vec2 e=1.-smoothstep(max(h-s,vec2(-.6)),h+s,q);return e.x*e.y*(h.x*h.y)/((h.x+s*.35)*(h.y+s*.35));}
vec3 studioLight(vec3 d,float r){float s=.02+r*r*1.5;vec3 o=mix(${v3(GROUND)},${v3(SKY)},smoothstep(-.35-r,.25+r,d.y));${L.map((k) => `o+=(${v3(k.c)}-o*.6)*studioCard(d,${v3(k.d)},${v3(k.u)},${v3(k.v)},vec2(${f(k.hu)},${f(k.hv)}),s);`).join("")}return o;}
`;
/** Add studio reflections to a physical material's shader. */
export function reflectStudio(s, strength) {
  s.uniforms.uEnv = { value: strength };
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + studioGLSL).replace(
    "#include <lights_fragment_maps>",
    `#include <lights_fragment_maps>
    {vec3 rv=reflect(-geometryViewDir,geometryNormal);rv=normalize(mix(rv,geometryNormal,material.roughness*material.roughness));radiance+=studioLight(inverseTransformDirection(rv,viewMatrix),material.roughness)*uEnv;
    #ifdef USE_CLEARCOAT
    clearcoatRadiance+=studioLight(inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix),material.clearcoatRoughness)*uEnv;
    #endif
    }`,
  );
}
export function studio(scene, small = false) {
  // Soft fill from every direction, as nine numbers per colour
  const sh = new T.SphericalHarmonics3(),
    N = 6000,
    b = new Array(9),
    n = new T.Vector3();
  for (let k = 0; k < N; k++) {
    const y = 1 - (2 * (k + 0.5)) / N,
      a = k * 2.399963,
      r = Math.sqrt(1 - y * y);
    n.set(r * Math.cos(a), y, r * Math.sin(a));
    T.SphericalHarmonics3.getBasisAt(n, b);
    const c = radiance([n.x, n.y, n.z]);
    for (let i = 0; i < 9; i++) {
      const q = sh.coefficients[i],
        w = (b[i] * 4 * Math.PI) / N;
      q.x += c[0] * w;
      q.y += c[1] * w;
      q.z += c[2] * w;
    }
  }
  const fill = new T.LightProbe(sh, 1);
  scene.add(fill);
  const keyColor = new T.Color(1, 0.965, 0.92).multiplyScalar(1.9),
    key = new T.DirectionalLight(new T.Color(1, 0.965, 0.92), 1.9);
  key.position.set(-1.25, 2.5, 3);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
  key.shadow.radius = 7;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.004;
  Object.assign(key.shadow.camera, { left: -0.8, right: 0.8, top: 1.0, bottom: -1.0, near: 1, far: 7 });
  scene.add(key, key.target);
  key.target.position.set(0, 0.7, 0.1);
  const rim = new T.DirectionalLight("#dfe6ff", 1.1);
  rim.position.set(2.2, 2.4, -2.6);
  scene.add(rim);
  return { key, rim, keyColor, fill };
}
