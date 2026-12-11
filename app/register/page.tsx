import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight, MapPin } from "lucide-react";
import "../parthiyatra.css";

const formUrl = "https://docs.google.com/forms/d/e/1FAIpQLSdYWHMLvEYmO3Bj26hAhgWjyz1OjLYLi0oGzrgCk6BrUXC0UA/viewform";

export const metadata: Metadata = { title: "Registration | AP Youth Parthiyatra 2027" };

export default function Page() {
  return (
    <main className="py-page">
      <header className="py-top">
        <a href="/" className="py-brand"><img src="/ssssoap_logo.jpeg" alt="" /> SSSSO Andhra Pradesh</a>
        <a href="/" className="py-home-link"><ArrowLeft size={15} aria-hidden /> Back to home</a>
      </header>
      <div className="py-layout">
        <aside className="py-intro">
          <p className="py-kicker"><MapPin size={15} aria-hidden /> Prashanthi Nilayam</p>
          <h1>AP Youth<br /> Parthiyatra <em>2027</em></h1>
          <p>Register for the Andhra Pradesh youth pilgrimage to Prashanthi Nilayam.</p>
          <a className="py-button py-form-link" href={formUrl} target="_blank" rel="noreferrer">
            Open Google Form <ArrowUpRight size={16} aria-hidden />
          </a>
        </aside>
        <section className="py-card py-form-card" aria-label="Participant registration">
          <iframe src={formUrl + "?embedded=true"} title="AP Youth Parthiyatra 2027 registration form" />
        </section>
      </div>
    </main>
  );
}
