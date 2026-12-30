/**
 * Fetches everything the 3D desk needs. This file is small and comes with the page,
 * so the shapes and the 3D library download side by side.
 */

// The name changes with the contents, so a browser never mixes an old file with new code
const SHAPES = "shapes-fdd34319.bin",
  BYTES = 1885593;

/** Opens the canvas for 3D. It throws where the still picture is the better page, before anything is fetched. */
export function context(canvas) {
  if (!("DecompressionStream" in window)) throw Error("Browser too old");
  const quality = new URLSearchParams(location.search).get("quality");
  const wish = { alpha: true, depth: true, stencil: false, antialias: true, powerPreference: "high-performance" },
    gl = canvas.getContext("webgl2", wish) || canvas.getContext("webgl", wish);
  if (!gl) throw Error("No 3D");
  const info = gl.getExtension("WEBGL_debug_renderer_info"),
    card = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  if (!quality && /SwiftShader|llvmpipe|softpipe|Basic Render/i.test(card)) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    throw Error("No graphics chip");
  }
  return { gl, card, quality };
}

/** Unpacks in a worker. If the browser refuses one, the page does it itself. */
async function unpack(buffer, signal) {
  const here = async (b) => (await import("./shapes.js")).shapes(new Uint8Array(b));
  let worker;
  try {
    worker = new Worker(new URL("./shapes.worker.js", import.meta.url), { type: "module" });
  } catch {
    return here(buffer);
  }
  try {
    return await new Promise((done, fail) => {
      worker.onmessage = (e) => done(e.data);
      worker.onerror = fail;
      signal.addEventListener("abort", () => fail(signal.reason), { once: true });
      worker.postMessage(buffer);
    });
  } catch (problem) {
    if (signal.aborted) throw problem;
    return here(buffer);
  } finally {
    worker.terminate();
  }
}

const pause = (ms, signal) =>
  new Promise((done, fail) => {
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", () => (clearTimeout(timer), fail(signal.reason)), { once: true });
  });

/** Without a connection there is no point in trying: wait until it is back. */
const online = (signal) =>
  navigator.onLine === false
    ? new Promise((done, fail) => {
        window.addEventListener("online", done, { once: true, signal });
        signal.addEventListener("abort", () => fail(signal.reason), { once: true });
      })
    : null;

// When something last arrived, for any of the files. On a slow line they take turns, so a quiet one is not stuck.
let heard = 0;

/**
 * Downloads a file and survives a shaky connection. If it drops, or nothing at all arrives for 20 seconds, it tries
 * again and asks only for the missing part. It gives up after four tries in a row that bring nothing.
 * Low priority: whatever the visitor is reading comes first.
 */
async function grab(url, signal, onBytes) {
  const parts = [];
  let got = 0,
    most = 0;
  for (let left = 4; ; left--) {
    const stop = new AbortController(),
      end = () => stop.abort(signal.reason);
    signal.addEventListener("abort", end);
    heard = performance.now();
    const timer = setInterval(() => performance.now() - heard > 20000 && stop.abort(), 2000);
    try {
      const r = await fetch(url, {
        signal: stop.signal,
        priority: "low",
        headers: got ? { Range: `bytes=${got}-` } : {},
      });
      if (!r.ok) throw Object.assign(Error(`${url} ${r.status}`), { final: r.status === 404 });
      if (r.status !== 206) parts.length = got = 0;
      for (const reader = r.body.getReader(); ; ) {
        const { done, value } = await reader.read();
        if (done) return new Blob(parts);
        heard = performance.now();
        parts.push(value);
        got += value.length;
        if (got > most) {
          most = got;
          left = 4;
        }
        onBytes?.(got);
      }
    } catch (problem) {
      signal.throwIfAborted();
      if (left === 1 || problem.final) throw problem;
    } finally {
      clearInterval(timer);
      signal.removeEventListener("abort", end);
    }
    await pause(1000 * (5 - left), signal);
    await online(signal);
  }
}

/** Pictures are decoded away from the page too, where the browser can. */
async function picture(url, signal) {
  const blob = await grab(url, signal);
  try {
    const image = await createImageBitmap(blob, {
      imageOrientation: "flipY",
      premultiplyAlpha: "none",
      colorSpaceConversion: "none",
    });
    return { image, flipped: true };
  } catch {
    const image = new Image(),
      src = URL.createObjectURL(blob);
    image.src = src;
    await image.decode();
    URL.revokeObjectURL(src);
    return { image, flipped: false };
  }
}

/**
 * @param {{
 *   asset: (path: string) => string,
 *   onProgress: (share: number) => void,
 *   signal: AbortSignal,
 * }} options
 */
export async function load({ asset, onProgress, signal }) {
  const shapes = async () => {
    const file = await grab(asset(`/desk/${SHAPES}`), signal, (got) => onProgress(Math.min(1, got / BYTES)));
    const all = file.stream().pipeThrough(new DecompressionStream("gzip"));
    return unpack(await new Response(all).arrayBuffer(), signal);
  };
  const [parts, room, floor, contact, skin, body] = await Promise.all([
    shapes(),
    ...["room", "floor", "contact", "skin", "body"].map((name) => picture(asset(`/desk/${name}.webp`), signal)),
  ]);
  return { parts, pictures: { room, floor, contact, skin, body } };
}
