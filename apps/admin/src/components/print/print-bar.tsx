"use client";

import { Printer } from "lucide-react";

/** Above the document on screen, hidden on paper: back to the order, and print (or save as PDF). */
export function PrintBar({ back, backLabel, printLabel }: { back: string; backLabel: string; printLabel: string }) {
  return (
    <div className="lw-print-bar">
      <a href={back}>← {backLabel}</a>
      <button type="button" onClick={() => window.print()}><Printer size={16} aria-hidden /> {printLabel}</button>
    </div>
  );
}
