import Link from "next/link";

export default function NotFound() {
  return (
    <div className="pn-card pn-empty">
      <b>המסך הזה לא קיים</b>
      <p>אולי מה שחיפשתם נמחק. אפשר להחזיר אותו מההיסטוריה.</p>
      <p>
        <Link href="/admin/history" className="pn-btn pn-btn--ghost">
          להיסטוריה
        </Link>
      </p>
    </div>
  );
}
