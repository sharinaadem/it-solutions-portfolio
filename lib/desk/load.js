/**
 * Fetches everything the 3D desk needs. This file is small and comes with the page,
 * so the shapes and the 3D library download side by side.
 */

// The name changes with the contents, so a browser never mixes an old file with new code
const SHAPES = "shapes-fdd34319.bin",
  BYTES = 1885593;

/** Opens the canvas for 3D. Without a graphics chip the still picture is the better page, so nothing is fetched. */
function context(canvas, quality) {
  const wish = { alpha: true, depth: true, stencil: false, antialias: true, powerPreference: "high-performance" },
    gl = canvas.getContext("webgl2", wish) || canvas.getContext("webgl", wish);
  if (!gl) throw Error("No 3D");
  const info = gl.getExtension("WEBGL_debug_renderer_info"),
    card = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  if (!quality && /SwiftShader|llvmpipe|softpipe|Basic Render/i.test(card)) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    throw Error("No graphics chip");
  }
  return { gl, card };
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

/** Pictures are decoded away from the page too, where the browser can. */
async function picture(url, signal) {
  const r = await fetch(url, { signal });
  if (!r.ok) throw Error(`${url} ${r.status}`);
  const blob = await r.blob();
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
 *   canvas: HTMLCanvasElement,
 *   asset: (path: string) => string,
 *   onProgress: (share: number) => void,
 *   signal: AbortSignal,
 * }} options
 */
export async function load({ canvas, asset, onProgress, signal }) {
  const quality = new URLSearchParams(location.search).get("quality"),
    { gl, card } = context(canvas, quality);
  let got = 0;
  const count = new TransformStream({
    transform(part, out) {
      got += part.length;
      onProgress(Math.min(1, got / BYTES));
      out.enqueue(part);
    },
  });
  const shapes = async () => {
    const r = await fetch(asset(`/desk/${SHAPES}`), { signal });
    if (!r.ok) throw Error(`${SHAPES} ${r.status}`);
    const all = r.body.pipeThrough(count).pipeThrough(new DecompressionStream("gzip"));
    return unpack(await new Response(all).arrayBuffer(), signal);
  };
  const [parts, room, floor, contact, skin, body] = await Promise.all([
    shapes(),
    ...["room", "floor", "contact", "skin", "body"].map((name) => picture(asset(`/desk/${name}.webp`), signal)),
  ]);
  return { gl, card, quality, parts, pictures: { room, floor, contact, skin, body } };
}
