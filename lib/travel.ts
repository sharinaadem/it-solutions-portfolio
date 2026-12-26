import { isStill } from "./motion";

let frame = 0;
const stop = () => cancelAnimationFrame(frame);

/** Scrolls to a height in a set time, so the flight into the monitor takes as long on every screen. */
export function travel(top: number, ms: number) {
  stop();
  if (isStill()) {
    window.scrollTo({ top, behavior: "instant" });
    return;
  }
  // The visitor's own scroll always wins.
  window.addEventListener("wheel", stop, { passive: true, once: true });
  window.addEventListener("touchstart", stop, { passive: true, once: true });
  const from = window.scrollY;
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - start) / ms));
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    window.scrollTo({ top: from + (top - from) * eased, behavior: "instant" });
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

/** Travels to a section by its id. "desk" is the top of the page. */
export function travelTo(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const fromDesk = window.scrollY < window.innerHeight;
  const top = id === "desk" ? 0 : el.getBoundingClientRect().top + window.scrollY;
  travel(top, fromDesk ? 2100 : id === "desk" ? 1700 : 1100);
}

/** For links such as href="#work". Without JavaScript they still jump there. */
export function followLink(event: React.MouseEvent<HTMLAnchorElement>) {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  travelTo(event.currentTarget.hash.slice(1));
}

/** The monitor asks Selected work to bring a project to the middle. */
export const OPEN_PROJECT = "open-project";
export const openProject = (picture: string) =>
  window.dispatchEvent(new CustomEvent<string>(OPEN_PROJECT, { detail: picture }));
