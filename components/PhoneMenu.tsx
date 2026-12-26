"use client";

import { useEffect, useRef, useState } from "react";
import { followLink } from "@/lib/travel";
import css from "./PhoneMenu.module.css";

/** On a phone the links wait behind one button, so the name has the row to itself. */
export function PhoneMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // A tap elsewhere, a scroll or Escape closes it.
  useEffect(() => {
    if (!open) return;
    const gone = new AbortController();
    const { signal } = gone;
    const from = window.scrollY;
    window.addEventListener("pointerdown", (e) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }, { signal });
    window.addEventListener("scroll", () => { if (Math.abs(window.scrollY - from) > 24) setOpen(false); }, { signal, passive: true });
    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    }, { signal });
    return () => gone.abort();
  }, [open]);

  const go = (e: React.MouseEvent<HTMLAnchorElement>) => {
    setOpen(false);
    followLink(e);
  };
  return (
    <div ref={box} className={css.box} data-open={open || undefined}>
      <button ref={button} type="button" aria-expanded={open} aria-controls="phone-menu" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Menu"}
        <i aria-hidden="true" />
      </button>
      <nav id="phone-menu" aria-label="Menu">
        <a href="#work" onClick={go}>Work</a>
        <a href="#about" onClick={go}>About</a>
        <a href="#contact" onClick={go}>Contact</a>
      </nav>
    </div>
  );
}
