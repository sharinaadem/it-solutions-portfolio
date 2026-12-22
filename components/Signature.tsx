import { LETTERS, NAME } from "@/data/signature";
import css from "./Signature.module.css";

/**
 * The name, written by a pen. Wide strokes run along each letter and are cut
 * to the letter's shape, so solid ink appears behind the pen.
 */
export function Signature() {
  return (
    <svg className={css.signature} role="img" aria-label="Sharina Adem" viewBox="47 -761 6974 854">
      <defs>
        {LETTERS.map((letter, i) => (
          <clipPath key={i} id={`letter-${i}`}><path d={letter.shape} /></clipPath>
        ))}
      </defs>
      <g transform="scale(1,-1)">
        <g className={css.pen}>
          {LETTERS.map((letter, i) => (
            <g key={i} clipPath={`url(#letter-${i})`}>
              <g transform={`translate(${letter.x},0)`}>
                {letter.strokes.map((s, j) => (
                  <path key={j} d={s.d} pathLength={1} strokeWidth={s.width} style={{ animationDelay: `${s.delay}s`, animationDuration: `${s.time}s` }} />
                ))}
              </g>
            </g>
          ))}
        </g>
        <path className={css.ink} d={NAME} />
      </g>
    </svg>
  );
}
