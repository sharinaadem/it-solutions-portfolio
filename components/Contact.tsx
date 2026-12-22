import { site } from "@/data/site";
import { asset } from "@/lib/asset";
import { MailLink } from "./MailLink";
import { Reveal } from "./Reveal";
import css from "./Contact.module.css";

export function Contact() {
  return (
    <div className="column">
      <Reveal as="section" id="contact" className={css.contact}>
        <h2>Contact</h2>
        <MailLink email={site.email} />
        <div className={css.links}>
          {site.links.map((l) => <a key={l.label} className="link" href={l.href}>{l.label}</a>)}
          {site.cv && <a className="link" href={asset(site.cv)} download>Download CV</a>}
        </div>
      </Reveal>
    </div>
  );
}
