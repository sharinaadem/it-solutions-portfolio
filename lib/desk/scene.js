/**
 * The 3D desk: a baked room, a live monitor and her.
 * Only the browser loads this file, after the page itself is on screen.
 */
import * as T from "three";
import { createHer } from "./her.js";
import { studio } from "./studio.js";

const sat = (x) => Math.min(1, Math.max(0, x)),
  mix = (a, b, t) => a + (b - a) * t,
  ease = (t) => t * t * t * (t * (6 * t - 15) + 10),
  wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const INK = "#2a2730",
  SOFT = "#6f6b75";
// Where things stand, in metres. The baked desk faces +z.
const SEAT = { x: 0.31, z: 0.4 },
  SW = 0.836,
  SH = 0.341,
  BEND = 1.25,
  EYE = new T.Vector3(-0.27, 1.0675, -0.5535),
  HOME = new T.Vector3(-0.05, 0.625, 0.02);
const OPENING = -1.05; // she starts turned toward the monitor

/**
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   projects: { id: string, name: string, image: string | null }[],
 *   progress: () => number,
 *   onReady: () => void,
 *   onFacing: () => void,
 *   onFail: () => void,
 *   onNear: (near: boolean) => void,
 *   onOpen: (id: string | null) => void,
 *   signal: AbortSignal,
 *   view: { gl: WebGLRenderingContext, card: string, quality: string | null },
 *   data: Promise<any>,
 * }} options `view` and `data` come from load.js. `progress` says how far the visitor has scrolled into the monitor, 0 to 1.
 */
