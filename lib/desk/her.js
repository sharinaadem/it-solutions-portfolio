/* The character: skin, eyes, strand hair, clothes, and the part that makes her look at things.
   Base mesh: MakeHuman (CC0), reshaped to her. */
import { reflectStudio } from "./studio.js";
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// Breathing: the chest opens a little and the shoulders rise with it; lap, hands and chair stay still.
const AIR = `uniform float uBreath;
vec3 air(vec3 p){float up=smoothstep(.65,.91,p.y),c=(p.y-.80)/.065;return uBreath*vec3(0.,.0034*up,.0034*exp(-c*c)*smoothstep(-.02,.07,p.z));}
`;
const POSE =
  AIR +
  `uniform mat4 uNeck,uHead;uniform float uBlink,uSmile;
vec3 posed(vec3 p,vec2 w){return (uHead*vec4(p,1.)).xyz*w.x+(uNeck*vec4(p,1.)).xyz*w.y+p*max(0.,1.-w.x-w.y)+air(p);}
vec3 turned(vec3 n,vec2 w){return mat3(uHead)*n*w.x+mat3(uNeck)*n*w.y+n*max(0.,1.-w.x-w.y);}
`;
const NOISE = `float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
export function createHer(
  T,
  head,
  buffer,
  { lite = false, skinMap = null, bodyMap = null, key = new T.Vector3(-0.5, 0.7, 0.6), keyColor = new T.Color(1, 1, 1) } = {},
) {
  const M = head.meta,
    group = new T.Group(),
    U = {
      uNeck: { value: new T.Matrix4() },
      uHead: { value: new T.Matrix4() },
      uBlink: { value: 0 },
      uSmile: { value: 0 },
      uBreath: { value: 0 },
      uKey: { value: key },
      uKeyColor: { value: keyColor },
      uPx: { value: 0.001 },
    };
  const raw = (n) => {
    const m = head[n],
      N = m.n * m.k;
    return m.t === "q"
      ? new Uint16Array(buffer, m.o, N)
      : m.t === "n8"
        ? new Int8Array(buffer, m.o, N)
        : m.t === "u8"
          ? new Uint8Array(buffer, m.o, N)
          : m.t === "u16"
            ? new Uint16Array(buffer, m.o, N)
            : new Uint32Array(buffer, m.o, N);
  };
  const vec = (n) => {
    const m = head[n],
      r = raw(n),
      o = new Float32Array(r.length);
    for (let i = 0; i < o.length; i++) o[i] = m.lo[i % 3] + (r[i] / 65535) * m.s[i % 3];
    return o;
  };
  const geo = (n, extra = []) => {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(vec(n + ".p"), 3));
    const nn = raw(n + ".n"),
      q = new Int8Array(nn);
    g.setAttribute("normal", new T.InterleavedBufferAttribute(new T.InterleavedBuffer(q, 4), 3, 0, true));
    g.setAttribute("extra", new T.BufferAttribute(raw(n + ".a"), 4, true));
    for (const k of extra)
      g.setAttribute(
        k,
        k === "uvw"
          ? new T.BufferAttribute(vec(n + ".t"), 3)
          : k === "tone"
            ? new T.BufferAttribute(raw(n + ".c"), 4, true)
            : new T.BufferAttribute(vec(n + "." + (k === "blinkBy" ? "b" : "s")), 3),
      );
    g.setIndex(new T.BufferAttribute(raw(n + ".i"), 1));
    return g;
  };
  // The skin maps already hold soft studio light, so at rest they show exactly as painted.
  // As she turns, each point is scaled by (light it gets now) / (light it had at rest).
  function skin(face) {
    const m = new T.MeshBasicMaterial({ toneMapped: false });
    m.customProgramCacheKey = () => "skin" + face;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { map1: { value: face ? skinMap : bodyMap } });
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          `#include <common>\n${POSE}attribute vec4 extra;attribute vec3 uvw;${face ? "attribute vec3 blinkBy,smileBy;" : "attribute vec3 painted;attribute vec4 handc;varying vec4 vHand;"}varying vec4 vExtra;varying vec3 vRest,vN0,vN1,vEye;varying vec2 vSkin;`,
        )
        .replace(
          "#include <begin_vertex>",
          (face
            ? "vec3 transformed=posed(position+blinkBy*uBlink+smileBy*uSmile,extra.yz);"
            : "vec3 transformed=posed(position,extra.yz);") +
            (face ? "vN0=normal;" : "vN0=painted;vHand=handc;") +
            "vN1=turned(normal,extra.yz);vEye=-(modelViewMatrix[3].xyz*mat3(modelViewMatrix))-transformed;vSkin=uvw.xy;vExtra=extra;vRest=position;",
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\n${NOISE}${face ? "" : "varying vec4 vHand;"}varying vec4 vExtra;varying vec3 vRest,vN0,vN1,vEye;varying vec2 vSkin;uniform sampler2D map1;
        float lit(vec3 n){return .62+.30*smoothstep(-.5,1.,dot(n,normalize(vec3(-.35,.55,.76))))+.08*n.y;}`,
        )
        .replace(
          "#include <color_fragment>",
          `vec3 tone=texture2D(map1,vec2(vSkin.x,1.-vSkin.y)).rgb;${face ? "" : "tone=mix(tone,vHand.rgb*vHand.rgb,vHand.a);"}vec3 n=normalize(vN1),v=normalize(vEye);float lip=vExtra.w,nv=clamp(dot(n,v),0.,1.);
          float turn=clamp(lit(n)/lit(normalize(vN0)),.72,1.30);tone*=mix(vec3(1.),vec3(pow(turn,.85),turn,pow(turn,1.08)),.9);
          vec3 h=normalize(v+normalize(vec3(-.35,.60,.72)));tone+=vec3(1.,.95,.90)*(pow(max(dot(n,h),0.),lip>.5?90.:38.)*mix(.020,.10,lip))*smoothstep(.10,.24,tone.g);
          tone+=vec3(.55,.60,.72)*pow(1.-nv,4.5)*.12*(.5+.5*n.y)*smoothstep(.16,.30,tone.g);tone*=mix(.55,1.,vExtra.x);diffuseColor.rgb=tone*1.03;`,
        );
    };
    return m;
  }
  function cloth(
    color,
    {
      rough = 0.92,
      sheen = 0.6,
      tint = "#ffffff",
      knit = 0,
      env = 0.9,
      weave = 0,
      stripe = 0,
      coat = 0,
      seam = 0,
      life = 0,
    } = {},
  ) {
    const m = new T.MeshPhysicalMaterial({
      color,
      roughness: rough,
      sheen,
      sheenRoughness: 0.6,
      sheenColor: new T.Color(tint),
      side: T.DoubleSide,
      envMapIntensity: env,
      clearcoat: coat,
      clearcoatRoughness: 0.03,
    });
    m.customProgramCacheKey = () => ["cloth", knit, weave, stripe, seam, life].join();
    m.onBeforeCompile = (s) => {
      if (life) s.uniforms.uBreath = U.uBreath;
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec4 extra;" +
            (life ? AIR : "") +
            (stripe ? "attribute vec3 uvw;" : "") +
            "varying float vAO,vSeam;varying vec3 vRest,vRN,vTie;",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvAO=extra.x;vSeam=extra.y;vTie=" +
            (stripe ? "uvw" : "vec3(0.)") +
            ";vRest=position;vRN=normal;" +
            (life ? "transformed+=air(position);" : ""),
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\n${NOISE}varying float vAO,vSeam;varying vec3 vRest,vRN,vTie;
        float stitch(vec2 u){u*=vec2(330.,250.);float c=floor(u.x);u.x=fract(u.x)-.5;float y=fract(u.y+abs(u.x)*1.1)-.5;return (1.-smoothstep(.12,.5,abs(u.x)))*(1.-smoothstep(.1,.5,abs(y)));}`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          knit
            ? `{vec3 w=pow(abs(vRN),vec3(4.));w/=w.x+w.y+w.z;float fade=1.-smoothstep(.0007,.0021,length(fwidth(vRest)));vec2 u=w.x>.5?vRest.zy:vRest.xy;float a=stitch(u);vec3 g=vec3(dFdx(a),dFdy(a),0.);knitted=mix(.80,1.06*(.72+.36*a),fade);normal=normalize(normal-g*.55*fade);}`
            : "",
        )
        .replace(
          "#include <color_fragment>",
          stripe
            ? `{vec2 t=vTie.xy;float k=(t.x*(vTie.z>.5?-1.0:1.05)+t.y)/(vTie.z>.5?.0160:.0330),f=fract(k),w=fwidth(k);float hw=vTie.z>.5?.030:.0155;float line=1.-smoothstep(hw,hw+w*1.1,abs(f-.5));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.67,.71),line*clamp(.09/w,0.,1.));}`
            : weave
              ? `{float w=sin((vRest.x+vRest.y)*5200.)*.5+.5,fd=1.-smoothstep(.0002,.0008,length(fwidth(vRest)));diffuseColor.rgb*=mix(1.,.80+.40*w,fd);${seam ? "float sm=(vSeam-.5)*.03,sf=max(fwidth(sm),.0005);diffuseColor.rgb*=1.-.62*(1.-smoothstep(.0,.0006+sf,abs(sm)));diffuseColor.rgb*=1.+.55*(1.-smoothstep(.0,.0008+sf,abs(sm-.0022)));" : ""}}`
              : "#include <color_fragment>",
        )
        .replace("void main() {", "void main() {float knitted=1.;")
        .replace(
          "#include <aomap_fragment>",
          `float ao=vAO*(gl_FrontFacing?1.:.25);diffuseColor.rgb*=1.;reflectedLight.indirectDiffuse*=knitted*mix(vec3(ao),pow(vec3(ao),vec3(1.)-diffuseColor.rgb*.45),1.);reflectedLight.directDiffuse*=knitted*mix(1.,ao,.6);reflectedLight.indirectSpecular*=ao;sheenSpecularDirect*=ao*knitted;sheenSpecularIndirect*=ao*knitted;`,
        );
      reflectStudio(s, env);
    };
    return m;
  }
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${POSE}attribute vec4 extra;`)
      .replace("#include <begin_vertex>", "vec3 transformed=posed(position,extra.yz);");
  };
  const add = (g, m, cast = true) => {
    const o = new T.Mesh(g, m);
    o.castShadow = cast;
    o.receiveShadow = true;
    o.frustumCulled = false;
    group.add(o);
    return o;
  };
  const faceMat = skin(true);
  add(geo("face", ["blinkBy", "smileBy", "uvw"]), faceMat).customDepthMaterial = depth;
  const bodyMat = skin(false),
    bodyGeo = geo("body", ["uvw"]);
  bodyGeo.setAttribute(
    "painted",
    new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int8Array(raw("body.r")), 4), 3, 0, true),
  );
  bodyGeo.setAttribute("handc", new T.BufferAttribute(new Uint8Array(raw("body.c")), 4, true));
  add(bodyGeo, bodyMat).customDepthMaterial = depth;
  // Outfit: black suiting, pinstriped silk tie, navy-black satin, patent leather
  const vest = cloth("#17171b", { rough: 0.8, sheen: 0.42, tint: "#565a6c", weave: 1, seam: 1, life: 1 }),
    satin = cloth("#0e101d", { rough: 0.5, sheen: 0.3, tint: "#39426c", env: 0.85 }),
    patent = cloth("#08080a", { rough: 0.2, sheen: 0, env: 0.6, coat: 0.9 });
  add(geo("vest"), vest);
  add(geo("button"), cloth("#0f1014", { rough: 0.25, sheen: 0, life: 1 }));
  add(geo("tie", ["uvw"]), cloth("#1d1e25", { rough: 0.5, sheen: 0.5, tint: "#5d6278", stripe: 1, life: 1 }));
  add(geo("trousers"), satin);
  add(geo("upper"), patent);
  add(geo("sole"), patent);
  // Office chair: white shell, woven cushion, breathable mesh back
  const shell = cloth("#eceef2", { rough: 0.42, sheen: 0, env: 0.85 }),
    cushion = cloth("#e6e8ed", { rough: 0.92, sheen: 0.45, env: 0.8 }),
    pad = cloth("#e9ebf0", { rough: 0.62, sheen: 0.2, env: 0.8 }),
    wheel = cloth("#d3d6de", { rough: 0.5, sheen: 0, env: 0.8 }),
    metal = cloth("#c9ccd4", { rough: 0.28, sheen: 0, env: 1.1 });
  add(geo("c_shell"), shell);
  add(geo("c_cushion"), cushion);
  add(geo("c_pad"), pad);
  add(geo("c_wheel"), wheel);
  add(geo("c_metal"), metal);
  {
    const m = cloth("#e4e7ee", { rough: 0.85, sheen: 0.3, env: 0.8 }),
      was = m.onBeforeCompile;
    m.transparent = true;
    m.customProgramCacheKey = () => "net";
    m.onBeforeCompile = (s) => {
      was(s);
      s.fragmentShader = s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `{vec2 u=vRest.xy*vec2(230.,265.);u.x+=.5*mod(floor(u.y),2.);vec2 c=fract(u)-.5;float hole=1.-smoothstep(.24,.36,length(c*vec2(1.,1.1))),near=1.-smoothstep(.10,.55,length(fwidth(u)));diffuseColor.a=mix(.80,mix(.97,.30,hole),near);}
