import { listMedia } from "@/panel/lib/db";
import MediaLibrary from "./MediaLibrary";

export const metadata = { title: "תמונות" };

export default async function MediaPage() {
  const items = await listMedia();
  return (
    <>
      <div className="pn-head">
        <div>
          <h1>תמונות</h1>
          <p className="pn-head__sub">כל התמונות של האתר. תמונה שמעלים מוקטנת אוטומטית, כדי שהאתר יישאר מהיר.</p>
        </div>
      </div>
      <MediaLibrary items={items} />
    </>
  );
}
