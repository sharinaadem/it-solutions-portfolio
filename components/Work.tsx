"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { projects, type Platform, type Project } from "@/data/projects";
import { asset } from "@/lib/asset";
import { askPaint, isStill, useScrollPaint } from "@/lib/motion";
import { OPEN_PROJECT } from "@/lib/travel";
import css from "./Work.module.css";

const filters = ["All", "Web", "Desktop", "Mobile"] as const;
type Filter = (typeof filters)[number];

export function Work() {
  const [filter, setFilter] = useState<Filter>("All");
  const track = useRef<HTMLDivElement>(null);
  const glide = useRef({ frame: 0, goal: 0 });
  const shown = projects.filter((p) => filter === "All" || p.platforms.includes(filter as Platform));

  // The project in the middle is full size; its neighbours step back.
  useScrollPaint(
    useCallback(() => {
      const el = track.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const middle = box.left + box.width / 2;
      const still = isStill();
      el.querySelectorAll<HTMLElement>("[data-card]").forEach((card) => {
        const slot = card.parentElement!.getBoundingClientRect();
        const x = (slot.left + slot.width / 2 - middle) / (slot.width + 20);
        const away = Math.min(1, Math.abs(x));
        card.style.transformOrigin = x < 0 ? "100% 42%" : "0% 42%";
        card.style.transform = still ? "none" : `scale(${(1 - 0.12 * away).toFixed(4)})`;
        card.style.opacity = (1 - 0.55 * away).toFixed(3);
      });
    }, []),
  );
  useEffect(askPaint, [filter]);

  const stop = useCallback(() => {
    cancelAnimationFrame(glide.current.frame);
    glide.current.frame = 0;
    track.current?.style.removeProperty("scroll-snap-type");
  }, []);

  // A finger, wheel or click takes over from the arrow's glide.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const events = ["wheel", "touchstart", "pointerdown"] as const;
    events.forEach((name) => el.addEventListener(name, stop, { passive: true }));
    return () => {
      events.forEach((name) => el.removeEventListener(name, stop));
      stop();
    };
  }, [stop]);

  // A project tapped on the monitor is waiting in the middle when the page arrives.
  useEffect(() => {
    const open = (event: Event) => {
      stop();
      flushSync(() => setFilter("All"));
      const el = track.current;
      const slot = el?.children[projects.findIndex((p) => p.picture === (event as CustomEvent<string>).detail)];
      if (!el || !slot) return;
      const box = el.getBoundingClientRect();
      const card = slot.getBoundingClientRect();
      el.scrollTo({ left: el.scrollLeft + card.left + card.width / 2 - box.left - box.width / 2, behavior: "instant" });
      askPaint();
    };
    window.addEventListener(OPEN_PROJECT, open);
    return () => window.removeEventListener(OPEN_PROJECT, open);
  }, [stop]);

  const go = (by: number) => {
    const el = track.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const middle = box.left + box.width / 2;
    const stops = Array.from(el.children, (slot) => {
      const b = slot.getBoundingClientRect();
      return b.left + b.width / 2 - middle + el.scrollLeft;
    });
    let at = glide.current.goal;
    if (!glide.current.frame) {
      at = stops.reduce((best, x, i) => (Math.abs(x - el.scrollLeft) < Math.abs(stops[best] - el.scrollLeft) ? i : best), 0);
    }
    at = Math.max(0, Math.min(stops.length - 1, at + by));
    stop();
    glide.current.goal = at;
    const from = el.scrollLeft;
    const distance = stops[at] - from;
    if (isStill()) {
      el.scrollLeft = from + distance;
      return;
    }
    el.style.scrollSnapType = "none";
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 620));
      el.scrollLeft = from + distance * (1 - (1 - t) ** 4 * (1 + 1.2 * t));
      if (t < 1) glide.current.frame = requestAnimationFrame(tick);
      else stop();
    };
    glide.current.frame = requestAnimationFrame(tick);
  };

  const pick = (next: Filter) => {
    if (next === filter) return;
    stop();
    setFilter(next);
    const el = track.current;
    if (!el) return;
    el.scrollLeft = 0;
    if (!isStill()) {
      el.animate([{ opacity: 0, transform: "translateX(36px)" }, { opacity: 1, transform: "none" }], {
        duration: 520,
        easing: "cubic-bezier(.32,.72,0,1)",
      });
    }
  };

  return (
    <section id="work" className="section" aria-labelledby="work-title">
      <div className={`column ${css.head}`}>
        <h2 id="work-title">Selected work</h2>
        <div role="group" aria-label="Show work by platform" className={css.filters}>
          {filters.map((name) => (
            <button key={name} type="button" aria-pressed={name === filter} onClick={() => pick(name)}>{name}</button>
          ))}
        </div>
      </div>
      <div ref={track} className={css.track} onScroll={askPaint}>
        {shown.map((p) => (
          <article key={p.name} className={css.slot}>
            <div data-card className={css.card}><Card project={p} /></div>
          </article>
        ))}
      </div>
      <div className={`column ${css.arrows}`}>
        <button type="button" aria-label="Previous project" onClick={() => go(-1)}><Arrow d="M6 1 1 6l5 5M1 6h16" /></button>
        <button type="button" aria-label="Next project" onClick={() => go(1)}><Arrow d="m12 1 5 5-5 5M17 6H1" /></button>
      </div>
    </section>
  );
}

function Card({ project: p }: { project: Project }) {
  return (
    <>
      <a href={p.href} tabIndex={-1} aria-hidden="true" className={css.picture}>
        {p.picture === "sample" ? (
          <SampleScreens />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={asset(`/projects/${p.picture}-1280.webp`)}
            srcSet={`${asset(`/projects/${p.picture}-720.webp`)} 720w, ${asset(`/projects/${p.picture}-1280.webp`)} 1280w`}
            sizes="(max-width: 759px) 85vw, 640px"
            width={1374}
            height={714}
            alt=""
            loading="lazy"
            decoding="async"
          />
        )}
      </a>
      <div className={css.title}>
        <h3><a className="link" href={p.href}>{p.name}</a></h3>
        <span>{[...p.platforms, p.note].filter(Boolean).join(", ")}</span>
      </div>
      <p className={css.line}>{p.line}</p>
    </>
  );
}

function SampleScreens() {
  return (
    <div className={css.sample}>
      <div className={css.desk}>
        <b>Deliveries</b>
        <div><i>Aling Nena’s Store</i><i>6 gallons</i><i>Today, 2 PM</i><i data-dark>Assign</i></div>
      </div>
      <div className={css.phone}><b>Order</b><i /><i /><i /><i data-dark>Send</i></div>
    </div>
  );
}

const Arrow = ({ d }: { d: string }) => (
  <svg aria-hidden="true" width="18" height="12" viewBox="0 0 18 12"><path d={d} /></svg>
);