export async function start({
  canvas,
  projects,
  progress,
  onReady,
  onFacing,
  onFail,
  onNear,
  onOpen,
  signal,
  view,
  data,
}) {
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches,
    small = Math.min(screen.width, screen.height) < 700;
  const fonts = getComputedStyle(document.documentElement);
  // The project pictures come along with the rest, so the monitor is drawn once and complete
  const pics = projects.map(async ({ image }) => {
    if (!image) return null;
    const im = new Image();
    im.src = image;
    return im.decode().then(
      () => im,
      () => null,
    );
  });
  const { gl: context, card, quality: ask } = view,
    { parts, pictures } = await data;
  // The visitor is already reading further down: setting up now would only make their page stutter
  if (progress() > 0.9)
    await new Promise((back) => {
      const look = () => progress() < 0.9 && back();
      window.addEventListener("scroll", look, { passive: true, signal });
      signal.addEventListener("abort", back, { once: true });
    });
  if (signal.aborted) return;
  const gl = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
  // Phones, built-in graphics and small computers start on the light version. ?quality=full or light picks one by hand.
  let lite = ask
    ? ask === "light"
    : small ||
      (/Intel|Mali|Adreno|PowerVR|Apple GPU/i.test(card) && !/Apple M/i.test(card)) ||
      (navigator.deviceMemory || 8) <= 4 ||
      (navigator.hardwareConcurrency || 8) <= 4;
  gl.shadowMap.enabled = true;
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.02;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(28, 1, 0.05, 30),
    light = studio(scene, small);
  light.key.position.add(new T.Vector3(SEAT.x, 0, SEAT.z));
  light.key.target.position.set(SEAT.x, 0.62, SEAT.z + 0.12);

  const texture = ({ image, flipped }) => {
      const map = new T.Texture(image);
      map.flipY = !flipped;
      map.colorSpace = T.SRGBColorSpace;
      map.needsUpdate = true;
      return map;
    },
    deskMap = texture(pictures.room),
    skinMap = texture(pictures.skin),
    bodyMap = texture(pictures.body),
    floorMap = texture(pictures.floor),
    contactMap = texture(pictures.contact);

  // Desk: geometry plus one baked light map
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(parts.room.p, 3));
  g.setAttribute("uv", new T.BufferAttribute(parts.room.uv, 2));
  g.setIndex(new T.BufferAttribute(parts.room.i, 1));
  deskMap.anisotropy = 8;
  const set = new T.Mesh(g, new T.MeshBasicMaterial({ map: deskMap, toneMapped: false, side: T.DoubleSide }));
  set.frustumCulled = false;
  scene.add(set);
  const flat = (map, size, x, y, z, parent) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(size, size),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  flat(floorMap, 5.6, 0, 0.0005, -0.35, scene);

  // The screen runs a small live desktop
  const PW = 2048,
    PH = 836,
    pic = document.createElement("canvas");
  pic.width = PW;
  pic.height = PH;
  const cx = pic.getContext("2d"),
    tex = new T.CanvasTexture(pic);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  const HEAD = `${fonts.getPropertyValue("--font-head")}, Georgia, serif`,
    TEXT = `${fonts.getPropertyValue("--font-text")}, sans-serif`,
    CW = 452,
    CH = 235,
    tiles = projects.map((j, i) => ({ x: 272 + (i % 3) * 526, y: 186 + ((i / 3) | 0) * 322, w: CW, h: CH + 56, ...j }));
  const clock = new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" });
  let over = -1,
    dirty = true,
    minute = "",
    tick = 0;
  const slab = (x, y, w, h, r, fill, line) => {
    cx.beginPath();
    cx.roundRect(x, y, w, h, r);
    cx.fillStyle = fill;
    cx.fill();
    if (line) {
      cx.lineWidth = 2;
      cx.strokeStyle = line;
      cx.stroke();
    }
  };
  const word = (t, x, y, font, fill, align = "left") => {
    cx.font = font;
    cx.fillStyle = fill;
    cx.textAlign = align;
    cx.fillText(t, x, y);
  };
  // The drawn water delivery screens, as on the site
  const sample = (x, y) => {
    slab(x + 50, y + 44, 232, 150, 9, "#fff", "#e2e0e8");
    word("Deliveries", x + 66, y + 68, `400 20px ${HEAD}`, INK);
    [
      ["Aling Nena’s Store", 0, 0],
      ["6 gallons", 1, 0],
      ["Today, 2 PM", 0, 1],
      ["Assign", 1, 1],
    ].forEach(([t, a, b], k) => {
      slab(x + 64 + a * 106, y + 90 + b * 46, 98, 36, 6, k === 3 ? INK : "#f3f3f7");
      word(
        t,
        x + 64 + a * 106 + (k === 3 ? 49 : 8),
        y + 109 + b * 46,
        `400 ${k ? 13 : 10.5}px ${TEXT}`,
        k === 3 ? "#fff" : INK,
        k === 3 ? "center" : "left",
      );
    });
    slab(x + 302, y + 32, 98, 176, 15, "#fff", "#e2e0e8");
    word("Order", x + 316, y + 56, `400 20px ${HEAD}`, INK);
    for (let k = 0; k < 4; k++) slab(x + 314, y + 76 + k * 31, 74, 24, 6, k === 3 ? INK : "#f3f3f7");
    word("Send", x + 351, y + 182, `400 13px ${TEXT}`, "#fff", "center");
  };
  const paint = () => {
    dirty = false;
    cx.fillStyle = "#fff";
    cx.fillRect(0, 0, PW, PH);
    cx.textBaseline = "middle";
    word("Sharina Adem", 46, 42, `400 30px ${HEAD}`, INK);
    word(minute, PW - 46, 42, `500 26px ${TEXT}`, SOFT, "right");
    word("Selected work", PW / 2, 108, `400 66px ${HEAD}`, INK, "center");
    tiles.forEach((t, i) => {
      const on = i === over,
        y = t.y - (on ? 7 : 0);
      cx.save();
      cx.shadowColor = "rgba(42,39,48,.20)";
      cx.shadowBlur = on ? 34 : 10;
      cx.shadowOffsetY = on ? 14 : 3;
      slab(t.x, y, CW, CH, 16, "#f3f3f7");
      cx.restore();
      cx.save();
      cx.beginPath();
      cx.roundRect(t.x, y, CW, CH, 16);
      cx.clip();
      if (t.pic) cx.drawImage(t.pic, t.x, y, CW, CH);
      else if (!t.image) sample(t.x, y);
      cx.restore();
      cx.beginPath();
      cx.roundRect(t.x, y, CW, CH, 16);
      cx.lineWidth = 2;
      cx.strokeStyle = "#e2e0e8";
      cx.stroke();
      word(t.name, t.x + CW / 2, t.y + CH + 34, `400 34px ${HEAD}`, INK, "center");
    });
    tex.needsUpdate = true;
  };
  const sg = new T.PlaneGeometry(SW, SH, 48, 1),
    sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const a = sp.getX(i) / (BEND - 0.0012);
    sp.setXYZ(i, Math.sin(a) * (BEND - 0.0012), sp.getY(i), (BEND - 0.0012) * (1 - Math.cos(a)));
  }
  sg.computeVertexNormals();
  // The cursor is added while the screen is drawn. Moving it costs nothing: the picture underneath stays as it is.
  const CUR = 96,
    cur = document.createElement("canvas");
  cur.width = cur.height = CUR * 2;
  {
    const c = cur.getContext("2d");
    c.fillRect(0, 0, CUR * 2, CUR * 2);
    c.setTransform(4.2, 0, 0, 4.2, 48, 48);
    c.globalCompositeOperation = "lighter";
    c.beginPath();
    [
      [0, 0],
      [0, 17],
      [4, 13.4],
      [6.6, 19.4],
      [9.2, 18.2],
      [6.7, 12.4],
      [12, 12],
    ].forEach(([a, b], k) => (k ? c.lineTo(a, b) : c.moveTo(a, b)));
    c.closePath();
    // Red marks the white outline, green the dark inside
    c.lineWidth = 2.2;
    c.strokeStyle = "#f00";
    c.stroke();
    c.fillStyle = "#0f0";
    c.fill();
  }
  const arrow = new T.CanvasTexture(cur);
  arrow.flipY = false;
  arrow.anisotropy = 8;
  const cursor = { uCursor: { value: new T.Vector2(0.905, 0.86) }, uArrow: { value: arrow } },
    glass = new T.MeshBasicMaterial({ map: tex, toneMapped: false }),
    ink = new T.Color(INK);
  glass.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, cursor);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec2 uCursor;uniform sampler2D uArrow;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec2 spot=(vec2(vMapUv.x-uCursor.x,1.-vMapUv.y-uCursor.y)*vec2(${PW}.,${PH}.)+24.)/${CUR}.,only=step(abs(spot-.5),vec2(.5));
        vec2 mark=texture2D(uArrow,spot).rg*only.x*only.y;
        diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(1.),mark.r),vec3(${ink.toArray().map((x) => x.toFixed(5))}),mark.g);`,
      );
  };
  const display = new T.Mesh(sg, glass);
  display.position.copy(EYE);
  scene.add(display);
  const drawn = pics.map((pic, i) =>
      pic.then((im) => {
        tiles[i].pic = im;
        dirty = true;
        wake();
      }),
    ),
    lettered = Promise.all([`400 50px ${HEAD}`, `500 27px ${TEXT}`].map((f) => document.fonts.load(f))).then(() => {
      dirty = true;
      wake();
    });

  const her = createHer(parts, {
      lite,
      skinMap,
      bodyMap,
      key: light.key.position.clone().sub(light.key.target.position).normalize(),
      keyColor: light.keyColor,
    }),
    me = new T.Group();
  me.add(her.group);
  me.position.set(SEAT.x, -parts.meta.floor + 0.001, SEAT.z);
  scene.add(me);
  flat(contactMap, 1.8, 0, parts.meta.floor, 0, me).renderOrder = 1;
  const hit = new T.Mesh(new T.CapsuleGeometry(0.23, 0.66, 4, 10), new T.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, 0.66, 0.1);
  me.add(hit);

  // ---------- Camera and behaviour ----------
  let yaw = -0.3,
    pitch = 0.17,
    vy = 0,
    held = null,
    moved = 0,
    aspect = 1,
    tall = 1,
    raf = 0,
    last = 0,
    t0 = 0,
    px = null,
    py = null,
    quiet = 9,
    turn = OPENING,
    vt = 0,
    smile = 0,
    ox = 0,
    oy = 0,
    close = 0,
    closer = 0,
    ratio = Math.min(devicePixelRatio, small ? 1.75 : lite ? 1.5 : 2),
    beat = 0,
    due = 0,
    shade = [9, 9, 9, 9],
    point = false,
    touched = -9e9,
    scrolled = -9e9,
    used = ratio,
    times = [],
    before = null,
    softer = true,
    hopeless = 0,
    looping = false,
    settled = false,
    still = false,
    facing = false;
  // A phone never drops low enough for her edges to look jagged
  const least = small ? Math.min(1.4, ratio) : 1;
  const at = new T.Vector3(),
    ray = new T.Raycaster(),
    pt = new T.Vector2(),
    face = new T.Vector3(),
    look = new T.Vector3(),
    n = new T.Vector3(),
    plane = new T.Plane();
  let shown = false,
    near = false,
    tap = false;
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    // A huge screen has more pixels than weaker graphics can fill
    used = Math.min(ratio, Math.max(1, Math.sqrt((lite ? 3.2e6 : 7e6) / (w * h))));
    gl.setPixelRatio(used);
    gl.setSize(w, h, false);
    aspect = w / h;
    tall = h;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    her.uniforms.uPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / (h * used);
    wake();
  }
  /**
   * Frames come slowly while things move: a softer picture first, then lighter hair, then no idle motion.
   * A softer picture stays only if it really helps, because phones often hold every page to 30 frames a second.
   */
  function judge(each) {
    const floor = each > 0.045 ? least * 0.75 : least;
    if (before && each < before.each * 0.9) before = null;
    else if (before && (each <= 0.036 || used <= floor)) {
      ratio = before.ratio;
      before = null;
      softer = false;
      size();
    }
    if (each <= 0.024) return;
    if (softer && used > floor) {
      before ??= { each, ratio: used };
      ratio = Math.max(floor, used * Math.min(0.85, Math.max(0.6, Math.sqrt(0.0167 / each))));
      size();
    } else if (!lite) {
      lite = true;
      her.setLite(true);
      size();
    } else if (each > 0.15) {
      // Under seven frames a second even so: the still picture is the better page
      still = true;
      if (++hopeless === 2) onFail();
    } else {
      still = each > 0.06;
      settled = true;
    }
  }
  function frame(now) {
    raf = 0;
    const steady = looping;
    looping = false;
    const p = progress();
    // The page covers the monitor: nothing to draw until the visitor scrolls back
    if (p > 0.765 && shown) return;
    // Nobody is doing anything: half the frames look the same and save battery, and fewer still after a while
    const busy = held || now - touched < 1600 || now - scrolled < 400 || moving();
    const rest = now - Math.max(touched, scrolled, t0) > 20000 ? 46 : 30;
    if (!busy && !calm && now - last < rest) {
      looping = steady;
      return wake();
    }
    if (point) {
      point = false;
      hover();
    }
    const real = (now - last) / 1000 || 0.016,
      dt = Math.min(0.05, real);
    last = now;
    if (!t0) t0 = now;
    const age = calm ? 9 : Math.max(0, now - t0) / 1000;
    // The middle value of a short stretch, so one hiccup does not count
    if (!settled && steady && busy && real < 0.9 && age > 1.5) {
      times.push(real);
      if (times.length >= 40 || (times.length >= 7 && times.reduce((a, b) => a + b) > 1.5)) {
        const each = times.sort((a, b) => a - b)[times.length >> 1];
        times = [];
        judge(each);
        if (signal.aborted) return;
      }
    }
    const fly = ease(sat(p / 0.72)),
      intro = calm ? 1 : 1 - Math.pow(1 - sat(age / 2.6), 4);
    if (!held) {
      yaw += vy * dt;
      vy *= Math.exp(-3.4 * dt);
    }
    // The camera leans a little toward the pointer
    const live = px !== null,
      k = 1 - Math.exp(-dt * 3);
    ox += ((live ? px : 0.25 * Math.sin(now / 3100)) - ox) * (calm ? 0 : k);
    oy += ((live ? py : 0) - oy) * (calm ? 0 : k);
    const half = Math.tan((cam.fov * Math.PI) / 360),
      phone = aspect < 0.8,
      tallness = tall,
      // On a phone she fits between the name (122px) and the words at the bottom (138px)
      fit = phone ? (1.62 * tallness) / Math.max(300, tallness - 260) : 1.872,
      far = Math.max(fit / half / 2, (phone ? 1.34 : 1.95) / half / 2 / aspect + 0.35) * (1 + 0.32 * (1 - intro)),
      tight = Math.min((SH * 0.9) / half / 2, (SW * 0.9) / half / 2 / aspect);
    const y0 = yaw + ox * 0.075 * (1 - fly) - 0.3 * (1 - intro),
      home = Math.round(y0 / (2 * Math.PI)) * 2 * Math.PI,
      Y = mix(y0, home, ease(sat(fly * 1.12))),
      P = mix(pitch - oy * 0.035 + 0.16 * (1 - intro), 0, fly),
      R = far * Math.pow(tight / far, fly);
    at.copy(HOME);
    if (phone) {
      at.x = 0.16;
      // Shoes land just above the words, however short the screen
      at.y = Math.min(0.66, ((tallness / 2 - 144) * 2 * half * far) / (1 + 0.32 * (1 - intro)) / tallness - 0.27);
    }
    at.lerp(EYE, 1 - Math.pow(1 - fly, 2.2));
    if (fly > 0.02) closer = 0;
    if (near !== closer > 0) onNear((near = closer > 0));
    close += (closer - close) * (calm ? 1 : 1 - Math.exp(-dt * 3.2));
    if (Math.abs(closer - close) < 0.0005) close = closer;
    let RR = R,
      PP = P;
    if (close > 0) {
      const z = ease(close),
        f = her.eyeMid,
        s = Math.sin(turn),
        o = Math.cos(turn);
      look.set(me.position.x + f.x * o + f.z * s, f.y + me.position.y - 0.075, me.position.z - f.x * s + f.z * o);
      at.lerp(look, z);
      RR = R * Math.pow(Math.max(0.5 / half / 2, 0.36 / half / 2 / aspect) / R, z);
      PP = mix(P, 0.03, z);
    }
    cam.position.set(at.x + RR * Math.sin(Y) * Math.cos(PP), at.y + RR * Math.sin(PP), at.z + RR * Math.cos(Y) * Math.cos(PP));
    cam.lookAt(at);
    cam.updateMatrixWorld();
    // The chair swivels from the screen to the visitor, and back on the way in
    const toCam = Math.atan2(cam.position.x - SEAT.x, cam.position.z - SEAT.z),
      toScreen = Math.atan2(EYE.x - SEAT.x, EYE.z - SEAT.z) + 0.25;
    const want =
      age < 0.9
        ? turn
        : fly > 0.06
          ? Math.max(OPENING, toScreen)
          : Math.max(-0.62, Math.min(0.62, wrap(toCam) * 0.8)) + ox * 0.06;
    if (calm) {
      turn = want;
    } else {
      vt += (wrap(want - turn) * 5 - vt * 4.6) * dt;
      turn += vt * dt;
    }
    // The words below wait until her knees are out of their way
    if (!facing && age >= 0.9 && Math.abs(wrap(want - turn)) < 0.14) {
      facing = true;
      onFacing();
    }
    // She rolls aside so nothing blocks the way to the monitor
    const aside = 0.58 * ease(sat(fly * 2.2));
    me.position.x = SEAT.x + aside;
    me.rotation.y = turn;
    me.updateMatrixWorld(true);
    // Gaze: a point on a pane of glass between her face and the visitor
    face.copy(her.eyeMid);
    me.localToWorld(face);
    n.copy(cam.position).sub(face);
    const dist = n.length();
    n.normalize();
    her.setFar(dist > 2.7);
    quiet += dt;
    const watch = live && quiet < 7;
    let near2 = 0;
    if (fly > 0.06) {
      look.copy(EYE);
    } else if (watch) {
      pt.set(px, -py);
      ray.setFromCamera(pt, cam);
      plane.setFromNormalAndCoplanarPoint(n, look.copy(face).addScaledVector(n, Math.min(0.62, dist * 0.4)));
      if (!ray.ray.intersectPlane(plane, look)) look.copy(cam.position);
      near2 = sat(
        1 -
          face
            .clone()
            .project(cam)
            .sub(new T.Vector3(px, -py, 0))
            .setZ(0)
            .length() /
            0.28,
      );
    } else {
      look.copy(cam.position);
      look.x += 0.35 * Math.sin(now / 2300);
      look.y += 0.1 * Math.sin(now / 3700);
    }
    if (age < 0.9) look.copy(EYE);
    smile = Math.max(0, smile - dt);
    her.update(dt, look, { calm, smile: smile > 0 ? 1 : near2 * 0.8 });
    if (now > tick) {
      tick = now + 1000;
      const read = clock.format(new Date());
      if (read !== minute) {
        minute = read;
        dirty = true;
      }
    }
    if (dirty) paint();
    // Shadows are drawn again only when she has really turned
    const g1 = her.state,
      changed =
        Math.abs(turn - shade[0]) > 0.0015 ||
        Math.abs(aside - shade[3]) > 0.004 ||
        Math.abs(g1.yaw - shade[1]) + Math.abs(g1.pitch - shade[2]) > 0.022;
    due--;
    if (calm || beat < 2 || (changed && due <= 0)) {
      gl.shadowMap.needsUpdate = true;
      shade = [turn, g1.yaw, g1.pitch, aside];
      due = lite ? 3 : 1;
      beat++;
    }
    gl.render(scene, cam);
    if (!shown) {
      // The still picture fades first, then she turns round
      shown = true;
      t0 = performance.now() + 450;
      onReady();
    }
    if (!(calm || still) || held || moving()) {
      looping = true;
      wake();
    }
  }
  const moving = () =>
    close !== closer || Math.abs(vy) > 0.002 || Math.abs(vt) > 0.02 || smile > 0 || performance.now() - t0 < 3400;
  let seen = true,
    open = false;
  function wake() {
    if (!raf && open && seen && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const onScreen = new IntersectionObserver((e) => {
    seen = e[0].isIntersecting;
    last = performance.now();
    wake();
  });
  const onSize = new ResizeObserver(size);
  window.addEventListener(
    "scroll",
    () => {
      scrolled = performance.now();
      wake();
    },
    { passive: true, signal },
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      last = performance.now();
      wake();
    },
    { signal },
  );
  const place = (e) => {
    const q = canvas.getBoundingClientRect();
    px = ((e.clientX - q.left) / q.width) * 2 - 1;
    py = ((e.clientY - q.top) / q.height) * 2 - 1;
    quiet = 0;
    touched = performance.now();
  };
  // What the pointer is on. The desk has many small parts, so only the boxes in the pointer's way are searched.
  const { order, list } = parts.boxes,
    P = parts.room.p,
    box = new T.Box3(),
    [ca, cb, cc, spot, best] = [0, 1, 2, 3, 4].map(() => new T.Vector3());
  const deskHit = (nearest) => {
    let found = null;
    const { origin } = ray.ray;
    for (let b = 0; b < list.length; b += 8) {
      box.min.fromArray(list, b + 2);
      box.max.fromArray(list, b + 5);
      if (!box.containsPoint(origin) && (!ray.ray.intersectBox(box, spot) || spot.distanceTo(origin) > nearest)) continue;
      for (let i = list[b]; i < list[b + 1]; i += 3) {
        ca.fromArray(P, order[i] * 3);
        cb.fromArray(P, order[i + 1] * 3);
        cc.fromArray(P, order[i + 2] * 3);
        if (!ray.ray.intersectTriangle(ca, cb, cc, false, spot)) continue;
        const d = spot.distanceTo(origin);
        if (d < nearest) {
          nearest = d;
          found = best.copy(spot);
        }
      }
    }
    return found;
  };
  const pick = () => {
    pt.set(px, -py);
    ray.setFromCamera(pt, cam);
    const [front] = ray.intersectObjects([hit, display], false),
      desk = deskHit(front ? front.distance : 9),
      h = desk ? { point: desk } : front;
    if (!h) return {};
    if (h.object === hit) return { her: 1 };
    if (h.object === display) {
      const x = h.uv.x * PW,
        y = (1 - h.uv.y) * PH;
      return { pc: 1, uv: h.uv, tile: tiles.findIndex((t) => x > t.x && x < t.x + t.w && y > t.y && y < t.y + t.h) };
    }
    const q = h.point;
    return { pc: q.y > 0.73 && q.x > -0.75 && q.x < 0.8 && q.z < -0.02 };
  };
  // A mouse can report hundreds of moves a second. One look per drawn frame is enough.
  function hover() {
    const o = pick(),
      was = over;
    canvas.toggleAttribute("data-hit", !!(o.pc || o.her));
    over = o.tile ?? -1;
    if (o.uv) cursor.uCursor.value.set(o.uv.x, 1 - o.uv.y);
    if (was !== over) dirty = true;
  }
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button) return;
      place(e);
      held = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      moved = 0;
      vy = 0;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
      canvas.toggleAttribute("data-drag", true);
      wake();
    },
    { signal },
  );
  window.addEventListener(
    "pointermove",
    (e) => {
      place(e);
      wake();
      if (!held) {
        if (e.target === canvas) point = true;
        return;
      }
      const dx = e.clientX - held.x,
        dy = e.clientY - held.y,
        s = Math.max(4, e.timeStamp - held.t) / 1000;
      moved += Math.abs(dx) + Math.abs(dy);
      const spin = (-dx * 4.6) / Math.min(innerWidth, 900);
      yaw += spin;
      vy = mix(vy, spin / s, 0.35);
      if (e.pointerType === "mouse") pitch = Math.max(0.02, Math.min(0.7, pitch + dy * 0.003));
      held = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    },
    { passive: true, signal },
  );
  const drop = (e) => {
    if (!held) return;
    if (e.timeStamp - held.t > 90) vy = 0;
    vy = Math.max(-5, Math.min(5, vy));
    held = null;
    canvas.toggleAttribute("data-drag", false);
    wake();
  };
  canvas.addEventListener("pointercancel", drop, { signal });
  canvas.addEventListener(
    "pointerup",
    (e) => {
      tap = held && moved < 7;
      drop(e);
    },
    { signal },
  );
  // Acting on the click, not the release, keeps one tap from also landing on the page underneath
  canvas.addEventListener(
    "click",
    (e) => {
      if (!tap) return;
      tap = false;
      vy = 0;
      place(e);
      const o = pick();
      if (o.pc && !closer) onOpen(o.tile >= 0 ? tiles[o.tile].id : null);
      else if (closer && !o.her) closer = 0;
      else if (o.her) {
        closer = closer ? 0 : 1;
        smile = 2.4;
        her.blink();
      }
      wake();
    },
    { signal },
  );
  document.documentElement.addEventListener(
    "pointerleave",
    () => {
      quiet = 9;
    },
    { signal },
  );
  canvas.addEventListener(
    "keydown",
    (e) => {
      const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (s) {
        e.preventDefault();
        if (calm) yaw += s * 0.3;
        else vy = s * 1.6;
        wake();
      } else if (e.key === "Enter") onOpen(null);
    },
    { signal },
  );
  // The graphics can reset, for example when a phone runs out of memory. If they stay away, the still picture returns.
  let lost = 0;
  const check = () => {
    if (document.hidden) lost = setTimeout(check, 3000);
    else onFail();
  };
  canvas.addEventListener(
    "webglcontextlost",
    () => {
      clearTimeout(lost);
      lost = setTimeout(check, 3000);
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      clearTimeout(lost);
      beat = 0;
      due = 0;
      dirty = true;
      last = performance.now();
      setTimeout(size, 0);
    },
    { signal },
  );
  signal.addEventListener("abort", () => {
    cancelAnimationFrame(raf);
    clearTimeout(lost);
    raf = -1;
    onScreen.disconnect();
    onSize.disconnect();
    gl.dispose();
  });
  // A slow picture may still arrive later. It never holds the desk back for long.
  const patience = new Promise((done) => setTimeout(done, 2500));
  await Promise.all([gl.compileAsync(scene, cam), Promise.race([Promise.allSettled([...drawn, lettered]), patience])]);
  // Pictures go to the graphics card one by one, so the page can scroll in between
  minute = clock.format(new Date());
  paint();
  for (const map of [deskMap, skinMap, bodyMap, floorMap, contactMap, tex, arrow]) {
    if (signal.aborted) return;
    gl.initTexture(map);
    await new Promise((done) => setTimeout(done));
  }
  if (signal.aborted) return;
  open = true;
  onScreen.observe(canvas);
  onSize.observe(canvas);
  size();
}
