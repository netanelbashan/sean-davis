// An outline with exactly one solid piece: the part we found.
const paths = {
  building: <><path d="M8 8l32 10v23H8zM8 30h32M8 20h32" /><path className="f" d="M20 30h8v11h-8z" /></>,
  document: <><path d="M10 5h20l8 8v30H10z" /><path d="M16 17h14M16 24h16" /><path className="f" d="M24 31h9v7h-9z" /></>,
  pin: <><path d="M24 43S9 29 9 19a15 15 0 0130 0c0 10-15 24-15 24z" /><circle className="f" cx="24" cy="19" r="5" /></>,
  pencil: <><path d="M34 24v19H8V7h17" /><path className="f" d="M36 5l6 6-18 18-8 2 2-8z" /></>,
  check: <><path d="M8 6h32v36H8z" /><path className="f" d="M14 24l4-4 5 5 9-10 4 4-13 14z" /></>,
};
export type IconName = keyof typeof paths;
export const Icon = ({ name }: { name: IconName }) => <svg className="ic" viewBox="0 0 48 48" aria-hidden="true">{paths[name]}</svg>;
export const Arrow = () => <i aria-hidden="true"><svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 9h13M10 4l5 5-5 5" /></svg></i>;
