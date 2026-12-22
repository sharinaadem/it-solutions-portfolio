"use client";

import { useEffect, useRef } from "react";
import css from "./Contact.module.css";

/** The underline draws itself when it comes into view, and again on hover. */
export function MailLink({ email }: { email: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.setAttribute("data-seen", "");
        watch.disconnect();
      },
      { threshold: 1 },
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return <a ref={ref} className={css.mail} href={`mailto:${email}`}>{email}</a>;
}
