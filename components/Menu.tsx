"use client";

import { useCallback, useRef } from "react";
import { flag, useScrollPaint } from "@/lib/motion";
import { followLink } from "@/lib/travel";
import css from "./Menu.module.css";

/** A small glass pill that appears once the page leaves the desk, with a way back to it. */
export function Menu() {
  const ref = useRef<HTMLDivElement>(null);
  useScrollPaint(
    useCallback(() => {
      const work = document.getElementById("work");
      const box = ref.current;
      if (!work || !box) return;
      flag(box, "data-on", work.getBoundingClientRect().top < window.innerHeight * 0.4);
      flag(box, "data-end", window.scrollY + window.innerHeight > document.documentElement.scrollHeight - 60);
    }, []),
  );
  return (
    <div ref={ref} className={css.menu}>
      <nav aria-label="Main, on the page">
        <a className={`link ${css.home}`} href="#desk" onClick={followLink}>Desk</a>
        <a className="link" href="#work" onClick={followLink}>Work</a>
        <a className="link" href="#about" onClick={followLink}>About</a>
        <a className="link" href="#contact" onClick={followLink}>Contact</a>
      </nav>
      <a className={`pill ${css.back}`} href="#desk" onClick={followLink}>Back to the desk</a>
    </div>
  );
}
