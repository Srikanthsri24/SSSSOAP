"use client";

import { useState, useRef, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, MapPin } from "lucide-react";
import { choices, districts, fields as registrationFields } from "../../lib/parthiyatra/schema.mjs";
import { requestApi } from "../../lib/parthiyatra/client";

const steps = ["Participant details", "Organisation affiliation", "Travel and stay", "Review and submit"];
const fields = { ...registrationFields, otherSkill: "Your skill" };
type Field = keyof typeof fields;
const fieldSteps: Field[][] = [
  ["fullName", "gender", "age", "mobile", "email", "saiConnectId"],
  ["district", "samithi", "role", "skill", "otherSkill"],
  ["arrivalDate", "arrivalTime", "departureDate", "departureTime", "accommodation", "accommodationType", "visited"],
];
const districtOptions: Record<string, string[]> = districts;

export default function Registration() {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Partial<Record<Field, string>>>({});
  const [message, setMessage] = useState("");
  const [contactErrors, setContactErrors] = useState<Partial<Record<"email" | "mobile", string>>>({});
  const [confirmationEmail, setConfirmationEmail] = useState<string>();
  const [registration, setRegistration] = useState("");
  const [busy, setBusy] = useState(false);
  const submission = useRef("");
  const title = useRef<HTMLHeadingElement>(null);

  function go(next: number) {
    setStep(next);
    setMessage("");
    title.current?.focus();
  }

  function update(key: Field, value: string) {
    setValues((old) => ({ ...old, [key]: value,
      ...(key === "skill" && value !== "Others" ? { otherSkill: "" } : {}),
      ...(key === "district" ? { samithi: "" } : {}),
      ...(key === "accommodation" ? { accommodationType: value === "No" ? "None" : "" } : {}),
    }));
  }

  function input(key: Field, options: React.InputHTMLAttributes<HTMLInputElement> = {}) {
    const nativeDate = options.type === "date";
    const contact = key === "email" || key === "mobile" ? key : null;
    const error = contact ? contactErrors[contact] : undefined;
    return <label key={key}>{fields[key]}{options.required !== false && " *"}
      <input {...options} name={key} required={options.required !== false} value={nativeDate ? undefined : values[key] ?? ""} defaultValue={nativeDate ? values[key] : undefined}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `registration-${key}-error` : undefined}
        onInvalid={contact ? (event) => {
          const message = event.currentTarget.validity.valueMissing
            ? (contact === "email" ? "Enter your email address." : "Enter your mobile number.")
            : (contact === "email" ? "Enter a valid email address, such as name@example.com." : "Enter exactly 10 digits without spaces or a country code.");
          setContactErrors((old) => ({ ...old, [contact]: message }));
        } : undefined}
        onChange={nativeDate ? undefined : (event) => {
          update(key, event.target.value);
          if (contact) setContactErrors((old) => ({ ...old, [contact]: undefined }));
        }} />
      {error && <small className="py-field-error" id={`registration-${key}-error`} role="alert">{error}</small>}
    </label>;
  }

  function select(key: Field, options: string[], disabled = false) {
    return <label key={key}>{fields[key]} *
      <select name={key} required disabled={disabled} value={values[key] ?? ""} onChange={(event) => update(key, event.target.value)}>
        <option value="">Choose an option</option>
        {options.map((value) => <option key={value}>{value}</option>)}
      </select>
    </label>;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1 && values.skill === "Others" && !values.otherSkill?.trim()) {
      setMessage("Enter your skill to continue.");
      return;
    }
    if (step === 2) {
      const travel = new FormData(event.currentTarget);
      const arrivalDate = String(travel.get("arrivalDate") ?? "");
      const departureDate = String(travel.get("departureDate") ?? "");
      const arrivalTime = String(travel.get("arrivalTime") ?? "");
      const departureTime = String(travel.get("departureTime") ?? "");
      if (departureDate + departureTime < arrivalDate + arrivalTime) {
        setMessage("Departure must be on or after arrival.");
        return;
      }
      setValues((old) => ({ ...old, arrivalDate, departureDate }));
    }
    if (step < 3) return go(step + 1);
    setBusy(true);
    setMessage("");
    submission.current ||= crypto.randomUUID();
    try {
      const response = await requestApi("/register", { saiConnectId: "", accommodationType: "None", ...values, id: submission.current });
      const result = await response.json() as { id: string; error?: string; confirmationEmail?: string; fields?: Record<string, string[]> };
      if (!response.ok) {
        const invalid = Object.keys(result.fields ?? {})[0] as Field | undefined;
        const invalidStep = invalid ? fieldSteps.findIndex((group) => group.includes(invalid)) : -1;
        if (invalidStep >= 0) go(invalidStep);
        setMessage(invalid ? `Please check ${fields[invalid].toLowerCase()}.` : result.error ?? "Registration failed. Please retry.");
        return;
      }
      setConfirmationEmail(result.confirmationEmail);
      setRegistration(result.id);
      title.current?.focus();
    } catch {
      setMessage("We could not reach the registration service. Please try again.");
    } finally { setBusy(false); }
  }

  return <main className="py-page">
    <header className="py-top"><a href="/" className="py-brand"><img src="/ssssoap_logo.jpeg" alt="" /> Sri Sathya Sai Seva Organisations · Andhra Pradesh</a><a href="/" className="py-home-link"><ArrowLeft size={15} /> Back to home</a></header>
    <div className="py-layout">
      <aside className="py-intro">
        <div className="py-kicker"><MapPin size={15} /> Prashanthi Nilayam</div>
        <h1>AP Youth<br /> Parthi Yatra <em>2027</em></h1>
        <p>Register for the Andhra Pradesh youth pilgrimage to Prashanthi Nilayam.</p>
        <ol>{steps.map((label, index) => <li key={label} aria-current={step === index ? "step" : undefined}><span>{index < step ? <Check size={15} /> : index + 1}</span>{label}</li>)}</ol>
      </aside>
      <section className="py-card">
        <p className="py-kicker">{registration ? "Registration complete" : `Step ${step + 1} of ${steps.length}`}</p>
        <h2 ref={title} tabIndex={-1}>{registration ? "Sai Ram! You’re registered." : steps[step]}</h2>
        {registration ? <div className="py-success" role="status"><Check size={22} /><div><p>Keep this registration ID for your records.</p><strong>{registration}</strong>{confirmationEmail === "sent" && <p>A confirmation email was sent to {values.email}.</p>}{confirmationEmail === "unavailable" && <p>Email confirmation is unavailable. Your registration is saved.</p>}<a className="py-return-link" href="/">Return to home <ArrowRight size={15} /></a></div></div> :
        <form onSubmit={submit}>
          <div className="py-fields">
            {step === 0 && <>
              {input("fullName", { autoComplete: "name", placeholder: "Enter your full name", minLength: 2, maxLength: 120 })}
              {select("gender", choices.gender)}{input("age", { inputMode: "numeric", pattern: "[1-9][0-9]", maxLength: 2 })}
              {input("mobile", { type: "tel", autoComplete: "tel-national", pattern: "[0-9]{10}", inputMode: "numeric", placeholder: "10-digit mobile number" })}
              {input("email", { type: "email", autoComplete: "email", placeholder: "name@example.com", pattern: "[^@\\s]+@[^@\\s]+\\.[^@\\s]+", maxLength: 254 })}
              {input("saiConnectId", { required: false, maxLength: 80 })}
            </>}
            {step === 1 && <>
              {select("district", Object.keys(districtOptions))}
              {select("samithi", districtOptions[values.district ?? ""] ?? [], !values.district)}
              {select("role", choices.role)}{select("skill", choices.skill)}
              {values.skill === "Others" && input("otherSkill", { maxLength: 120, placeholder: "Enter your skill" })}
            </>}
            {step === 2 && <>
              {input("arrivalDate", { type: "date" })}{input("arrivalTime", { placeholder: "HH:MM", pattern: "([01][0-9]|2[0-3]):[0-5][0-9]", maxLength: 5 })}
              {input("departureDate", { type: "date" })}{input("departureTime", { placeholder: "HH:MM", pattern: "([01][0-9]|2[0-3]):[0-5][0-9]", maxLength: 5 })}
              {select("accommodation", choices.accommodation)}
              {values.accommodation === "Yes" && select("accommodationType", choices.accommodationType.filter((type) => type !== "None"))}
              {values.accommodation === "No" && <label>{fields.accommodationType}<input value="None" readOnly /></label>}
              {select("visited", choices.visited)}
            </>}
          </div>
          {step === 3 && <dl className="py-review">{fieldSteps.flat().filter((key) => values[key]).map((key) => <div key={key}><dt>{fields[key]}</dt><dd>{values[key]}</dd></div>)}</dl>}
          {message && <p className="py-error" role="alert">{message}</p>}
          <div className="py-actions">
            {step > 0 && <button type="button" className="py-button py-quiet" onClick={() => go(step - 1)} disabled={busy}><ArrowLeft size={16} /> Back</button>}
            <button className="py-button" disabled={busy}>{busy ? "Saving…" : step === 3 ? "Submit registration" : "Continue"} <ArrowRight size={16} /></button>
          </div>
        </form>}
      </section>
    </div>
  </main>;
}
