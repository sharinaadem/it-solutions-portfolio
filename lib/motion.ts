"use client";

import { useEffect, type RefObject } from "react";

export const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const isTouch = () => window.matchMedia("(hover: none)").matches;

export function flag(el: Element, name: string, on: boolean) {
  if (el.hasAttribute(name) !== on) el.toggleAttribute(name, on);
}

type Painter = (step: number) => boolean | void;

// One shared loop for everything that follows the scroll.
// It runs only while something is moving, then stops.
const painters = new Set<Painter>();
let frame = 0;
let last = 0;

function tick(now: number) {
  frame = 0;
  const gap = now - last < 200 ? Math.min(64, now - last) : 16;
  last = now;
  const step = isStill() ? 1 : 1 - Math.exp(-gap / 95);
  let moving = false;
  painters.forEach((paint) => {
    if (paint(step)) moving = true;
  });
  if (moving) askPaint();
}

export function askPaint() {
  if (!frame) frame = requestAnimationFrame(tick);
}

/** Runs `paint` on scroll and resize. Return true to keep going for another frame. */
export function useScrollPaint(paint: Painter) {
  useEffect(() => {
    painters.add(paint);
    askPaint();
    if (painters.size === 1) {
      window.addEventListener("scroll", askPaint, { passive: true });
      window.addEventListener("resize", askPaint);
    }
    return () => {
      painters.delete(paint);
      if (!painters.size) {
        window.removeEventListener("scroll", askPaint);
        window.removeEventListener("resize", askPaint);
      }
    };
  }, [paint]);
}

/**
 * Touch screens have no pointer, so the highlight follows the scroll:
 * whatever sits nearest the middle of the screen is lit.
 */
export function nearestToMiddle(items: HTMLElement[]) {
  const middle = window.innerHeight / 2;
  let best: HTMLElement | null = null;
  let distance = window.innerHeight * 0.3;
  for (const el of items) {
    const box = el.getBoundingClientRect();
    const d = Math.abs(box.top + box.height / 2 - middle);
    if (d < distance) {
      distance = d;
      best = el;
    }
  }
  return best;
}

export const childrenOf = (ref: RefObject<HTMLElement | null>, selector: string) =>
  ref.current ? Array.from(ref.current.querySelectorAll<HTMLElement>(selector)) : [];
