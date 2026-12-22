import { site } from "@/data/site";
import { asset } from "@/lib/asset";
import { Signature } from "./Signature";
import css from "./Intro.module.css";

export function Intro() {
  return (
    <header id="top" className={`column ${css.intro}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={`${css.photo} focus`} src={asset("/sharina-adem.webp")} alt="Sharina Adem" width={120} height={120} fetchPriority="high" />
      <h1 className={css.name}><Signature /></h1>
      <p className={`${css.tagline} focus`}>{site.tagline}</p>
    </header>
  );
}
