"use client";

import { useCallback, useRef } from "react";
import { background } from "@/data/site";
import { childrenOf, flag, isStill, isTouch, nearestToMiddle, useScrollPaint } from "@/lib/motion";
import { Reveal } from "./Reveal";
import css from "./Background.module.css";

/** The entry you point at stays dark; on a phone, the one nearest the middle does. */
export function Background() {
  const ref = useRef<HTMLElement>(null);
  useScrollPaint(
    useCallback(() => {
      if (!isTouch() || isStill()) return;
      const items = childrenOf(ref, "li");
      const stacked = items.length > 1 && items[0].offsetTop !== items[1].offsetTop;
      const lit = stacked ? nearestToMiddle(items) : null;
      items.forEach((el) => flag(el, "data-dim", !!lit && el !== lit));
    }, []),
  );
  return (
    <section id="about" ref={ref} className="wide section" aria-labelledby="about-title">
      <Reveal><h2 id="about-title">Background</h2></Reveal>
      <Reveal as="ul" className={css.entries}>
        {background.map((b) => (
          <li key={b.title}><div><h3>{b.title}</h3><p>{b.place}</p></div></li>
        ))}
      </Reveal>
    </section>
  );
}
