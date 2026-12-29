/*
 * עוטף את האתר, פעם אחת, ב-layout של האתר:   <body> <PanelProvider> ... </PanelProvider> </body>
 * נותן ל-<E> ול-<EImg> את הטקסטים מהמסד. מנהל מחובר מקבל גם עיפרון, מצב עריכה, או תצוגה של גרסה ישנה.
 * גולש רגיל לא מוריד שום קוד של הפאנל.
 */
import { ContentProvider } from "@/panel/edit/Content";
import EditLoader from "@/panel/edit/EditLoader";
import * as db from "@/panel/lib/db";
import { siteContent, siteMenu, viewer } from "@/panel/lib/site";
import { advancedFor } from "@/panel/lib/mode";
import { SHOT_SCRIPT } from "@/panel/lib/zones";
import Visit from "@/panel/Visit";
import { designCss } from "@/panel/lib/design";

export default async function PanelProvider({ children }: { children: React.ReactNode }) {
  const [content, v, menu] = await Promise.all([siteContent(), viewer(), siteMenu()]);
  const advanced = !!v.user && (await advancedFor(v.user.id));
  const preview = v.previewId ? await db.getVersion(v.previewId) : undefined;
  return (
    <ContentProvider content={content} editing={v.editing} menu={menu}>
      <style dangerouslySetInnerHTML={{ __html: designCss(content) }} />
      {v.user && <script dangerouslySetInnerHTML={{ __html: SHOT_SCRIPT }} />}
      {children}
      {!v.user && <Visit />}
      {v.user && (
        <EditLoader
          advanced={advanced}
          mode={preview ? "preview" : v.editing ? "edit" : "pen"}
          preview={preview ? { id: preview.id, label: preview.label, created_at: preview.created_at, user_name: preview.user_name } : undefined}
        />
      )}
    </ContentProvider>
  );
}
