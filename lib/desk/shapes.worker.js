import { shapes } from "./shapes.js";

self.onmessage = ({ data }) => {
  const all = shapes(new Uint8Array(data)),
    hand = new Set();
  // Hand the arrays over instead of copying them
  for (const group of Object.values(all)) for (const a of Object.values(group)) if (a?.buffer) hand.add(a.buffer);
  self.postMessage(all, [...hand]);
};
