/* מקטין תמונה בדפדפן לפני ההעלאה: עד 2000 פיקסלים בצד הארוך, webp. תמונה מטלפון יורדת מ-5MB לכמה מאות KB */
const LIMIT = 1.35 * 1024 * 1024; // תמונה גדולה מזה לא נכנסת למסד (panel/lib/db.ts)

export async function shrink(file: File, max = 2000): Promise<{ file: File; width: number; height: number }> {
  const bmp = await createImageBitmap(file);
  const draw = (long: number) => {
    const scale = Math.min(1, long / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return c;
  };
  const save = (c: HTMLCanvasElement, type: string, quality?: number) => new Promise<Blob | null>((r) => c.toBlob(r, type, quality));

  let canvas = draw(max);
  // ספארי לא שומר webp ומחזיר png. צילום יוצא כ-jpg, ותמונה שקופה נשארת png
  let blob = await save(canvas, "image/webp", 0.82);
  const type = blob?.type === "image/webp" ? "image/webp" : "image/jpeg";
  if (type === "image/jpeg" && (file.type !== "image/png" || !blob || blob.size > LIMIT)) blob = await save(canvas, type, 0.82);
  // עדיין כבדה? יורדים באיכות ואז בגודל
  for (const [long, q] of [[max, 0.65], [1600, 0.65], [1200, 0.6]] as const) {
    if (!blob || blob.size <= LIMIT) break;
    canvas = draw(long);
    blob = await save(canvas, type, q);
  }
  bmp.close();
  if (!blob) return { file, width: canvas.width, height: canvas.height };
  const ext = blob.type.split("/")[1].replace("jpeg", "jpg");
  return { file: new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.${ext}`, { type: blob.type }), width: canvas.width, height: canvas.height };
}
