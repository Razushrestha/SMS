"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, type SessionUser } from "@/lib/api";
import { hrefPath, nav, navPaths, parentNav, studentNav, type NavItem } from "@/lib/nav";
import { canOpen, roleLabel } from "@/lib/roles";
import { contactNepatronixMailto } from "@/lib/support";

type Preferences = { direction: string; sidebar: string; header: string; activeColor: string; language: string };
type FeeReminder = { estimated: string; symbol: string; message: string };

const staffPortalRoles = new Set(["principal", "teacher", "accountant", "store_manager", "employee"]);
const studentPortalRoles = new Set(["student"]);
const parentPortalRoles = new Set(["parent"]);
const staffHiddenMenus = new Set(["AI Assistant", "Online Store & POS", "SMS Services", "Devices", "Admin Section", "Download Center", "Lesson Plan"]);

function visibleNav(role: string) {
  if (studentPortalRoles.has(role)) {
    return studentNav.filter((item) => !item.href || canOpen(role, item.href));
  }
  if (parentPortalRoles.has(role)) {
    return parentNav.filter((item) => !item.href || canOpen(role, item.href));
  }
  const items = nav
    .map((item) => {
      if (item.href) return canOpen(role, item.href) ? item : null;
      const children = (item.children ?? []).filter((child) => canOpen(role, child.href));
      return children.length ? { ...item, children } : null;
    })
    .filter(Boolean) as NavItem[];
  if (staffPortalRoles.has(role)) {
    return items.filter((item) => !staffHiddenMenus.has(item.label));
  }
  return items;
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [theme, setTheme] = useState<Preferences>({ direction: "ltr", sidebar: "dark", header: "dark", activeColor: "teal", language: "English" });
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoBroken, setLogoBroken] = useState(false);
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({});
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileNav, setMobileNav] = useState(false);
  const [menuQuery, setMenuQuery] = useState("");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Array<{ id: string; name: string; registrationNo: string; className: string }> | null>(null);
  const [instituteOpen, setInstituteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [feeReminder, setFeeReminder] = useState<FeeReminder | null>(null);
  const [emptyNote, setEmptyNote] = useState("");

  useEffect(() => {
    api<{ user: SessionUser }>("/auth/me")
      .then((data) => {
        if (data.user.role === "platform") {
          router.replace("/platform");
          return;
        }
        setUser(data.user);
        if (data.user.subscription?.blocked && pathname !== "/admin/plan") {
          router.replace("/admin/plan");
        }
        if (data.user.role === "student" || data.user.role === "parent") {
          api<{
            studentPortal?: { fees?: { paidThisMonth?: boolean; monthly?: string }; feeReminder?: FeeReminder | null };
            parentPortal?: { feeReminder?: FeeReminder | null };
            symbol?: string;
          }>("/dashboard")
            .then((dash) => {
              if (dash.parentPortal?.feeReminder) {
                setFeeReminder(dash.parentPortal.feeReminder);
                return;
              }
              if (dash.studentPortal?.feeReminder) {
                setFeeReminder(dash.studentPortal.feeReminder);
                return;
              }
              if (dash.studentPortal?.fees && !dash.studentPortal.fees.paidThisMonth) {
                const symbol = dash.symbol ?? "$";
                const estimated = dash.studentPortal.fees.monthly ?? "0";
                setFeeReminder({
                  estimated,
                  symbol,
                  message: `This Month Fee is Not Paid Yet. Your estimated fee of This Month is ${symbol} ${Number(estimated).toLocaleString("en-US", { maximumFractionDigits: 0 })}. Please Pay your fee before due date.`,
                });
              } else {
                setFeeReminder(null);
              }
            })
            .catch(() => undefined);
        }
      })
      .catch(() => router.replace("/login"));
    function loadTheme() {
      api<Preferences>("/institute/preferences").then(setTheme).catch(() => undefined);
    }
    function previewTheme(event: Event) {
      const detail = (event as CustomEvent<Partial<Preferences>>).detail;
      if (detail) setTheme((current) => ({ ...current, ...detail }));
    }
    loadTheme();
    api<{ institute: { logoUrl: string | null } }>("/institute")
      .then((data) => {
        setLogoUrl(data.institute.logoUrl);
        setLogoBroken(false);
      })
      .catch(() => undefined);
    window.addEventListener("school-preferences", loadTheme);
    window.addEventListener("school-theme-preview", previewTheme);
    return () => {
      window.removeEventListener("school-preferences", loadTheme);
      window.removeEventListener("school-theme-preview", previewTheme);
    };
  }, [router, pathname]);

  useEffect(() => {
    if (!user || !canOpen(user.role, "/admin/students")) return;
    const text = query.trim();
    if (!text) {
      setHits(null);
      return;
    }
    const handle = window.setTimeout(() => {
      api<Array<{ id: string; name: string; registrationNo: string; className: string }>>(`/students/lookup?q=${encodeURIComponent(text)}`)
        .then(setHits)
        .catch(() => setHits([]));
    }, 200);
    return () => window.clearTimeout(handle);
  }, [query, user]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1024px)");
    const sync = () => {
      setMobileNav(media.matches);
      setSidebarOpen(!media.matches);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (mobileNav) setSidebarOpen(false);
    setOpenMenus({});
    setInstituteOpen(false);
    setNotifOpen(false);
  }, [pathname, mobileNav]);

  useEffect(() => {
    if (!(mobileNav && sidebarOpen)) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileNav, sidebarOpen]);

  async function logout() {
    await api("/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  function fullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    void document.documentElement.requestFullscreen().catch(() => undefined);
  }

  if (!user) {
    return <main className="grid min-h-screen place-items-center text-sm text-[var(--esk-muted)]">Loading your institute…</main>;
  }

  const items = visibleNav(user.role).filter((item) => {
    const text = menuQuery.trim().toLowerCase();
    if (!text) return true;
    if (item.label.toLowerCase().includes(text)) return true;
    if (item.group?.toLowerCase().includes(text)) return true;
    if (item.badge?.toLowerCase().includes(text)) return true;
    return (item.children ?? []).some((child) => child.label.toLowerCase().includes(text));
  });
  const isStudent = studentPortalRoles.has(user.role);
  const isParent = parentPortalRoles.has(user.role);
  const staffPortal = staffPortalRoles.has(user.role) || isStudent || isParent;
  const canSearch = canOpen(user.role, "/admin/students") && !isStudent && !isParent;
  const planNotice = user.subscription?.message && user.subscription.health !== "ok" ? user.subscription : null;
  const planTone = !planNotice
    ? ""
    : planNotice.blocked
      ? "blocked"
      : planNotice.health === "past_due" || planNotice.health === "expiring"
        ? "warn"
        : "trial";

  function pathMatches(path: string) {
    return pathname === path || (path !== "/admin" && pathname.startsWith(`${path}/`));
  }

  function isOpen(item: NavItem) {
    if (openMenus[item.label] !== undefined) return openMenus[item.label];
    return navPaths(item).some(pathMatches);
  }

  function childActive(href: string) {
    const path = hrefPath(href);
    if (pathname !== path) return false;
    const query = href.includes("?") ? href.slice(href.indexOf("?") + 1) : "";
    if (query) {
      const wanted = new URLSearchParams(query);
      for (const [key, value] of wanted.entries()) {
        if (searchParams.get(key) !== value) return false;
      }
      return true;
    }
    return !searchParams.toString();
  }

  return (
    <div
      className={`esk-shell${staffPortal ? " staff-portal" : ""}${planNotice ? " has-plan-nav" : ""}${sidebarOpen ? "" : " nav-closed"}`}
      data-nav={sidebarOpen ? "open" : "closed"}
      dir={theme.direction === "rtl" ? "rtl" : "ltr"}
      data-sidebar={theme.sidebar}
      data-header={theme.header}
      data-active={theme.activeColor}
    >
      <header className="esk-chrome">
      <div className="esk-header">
        <div className="esk-header-left">
          <button
            className="esk-header-btn"
            type="button"
            aria-label={sidebarOpen ? "Close menu" : "Open menu"}
            aria-expanded={sidebarOpen}
            aria-controls="esk-sidebar"
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <i className="fa-duotone fa-solid fa-bars" />
          </button>
          <Link href="/admin" className="esk-header-brand">
            {logoUrl && !logoUrl.startsWith("data:") && !logoBroken ? (
              <img src={logoUrl} alt="" className="esk-header-logo" onError={() => setLogoBroken(true)} />
            ) : (
              <i className="fa-light fa-graduation-cap esk-header-logo-icon" />
            )}
            <span>NEPATRONIX SMS</span>
          </Link>
          {canSearch ? (
            <div className="esk-header-search-wrap">
              <input
                className="esk-header-search"
                name="studentSearch"
                value={query}
                placeholder="Search student"
                enterKeyHint="search"
                onChange={(event) => setQuery(event.target.value)}
              />
              {hits ? (
                <div className="esk-dropdown left-0 right-auto w-[min(18rem,calc(100vw-2rem))]">
                  {hits.length ? hits.map((hit) => (
                    <button key={hit.id} type="button" onClick={() => router.push(`/admin/students/${hit.id}`)}>
                      {hit.name} · {hit.registrationNo} · {hit.className}
                    </button>
                  )) : <p className="px-2 py-1 text-sm text-[var(--esk-muted)]">Student not found.</p>}
                </div>
              ) : null}
            </div>
          ) : null}
          <button className="esk-header-btn esk-desk-only" type="button" aria-label="Fullscreen" onClick={fullscreen}>
            <i className="fa-duotone fa-solid fa-expand" />
          </button>
        </div>
        <div className="esk-header-spacer" />
        <div className="esk-header-right">
          {!staffPortal && canOpen(user.role, "/admin/settings/school") ? (
            <select
              className="esk-lang esk-desk-only"
              name="language"
              value={theme.language}
              onChange={(event) => {
                const language = event.target.value;
                setTheme((current) => ({ ...current, language }));
                api("/institute/language", { method: "PATCH", body: JSON.stringify({ language }) }).catch(() => undefined);
              }}
            >
              {["English", "Nepali", "Hindi", "Urdu", "Arabic", "Bengali", "Chinese", "French", "Spanish", "Xhosa"].map((language) => (
                <option key={language} value={language}>{language}</option>
              ))}
            </select>
          ) : null}
          {staffPortal ? null : (
            <button className="esk-header-btn esk-desk-only" type="button" aria-label="Store" onClick={() => setEmptyNote("Nothing here.")}>
              <i className="fa-duotone fa-solid fa-bag-shopping" />
            </button>
          )}
          {canOpen(user.role, "/admin/messages") ? (
            <Link className="esk-header-btn" href="/admin/messages" aria-label="Messages">
              <i className="fa-duotone fa-solid fa-messages" />
            </Link>
          ) : null}
          {isStudent || isParent ? (
            <div className="relative">
              <button
                className="esk-header-btn relative"
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((open) => !open)}
              >
                <i className="fa-duotone fa-solid fa-bell" />
                {feeReminder ? <span className="esk-notif-dot">{1}</span> : null}
              </button>
              {notifOpen ? (
                <div className="esk-dropdown right-0 left-auto w-[min(20rem,calc(100vw-2rem))]">
                  {feeReminder ? (
                    <div className="px-3 py-2 text-left text-sm">
                      <strong className="block text-[11px] uppercase tracking-wide text-[#ff5a79]">FEE REMINDER</strong>
                      <p className="mt-1 text-[13px] leading-snug text-[var(--esk-navy)]">{feeReminder.message}</p>
                    </div>
                  ) : (
                    <p className="px-3 py-2 text-sm text-[var(--esk-muted)]">No notifications.</p>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}
          {staffPortal ? null : (
            <>
              <button className="esk-header-btn relative" type="button" aria-label="Notifications" onClick={() => setEmptyNote("Nothing here.")}>
                <i className="fa-duotone fa-solid fa-bell" />
              </button>
              <button className="esk-header-btn esk-desk-only" type="button" aria-label="Cart" onClick={() => setEmptyNote("Nothing here.")}>
                <i className="fa-duotone fa-solid fa-cart-shopping" />
              </button>
            </>
          )}
          <div className="relative">
            <button className="esk-institute" type="button" onClick={() => setInstituteOpen((open) => !open)}>
              {staffPortal ? (
                <span className="esk-user-avatar-fallback"><i className="fa-light fa-user" /></span>
              ) : (
                <i className="fa-light fa-building-columns" />
              )}
              <span>{staffPortal ? user.name : user.instituteName}</span>
              <i className={`fa-${staffPortal ? "duotone fa-solid fa-angle-down" : "light fa-chevron-down"} text-[10px]`} />
            </button>
            {instituteOpen ? (
              <div className="esk-dropdown">
                {staffPortal ? null : <p className="px-2 py-1 text-xs text-[var(--esk-muted)]">{roleLabel(user.role)} · {user.name}</p>}
                {canOpen(user.role, "/admin/settings/account") ? <Link href="/admin/settings/account"><i className="fa-duotone fa-solid fa-gear mr-2" />Account Settings</Link> : null}
                {staffPortal ? null : canOpen(user.role, "/admin/settings/institute") ? <Link href="/admin/settings/institute"><i className="fa-light fa-building-columns mr-2" />Profile</Link> : null}
                <button type="button" onClick={() => void logout()}><i className="fa-duotone fa-solid fa-lock mr-2" />Logout</button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {planNotice ? (
        <div className={`esk-plan-nav esk-plan-nav-${planTone}`}>
          <p>{planNotice.message}</p>
          <div className="esk-plan-nav-links">
            {canOpen(user.role, "/admin/plan") ? (
              <Link href="/admin/plan">View plan</Link>
            ) : null}
            <a
              href={contactNepatronixMailto({
                schoolName: user.instituteName,
                planHealth: planNotice.health,
                topic: planNotice.blocked ? "Restore access" : "Subscription help",
              })}
            >
              Contact NEPATRONIX
            </a>
          </div>
        </div>
      ) : null}
      </header>

      <div className="esk-body">
        {sidebarOpen && mobileNav ? (
          <button className="esk-nav-mask" type="button" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />
        ) : null}
        <aside id="esk-sidebar" className={`esk-sidebar${sidebarOpen ? " open" : ""}`}>
          <div className="esk-sidebar-inner">
            <div className="esk-menu-label">menu</div>
            <div className="esk-menu-search">
              <input value={menuQuery} placeholder="Search menu..." onChange={(event) => setMenuQuery(event.target.value)} />
            </div>
            <nav>
              {items.map((item, index) => {
                const group = item.group;
                const showGroup = Boolean(group && items[index - 1]?.group !== group);
                const leaveGroup = Boolean(!group && items[index - 1]?.group);
                const active = item.href ? pathname === item.href : navPaths(item).some(pathMatches);
                const block = item.href ? (
                  <Link key={item.label} href={item.href} className={`esk-nav-link ${active ? "active" : ""}`}>
                    <span className="esk-nav-icon"><i className={item.icon} /></span>
                    <span>{item.label}</span>
                    {item.badge ? <span className="esk-nav-badge">{item.badge}</span> : null}
                  </Link>
                ) : (
                  (() => {
                    const open = isOpen(item);
                    return (
                      <div key={item.label} className={`esk-nav-drop${open ? " open" : ""}${active ? " active" : ""}`}>
                        <button
                          className={`esk-nav-item ${active ? "active" : ""}`}
                          type="button"
                          aria-expanded={open}
                          onClick={() => setOpenMenus((current) => ({ ...current, [item.label]: !open }))}
                        >
                          <span className="esk-nav-icon"><i className={item.icon} /></span>
                          <span>{item.label}</span>
                          {item.badge ? <span className="esk-nav-badge">{item.badge}</span> : null}
                          <span className="esk-nav-caret"><i className={`fa-light ${open ? "fa-chevron-down" : "fa-chevron-right"}`} /></span>
                        </button>
                        {open ? (
                          <ul className="esk-subnav">
                            {item.children?.map((child) => (
                              <li key={`${item.label}-${child.label}-${child.href}`}>
                                <Link href={child.href} className={childActive(child.href) ? "active" : ""}>
                                  <span>{child.label}</span>
                                  {child.locked ? <i className="fa-light fa-lock esk-nav-lock" aria-hidden /> : null}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    );
                  })()
                );
                if (leaveGroup) {
                  return (
                    <div key={`break-${item.label}`} className="esk-nav-break">
                      {block}
                    </div>
                  );
                }
                if (!showGroup) return block;
                return (
                  <div key={`group-${group}-${item.label}`}>
                    <div className="esk-nav-heading">{group}</div>
                    {block}
                  </div>
                );
              })}
            </nav>
            {staffPortal ? (
              <div className="esk-sidebar-foot">
                {canOpen(user.role, "/admin/settings/account") ? (
                  <Link href="/admin/settings/account" className={`esk-nav-link ${pathname === "/admin/settings/account" ? "active" : ""}`}>
                    <span className="esk-nav-icon"><i className="fa-light fa-gear" /></span>
                    <span>Account Settings</span>
                  </Link>
                ) : null}
                <button className="esk-nav-item" type="button" onClick={() => void logout()}>
                  <span className="esk-nav-icon"><i className="fa-light fa-lock" /></span>
                  <span>Log out</span>
                </button>
              </div>
            ) : null}
          </div>
        </aside>
        <div className="esk-main">
          {user.supportSession ? (
            <div className="mx-5 mt-3 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-950">
              Support session — you are signed in as {user.email} via a NEPATRONIX platform support link. Log out when finished.
            </div>
          ) : null}
          {emptyNote ? <p className="px-5 pt-3 text-sm text-[var(--esk-muted)]">{emptyNote}</p> : null}
          <div className="esk-content">
            {user.subscription?.blocked && pathname !== "/admin/plan" ? (
              <p className="text-sm text-[var(--esk-muted)]">Subscription locked. Open Plan for details.</p>
            ) : canOpen(user.role, pathname) ? (
              children
            ) : (
              <p className="text-sm text-[var(--esk-muted)]">This role cannot open that page.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
