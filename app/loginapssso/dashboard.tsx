"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BedDouble, Download, Landmark, LogOut, MapPin, RefreshCw, Search, Users } from "lucide-react";
import { fields } from "../../lib/parthiyatra/schema.mjs";
import { hasSession, requestApi } from "../../lib/parthiyatra/client";

type Row = Record<keyof typeof fields, string>;
const keys = Object.keys(fields) as (keyof Row)[];
const countBy = (rows: Row[], key: keyof Row) => Object.entries(
  rows.reduce<Record<string, number>>((counts, row) => {
    counts[row[key]] = (counts[row[key]] ?? 0) + 1;
    return counts;
  }, Object.create(null)),
).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

function csv(rows: Row[]) {
  const cell = (value: string) => '"' + (/^[\s\uFEFF]*[=+\-@]/.test(value) ? "'" : "") + value.replaceAll('"', '""') + '"';
  const content = [Object.values(fields), ...rows.map((row) => keys.map((key) => row[key]))]
    .map((row) => row.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "parthiyatra-registrations.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Dashboard() {
  const [rows, setRows] = useState<Row[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [district, setDistrict] = useState("");
  const [housing, setHousing] = useState("");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<Row | null>(null);

  async function refresh() {
    const response = await requestApi("/dashboard");
    if (response.status === 401) {
      setEmail(""); setRows([]); setDetail(null);
      return;
    }
    const data = await response.json() as { email: string; records: Row[]; error?: string };
    if (!response.ok) throw new Error(data.error);
    setRows(data.records);
    setEmail(data.email);
  }

  useEffect(() => {
    if (!hasSession()) { setLoading(false); return; }
    refresh().catch(() => setError("The registration service is currently unavailable.")).finally(() => setLoading(false));
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Please try again."); }
    finally { setBusy(false); }
  }
  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    return run(async () => {
      const response = await requestApi("/login", data);
      if (!response.ok) throw new Error((await response.json() as { error?: string }).error ?? "Sign-in failed.");
      await refresh();
    });
  }

  const districts = countBy(rows, "district");
  const stays = rows.filter((row) => row.accommodation === "Yes");
  const filtered = rows.filter((row) =>
    (!district || row.district === district) && (!housing || row.accommodation === housing) &&
    [row.fullName, row.id, row.samithi, row.district].join(" ").toLowerCase().includes(search.trim().toLowerCase()),
  ).toReversed();
  const stats = [
    { name: "Registrations", value: rows.length, Icon: Users },
    { name: "Districts represented", value: districts.length, Icon: MapPin },
    { name: "Accommodation requests", value: stays.length, Icon: BedDouble },
    { name: "First-time visitors", value: rows.filter((row) => row.visited === "This is my first visit").length, Icon: Landmark },
  ];

  return <main className="py-page">
    <header className="py-top"><a className="py-brand" href="/"><img src="/ssssoap_logo.jpeg" alt="" /> Sri Sathya Sai Seva Organisations · Andhra Pradesh</a>
      {email && <button className="py-button py-quiet" disabled={busy} onClick={() => run(async () => {
        const response = await requestApi("/logout", {});
        if (!response.ok) throw new Error("Sign-out failed. Please retry.");
        setEmail(""); setRows([]); setDetail(null);
      })}><LogOut size={15} /> Sign out</button>}</header>
    {loading ? <p className="py-status" role="status">Checking your session…</p> : !email ?
      <div className="py-login"><section className="py-card">
        <p className="py-kicker">AP Youth Parthi Yatra 2027</p><h1>Coordinator sign-in</h1>
        <form onSubmit={signIn} className="py-login-fields">
          <label>Official email<input type="email" name="email" autoComplete="username" required /></label>
          <label>Coordinator access key<input type="password" name="password" autoComplete="current-password" required /></label>
          {error && <p className="py-error" role="alert">{error}</p>}
          <button className="py-button" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      </section></div> :
      <div className="py-dashboard">
        <div className="py-dashboard-head"><div><p className="py-kicker">AP Youth Parthi Yatra 2027</p><h1>Registration overview</h1><p>{email}</p></div>
          <button className="py-button py-quiet" disabled={busy} onClick={() => run(refresh)}><RefreshCw size={16} /> Refresh</button></div>
        {error && <p className="py-error" role="alert">{error}</p>}
        <div className="py-stats">{stats.map(({ name, value, Icon }) => <article key={name}><Icon size={20} /><strong>{value}</strong><span>{name}</span></article>)}</div>
        <div className="py-charts">
          <section className="py-card"><h2>Registrations by district</h2>
            {districts.length ? <ul className="py-bars">{districts.map(([name, n]) => <li key={name}><div><span>{name}</span><strong>{n}</strong></div><progress value={n} max={districts[0][1]} aria-label={`${name}: ${n}`} /></li>)}</ul> : <p>No district registrations yet.</p>}
          </section>
          <section className="py-card"><h2>Accommodation</h2>
            <p>{stays.length} requesting accommodation · {rows.length - stays.length} arranging their own stay</p>
            <ul className="py-bars">{countBy(stays, "accommodationType").map(([name, n]) => <li key={name}><div><span>{name}</span><strong>{n}</strong></div><progress value={n} max={stays.length} aria-label={`${name}: ${n}`} /></li>)}</ul>
          </section>
        </div>
        <section className="py-card py-table-card"><div className="py-dashboard-head"><div><h2>Participants</h2><p>{filtered.length} matching registrations</p></div>
          <button className="py-button py-quiet" onClick={() => csv(filtered)} disabled={!filtered.length}><Download size={16} /> Export CSV</button></div>
          <div className="py-filters">
            <label><Search size={15} /> Search<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, district or ID" /></label>
            <label>District<select value={district} onChange={(event) => setDistrict(event.target.value)}><option value="">All districts</option>{districts.map(([name]) => <option key={name}>{name}</option>)}</select></label>
            <label>Accommodation<select value={housing} onChange={(event) => setHousing(event.target.value)}><option value="">All participants</option><option value="Yes">Required</option><option value="No">Not required</option></select></label>
          </div>
          <div className="py-table-scroll"><table><thead><tr><th>Participant</th><th>District</th><th>Samithi / Mandali</th><th>Accommodation</th><th>Arrival</th></tr></thead>
            <tbody>{filtered.map((row) => <tr key={row.id}><td><button className="py-table-link" onClick={() => setDetail(row)}>{row.fullName}</button></td><td>{row.district}</td><td>{row.samithi}</td><td>{row.accommodation}</td><td>{row.arrivalDate}</td></tr>)}</tbody>
          </table></div>
          {!filtered.length && <p className="py-status">No registrations match these filters.</p>}
        </section>
        {detail && <dialog className="py-detail" ref={(node) => { if (node && !node.open) node.showModal(); }} onClose={() => setDetail(null)}>
          <div className="py-dashboard-head"><h2>{detail.fullName}</h2><form method="dialog"><button className="py-button py-quiet">Close</button></form></div>
          <dl className="py-review">{keys.map((key) => <div key={key}><dt>{fields[key]}</dt><dd>{detail[key] || "—"}</dd></div>)}</dl>
        </dialog>}
      </div>}
  </main>;
}
