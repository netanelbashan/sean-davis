/*
 * הסמל של Madison SPECS, מתוך design-system/assets/mark.svg. סמל אחד, ולכן id לא משנה אותו.
 * הצבע שלו על כל רקע: brand.css.
 */
import "./brand.css";

const MARK = "M1.84 18.19L1.85 18.17L1.85 4.46L1.85 4.12L8.10 7.17L8.10 20.35L0.13 20.35L1.84 18.19ZM9.95 18.19L9.96 18.17L9.96 8.07L16.22 11.13L16.22 20.35L8.24 20.35L9.95 18.19ZM-0.00 29.90L17.94 29.90L16.23 32.04L16.22 32.05L16.22 35.75L1.85 35.75L1.85 32.06L-0.00 32.06L-0.00 37.60L18.08 37.60L18.08 28.04L0.13 28.04L1.84 25.88L1.85 25.87L1.85 22.21L16.22 22.21L16.22 25.96L18.08 25.96L18.08 20.35L16.36 20.35L18.08 18.17L18.08 9.97L1.85 2.05L1.85 -0.01L-0.01 -0.01L-0.00 29.90Z";

export function Sign({ id, className = "" }: { id?: string; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={`mark ${className}`} data-sign={id}>
      <path transform="translate(25.9 0) scale(2.66)" fillRule="evenodd" d={MARK} className="mark__p" />
    </svg>
  );
}

/** הסמל עם השם, בשורה */
export function Lockup({ id }: { id?: string }) {
  return (
    <span className="ds-lock" dir="ltr">
      <Sign id={id} />
      <b>Sean Davis</b>
    </span>
  );
}

/** קווי הבנייה של הסמל, על רשת של 100 */
export const GRID: { lines: number[][]; marks: { x: number; y: number; t: string }[]; note: string } = {
  lines: [
    [25.9, -4, 25.9, 104],
    [74, -4, 74, 104],
    [22, 0, 78, 0],
    [22, 54, 78, 54],
    [22, 100, 78, 100],
    [25.9, 3.5, 82, 30.6],
  ],
  marks: [],
  note: "שני חצאים של בניין אחד. הגג המשופע חוזר בכל האתר: בבניין, בציורים ובמסגרת התמונה.",
};
