import { asset } from "@/lib/asset";

export type Platform = "Web" | "Desktop" | "Mobile";

export type Project = {
  name: string;
  line: string;
  platforms: Platform[];
  /** Extra words after the platform, such as "team project". */
  note?: string;
  href: string;
  /**
   * Picture name in /public/projects. Each needs two files:
   * name-1280.webp and name-720.webp (same shape, 1374 by 714).
   * Use "sample" for the drawn water delivery screens.
   */
  picture: string;
};

// The project pages are plain HTML in /public/work, one folder each.
const pages = asset("/work/");

// To add a project, copy one entry and change it. The order here is the order on the page.
export const projects: Project[] = [
  {
    name: "CHARMS",
    line: "One trusted record for a homeowners association.",
    platforms: ["Web"],
    href: `${pages}charms/`,
    picture: "charms",
  },
  {
    name: "Tambong",
    line: "QR check-in for big campus events.",
    platforms: ["Web"],
    href: `${pages}tambong/`,
    picture: "tambong",
  },
  {
    name: "Water deliveries",
    line: "Sample system for a water refilling station.",
    platforms: ["Desktop", "Mobile"],
    href: "#two-apps",
    picture: "sample",
  },
  {
    name: "Sulti",
    line: "Pitch practice with feedback.",
    platforms: ["Web"],
    href: `${pages}sulti/`,
    picture: "sulti",
  },
  {
    name: "ABAY",
    line: "Turns some Filipino signs into text.",
    platforms: ["Web"],
    note: "team project",
    href: "https://abay-sl.vercel.app/",
    picture: "abay",
  },
  {
    name: "Handum",
    line: "A year of photos as one shareable recap.",
    platforms: ["Web"],
    href: `${pages}handum/`,
    picture: "handum",
  },
];
