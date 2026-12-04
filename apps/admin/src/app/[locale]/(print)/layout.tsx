import "./print.css";

/** Documents to print (receipt, packing slip): no navigation, A4 on paper, scrollable on screen. */
export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <div className="lw-print-page">{children}</div>;
}
