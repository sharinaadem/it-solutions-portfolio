"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Reveal } from "./Reveal";
import css from "./TwoApps.module.css";

const order = [
  ["Customer", "Aling Nena’s Store"],
  ["Gallons", "6"],
  ["Total", "₱180.00"],
  ["Address", "Purok 3"],
  ["Deliver on", "Today, 2 PM"],
  ["Rider", "Not assigned"],
];
const form = [
  ["Name", "Aling Nena’s Store"],
  ["Gallons", "6"],
  ["Deliver on", "Today, 2 PM"],
];

/** One window that turns from the desktop app into the phone app. */
export function TwoApps() {
  const [version, setVersion] = useState<"desktop" | "mobile">("desktop");
  const stage = useRef<HTMLDivElement>(null);
  const desk = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDivElement>(null);
  const isDesktop = version === "desktop";

  // The window takes the real size of whichever screen is showing.
  useLayoutEffect(() => {
    const s = stage.current;
    const d = desk.current;
    const p = phone.current;
    if (!s || !d || !p) return;
    const measure = () => {
      s.style.setProperty("--desk-h", `${d.offsetHeight}px`);
      s.style.setProperty("--phone-h", `${p.offsetHeight}px`);
      s.style.setProperty("--tallest", `${Math.max(d.offsetHeight, p.offsetHeight)}px`);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(d);
    watch.observe(p);
    return () => watch.disconnect();
  }, []);

  return (
    <div className="column">
      <Reveal as="section" id="two-apps" className="section">
        <h2>One system, two apps</h2>
        <p className={css.lead}>Staff work on desktop, customers order by phone. Both share one database.</p>
        <div role="group" aria-label="Choose a version" className={css.switch} data-on={version}>
          <button type="button" aria-pressed={isDesktop} onClick={() => setVersion("desktop")}>Desktop</button>
          <button type="button" aria-pressed={!isDesktop} onClick={() => setVersion("mobile")}>Mobile</button>
        </div>
        <div ref={stage} className={css.stage}>
          <div className={css.window} data-on={version}>
            <div ref={desk} className={css.desk} data-show={isDesktop || undefined} inert={!isDesktop}>
              <p className={css.heading}>Delivery orders</p>
              <div className={css.fields}>{order.map(([label, value]) => <Field key={label} label={label} value={value} />)}</div>
              <div className={css.actions}><span data-dark>Assign rider</span><span>Mark delivered</span></div>
            </div>
            <div ref={phone} className={css.phone} data-show={!isDesktop || undefined} inert={isDesktop}>
              <p className={css.heading}>Order water</p>
              {form.map(([label, value]) => <Field key={label} label={label} value={value} />)}
              <div className={css.send}>Send order</div>
            </div>
          </div>
        </div>
        <p className={css.caption}>Sample screens made for this site.</p>
        <dl className={css.stack}>
          <div><dt>Desktop</dt><dd>C# WinForms, MySQL</dd></div>
          <div><dt>Mobile</dt><dd>Kotlin, ASP.NET Core API, MySQL</dd></div>
        </dl>
      </Reveal>
    </div>
  );
}

const Field = ({ label, value }: { label: string; value: string }) => (
  <div className={css.field}><span>{label}</span><span>{value}</span></div>
);