#include <opaque_fragment>`,
      );
    };
    add(geo("c_mesh"), m).renderOrder = 2;
  }

  // Eyes
  const eyes = M.eyes.map(([x, y, z, r]) => {
    const uEye = { value: new T.Matrix3() },
      I = clamp((M.iris / (r * 0.985)) * 1.24, 0.4, 0.6),
      m = new T.MeshPhysicalMaterial({
        color: "#fff",
        roughness: 0.4,
        specularIntensity: 0.25,
        clearcoat: 0.85,
        clearcoatRoughness: 0.02,
        envMapIntensity: 0.55,
      });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { uEye });
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nuniform mat3 uEye;varying vec3 vDir,vSock;varying vec3 vToEye;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvDir=normalize(position);vSock=uEye*vDir;vToEye=-(modelViewMatrix[3].xyz*mat3(modelViewMatrix))-position;",
        );
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>\n${NOISE}varying vec3 vDir,vSock,vToEye;float lidShade;`)
        .replace(
          "#include <color_fragment>",
          `
        vec3 d=normalize(vDir),v=normalize(vToEye);vec2 p=d.xy;float rr=length(p);
        vec3 bent=refract(-v,normalize(mix(d,vec3(0,0,1),.25)),.73);vec2 q=p+bent.xy/max(.2,-bent.z)*.13*smoothstep(${I.toFixed(3)},${(I * 0.6).toFixed(3)},rr);float r=length(q)/${(I * 1.03).toFixed(3)},a=atan(q.y,q.x);
        float fib=vn(vec3(a*13.,r*3.,2.))*.55+vn(vec3(a*34.,r*5.,7.))*.45;fib=mix(fib,.5,smoothstep(2.9,3.14,abs(a)));
        vec3 iris=mix(vec3(.008,.0030,.0014),vec3(.050,.0175,.0070),fib*smoothstep(.28,.62,r));iris+=vec3(.060,.026,.011)*smoothstep(.3,-1.,q.y/${(I * 1.03).toFixed(3)})*smoothstep(1.,.55,r)*smoothstep(.33,.55,r)*.8;
        iris*=1.-.80*smoothstep(.76,1.02,r);iris=mix(vec3(.003),iris,smoothstep(.33,.40,r));
        vec3 white=mix(vec3(.50,.47,.455),vec3(.46,.31,.285),smoothstep(.60,1.,abs(vSock.x))*.55);white*=1.-.12*vn(d*22.);
        diffuseColor.rgb=mix(iris,white,smoothstep(${(I * 0.965).toFixed(3)},${(I * 1.065).toFixed(3)},rr));
        lidShade=mix(.30,1.,smoothstep(.46,-.10,vSock.y+.10*vSock.x*vSock.x+uBlinkF*.5))*mix(.55,1.,smoothstep(-.62,-.30,vSock.y))*mix(1.,.62,smoothstep(.35,.85,abs(vSock.x)));`,
        )
        .replace("uniform float opacity;", "uniform float opacity;uniform float uBlink;\n#define uBlinkF uBlink")
        .replace(
          "#include <aomap_fragment>",
          "reflectedLight.indirectDiffuse*=lidShade;reflectedLight.directDiffuse*=lidShade;reflectedLight.indirectSpecular*=lidShade;clearcoatSpecularIndirect*=lidShade;",
        );
      reflectStudio(s, 0.14);
    };
    const g = new T.Group(),
      e = new T.Mesh(new T.SphereGeometry(r * 0.985, 48, 36), m);
    g.matrixAutoUpdate = false;
    g.add(e);
    e.position.set(x, y, z);
    g.frustumCulled = false;
    e.frustumCulled = false;
    group.add(g);
    return { g, e, uEye };
  });

  // Fibres: camera-facing ribbons, lit with two shifted highlights like Humanoit's strands
  function fibres(name, n, S, o) {
    const P = vec(name + ".p"),
      N = n,
      by = o.byBend ? n : 0,
      at = (i, j) => (by ? j * by + i : i * S + j),
      pos = new Float32Array(N * S * 6),
      tan = new Int8Array(N * S * 8),
      mis = new Float32Array(N * S * 8),
      mv = o.move ? new Float32Array(N * S * 6) : null,
      B = o.move ? vec(name + ".b") : null,
      A = o.attr ? raw(name + ".a") : null,
      thin = o.thin || [],
      few = thin.reduce((a, k) => a + Math.ceil(N / k), 0),
      ix = new Uint32Array((N + few) * (S - 1) * 6);
    let c = 0;
    const seg = (i) => {
        for (let j = 0; j < S - 1; j++) {
          const v = (i * S + j) * 2;
          ix.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], c);
          c += 6;
        }
      },
      d = [0, 0, 0];
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < S; j++) {
        const k = at(i, j) * 3,
          a = at(i, Math.max(0, j - 1)) * 3,
          b = at(i, Math.min(S - 1, j + 1)) * 3;
        for (let m = 0; m < 3; m++) d[m] = P[b + m] - P[a + m];
        const l = 127 / (Math.hypot(d[0], d[1], d[2]) || 1),
          t = o.at ? o.at[j] : j / (S - 1);
        for (let s = 0; s < 2; s++) {
          const v = (i * S + j) * 2 + s;
          for (let m = 0; m < 3; m++) {
            pos[v * 3 + m] = P[k + m];
            tan[v * 4 + m] = d[m] * l;
            if (mv) mv[v * 3 + m] = B[k + m];
          }
          mis[v * 4] = s ? 1 : -1;
          mis[v * 4 + 1] = t;
          mis[v * 4 + 2] = A ? A[(k / 3) * 4] / 255 : 1;
          mis[v * 4 + 3] = A ? A[(k / 3) * 4 + 1] / 255 + Math.floor(A[(k / 3) * 4 + 2] / 2.56) : (i * 0.618) % 1;
        }
      }
      seg(i);
    }
    for (const k of thin) for (let i = 0; i < N; i += k) seg(i);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("tangentAt", new T.BufferAttribute(tan, 4, true));
    g.setAttribute("misc", new T.BufferAttribute(mis, 4));
    if (mv) g.setAttribute("blinkBy", new T.BufferAttribute(mv, 3));
    g.setIndex(new T.BufferAttribute(ix, 1));
    const m = new T.ShaderMaterial({
      side: T.DoubleSide,
      alphaToCoverage: !!o.attr,
      transparent: !o.attr,
      depthWrite: !!o.attr,
      uniforms: {
        ...U,
        width: { value: o.width },
        dye: { value: new T.Color(o.color) },
        gloss: { value: o.gloss ?? 1 },
        amb: { value: o.ambient ?? 1 },
      },
      defines: { FLOOR: o.attr ? "1." : ".04", ...(o.move ? { LASH: 1 } : o.attr ? { HAIR: 1 } : {}) },
      vertexShader: `${POSE}uniform float width,uPx;attribute vec3 tangentAt;attribute vec4 misc;
        #ifdef LASH
        attribute vec3 blinkBy;
        #endif
        varying vec3 vT,vP,vN;varying vec4 vM;varying float vSide,vCover;
        void main(){vec3 p=position;vec2 w=vec2(1.,0.);
        #ifdef LASH
        p+=blinkBy*uBlink;
        #endif
        #ifdef HAIR
        float k=mix(.62,1.,smoothstep(${M.cut.toFixed(3)},${(M.cut + 0.1).toFixed(3)},p.y));w=vec2(k,0.);
        #endif
        vec3 q=posed(p,w),t=normalize(turned(tangentAt,w));vec4 mv=modelViewMatrix*vec4(q,1.);vT=normalize(mat3(modelViewMatrix)*t);vP=mv.xyz;
        vec3 c=vec3(${M.head[0].toFixed(3)},${(M.head[1] + 0.045).toFixed(3)},${(M.head[2] - 0.012).toFixed(3)});vec3 outw=position-c;outw.y*=.55;vN=normalize(mat3(modelViewMatrix)*turned(normalize(outw),w));
        vec3 s=normalize(cross(vT,normalize(-mv.xyz)));float ww=width*(1.-.72*pow(misc.y,3.));
        #ifdef HAIR
        ww*=mix(.35,1.,smoothstep(0.,.10,misc.y));
        #else
        ww=width*(1.-.9*misc.y);
        #endif
        float thin=ww;ww=max(ww,uPx*-mv.z*.5);vCover=clamp(thin/ww,FLOOR,1.);
        #ifdef HAIR
        vCover=1.;
        #endif
        vSide=misc.x;mv.xyz+=s*misc.x*ww;vM=misc;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform vec3 uKey,uKeyColor,dye;uniform float gloss,amb;varying vec3 vT,vP,vN;varying vec4 vM;varying float vSide,vCover;
        float lobe(float s,float w){return exp(-s*s/(2.*w*w));}
        void main(){vec3 T=normalize(vT),V=normalize(-vP),L=normalize(mat3(viewMatrix)*uKey),N=normalize(vN);float rnd=fract(vM.w),lock=floor(vM.w)*.01,sh=vM.z;
        vec3 base=dye*(.62+.55*rnd+.35*lock);
        #ifdef HAIR
        base*=mix(vec3(.85),vec3(1.20,1.02,.95),smoothstep(.45,1.,vM.y)*(.55+.45*lock));
        #endif
        float tl=dot(T,L),tv=dot(T,V),sl=sqrt(max(0.,1.-tl*tl)),sum=tl+tv+(rnd-.5)*.10,face=smoothstep(-.35,.65,dot(N,L));
        float occ=pow(sh,.8)*mix(.5,1.,smoothstep(.04,.25,vM.y));vec3 c=base*sl*(.25+.75*face)*uKeyColor*1.15*occ;
        c+=gloss*(vec3(.074,.072,.074)*lobe(sum-.10,.070)+base*1.9*lobe(sum+.12,.17))*uKeyColor*face*(.32+.68*occ)*sl;
        vec3 R=vec3(0.,1.,0.)*mat3(viewMatrix);float up=.5+.5*(mat3(viewMatrix)*vec3(0.,1.,0.)).y*N.y;
        c+=amb*base*mix(vec3(.55,.58,.80),vec3(1.15,1.18,1.3),up)*sh*1.25;
        float rim=pow(1.-abs(dot(N,V)),3.);c+=gloss*(vec3(.020,.022,.032)+base*.5)*rim*sh*1.2;c+=gloss*vec3(.030,.031,.038)*lobe(tv+N.y*.55-.25,.20)*(.25+.75*occ);vec3 L2=normalize(mat3(viewMatrix)*vec3(.55,.62,-.60));float s2=dot(T,L2)+tv,f2=smoothstep(-.25,.7,dot(N,L2));c+=gloss*f2*(base*.9+vec3(.045,.050,.065)*lobe(s2-.06,.11)+base*1.3*lobe(s2+.14,.2))*(.2+.8*occ);
        #ifdef HAIR
        c*=mix(.55,1.,smoothstep(.02,.20,vM.y));
        #endif
        gl_FragColor=vec4(c,vCover);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    const o3 = new T.Mesh(g, m);
    o3.frustumCulled = false;
    group.add(o3);
    return o3;
  }
  // Three lists of strands: all of them up close, every third from across the room (each is thinner than a pixel there),
  // every fifth for shadows. The light version draws the first two thirds of the full list.
  const FAR = 3,
    THIN = 5,
    bends = (M.S - 1) * 6,
    hair = fibres("hair", M.hair, M.S, {
      width: 0.00046,
      attr: 1,
      color: "#17110f",
      ambient: 1.35,
      byBend: M.byBend,
      at: M.T,
      thin: [FAR, THIN],
    }),
    farAt = M.hair * bends,
    farN = Math.ceil(M.hair / FAR) * bends;
  hair.castShadow = true;
  let isLite = lite,
    isFar = true;
  const draw = () => {
    hair.material.uniforms.width.value = isFar ? 0.00095 : isLite ? 0.0006 : 0.00046;
    if (isFar) hair.geometry.setDrawRange(farAt, farN);
    else hair.geometry.setDrawRange(0, (isLite ? M.hairLite : M.hair) * bends);
  };
  draw();
  const setLite = (on) => {
      isLite = on;
      draw();
    },
    setFar = (on) => {
      if (on !== isFar) {
        isFar = on;
        draw();
      }
    };
  hair.onBeforeShadow = () => hair.geometry.setDrawRange(farAt + farN, Math.ceil((isLite ? M.hairLite : M.hair) / THIN) * bends);
  hair.onAfterShadow = draw;
  hair.customDepthMaterial = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: U,
    vertexShader: `${POSE}attribute vec3 tangentAt;attribute vec4 misc;varying vec2 z;void main(){float k=mix(.62,1.,smoothstep(${M.cut.toFixed(3)},${(M.cut + 0.1).toFixed(3)},position.y));vec2 w=vec2(k,0.);vec4 mv=modelViewMatrix*vec4(posed(position,w),1.);vec3 t=normalize(mat3(modelViewMatrix)*turned(tangentAt,w));mv.xyz+=normalize(cross(t,vec3(0,0,1)))*misc.x*.0022;gl_Position=projectionMatrix*mv;z=gl_Position.zw;}`,
    fragmentShader: `#include <common>\n#include <packing>\nvarying vec2 z;void main(){gl_FragColor=packDepthToRGBA(.5*z.x/z.y+.5);}`,
  });
  fibres("lash", head["lash.p"].n / 6, 6, { width: 0.00019, color: "#070405", gloss: 0, ambient: 0.4, move: 1 });

  // ---------- Behaviour ----------
  const nP = new T.Vector3(...M.neck),
    hP = new T.Vector3(...M.head),
    eyeMid = new T.Vector3(0, (M.eyes[0][1] + M.eyes[1][1]) / 2, (M.eyes[0][2] + M.eyes[1][2]) / 2);
  const st = { yaw: 0, pitch: 0, roll: 0, vy: 0, vp: 0, ey: 0, ep: 0, blink: 0, next: 1.6, phase: -1, smile: 0, t: 0 };
  const e = new T.Euler(0, 0, 0, "YXZ"),
    A = new T.Matrix4(),
    B = new T.Matrix4(),
    C = new T.Matrix4(),
    v = new T.Vector3();
  const about = (out, p, y, x, z) => {
    e.set(x, y, z);
    out.makeRotationFromEuler(e);
    v.copy(p).applyMatrix4(out);
    out.setPosition(p.x - v.x, p.y - v.y, p.z - v.z);
    return out;
  };
  const loc = new T.Vector3();
  function update(dt, world, { smile = 0, calm = false, follow = 1 } = {}) {
    st.t += dt;
    group.updateMatrixWorld();
    loc.copy(world);
    group.worldToLocal(loc).sub(eyeMid);
    let ty = Math.atan2(loc.x, loc.z),
      tp = Math.atan2(loc.y, Math.hypot(loc.x, loc.z));
    const behind = Math.abs(ty) > 1.9;
    if (behind) {
      ty = 0;
      tp = -0.05;
    }
    ty = clamp(ty, -1.35, 1.35) * follow;
    tp = clamp(tp, -0.6, 0.55) * follow;
    const idle = calm ? 0 : 1,
      wantY = clamp(ty * 0.72, -0.82, 0.82) + idle * 0.018 * Math.sin(st.t * 0.7),
      wantP = clamp(tp * 0.62 + 0.11, -0.24, 0.36) + idle * 0.012 * Math.sin(st.t * 0.53 + 1);
    const h = Math.min(dt, 0.033),
      stiff = 46,
      damp = 12.5;
    for (let i = 0; i < 2; i++) {
      st.vy += (((wantY - st.yaw) * stiff - st.vy * damp) * h) / 2;
      st.yaw += (st.vy * h) / 2;
      st.vp += (((wantP - st.pitch) * stiff - st.vp * damp) * h) / 2;
      st.pitch += (st.vp * h) / 2;
    }
    if (calm) {
      st.yaw = wantY;
      st.pitch = wantP;
    }
    const k = calm ? 1 : 1 - Math.exp(-dt * 20),
      dart = idle * 0.012 * Math.sign(Math.sin(st.t * 1.9) * Math.sin(st.t * 3.1));
    const oy = st.ey;
    st.ey += (clamp(ty - st.yaw, -0.52, 0.52) + dart - st.ey) * k;
    st.ep += (clamp(tp - st.pitch, -0.3, 0.26) - st.ep) * k;
    if (!calm) {
      st.next -= dt;
      if ((st.next < 0 || (Math.abs(st.ey - oy) > 0.16 && st.next < 3.2)) && st.phase < 0) {
        st.phase = 0;
        st.next = 2.2 + Math.random() * 3.6;
      }
      if (st.phase >= 0) {
        st.phase += dt / 0.19;
        st.blink = st.phase < 0.4 ? st.phase / 0.4 : Math.max(0, 1 - (st.phase - 0.4) / 0.6);
        if (st.phase >= 1) {
          st.phase = -1;
          st.blink = 0;
        }
      }
    }
    st.smile += (0.28 + 0.44 * smile - st.smile) * (calm ? 1 : 1 - Math.exp(-dt * 5));
    about(A, nP, st.yaw * 0.34, -st.pitch * 0.35, -st.yaw * 0.03);
    about(B, hP, st.yaw * 0.66, -st.pitch * 0.65, -st.yaw * 0.07 + 0.034 + idle * 0.014 * Math.sin(st.t * 0.41 + 0.6));
    U.uBreath.value = calm ? 0.4 : Math.pow(0.5 - 0.5 * Math.cos(st.t * 1.45), 1.25);
    U.uNeck.value.copy(A);
    U.uHead.value.copy(C.multiplyMatrices(A, B));
    U.uBlink.value = Math.max(st.blink, 0.05, clamp(-(st.ep + 0.08) * 0.9, 0, 0.32), st.smile * 0.07);
    U.uSmile.value = st.smile;
    for (const x of eyes) {
      x.g.matrix.copy(U.uHead.value);
      x.g.matrix.elements[13] += 0.0034 * U.uBreath.value;
      x.g.matrixWorldNeedsUpdate = true;
      x.e.rotation.set(-st.ep, st.ey, 0, "YXZ");
      x.e.updateMatrix();
      x.uEye.value.setFromMatrix4(x.e.matrix);
    }
  }
  return {
    group,
    update,
    setLite,
    setFar,
    uniforms: U,
    eyeMid,
    state: st,
    meta: M,
    blink() {
      st.phase = 0;
    },
  };
}
