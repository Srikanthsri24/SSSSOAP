import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight, LockKeyhole } from "lucide-react";
import "../parthiyatra.css";

const dashboardUrl = "https://docs.google.com/spreadsheets/d/1kk6G6fm6-mIaYcBczKWeCpfN6dohrm9gyIsyKpVPEHY/edit#gid=20270127";

export const metadata: Metadata = {
  title: "Coordinator Portal | AP Youth Parthiyatra 2027",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <main className="py-page">
      <header className="py-top">
        <a href="/" className="py-brand"><img src="/ssssoap_logo.jpeg" alt="" /> SSSSO Andhra Pradesh</a>
        <a href="/" className="py-home-link"><ArrowLeft size={15} aria-hidden /> Back to home</a>
      </header>
      <div className="py-login">
        <section className="py-card">
          <p className="py-kicker"><LockKeyhole size={14} aria-hidden /> AP Youth Parthiyatra 2027</p>
          <h1>Coordinator dashboard</h1>
          <p>Open registration totals, district counts, and recent submissions in Google Sheets. Sign in with your approved Google account.</p>
          <a className="py-button py-form-link" href={dashboardUrl}>
            Open private dashboard <ArrowUpRight size={16} aria-hidden />
          </a>
        </section>
      </div>
    </main>
  );
}
