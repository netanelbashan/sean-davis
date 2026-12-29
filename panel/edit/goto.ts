/* להגיע למקום מדויק בעמוד אחרי טעינה. תמונות שנטענות מזיזות את העמוד, אז חוזרים ליעד כמה פעמים.
 * מי שכבר גלל לבד, לא מפריעים לו */
export function keepAt(top: () => number) {
  const ts = [60, 400, 1000].map((t) => setTimeout(() => window.scrollTo({ top: top(), behavior: "instant" }), t));
  const stop = () => ts.forEach(clearTimeout);
  window.addEventListener("wheel", stop, { once: true, passive: true });
  window.addEventListener("pointerdown", stop, { once: true });
  window.addEventListener("keydown", stop, { once: true });
  return stop;
}

export const cleanHash = () => window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);

/** #y-1200: אותו גובה, אחרי שנכנסים לעריכה או יוצאים ממנה */
export function goToY() {
  const y = window.location.hash.match(/^#y-(\d+)$/)?.[1];
  if (!y) return;
  const stop = keepAt(() => Number(y));
  const off = setTimeout(cleanHash, 1500);
  return () => {
    stop();
    clearTimeout(off);
  };
}
