"use client";
// Phones only. Shows once the building story is behind you (it would cover the text there), and steps aside while the form is on screen.
import Link from "next/link";
import { useEffect, useState } from "react";
import { E } from "@/panel/edit/Content";
import { useContact } from "./useContact";

export default function CtaBar() {
  const [show, setShow] = useState(false), { tel } = useContact();
  useEffect(() => {
    const hero = document.getElementById("story"), form = document.getElementById("analysis");
    if (!hero || !form) return;
    let past = false, atForm = false;
    const io = new IntersectionObserver((es) => {
      for (const e of es) { if (e.target === hero) past = !e.isIntersecting && e.boundingClientRect.top < 0; else atForm = e.isIntersecting || e.boundingClientRect.top < 0; }
      setShow(past && !atForm);
    });
    io.observe(hero); io.observe(form);
    return () => io.disconnect();
  }, []);
  return <div className="bar" data-show={show || undefined} inert={!show}><Link className="btn" href="#analysis"><E k="c:cta.main" /></Link><a className="call" href={`tel:${tel}`}>Call</a></div>;
}
