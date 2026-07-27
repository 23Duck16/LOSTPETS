import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrandLockup } from "./BrandLockup.jsx";
import {
  CommunityEvents,
  CommunityOperations,
  DashboardCommunityTiles,
  PetResources,
} from "./community.jsx";
import "./styles.css";
import "./source.css";
import "./community.css";
const API = import.meta.env.VITE_API_URL || "http://localhost:8787/api";
const roles = [
  "Pet Owner",
  "Shelter Staff",
  "Veterinarian",
  "Police Officer",
  "Animal Control",
  "Community Volunteer",
];
const organizationRoles = new Set([
  "Shelter Staff",
  "Veterinarian",
  "Police Officer",
  "Animal Control",
]);
const call = async (path, opts = {}, token) => {
  const r = await fetch(API + path, {
    ...opts,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "Request failed");
  return d;
};
function Auth({ onAuth }) {
  const [mode, setMode] = useState("register"),
    [form, setForm] = useState({
      name: "",
      email: "",
      password: "",
      role: "Pet Owner",
      organizationName: "",
      mfaCode: "",
    }),
    [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    try {
      setErr("");
      if (mode === "mfa") {
        onAuth(await call("/auth/mfa/login", { method: "POST", body: JSON.stringify({ code: form.mfaCode }) }));
      } else if (mode === "reset") {
        const result = await call("/auth/password-reset/request", {
          method: "POST",
          body: JSON.stringify({ email: form.email }),
        });
        setErr(result.status);
      } else {
        const result = await call(`/auth/${mode}`, {
            method: "POST",
            body: JSON.stringify(form),
          });
        if (result.mfaRequired) setMode("mfa");
        else onAuth(result);
      }
    } catch (e) {
      setErr(e.message);
    }
  };
  return (
    <main className="auth">
      <section className="intro">
        <BrandLockup className="auth-brand" />
        <p className="official">LOSTPETS RECOVERY COORDINATION NETWORK</p>
        <h1>
          One nation.
          <br />
          One tracking grid.
          <br />
          <em>Every pet home.</em>
        </h1>
        <p>
          Secure recovery coordination across shelters, vets, animal control,
          and community responders.
        </p>
        <div className="metrics">
          <b>
            LOCAL<small>PILOT READY</small>
          </b>
          <b>
            ROLE-BASED<small>CASE ACCESS</small>
          </b>
          <b>
            EVENT-LED<small>RECOVERY LOG</small>
          </b>
        </div>
      </section>
      <form className="terminal" onSubmit={submit}>
        <p className="terminalLabel">SECURE ACCESS TERMINAL</p>
        <h2>{mode === "register" ? "Create access" : mode === "reset" ? "Reset password" : mode === "mfa" ? "Verify sign-in" : "Authorized sign-in"}</h2>
        {mode === "register" && (
          <>
            <label>
              Your name
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Sarah Miller"
              />
            </label>
            <label>
              Agency role
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                {roles.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            {organizationRoles.has(form.role) ? (
              <label>
                Organization or agency
                <input
                  required
                  value={form.organizationName}
                  onChange={(e) =>
                    setForm({ ...form, organizationName: e.target.value })
                  }
                  placeholder="Official organization name"
                />
              </label>
            ) : null}
          </>
        )}
        {mode !== "mfa" ? <label>
          Email
          <input
            required
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@agency.gov"
          />
        </label> : null}
        {mode !== "reset" && mode !== "mfa" ? <label>
          Password
          <input
            required
            type="password"
            minLength="12"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="At least 12 characters"
          />
        </label> : null}
        {mode === "mfa" ? <label>Authenticator or recovery code<input required autoComplete="one-time-code" value={form.mfaCode} onChange={(event) => setForm({ ...form, mfaCode: event.target.value })} placeholder="6-digit code" /></label> : null}
        {err && <p className="error">{err}</p>}
        <button>
          {mode === "register" ? "Enter Recovery Grid" : mode === "reset" ? "Send reset instructions" : mode === "mfa" ? "Verify and sign in" : "Sign in to grid"}
        </button>
        {mode !== "mfa" ? <p className="switch">
          {mode === "register" ? "Already registered?" : "New to the grid?"}{" "}
          <a
            onClick={() => setMode(mode === "register" ? "login" : "register")}
          >
            {mode === "register" ? "Sign in" : "Create access"}
          </a>
        </p> : null}
        {mode === "login" ? <p className="switch"><a onClick={() => setMode("reset")}>Forgot your password?</a></p> : null}
        {mode === "reset" ? <p className="switch"><a onClick={() => setMode("login")}>Return to sign in</a></p> : null}
      </form>
    </main>
  );
}

function AccountAction({ type }) {
  const token = new URLSearchParams(window.location.search).get("token") || "";
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState(type === "verify" ? "Verifying your email…" : "");
  useEffect(() => {
    if (type !== "verify") return;
    call("/auth/email/verify", { method: "POST", body: JSON.stringify({ token }) })
      .then((result) => setStatus(result.status))
      .catch((error) => setStatus(error.message));
  }, [token, type]);
  const reset = async (event) => {
    event.preventDefault();
    try {
      const result = await call("/auth/password-reset/complete", { method: "POST", body: JSON.stringify({ token, password }) });
      setStatus(result.status);
    } catch (error) {
      setStatus(error.message);
    }
  };
  return <main className="auth"><section className="intro"><BrandLockup className="auth-brand"/><p className="official">LOSTPETS ACCOUNT SECURITY</p><h1>{type === "verify" ? "Confirming your identity." : "Choose a new password."}</h1><p>Account security protects owners, partners, and every recovery record.</p></section><form className="terminal" onSubmit={reset}><h2>{type === "verify" ? "Email verification" : "Password reset"}</h2>{type === "reset" ? <label>New password<input required minLength="12" type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label> : null}{type === "reset" ? <button>Update password</button> : null}<p className="form-status" role="status">{status}</p><p className="switch"><a href="/">Return to LOSTPETS sign in</a></p></form></main>;
}

function PublicCommunityPortal({ page }) {
  const initialSlug = window.location.pathname.split("/").filter(Boolean)[1] || "";
  useEffect(() => {
    document.title =
      page === "events"
        ? "Community Pet Events | LOSTPETS"
        : "Pet Support Resources | LOSTPETS";
    const description =
      page === "events"
        ? "Find verified animal-welfare events, clinics, adoption days, and preparedness workshops near you."
        : "Find verified free and low-cost pet food, supplies, microchipping, veterinary care, and emergency support.";
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.append(meta);
    }
    meta.content = description;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.append(canonical);
    }
    canonical.href = `${window.location.origin}${window.location.pathname}`;
  }, [page]);
  return (
    <div className="public-community-shell">
      <header className="public-community-header">
        <a href="/" aria-label="LOSTPETS home">
          <BrandLockup compact />
        </a>
        <nav aria-label="Community navigation">
          <a className={page === "events" ? "active" : ""} href="/events">
            Community Events
          </a>
          <a className={page === "resources" ? "active" : ""} href="/resources">
            Pet Support Resources
          </a>
          <a href="/">Recovery Grid Sign In</a>
          <a href="/advertise">Advertise</a>
        </nav>
      </header>
      <main>{page === "events" ? <CommunityEvents initialSlug={initialSlug} /> : <PetResources initialSlug={initialSlug} />}</main>
      <footer>
        <BrandLockup compact />
        <p>
          Verified community information. No lost-pet case data is used for
          resource listings, events, sponsorships, or targeting.
        </p>
      </footer>
    </div>
  );
}

