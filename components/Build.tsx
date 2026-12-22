"use client";

import { useCallback, useRef } from "react";
import { LINE } from "@/data/line";
import { services } from "@/data/site";
import { childrenOf, flag, isStill, useScrollPaint } from "@/lib/motion";
import { Reveal } from "./Reveal";
import css from "./Build.module.css";

// Wide screens show the whole line. Phones show it as two rows of the same line.
const layouts = [
  { name: css.whole, box: "-2 24 884 136", from: 0, to: 1, items: services },
  { name: css.half, box: "0 24 440 136", from: 0, to: 0.5, items: services.slice(0, 2) },
  { name: css.half, box: "440 24 440 136", from: 0.5, to: 1, items: services.slice(2) },
];

/** A pale line that turns to ink as the page scrolls. Titles darken as the line passes them. */
export function Build() {
  const ref = useRef<HTMLElement>(null);
  const eased = useRef<number[]>([]);

  useScrollPaint(
    useCallback((step: number) => {
      const rows = childrenOf(ref, "[data-row]");
      const tops = rows.map((row) => (row.offsetParent ? row.getBoundingClientRect().top : null));
      const apart = tops[1] != null && tops[2] != null ? tops[2] - tops[1] : 0;
      const vh = window.innerHeight;
      let moving = false;
      rows.forEach((row, i) => {
        const top = tops[i];
        if (top == null) return;
        const start = vh * (apart ? 0.78 : 0.86);
        const length = apart ? Math.max(120, apart) : vh * 0.5;
        const goal = isStill() ? 1 : Math.max(0, Math.min(1, (start - top) / length));
        let p = eased.current[i] ?? goal;
        p += (goal - p) * step;
        if (Math.abs(goal - p) < 0.0008) p = goal;
        else moving = true;
        eased.current[i] = p;
        const { from, to } = layouts[i];
        const at = from + (to - from) * p;
        const ink = row.querySelector<SVGPathElement>("[data-ink]")!;
        ink.style.strokeDashoffset = (1 - at).toFixed(4);
        ink.style.opacity = at < 0.002 ? "0" : "1";
        row.querySelectorAll<HTMLElement>("[data-at]").forEach((el) => flag(el, "data-pale", at < Number(el.dataset.at) - 0.004));
      });
      return moving;
    }, []),
  );

  return (
    <section id="services" ref={ref} className="wide section" aria-labelledby="services-title">
      <Reveal><h2 id="services-title">What I can build</h2></Reveal>
      {layouts.map((row) => (
        <div key={row.box} data-row className={`${css.row} ${row.name}`}>
          <svg aria-hidden="true" viewBox={row.box}>
            <path className={css.pale} d={LINE} />
            <path className={css.ink} data-ink d={LINE} pathLength={1} />
          </svg>
          <div className={css.items}>
            {row.items.map((item) => (
              <div key={item.name} data-at={item.at}>
                <h3>{item.name}</h3>
                <p>{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
