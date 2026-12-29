"use client";
/* רק הטקסטים שלא רואים על העמוד עצמו. כל השאר בעריכה בלייב */
import { useState } from "react";
import Link from "next/link";
import { saveTexts } from "@/panel/actions";
import { SaveState, useAutoSave } from "@/panel/ui/shell";

type F = { name: string; label: string; group: string; kind: string; max: number; value: string };

export default function TextsForm({ page, info, fields }: { page: string; info: { name: string }; fields: F[] }) {
  const [v, setV] = useState(() => Object.fromEntries(fields.map((f) => [f.name, f.value])));
  const status = useAutoSave(v, (x) => saveTexts(page, x));

  const groups = [...new Set(fields.map((f) => f.group))];

  return (
    <>
      <Link href="/admin/pages" className="pn-back">
        <span className="pn-dir">→</span> עמודים
      </Link>
      <div className="pn-head">
        <div>
          <h1>{info.name}</h1>
          <p className="pn-head__sub">מה שלא רואים על העמוד. כל השאר משנים ישר באתר.</p>
        </div>
        <div className="pn-head__do">
          <SaveState status={status} />
        </div>
      </div>
      {!!fields.length && (
        <section className="pn-card">
          {groups.map((g) => (
            <div key={g} className="pn-form" role="group" aria-label={g}>
              <h2 className="pn-form__t">{g}</h2>
              {fields
                .filter((f) => f.group === g)
                .map((f) => {
                  const p = {
                    id: `t-${f.name}`,
                    className: "pn-input",
                    maxLength: f.max,
                    value: v[f.name],
                    onChange: (e: { target: { value: string } }) => setV({ ...v, [f.name]: e.target.value }),
                  };
                  return (
                    <div key={f.name} className={`pn-field${f.kind === "multi" ? " is-wide" : ""}`}>
                      <label className="pn-label" htmlFor={p.id}>
                        {f.label}
                      </label>
                      {f.kind === "multi" ? <textarea rows={2} {...p} /> : <input {...p} />}
                    </div>
                  );
                })}
            </div>
          ))}
        </section>
      )}
    </>
  );
}