function Advertise() {
  const [form,setForm]=useState({advertiserName:"",category:"veterinary_clinic",localArea:"",headline:"",body:"",landingUrl:"",imageUrl:"",placement:["events_sidebar","resources_sidebar"],monthlyRateCents:0,creativeWidth:300,creativeHeight:250,creativeBytes:1,startsAt:new Date().toISOString(),endsAt:new Date(Date.now()+30*24*60*60*1000).toISOString(),compliance:{truthfulClaims:true,noBehavioralTargeting:true,licensedWhereRequired:true},advertiserAgreementAccepted:false});
  const [status,setStatus]=useState("");
  useEffect(() => { document.title = "Advertise Local Pet Services | LOSTPETS"; }, []);
  const submit=async(event)=>{event.preventDefault();try{setStatus("Creating campaign…");const campaign=await call("/advertisers/campaigns",{method:"POST",body:JSON.stringify(form)});const checkout=await call(`/advertisers/campaigns/${campaign.id}/checkout`,{method:"POST"});window.location.assign(checkout.checkoutUrl);}catch(error){setStatus(error.message);}};
  return <main className="auth"><section className="intro"><BrandLockup className="auth-brand"/><p className="official">LOCAL PET SERVICES</p><h1>Reach communities.<br/><em>Protect their trust.</em></h1><p>Clearly labeled sponsorships with equal rotation, aggregate reporting, and no recovery-case or behavioral targeting.</p></section><form className="terminal" onSubmit={submit}><h2>Create a sponsored campaign</h2><p>You must sign in before checkout. Every campaign also requires compliance review.</p><label>Business name<input required value={form.advertiserName} onChange={(event)=>setForm({...form,advertiserName:event.target.value})}/></label><label>Service category<select value={form.category} onChange={(event)=>setForm({...form,category:event.target.value})}><option value="veterinary_clinic">Veterinary clinic</option><option value="pet_supply_store">Pet supply store</option><option value="dog_training">Dog training</option><option value="grooming_boarding">Grooming or boarding</option><option value="pet_insurance_education">Pet insurance education</option></select></label><label>Service area<input required value={form.localArea} onChange={(event)=>setForm({...form,localArea:event.target.value})}/></label><label>Headline<input required minLength="3" maxLength="100" value={form.headline} onChange={(event)=>setForm({...form,headline:event.target.value})}/></label><label>Message<textarea required minLength="3" maxLength="240" value={form.body} onChange={(event)=>setForm({...form,body:event.target.value})}/></label><label>Destination URL<input required type="url" value={form.landingUrl} onChange={(event)=>setForm({...form,landingUrl:event.target.value})}/></label><label>Optional image URL<input type="url" value={form.imageUrl} onChange={(event)=>setForm({...form,imageUrl:event.target.value})}/></label><label><input required type="checkbox" checked={form.advertiserAgreementAccepted} onChange={(event)=>setForm({...form,advertiserAgreementAccepted:event.target.checked})}/> I accept the advertiser agreement and certify these claims are accurate and appropriately licensed.</label>{status?<p className="form-status" role="status">{status}</p>:null}<button>Continue to secure checkout</button><p className="switch"><a href="/">Return to LOSTPETS</a></p></form></main>;
}
function App() {
  const [session, setSession] = useState(undefined);
  const [data, setData] = useState({ cases: [], sightings: [], messages: [] }),
    [tab, setTab] = useState("Dashboard"),
    [showCase, setShowCase] = useState(false);
  const load = async (activeSession = session) => {
    if (activeSession)
      try {
        setData(await call("/bootstrap"));
      } catch {
        setSession(null);
      }
  };
  useEffect(() => {
    call("/auth/session")
      .then((current) => {
        setSession(current);
        return load(current);
      })
      .catch(() => setSession(null));
  }, []);
  const auth = (x) => {
    setSession(x);
    load(x);
  };
  if (session === undefined) return <main className="auth-loading"><BrandLockup /><p>Securing your LOSTPETS session…</p></main>;
  if (!session) return <Auth onAuth={auth} />;
  const active = data.cases.filter(
    (c) => !["reunited", "closed"].includes(c.status),
  );
  const create = async (f) => {
    await call(
      "/cases",
      { method: "POST", body: JSON.stringify(f) },
    );
    setShowCase(false);
    load();
  };
  const nav = [
    ["Dashboard", "Recovery overview"],
    ["Video Match", "Match from a video"],
    ["Report Lost Pet", "File a lost report"],
    ["Live Map", "Sightings & locations"],
    ["Case Connections", "Who is linked"],
    ["Messages", "Chat about a case"],
    ["Community Events", "Clinics, drives & workshops"],
    ["Pet Support Resources", "Free and low-cost assistance"],
    ["Account Security", "Email, password & MFA"],
    ...(session.user.role === "Platform Admin"
      ? [["Community Operations", "Review & verification queues"]]
      : []),
  ];
  return (
    <div className="app">
      <header>
        <span className="gov">National Recovery Coordination Network</span>
        <BrandLockup compact className="header-brand" />
        <span className="status">
          GRID STATUS: <b>● OPERATIONAL</b>
        </span>
      </header>
      <aside>
        <BrandLockup compact className="sidebar-brand" />
        <div className="user">
          <strong>{session.user.name.slice(0, 2).toUpperCase()}</strong>
          <span>
            {session.user.name}
            <small>{session.user.role}</small>
          </span>
        </div>
        <p className="navgroup">OVERVIEW</p>
        {nav.map(([x, sub], i) => (
          <React.Fragment key={x}>
            {i === 1 && <p className="navgroup">FIND & MATCH</p>}
            {i === 2 && <p className="navgroup">CASES & MAP</p>}
            {i === 5 && <p className="navgroup">MESSAGES</p>}
            {i === 6 && <p className="navgroup">COMMUNITY SUPPORT</p>}
            {i === 8 && <p className="navgroup">ACCOUNT</p>}
            {i === 9 && <p className="navgroup">ADMINISTRATION</p>}
            <button
              className={tab === x ? "selected" : ""}
              onClick={() => setTab(x)}
            >
              <b>{x}</b>
              <small>{sub}</small>
            </button>
          </React.Fragment>
        ))}
        <button
          className="logout"
          onClick={() => {
            call("/auth/logout", { method: "POST" }).finally(() => setSession(null));
          }}
        >
          Sign out
        </button>
      </aside>
      <section className="content">
        <div className="crumb">
          {tab} <span>· {nav.find((x) => x[0] === tab)?.[1]}</span>
          <i>Grid healthy</i>
        </div>
        <div className="top">
          <div>
            <p className="eyebrow">◢ PETS COMMAND · LIVE GRID</p>
            <h1>
              {tab === "Dashboard"
                ? `Welcome back, ${session.user.name.split(" ")[0]}.`
                : tab}
            </h1>
          </div>
          {![
            "Video Match",
            "Community Events",
            "Pet Support Resources",
            "Community Operations",
            "Account Security",
          ].includes(tab) && (
            <button className="primary" onClick={() => setShowCase(true)}>
              Report
            </button>
          )}
        </div>
        {tab === "Dashboard" && (
          <Dashboard
            cases={active}
            sightings={data.sightings}
            messages={data.messages}
            onNavigate={setTab}
          />
        )}{" "}
        {tab === "Video Match" && <VideoMatch cases={data.cases} />}{" "}
        {tab === "Report Lost Pet" && <CaseForm submit={create} />}{" "}
        {tab === "Live Map" && (
          <Map cases={active} sightings={data.sightings} />
        )}{" "}
        {tab === "Case Connections" && (
          <Connections cases={data.cases} token={session.token} />
        )}{" "}
        {tab === "Messages" && (
          <Messages
            cases={data.cases}
            data={data.messages}
            token={session.token}
            reload={load}
          />
        )}
        {tab === "Community Events" && (
          <CommunityEvents user={session.user} />
        )}
        {tab === "Pet Support Resources" && (
          <PetResources user={session.user} />
        )}
        {tab === "Account Security" && <AccountSecurity user={session.user} onUser={(user) => setSession({ user })} />}
        {tab === "Community Operations" &&
          session.user.role === "Platform Admin" && (
            <CommunityOperations token={session.token} />
          )}
      </section>
      {showCase && (
        <div className="modal">
          <CaseForm submit={create} cancel={() => setShowCase(false)} />
        </div>
      )}
    </div>
  );
}

