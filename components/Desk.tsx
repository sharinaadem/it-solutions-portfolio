"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { projects } from "@/data/projects";
import { site } from "@/data/site";
import { asset } from "@/lib/asset";
import { context, load } from "@/lib/desk/load.js";
import { followLink, openProject, travelTo } from "@/lib/travel";
import { PhoneMenu } from "./PhoneMenu";
import { Signature } from "./Signature";
import css from "./Desk.module.css";

type State = "loading" | "ready" | "off";

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The first screen: her desk in 3D. Scrolling flies into the monitor, which becomes Selected work.
 * A still picture shows first. It stays if the browser has no 3D or the visitor is saving data.
 */
export function Desk() {
  const [state, setState] = useState<State>("loading");
  const [near, setNear] = useState(false);
  const [facing, setFacing] = useState(false);
  const [live, setLive] = useState(false);
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bar = useRef<HTMLElement>(null);

  // Without JavaScript the desk is one plain screen. With it, there is room to fly.
  useBeforePaint(() => setLive(true), []);

  useEffect(() => {
    const el = canvas.current!;
    const section = root.current!;
    const progress = () => clamp(window.scrollY / Math.max(1, section.offsetHeight - window.innerHeight));
    const paint = () => {
      const p = progress();
      section.style.setProperty("--words", String(1 - clamp(p / 0.12)));
      section.style.setProperty("--cover", String(clamp((p - 0.67) / 0.085)));
      section.toggleAttribute("data-left", p > 0.12);
    };
    paint();
    window.addEventListener("scroll", paint, { passive: true });
    window.addEventListener("resize", paint);

    const gone = new AbortController();
    const link = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const saving = link?.saveData || /2g/.test(link?.effectiveType ?? "");

    // The still picture takes over. The desk gets shorter then, so what the visitor is reading is held in place.
    const giveUp = () => {
      if (gone.signal.aborted) return;
      gone.abort();
      el.width = el.height = 1; // frees the graphics memory
      const next = section.nextElementSibling;
      const before = next?.getBoundingClientRect().top ?? 0;
      flushSync(() => {
        setNear(false);
        setState("off");
      });
      const moved = (next?.getBoundingClientRect().top ?? 0) - before;
      if (window.scrollY > 0 && Math.abs(moved) > 1) window.scrollBy({ top: moved, behavior: "instant" });
      paint();
    };
    const open = async () => {
      if (saving) throw new Error("Saving data");
      const view = context(el);
      const data = load({
        asset,
        onProgress: (share: number) => bar.current?.style.setProperty("transform", `scaleX(${share})`),
        signal: gone.signal,
      });
      // The 3D library and the shapes download together, once it is clear that 3D will work here.
      const [{ start }] = await Promise.all([import("@/lib/desk/scene.js"), data]);
      if (gone.signal.aborted) return;
      await start({
        canvas: el,
        projects: projects.map((p) => ({
          id: p.picture,
          name: p.name,
          image: p.picture === "sample" ? null : asset(`/projects/${p.picture}-720.webp`),
        })),
        view,
        data,
        progress,
        onReady: () => setState("ready"),
        onFacing: () => setFacing(true),
        onFail: giveUp,
        onNear: setNear,
        onOpen: (id: string | null) => {
          if (id) openProject(id);
          travelTo("work");
        },
        signal: gone.signal,
      });
    };
    open().catch(giveUp);
    return () => {
      gone.abort();
      window.removeEventListener("scroll", paint);
      window.removeEventListener("resize", paint);
    };
  }, []);

  return (
    <section
      id="desk"
      ref={root}
      className={css.desk}
      data-live={(live && state !== "off") || undefined}
      data-state={state}
      data-near={near || undefined}
      data-facing={facing || undefined}
      aria-label="My desk"
    >
      <div className={css.stage}>
        <Still front={state === "off"} />
        <canvas
          ref={canvas}
          className={css.view}
          tabIndex={state === "ready" ? 0 : -1}
          role="img"
          aria-label="My desk in 3D, with me beside the computer. Use the left and right arrow keys to look around."
        />
        <div className={css.cover} />
        <header className={css.top}>
          <nav aria-label="Main">
            <a className="link" href="#work" onClick={followLink}>Work</a>
            <a className="link" href="#about" onClick={followLink}>About</a>
          </nav>
          <h1><Signature /></h1>
          <nav aria-label="Contact">
            <a className="link" href="#contact" onClick={followLink}>Contact</a>
          </nav>
          <PhoneMenu />
          <p>{site.tagline}</p>
        </header>
        <div className={css.foot}>
          {state !== "off" && (
            <div className={css.hint}>
              <i aria-hidden="true"><b ref={bar} /></i>
              <p>Tap me to come closer. Tap the PC to see my work.</p>
            </div>
          )}
          <a className="pill" href="#work" onClick={followLink}>See my work</a>
        </div>
      </div>
    </section>
  );
}

const kinds = ["avif", "webp"];

/** "start" is the very first frame of the 3D, so one becomes the other. "front" stands on its own. */
function Still({ front }: { front: boolean }) {
  const name = front ? "front" : "start";
  const at = (file: string, kind: string) => asset(`/desk/${file}.${kind}`);
  const tall = "(max-aspect-ratio: 4/5)";
  const calm = "(prefers-reduced-motion: reduce)";
  const sources = [
    [`${calm} and ${tall}`, "front-tall"],
    [calm, "front-wide"],
    [tall, `${name}-tall`],
    [undefined, `${name}-wide`],
  ] as const;
  return (
    <picture className={css.still}>
      {sources.flatMap(([media, file]) =>
        kinds.map((kind) => <source key={file + media + kind} media={media} type={`image/${kind}`} srcSet={at(file, kind)} />),
      )}
      <img src={at(`${name}-wide`, "webp")} alt="" fetchPriority="high" />
    </picture>
  );
}
