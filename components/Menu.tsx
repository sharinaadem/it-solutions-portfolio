"use client";

import { useCallback, useRef } from "react";
import { flag, useScrollPaint } from "@/lib/motion";
import css from "./Menu.module.css";

/** Plain links at the top; a small glass pill once the page scrolls. */
export function Menu() {
  const ref = useRef<HTMLElement>(null);
  useScrollPaint(
    useCallback(() => {
      if (ref.current) flag(ref.current, "data-pill", window.scrollY > 30);
    }, []),
  );
  return (
    <div className={`${css.bar} focus`}>
      <nav ref={ref} className={css.menu} aria-label="Main">
        <a className="link" href="#work">Work</a>
        <a className="link" href="#about">About</a>
        <a className="link" href="#contact">Contact</a>
      </nav>
    </div>
  );
}