function AccountSecurity({ user, onUser }) {
  const [setup, setSetup] = useState(null), [code, setCode] = useState(""), [password, setPassword] = useState(""), [status, setStatus] = useState(""), [recoveryCodes, setRecoveryCodes] = useState([]);
  const [organization, setOrganization] = useState({nonprofitStatus:true,ein:"",websiteUrl:"",phoneConfirmed:false});
  const [submissions,setSubmissions]=useState([]), [appealId,setAppealId]=useState(""), [appealReason,setAppealReason]=useState("");
  useEffect(()=>{ call("/my/community-submissions").then(setSubmissions).catch(()=>setSubmissions([])); },[]);
  const begin = async () => { try { setSetup(await call("/auth/mfa/setup", { method: "POST" })); setStatus("Add the setup key to your authenticator, then enter its current code."); } catch (error) { setStatus(error.message); } };
  const enable = async (event) => { event.preventDefault(); try { const result=await call("/auth/mfa/enable",{method:"POST",body:JSON.stringify({code})}); setRecoveryCodes(result.recoveryCodes); onUser({...user,mfaEnabled:true}); setSetup(null); setStatus("MFA is enabled. Store every recovery code securely; each works once."); } catch(error) { setStatus(error.message); } };
  const disable = async (event) => { event.preventDefault(); try { const result=await call("/auth/mfa/disable",{method:"POST",body:JSON.stringify({password,code})}); onUser(result.user); setCode(""); setPassword(""); setStatus(result.status); } catch(error) { setStatus(error.message); } };
  const resend = async () => { try { const result=await call("/auth/email/resend",{method:"POST"}); setStatus(result.status); } catch(error) { setStatus(error.message); } };
  const verifyOrganization = async (event) => { event.preventDefault(); try { const result=await call("/organizations/verification",{method:"POST",body:JSON.stringify(organization)}); setStatus(`Organization verification submitted: ${result.status}.`); } catch(error) { setStatus(error.message); } };
  const appealable=submissions.filter((item)=>["rejected","needs_changes"].includes(item.status));
  return (
    <section className="panel security-panel">
      <div className="panel-kicker">ACCOUNT PROTECTION</div>
      <h2>Account security</h2>
      <p>Email status: <b>{user.emailVerified ? "Verified" : "Verification pending"}</b></p>
      {!user.emailVerified && <button className="secondary-action" onClick={resend}>Resend verification email</button>}
      <p>Multi-factor authentication: <b>{user.mfaEnabled ? "Enabled" : "Not enabled"}</b></p>
      {!user.mfaEnabled && !setup && <button className="primary" onClick={begin}>Set up MFA</button>}
      {setup && <form onSubmit={enable}><label>Authenticator setup key<input readOnly value={setup.secret} onFocus={(event) => event.target.select()} /></label><label>Current 6-digit code<input required autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} /></label><button className="primary">Enable MFA</button></form>}
      {user.mfaEnabled && <form onSubmit={disable}><h3>Disable MFA</h3><label>Current password<input required type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label><label>Current authenticator code<input required value={code} onChange={(event) => setCode(event.target.value)} /></label><button className="secondary-action">Disable MFA</button></form>}
      {recoveryCodes.length > 0 && <div><h3>One-time recovery codes</h3><p>Copy these now. They will not be shown again.</p><pre>{recoveryCodes.join("\n")}</pre></div>}
      {user.organizationId && <form onSubmit={verifyOrganization}><h3>Organization verification</h3><label>Organization website<input required type="url" value={organization.websiteUrl} onChange={(event) => setOrganization({ ...organization, websiteUrl: event.target.value })} /></label><label>EIN, if applicable<input value={organization.ein} onChange={(event) => setOrganization({ ...organization, ein: event.target.value })} placeholder="12-3456789" /></label><label><input type="checkbox" checked={organization.nonprofitStatus} onChange={(event) => setOrganization({ ...organization, nonprofitStatus: event.target.checked })} /> Registered nonprofit</label><label><input required type="checkbox" checked={organization.phoneConfirmed} onChange={(event) => setOrganization({ ...organization, phoneConfirmed: event.target.checked })} /> I confirm the organization phone number is current and publicly verifiable.</label><button className="primary">Submit organization verification</button></form>}
      {appealable.length > 0 && <form onSubmit={appeal}><h3>Appeal a moderation decision</h3><label>Submission<select required value={appealId} onChange={(event) => setAppealId(event.target.value)}><option value="">Choose a submission</option>{appealable.map((item) => <option key={`${item.entityType}-${item.id}`} value={item.id}>{item.title} · {item.status.replaceAll("_", " ")}</option>)}</select></label><label>Why should this decision be reconsidered?<textarea required minLength="20" maxLength="2000" value={appealReason} onChange={(event) => setAppealReason(event.target.value)} /></label><button className="primary">Submit appeal</button></form>}
      {status && <p className="form-status" role="status">{status}</p>}
    </section>
  );
}

