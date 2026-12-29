import Mark from "@/panel/ui/Mark";
import { siteContent } from "@/panel/lib/site";
import { panelColor } from "@/panel/lib/design";

/* הכרטיס של מסכי הכניסה, שכחתי סיסמה וסיסמה חדשה */
export default async function AuthCard({ title, lead, children }: { title: string; lead: React.ReactNode; children?: React.ReactNode }) {
  const content = await siteContent();
  const name = content["brand.name"];
  return (
    <main id="main" className="pn-login" style={{ "--pn-brand": panelColor(content) } as React.CSSProperties}>
      <div className="pn-login__card">
        <Mark name={name} className="pn-logo--login" />
        <span className="pn-login__brand">{name}</span>
        <h1>{title}</h1>
        <p>{lead}</p>
        {children}
      </div>
    </main>
  );
}
