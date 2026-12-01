import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import "./editorial.css";
import "./activity.css";
import "./glass.css";
export const metadata: Metadata = {
  title: "SampPick — Pilah, Jemput, Berdampak",
  description:
    "Kelola penjemputan sampah, simpan progres, dan bangun kebiasaan baik bersama SampPick.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