function Root() {
  if (window.location.pathname === "/verify-email") return <AccountAction type="verify" />;
  if (window.location.pathname === "/reset-password") return <AccountAction type="reset" />;
  if (window.location.pathname === "/advertise") return <Advertise />;
  const publicPage = window.location.pathname.startsWith("/events")
    ? "events"
    : window.location.pathname.startsWith("/resources")
      ? "resources"
      : null;
  return publicPage ? <PublicCommunityPortal page={publicPage} /> : <App />;
}
const Signal = ({ children, tone = "" }) => (
  <span className={`signal ${tone}`}>● {children}</span>
);
const StatusLabel = ({ status }) => (
  <span className={`status-label ${status}`}>
    {String(status || "pending").replaceAll("_", " ")}
  </span>
);
const Dashboard = ({ cases, sightings, messages, onNavigate }) => (
  <section className="command-center">
    <div className="command-strip">
      <div>
        <span>RECOVERY COMMAND</span>
        <b>National coordination layer</b>
      </div>
      <div>
        <Signal>LIVE INCIDENT FEED</Signal>
        <span className="strip-time">Updated just now</span>
      </div>
    </div>
    <div className="command-summary">
      <div>
        <div className="panel-kicker">OPERATIONS OVERVIEW</div>
        <h2>Every open case, one recovery grid.</h2>
        <p>
          Prioritize verified sightings, identity evidence, and the agencies
          currently responsible for care.
        </p>
      </div>
      <div className="command-summary-status">
        <Signal>GRID HEALTHY</Signal>
        <span>All recovery services nominal</span>
      </div>
    </div>
    <div className="command-metrics">
      {[
        [
          "Open cases",
          cases.filter((x) => !["reunited", "closed"].includes(x.status))
            .length,
          "Require coordination",
        ],
        [
          "In verified care",
          cases.filter((x) => x.status === "in_care" || x.status === "found")
            .length,
          "Custody recorded",
        ],
        ["New sightings", sightings.length, "Event layer active"],
        [
          "Recovery rate",
          cases.length ? `${Math.round(dataRate(cases))}%` : "—",
          "Verified reunifications",
        ],
      ].map(([label, value, detail]) => (
        <div key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
          <span>{detail}</span>
        </div>
      ))}
    </div>
    <div className="command-board">
      <Map cases={cases} sightings={sightings} />
      <aside className="incident-console">
        <section className="panel priority-panel">
          <div className="panel-kicker">PRIORITY QUEUE</div>
          <h3>Cases requiring attention</h3>
          {cases.length ? (
            cases.map((c) => (
              <div className="priority-case" key={c.id}>
                <div className="case-number">
                  {String(c.id).slice(0, 4).toUpperCase()}
                </div>
                <div>
                  <b>{c.petName}</b>
                  <span>
                    {c.breed || c.species} · {c.city || "Location pending"}
                  </span>
                </div>
                <StatusLabel status={c.status} />
              </div>
            ))
          ) : (
            <div className="empty-state">No recovery cases require action.</div>
          )}
        </section>
        <section className="panel intelligence-panel">
          <div className="panel-kicker">RECOVERY SERVICES</div>
          <h3>Grid intelligence</h3>
          {[
            ["LPIS Vision", "Identity screening", "ACTIVE"],
            ["Chip Resolver", "Registry lookup", "ACTIVE"],
            ["Geo-router", "Agency routing", "ESCALATING"],
          ].map(([x, detail, state]) => (
            <div className="agent" key={x}>
              <div>
                <b>{x}</b>
                <small>{detail}</small>
              </div>
              <Signal tone={state === "ESCALATING" ? "amber" : ""}>
                {state}
              </Signal>
            </div>
          ))}
        </section>
      </aside>
    </div>
    <div className="command-footer">
      <section className="panel network-panel">
        <div className="panel-kicker">RESPONSE NETWORK</div>
        <h3>Coordinating agencies</h3>
        <div className="network-stats">
          <div>
            <b>01</b>
            <span>Active recovery case</span>
          </div>
          <div>
            <b>02</b>
            <span>Verified agency events</span>
          </div>
          <div>
            <b>01</b>
            <span>Secure message thread</span>
          </div>
        </div>
      </section>
      <section className="panel comms-panel">
        <div className="panel-kicker">SECURE CHANNEL</div>
        <h3>Latest recovery communications</h3>
        {messages.length ? (
          messages.slice(-2).map((m) => (
            <div className="message-line" key={m.id}>
              <b>{m.author}</b>
              <span>{m.body}</span>
            </div>
          ))
        ) : (
          <div className="empty-state">
            No communications assigned to this account.
          </div>
        )}
      </section>
    </div>
    <DashboardCommunityTiles onNavigate={onNavigate} />
  </section>
);
const dataRate = (c) =>
  (c.filter((x) => x.status === "reunited").length / c.length) * 100;
