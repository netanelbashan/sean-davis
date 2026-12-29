"use client";
/*
 * עורך טקסט חופשי, כמו בוורדפרס: מודגש, נטוי, כותרות, רשימות, ציטוט, קישור ותמונה.
 * נשמר כ-JSON ולא כ-HTML, ומוצג באתר דרך RichText עם רשימה סגורה של מה מותר.
 */
import { useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Placeholder } from "@tiptap/extension-placeholder";
import ImagePicker from "@/panel/edit/ImagePicker";
import type { RichDoc } from "@/panel/lib/types";
import { LINK_RE } from "@/panel/lib/safe";
import "./rich.css";

export default function RichEditor({ value, onChange, placeholder = "כותבים כאן...", at }: { value: RichDoc | null; onChange: (d: RichDoc | null) => void; placeholder?: string; /** נפתח בלחיצה על הטקסט: הסמן נכנס לאותו מקום */ at?: { x: number; y: number } }) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        strike: false,
        underline: false,
        link: { openOnClick: false, autolink: true, protocols: ["https", "mailto", "tel"], HTMLAttributes: { rel: null, target: null } },
      }),
      Image,
      Placeholder.configure({ placeholder }),
    ],
    content: value ?? "",
    editorProps: { attributes: { dir: "rtl", "aria-label": "תוכן", "aria-multiline": "true", role: "textbox" } },
    onCreate: ({ editor }) => {
      if (!at) return;
      // סרגל הכלים דחף את הטקסט למטה, ולכן מודדים מראש הטקסט ולא מראש המסך
      requestAnimationFrame(() => {
        if (editor.isDestroyed) return;
        const spot = editor.view.posAtCoords({ left: at.x, top: editor.view.dom.getBoundingClientRect().top + at.y });
        editor.commands.focus(spot?.pos ?? "end", { scrollIntoView: false });
      });
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? null : (editor.getJSON() as RichDoc)),
  });

  // סרגל הכלים קורא את מצב העורך, ולכן נבנה רק אחרי שהעורך עצמו קיים
  return editor ? <Tools editor={editor} /> : <div className="pn-rich" style={{ minHeight: 230 }} />;
}

function Tools({ editor }: { editor: Editor }) {
  const [link, setLink] = useState<string | null>(null);
  const [linkErr, setLinkErr] = useState("");
  const [pick, setPick] = useState(false);
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      ul: e.isActive("bulletList"),
      ol: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
    }),
  });

  const c = () => editor.chain().focus();

  const btn = (label: string, on: boolean, run: () => void, title: string, style?: React.CSSProperties) => (
    <button type="button" aria-pressed={on} title={title} aria-label={title} onClick={run} style={style}>
      {label}
    </button>
  );

  function applyLink() {
    const href = (link ?? "").trim();
    if (!href) {
      c().extendMarkRange("link").unsetLink().run();
      setLink(null);
      return;
    }
    if (!LINK_RE.test(href)) return setLinkErr("קישור לא תקין. אפשר /about, https://... או tel:");
    c().extendMarkRange("link").setLink({ href }).run();
    setLink(null);
    setLinkErr("");
  }

  return (
    <div className="pn-rich">
      <div className="pn-toolbar" role="toolbar" aria-label="עיצוב טקסט">
        {btn("B", s.bold, () => c().toggleBold().run(), "מודגש (Ctrl+B)", { fontWeight: 700 })}
        {btn("I", s.italic, () => c().toggleItalic().run(), "נטוי (Ctrl+I)", { fontStyle: "italic" })}
        <i aria-hidden />
        {btn("כותרת", s.h2, () => c().toggleHeading({ level: 2 }).run(), "כותרת")}
        {btn("כותרת משנה", s.h3, () => c().toggleHeading({ level: 3 }).run(), "כותרת משנה")}
        <i aria-hidden />
        {btn("• רשימה", s.ul, () => c().toggleBulletList().run(), "רשימה")}
        {btn("1. רשימה", s.ol, () => c().toggleOrderedList().run(), "רשימה ממוספרת")}
        {btn("ציטוט", s.quote, () => c().toggleBlockquote().run(), "ציטוט")}
        <i aria-hidden />
        {btn("קישור", s.link, () => setLink(editor.getAttributes("link").href ?? ""), "קישור")}
        {btn("תמונה", false, () => setPick(true), "תמונה")}
      </div>
      {link !== null && (
        <div style={{ display: "flex", gap: 6, padding: 8, borderBottom: "1px solid var(--pn-line)", flexWrap: "wrap" }}>
          <input
            className="pn-input pn-input--ltr"
            style={{ flex: 1, minWidth: 200 }}
            autoFocus
            placeholder="https://... או /about"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              }
              if (e.key === "Escape") setLink(null);
            }}
            aria-label="כתובת הקישור"
          />
          <button type="button" className="pn-btn pn-btn--small" onClick={applyLink}>
            {link ? "לשמור קישור" : "להסיר קישור"}
          </button>
          <button type="button" className="pn-btn pn-btn--small pn-btn--quiet" onClick={() => setLink(null)}>
            ביטול
          </button>
          {linkErr && <p className="pn-error" style={{ flexBasis: "100%", margin: 0 }}>{linkErr}</p>}
        </div>
      )}
      <EditorContent editor={editor} />
      {pick && (
        <ImagePicker
          title="תמונה בתוך הטקסט"
          onClose={() => setPick(false)}
          onPick={(url) => {
            setPick(false);
            c().setImage({ src: url, alt: "" }).run();
          }}
        />
      )}
    </div>
  );
}
