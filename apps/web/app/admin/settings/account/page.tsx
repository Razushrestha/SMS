"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { PageChrome, StudentPanelHead } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Currency = { code: string; name: string; symbol: string };
type Account = {
  user: { name: string; email: string; role: string };
  institute: { name: string; logoUrl: string | null; timezone: string; currency: string; currencySymbol: string } | null;
  subscription: { planName: string; status: string; billingInterval: string; expiresOn: string | null } | null;
  options: { timezones: string[]; currencies: Currency[] };
};

function formatExpiry(value: string | null) {
  if (!value) return "No expiry set";
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date);
}

function billingLabel(value: string | null | undefined) {
  const key = (value ?? "yearly").toLowerCase();
  if (key === "trial") return "TRIAL";
  if (key === "monthly") return "MONTHLY";
  return "YEARLY";
}

export default function AccountPage() {
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kathmandu");
  const [currency, setCurrency] = useState("USD");
  const [symbol, setSymbol] = useState("$");
  const [showPassword, setShowPassword] = useState(false);
  const [showPreviewPassword, setShowPreviewPassword] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteName, setDeleteName] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    api<Account>("/auth/account")
      .then((data) => {
        setAccount(data);
        setEmail(data.user.email);
        if (data.institute) {
          setTimezone(data.institute.timezone);
          setCurrency(data.institute.currency);
          setSymbol(data.institute.currencySymbol);
        }
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const role = account?.user.role ?? "admin";
  const isAdmin = role === "admin";
  const isPortal = role === "student" || role === "parent" || role === "employee" || role === "principal" || role === "teacher" || role === "accountant" || role === "store_manager";
  const institute = account?.institute;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNote("");
    setPending(true);
    try {
      const saved = await api<Account>("/auth/account", {
        method: "PATCH",
        body: JSON.stringify({
          email,
          password: password.trim() ? password : undefined,
          timezone,
          currency,
          currencySymbol: symbol,
        }),
      });
      setAccount(saved);
      setEmail(saved.user.email);
      if (saved.institute) {
        setTimezone(saved.institute.timezone);
        setCurrency(saved.institute.currency);
        setSymbol(saved.institute.currencySymbol);
      }
      setPassword("");
      setNote("Account saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the account");
    } finally {
      setPending(false);
    }
  }

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirm("Delete this institute and all of its data?")) return;
    setError("");
    try {
      await api("/auth/account", {
        method: "DELETE",
        body: JSON.stringify({ instituteName: deleteName, password: deletePassword }),
      });
      router.push("/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the account");
    }
  }

  if (!account || !institute) {
    return (
      <PageChrome icon="fa-light fa-user-gear" crumbs={[{ label: "Account Settings" }]}>
        <p className="text-sm text-[var(--esk-muted)]">{error || "Loading account…"}</p>
      </PageChrome>
    );
  }

  const timezones = account.options.timezones.includes(timezone) ? account.options.timezones : [timezone, ...account.options.timezones];
  const currencies = account.options.currencies.some((item) => item.code === currency)
    ? account.options.currencies
    : [{ code: currency, name: currency, symbol }, ...account.options.currencies];

  return (
    <PageChrome
      icon="fa-light fa-user-gear"
      crumbs={isAdmin ? [{ label: "Administration", href: "/admin/administration/setup" }, { label: "Admin Setup", href: "/admin/administration/setup" }, { label: "Account" }] : [{ label: "Account Settings" }]}
      actions={isAdmin ? <Link className="esk-btn-ghost" href="/admin/settings/institute">Institute profile</Link> : undefined}
    >
      {isPortal ? <StudentPanelHead title="Account Settings" hint={`${account.user.name} · ${institute.name}`} /> : null}
      <div className="ac-grid">
        <form className="ac-card" onSubmit={save}>
          <header className="ac-title">
            <i className="fa-light fa-pen-to-square" />
            <h1>Edit Account</h1>
          </header>
          <div className="ac-fields">
            <label className="ac-field">
              <span>
                Username / Email <em>*</em>
              </span>
              <input value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="username" />
            </label>
            <label className="ac-field">
              <span>
                Password <em>*</em>
              </span>
              <div className="ac-pass">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
                <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((value) => !value)}>
                  <i className={`fa-light ${showPassword ? "fa-eye-slash" : "fa-eye"}`} />
                </button>
              </div>
            </label>
            {isAdmin ? (
              <>
                <label className="ac-field">
                  <span>
                    Time zone <em>*</em>
                  </span>
                  <select value={timezone} onChange={(event) => setTimezone(event.target.value)} required>
                    {timezones.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ac-field">
                  <span>
                    Currency <em>*</em>
                  </span>
                  <select
                    value={currency}
                    onChange={(event) => {
                      const next = event.target.value;
                      setCurrency(next);
                      const match = currencies.find((item) => item.code === next);
                      if (match) setSymbol(match.symbol);
                    }}
                    required
                  >
                    {currencies.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ac-field ac-symbol">
                  <span>Currency symbol</span>
                  <input value={symbol} onChange={(event) => setSymbol(event.target.value)} />
                </label>
              </>
            ) : null}
          </div>
          {note ? <p className="ac-note ok">{note}</p> : null}
          {error ? <p className="ac-note err">{error}</p> : null}
          <button className="ac-save" disabled={pending} type="submit">
            <i className="fa-light fa-check" /> {pending ? "Updating…" : "Update Settings"}
          </button>
        </form>

        <aside className="ac-card ac-preview">
          <div className="ac-school">
            {institute.logoUrl ? <img src={institute.logoUrl} alt="" /> : <div className="ac-logo-ph">YOUR<br />LOGO<br />HERE</div>}
            <h2>{institute.name}</h2>
          </div>
          <div className="ac-details">
            <div className="ac-person">
              <span className="ac-avatar">
                <i className="fa-light fa-user" />
              </span>
              <div>
                <strong>Account Details</strong>
                <p>{email}</p>
              </div>
            </div>
            <div className="ac-row">
              <i className="fa-light fa-envelope" />
              <div>
                <span>Username</span>
                <strong>{email}</strong>
              </div>
            </div>
            <div className="ac-row">
              <i className="fa-light fa-lock" />
              <div>
                <span>Password</span>
                <strong>{showPreviewPassword ? password || "Hidden" : "••••••••"}</strong>
              </div>
              <button type="button" onClick={() => setShowPreviewPassword((value) => !value)} aria-label="Toggle password">
                <i className={`fa-light ${showPreviewPassword ? "fa-eye-slash" : "fa-eye"}`} />
              </button>
            </div>
            <div className="ac-row">
              <i className="fa-light fa-diagram-project" />
              <div>
                <span>Subscription</span>
                <strong>{billingLabel(account.subscription?.billingInterval ?? account.subscription?.status)}</strong>
              </div>
            </div>
            <div className="ac-row">
              <i className="fa-light fa-calendar" />
              <div>
                <span>Expiry</span>
                <strong>{formatExpiry(account.subscription?.expiresOn ?? null)}</strong>
              </div>
            </div>
          </div>
          {isAdmin ? (
            deleteOpen ? (
              <form className="ac-delete-form" onSubmit={remove}>
                <p>Type the institute name and password to delete {institute.name}.</p>
                <input value={deleteName} onChange={(event) => setDeleteName(event.target.value)} placeholder="Institute name" required />
                <input type="password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} placeholder="Password" required />
                <div className="ac-delete-actions">
                  <button type="button" onClick={() => setDeleteOpen(false)}>
                    Cancel
                  </button>
                  <button className="ac-delete" type="submit">
                    Delete Account
                  </button>
                </div>
              </form>
            ) : (
              <button className="ac-delete" type="button" onClick={() => setDeleteOpen(true)}>
                <i className="fa-light fa-trash-can" /> Delete Account
              </button>
            )
          ) : null}
        </aside>
      </div>
    </PageChrome>
  );
}