const Map = ({ cases, sightings }) => (
  <section className="map panel">
    <div className="map-heading">
      <div>
        <div className="panel-kicker">NATIONAL EVENT LAYER</div>
        <h3>Live recovery map</h3>
      </div>
      <Signal>STREAMING</Signal>
    </div>
    <div className="mapfield">
      {cases.map((c, i) => (
        <i
          key={c.id}
          style={{ left: `${20 + i * 22}%`, top: `${35 + i * 17}%` }}
          title={c.petName}
        />
      ))}
      {sightings.map((s, i) => (
        <i
          className="sighting"
          key={s.id}
          style={{ left: `${65 - i * 14}%`, top: `${22 + i * 23}%` }}
          title={s.notes}
        />
      ))}
      <div className="map-coordinates">GRID 38.9° N / 77.0° W</div>
      <b>USA RECOVERY GRID</b>
    </div>
    <div className="legend">
      <span>
        <i /> Lost pet
      </span>
      <span>
        <i className="sighting" /> Sighting
      </span>
      <span>
        <i className="agency" /> Coordinating agency
      </span>
    </div>
  </section>
);
function CaseForm({ submit, cancel }) {
  const [f, setF] = useState({
    petName: "",
    species: "Dog",
    breed: "",
    color: "",
    microchip: "",
    city: "",
    notes: "",
  });
  return (
    <form
      className="caseform panel"
      onSubmit={(e) => {
        e.preventDefault();
        submit(f);
      }}
    >
      <div className="form-heading">
        <div>
          <div className="panel-kicker">INCIDENT INTAKE · STEP 01</div>
          <h2>File a lost pet report</h2>
          <p>
            Every verified detail improves identity matching and recovery
            routing.
          </p>
        </div>
        <Signal>SECURE INTAKE</Signal>
      </div>
      <div className="fields">
        {[
          ["petName", "Pet name"],
          ["breed", "Breed"],
          ["color", "Primary color"],
          ["microchip", "Microchip number"],
          ["city", "Last known city"],
        ].map(([k, l]) => (
          <label key={k}>
            {l}
            <input
              required={k === "petName"}
              value={f[k]}
              onChange={(e) => setF({ ...f, [k]: e.target.value })}
            />
          </label>
        ))}
        <label>
          Species
          <select
            value={f.species}
            onChange={(e) => setF({ ...f, species: e.target.value })}
          >
            <option>Dog</option>
            <option>Cat</option>
            <option>Other</option>
          </select>
        </label>
        <label className="wide">
          Recovery notes
          <textarea
            placeholder="Last seen details, collar, temperament, or safe-contact guidance"
            value={f.notes}
            onChange={(e) => setF({ ...f, notes: e.target.value })}
          />
        </label>
      </div>
      <div className="form-footer">
        <span>Protected recovery record · agency access logged</span>
        <div>
          <button className="primary">Submit to recovery grid</button>
          {cancel && (
            <button type="button" className="plain" onClick={cancel}>
              Cancel
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
function Connections({ cases, token }) {
  const [matches, setMatches] = useState([]),
    [timeline, setTimeline] = useState([]),
    [selected, setSelected] = useState("");
  const select = async (id) => {
    setSelected(id);
    const [found, events] = await Promise.all([
      call(`/matches/${id}`, {}, token),
      call(`/cases/${id}/timeline`, {}, token),
    ]);
    setMatches(found);
    setTimeline(events);
  };
  return (
    <section className="connections-page">
      <div className="page-intro">
        <div>
          <div className="panel-kicker">IDENTITY RESOLUTION</div>
          <h2>Case connections</h2>
          <p>
            Compare verified case records, review evidence, and inspect the
            tamper-evident recovery timeline.
          </p>
        </div>
        <Signal>DETERMINISTIC MATCHING</Signal>
      </div>
      <div className="connection-layout">
        <section className="panel case-rail">
          <div className="rail-heading">
            <span>OPEN CASES</span>
            <b>{cases.length}</b>
          </div>
          {cases.length ? (
            cases.map((c) => (
              <button
                className={`case matchcase ${selected === c.id ? "is-selected" : ""}`}
                onClick={() => select(c.id)}
                key={c.id}
              >
                <div>
                  <b>{c.petName}</b>
                  <span>
                    {c.breed || c.species} · {c.city || "Location pending"}
                  </span>
                </div>
                <StatusLabel status={c.status} />
              </button>
            ))
          ) : (
            <div className="empty-state">
              No case records are available to this account.
            </div>
          )}
        </section>
        <section className="panel evidence-panel">
          {selected ? (
            <>
              <div className="panel-kicker">VERIFIED ACTIVITY LOG</div>
              <h3>Recovery timeline</h3>
              <div className="timeline">
                {timeline.map((e) => (
                  <div className="timeline-event" key={e.id}>
                    <i />
                    <div>
                      <b>{e.type.replaceAll(".", " · ")}</b>
                      <span>
                        {new Date(e.createdAt).toLocaleString()} · {e.actor}
                        {e.payload?.city ? ` · ${e.payload.city}` : ""}
                        {e.payload?.note ? ` · ${e.payload.note}` : ""}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="candidate-heading">
                <div>
                  <div className="panel-kicker">IDENTITY EVIDENCE</div>
                  <h3>Candidate matches</h3>
                </div>
                <Signal>{matches.length} FOUND</Signal>
              </div>
              {matches.length ? (
                matches.map((m) => (
                  <div className="match" key={m.case.id}>
                    <div>
                      <b>{m.case.petName}</b>
                      <span>
                        {m.case.breed || m.case.species} ·{" "}
                        {m.case.city || "Location pending"}
                      </span>
                    </div>
                    <strong>{m.score}%</strong>
                  </div>
                ))
              ) : (
                <div className="empty-state">
                  No qualifying candidate records yet.
                </div>
              )}
            </>
          ) : (
            <div className="connection-empty">
              <div className="connection-mark">⌁</div>
              <h3>Select a case record</h3>
              <p>
                Choose a case to inspect its recovery timeline and eligible
                identity candidates.
              </p>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
function Messages({ cases, data, token, reload }) {
  const [body, setBody] = useState(""),
    [caseId, setCaseId] = useState("");
  useEffect(() => {
    if (!caseId && cases[0]) setCaseId(cases[0].id);
  }, [cases, caseId]);
  const send = async (e) => {
    e.preventDefault();
    if (!body || !caseId) return;
    await call(
      "/messages",
      { method: "POST", body: JSON.stringify({ caseId, body }) },
      token,
    );
    setBody("");
    reload();
  };
  return (
    <section className="messages messages-page">
      <div className="messages-header">
        <div>
          <div className="panel-kicker">COORDINATION CHANNEL</div>
          <h2>Inter-agency communications</h2>
          <p>Case-specific updates are recorded with the recovery case.</p>
        </div>
        <Signal>ENCRYPTED CHANNEL</Signal>
      </div>
      {cases.length ? (
        <>
          <div className="message-toolbar">
            <label>
              Active recovery case
              <select
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
              >
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.petName} · {c.city}
                  </option>
                ))}
              </select>
            </label>
            <span>
              {data.filter((m) => m.caseId === caseId).length} logged updates
            </span>
          </div>
          <div className="message-thread">
            {data.filter((m) => m.caseId === caseId).length ? (
              data
                .filter((m) => m.caseId === caseId)
                .map((m) => (
                  <article key={m.id}>
                    <div className="message-avatar">
                      {m.author.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <b>{m.author}</b>
                      <small>{new Date(m.createdAt).toLocaleString()}</small>
                      <p>{m.body}</p>
                    </div>
                  </article>
                ))
            ) : (
              <div className="empty-state">
                No recovery updates have been logged for this case.
              </div>
            )}
          </div>
          <form className="message-compose" onSubmit={send}>
            <input
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share a verified recovery update…"
            />
            <button className="primary">Send update</button>
          </form>
        </>
      ) : (
        <div className="empty-state">
          Open a case before sending a recovery message.
        </div>
      )}
    </section>
  );
}
function VideoMatch() {
  return (
    <section className="video match-lab">
      <div className="lab-hero">
        <div>
          <div className="panel-kicker">LPIS IDENTITY SYSTEM</div>
          <h2>Video identity review</h2>
          <p>
            Video matching is protected by model governance, secure media
            storage, and human review. It is not enabled in this pilot
            environment.
          </p>
        </div>
        <Signal tone="amber">REVIEW REQUIRED</Signal>
      </div>
      <div className="lab-grid">
        <section className="panel scan-window">
          <div className="scan-reticle">
            <span />
            <span />
            <span />
            <span />
            <i />
          </div>
          <div className="scan-copy">
            <b>Secure video evidence</b>
            <span>Capability pending policy configuration</span>
          </div>
        </section>
        <section className="panel readiness">
          <div className="panel-kicker">PILOT READINESS</div>
          <h3>Identity evidence available now</h3>
          {[
            ["Microchip match", "Enabled"],
            ["Case-detail resolver", "Enabled"],
            ["Video model", "Not configured"],
            ["Human review queue", "Not configured"],
          ].map(([label, state]) => (
            <div className="readiness-row" key={label}>
              <span>{label}</span>
              <Signal tone={state === "Enabled" ? "" : "amber"}>{state}</Signal>
            </div>
          ))}
          <p>
            Use Case Connections to review current evidence and matching
            records.
          </p>
        </section>
      </div>
    </section>
  );
}
createRoot(document.getElementById("root")).render(<Root />);
