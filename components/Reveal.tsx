"use client";

import { useEffect, useRef, type ElementType, type ReactNode } from "react";
import { isStill } from "@/lib/motion";

type Props = { as?: ElementType; id?: string; className?: string; children: ReactNode };

/** Glides its content in once, just as it reaches the screen. Without JavaScript it simply shows. */
export function Reveal({ as: Tag = "div", id, className, children }: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || isStill() || el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    el.setAttribute("data-wait", "");
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.removeAttribute("data-wait");
        watch.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    watch.observe(el);
    // Keyboard users can reach a part before it scrolls in.
    const show = () => el.removeAttribute("data-wait");
    el.addEventListener("focusin", show);
    return () => {
      watch.disconnect();
      el.removeEventListener("focusin", show);
      el.removeAttribute("data-wait");
    };
  }, []);

  return (
    <Tag ref={ref} id={id} className={className} data-reveal="">
      {children}
    </Tag>
  );
}
