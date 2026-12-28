/**
 * Turns the packed shapes into arrays the graphics card can take, and builds every strand of hair.
 * It runs in a worker, so the page keeps scrolling smoothly meanwhile.
 */

/** Hair lists: every third strand from across the room, every fifth for shadows. */
export const FAR = 3,
  THIN = 5;

/**
 * Numbers are stored as the difference from a guess, in rows of bytes. The guess is the point before.
 * For hair it also uses the same bend on the strand next to it, so little is left to store.
 */
function unpack(packed) {
  const size = new DataView(packed.buffer, packed.byteOffset, 4).getUint32(0, true),
    heads = JSON.parse(new TextDecoder().decode(packed.subarray(4, 4 + size))),
    z = packed.subarray(4 + size),
    parts = {};
  let r = 0;
  for (const name in heads) {
    const all = (parts[name] = {});
    for (const k in heads[name]) {
      const m = heads[name][k];
      if (k === "meta") continue;
      const wide = m.t === "q" || m.t === "u16",
        w = m.t === "u32" ? 4 : wide ? 2 : 1,
        n = m.n * m.k,
        a = w === 4 ? new Uint32Array(n) : wide ? new Uint16Array(n) : new Uint8Array(n);
      if (k === "i" || k.endsWith(".i")) {
        // Corners count back from the newest point so far
        let top = 0;
        for (let i = 0; i < n; i++) {
          let d = z[r + i];
          if (w > 1) d |= z[r + n + i] << 8;
          if (w > 2) d |= (z[r + 2 * n + i] << 16) | (z[r + 3 * n + i] << 24);
          a[i] = top - d;
          if (!d) top++;
        }
        all[k] = a;
      } else {
        const mask = (1 << m.b) - 1,
          K = m.k,
          row = (m.rows || 0) * K,
          like = m.like && all[m.like];
        for (let c = 0; c < K; c++) {
          const lo = r + c * w * m.n,
            hi = lo + m.n;
          for (let i = 0, o = c; i < m.n; i++, o += K) {
            const d = wide ? z[lo + i] | (z[hi + i] << 8) : z[lo + i];
            let guess = 0;
            if (like) guess = like[o];
            else if (row) {
              const first = o % row < K;
              guess = (first ? 0 : a[o - K]) + (o < row ? 0 : a[o - row]) - (first || o < row ? 0 : a[o - row - K]);
            } else if (i) guess = a[o - K];
            a[o] = (guess + (d & 1 ? ~(d >> 1) : d >> 1)) & mask;
          }
        }
        if (m.up) for (let i = 0; i < n; i++) a[i] = Math.round(a[i] * m.up[i % K]);
        if (m.t === "q") {
          const f = (all[k] = new Float32Array(n));
          for (let i = 0; i < n; i++) f[i] = m.lo[i % K] + (a[i] / 65535) * m.s[i % K];
        } else all[k] = m.t === "n8" ? new Int8Array(a.buffer) : a;
      }
      r += n * w;
    }
  }
  return { meta: heads.figure.meta, figure: parts.figure, room: parts.room };
}

/** Ribbons that will turn to face the camera: two edges for every bend of every strand. */
function ribbons({ P, B, A, N, S, byBend, bends, thin = [] }) {
  const at = (i, j) => (byBend ? j * N + i : i * S + j),
    position = new Float32Array(N * S * 6),
    tangentAt = new Int8Array(N * S * 8),
    misc = new Float32Array(N * S * 8),
    blinkBy = B ? new Float32Array(N * S * 6) : null,
    few = thin.reduce((a, k) => a + Math.ceil(N / k), 0),
    index = new Uint32Array((N + few) * (S - 1) * 6),
    d = [0, 0, 0];
  let c = 0;
  const strand = (i) => {
    for (let j = 0, v = i * S * 2; j < S - 1; j++, v += 2) {
      index[c++] = v;
      index[c++] = v + 1;
      index[c++] = v + 2;
      index[c++] = v + 1;
      index[c++] = v + 3;
      index[c++] = v + 2;
    }
  };
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < S; j++) {
      const k = at(i, j) * 3,
        a = at(i, Math.max(0, j - 1)) * 3,
        b = at(i, Math.min(S - 1, j + 1)) * 3,
        q = (k / 3) * 4;
      for (let m = 0; m < 3; m++) d[m] = P[b + m] - P[a + m];
      const l = 127 / (Math.hypot(d[0], d[1], d[2]) || 1),
        t = bends ? bends[j] : j / (S - 1);
      for (let s = 0; s < 2; s++) {
        const v = (i * S + j) * 2 + s;
        for (let m = 0; m < 3; m++) {
          position[v * 3 + m] = P[k + m];
          tangentAt[v * 4 + m] = d[m] * l;
          if (B) blinkBy[v * 3 + m] = B[k + m];
        }
        misc[v * 4] = s ? 1 : -1;
        misc[v * 4 + 1] = t;
        misc[v * 4 + 2] = A ? A[q] / 255 : 1;
        misc[v * 4 + 3] = A ? A[q + 1] / 255 + Math.floor(A[q + 2] / 2.56) : (i * 0.618) % 1;
      }
    }
    strand(i);
  }
  for (const k of thin) for (let i = 0; i < N; i += k) strand(i);
  return { position, tangentAt, misc, blinkBy, index };
}

/** Sorts the desk's triangles into small boxes, so a tap only has to look inside the few boxes it passes. */
function boxes(p, index) {
  const SIDE = 0.14,
    cells = new Map();
  for (let i = 0; i < index.length; i += 3) {
    let key = "";
    for (let c = 0; c < 3; c++)
      key += Math.floor((p[index[i] * 3 + c] + p[index[i + 1] * 3 + c] + p[index[i + 2] * 3 + c]) / 3 / SIDE) + ",";
    const cell = cells.get(key);
    if (cell) cell.push(i);
    else cells.set(key, [i]);
  }
  const order = new index.constructor(index.length),
    // For each box: first corner in the list, last corner, lowest x y z, highest x y z
    list = new Float32Array(cells.size * 8);
  let c = 0,
    b = 0;
  for (const cell of cells.values()) {
    list.set([c, 0, 9, 9, 9, -9, -9, -9], b);
    for (const i of cell)
      for (let k = 0; k < 3; k++) {
        const v = (order[c++] = index[i + k]);
        for (let m = 0; m < 3; m++) {
          list[b + 2 + m] = Math.min(list[b + 2 + m], p[v * 3 + m]);
          list[b + 5 + m] = Math.max(list[b + 5 + m], p[v * 3 + m]);
        }
      }
    list[b + 1] = c;
    b += 8;
  }
  return { order, list };
}

export function shapes(packed) {
  const all = unpack(packed),
    { meta, figure, room } = all;
  all.hair = ribbons({
    P: figure["hair.p"],
    A: figure["hair.a"],
    N: meta.hair,
    S: meta.S,
    byBend: meta.byBend,
    bends: meta.T,
    thin: [FAR, THIN],
  });
  all.lash = ribbons({ P: figure["lash.p"], B: figure["lash.b"], N: figure["lash.p"].length / 18, S: 6 });
  for (const k in figure) if (/^(hair|lash)\./.test(k)) delete figure[k];
  all.boxes = boxes(room.p, room.i);
  return all;
}
