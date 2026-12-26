"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { projects } from "@/data/projects";
import { site } from "@/data/site";
import { asset } from "@/lib/asset";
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
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const load = saving ? Promise.reject(new Error("Saving data")) : import("@/lib/desk/scene.js");
    load
      .then(({ start }) => {
        if (gone.signal.aborted) return;
        return start({
          canvas: el,
          projects: projects.map((p) => ({
            id: p.picture,
            name: p.name,
            image: p.picture === "sample" ? null : asset(`/projects/${p.picture}-720.webp`),
          })),
          asset,
          progress,
          onProgress: (share: number) => bar.current?.style.setProperty("transform", `scaleX(${share})`),
          onReady: () => setState("ready"),
          onNear: setNear,
          onOpen: (id: string | null) => {
            if (id) openProject(id);
            travelTo("work");
          },
          signal: gone.signal,
        });
      })
      .catch(() => {
        if (!gone.signal.aborted) setState("off");
      });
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

/** "start" is the very first frame of the 3D, so one becomes the other. "front" stands on its own. */
function Still({ front }: { front: boolean }) {
  const name = front ? "front" : "start";
  const at = (file: string) => asset(`/desk/${file}.webp`);
  const tall = "(max-aspect-ratio: 4/5)";
  const calm = "(prefers-reduced-motion: reduce)";
  return (
    <picture className={css.still}>
      <source media={`${calm} and ${tall}`} srcSet={at("front-tall")} />
      <source media={calm} srcSet={at("front-wide")} />
      <source media={tall} srcSet={at(`${name}-tall`)} />
      <img src={at(`${name}-wide`)} alt="" fetchPriority="high" />
    </picture>
  );
}
