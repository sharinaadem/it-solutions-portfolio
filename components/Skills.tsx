"use client";

import { useCallback, useRef } from "react";
import { skills } from "@/data/site";
import { asset } from "@/lib/asset";
import { childrenOf, flag, isStill, isTouch, nearestToMiddle, useScrollPaint } from "@/lib/motion";
import { Reveal } from "./Reveal";
import css from "./Skills.module.css";

/** Grey logos. The one you point at gets its colour; on touch, the row nearest the middle does. */
export function Skills() {
  const ref = useRef<HTMLElement>(null);
  useScrollPaint(
    useCallback(() => {
      if (!isTouch() || isStill()) return;
      const items = childrenOf(ref, "li");
      const top = nearestToMiddle(items)?.offsetTop;
      items.forEach((el) => flag(el, "data-on", el.offsetTop === top));
    }, []),
  );
  return (
    <section id="skills" ref={ref} className="wide section" aria-labelledby="skills-title">
      <Reveal><h2 id="skills-title">Skills</h2></Reveal>
      <Reveal as="ul" className={css.logos}>
        {skills.map((s) => (
          <li key={s.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset(`/skills/${s.icon}.webp`)} alt="" width={36} height={36} loading="lazy" />
            <span>{s.name}</span>
          </li>
        ))}
      </Reveal>
    </section>
  );
}
