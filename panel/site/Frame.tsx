/*
 * מה שעוטף עמוד שנבנה בפאנל.
 * התפריט והתחתית כבר ב-layout של האתר? משאירים ככה.
 * כל עמוד באתר מביא אותם בעצמו? שמים אותם כאן, מסביב ל-children.
 */
import { Footer, Header } from "@/components/Frame";

export default function Frame({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header simple />
      {children}
      <Footer />
    </>
  );
}

/** ה-layout של האתר כבר עוטף הכל ב-<main>? מחליפים כאן את main ב-div, כדי שלא יהיו שניים */
export function Main({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <main id="main" className={className}>
      {children}
    </main>
  );
}
