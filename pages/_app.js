import "../styles.css";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { SPORTS } from "../lib/sports";
import { selectTheme } from "../lib/daylight.mjs";
import { supabase } from "../lib/supabase";

const PLAYER_KEY = "bb_player_profile";
const RESUME_SUBMISSION_KEY = "bb_resume_submission";
const ADMIN_EMAIL = "mr.rayloney@gmail.com";

export default function MyApp({ Component, pageProps }) {
  const router = useRouter();
  const [sportsOpen,setSportsOpen] = useState(false);
  const sportsButton = useRef(null), sportsPanel = useRef(null);
  useEffect(()=>{
    if(!sportsOpen)return;
    sportsPanel.current?.querySelector("a")?.focus();
    function outside(e){if(!sportsButton.current?.contains(e.target)&&!sportsPanel.current?.contains(e.target))setSportsOpen(false);}
    function escape(e){if(e.key==="Escape"){setSportsOpen(false);sportsButton.current?.focus();}}
    function close(){setSportsOpen(false);}
    document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);router.events.on("routeChangeStart",close);
    return ()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);router.events.off("routeChangeStart",close);};
  },[sportsOpen,router.events]);
  const [themePreference, setThemePreference] = useState("auto");
  const [themeNow, setThemeNow] = useState(null);
  useEffect(() => {
    try { const saved=localStorage.getItem("bb_theme"); if (["auto","light","dark"].includes(saved)) setThemePreference(saved); } catch {}
    const tick=()=>setThemeNow(new Date()); tick();
    const id=setInterval(tick,1000*30);
    window.addEventListener("focus",tick); document.addEventListener("visibilitychange",tick);
    return ()=>{clearInterval(id);window.removeEventListener("focus",tick);document.removeEventListener("visibilitychange",tick);};
  }, []);
  useEffect(()=>{ if(themeNow) document.documentElement.dataset.bbTheme=selectTheme(themePreference,themeNow); },[themePreference,themeNow]);
  function chooseTheme(value){setThemePreference(value);try{localStorage.setItem("bb_theme",value);}catch{}}
  const [accountOpen, setAccountOpen] = useState(false);
  const [authStep, setAuthStep] = useState("email");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [message, setMessage] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [user, setUser] = useState(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PLAYER_KEY) || "{}");
      setPlayerName(saved.playerName || "");
      setEmail(saved.email || "");
    } catch {}
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user) {
        setUser(data.user);
        setEmail(data.user.email || "");
        setAuthStep("signed-in");
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
      if (session?.user) {
        setEmail(session.user.email || "");
        setAuthStep("signed-in");
        try {
          if (sessionStorage.getItem(RESUME_SUBMISSION_KEY) === "1") setAccountOpen(false);
        } catch {}
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    function openLogin() {
      setAccountOpen(true);
      setMessage("");
    }
    window.addEventListener("booster-bowl-open-login", openLogin);
    return () => window.removeEventListener("booster-bowl-open-login", openLogin);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function saveProfile() {
    const profile = { playerName: playerName.trim(), email: (user?.email || email).trim() };
    try { localStorage.setItem(PLAYER_KEY, JSON.stringify(profile)); } catch {}
    window.dispatchEvent(new CustomEvent("booster-bowl-profile-updated", { detail: profile }));
  }

  async function sendSignInLink() {
    if (cooldown > 0) {
      setMessage(`Please wait ${cooldown} seconds before requesting another sign-in email.`);
      return;
    }
    if (!playerName.trim() || !email.trim()) {
      setMessage("Enter your name and email first.");
      return;
    }
    setBusy(true);
    setMessage("");
    saveProfile();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${window.location.origin}/picks`,
      },
    });
    setBusy(false);
    if (error) {
      const rateLimited = error.code === "over_email_send_rate_limit" || /rate limit/i.test(error.message || "");
      if (rateLimited) {
        setCooldown(60);
        setMessage("Too many sign-in emails were requested. Use the newest email already sent, or wait about an hour and try again.");
      } else {
        setMessage("Could not send the verification code: " + error.message);
      }
      return;
    }
    setCooldown(60);
    setAuthStep("otp-sent");
    setMessage("Enter the six-digit code from the newest Booster Bowl email.");
  }

  async function verifyCode() {
    const token = otp.trim();
    if (!/^\d{6}$/.test(token)) {
      setMessage("Enter the six-digit verification code from your email.");
      return;
    }
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token,
      type: "email",
    });
    setBusy(false);
    if (error) {
      setMessage("That code could not be verified: " + error.message);
      return;
    }
    setOtp("");
    setAuthStep("signed-in");
    setMessage("You’re signed in.");
  }

  function changeEmail() {
    if (busy) return;
    setOtp("");
    setAuthStep("email");
    setMessage("Update your email, then request a new verification code.");
  }

  function updateName() {
    if (!playerName.trim()) {
      setMessage("Enter your name first.");
      return;
    }
    saveProfile();
    setMessage("Name saved.");
  }

  async function signOut() {
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    setBusy(false);
    if (error) {
      setMessage("Could not sign out: " + error.message);
      return;
    }
    setUser(null);
    setAuthStep("email");
    setMessage("Signed out.");
  }

  return (
    <>
      <header className="bb-site-header"
        style={{
          background: "var(--bb-header)",
          padding: "14px 20px",
          borderBottom: "1px solid var(--border)",
          position: "relative",
          zIndex: 50,
        }}
      >
        <div
          className="bb-header-inner"
          style={{
            maxWidth: 1100,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <Link href="/" className="bb-brand" aria-label="Booster Bowl home">
            <img
              src="/booster-bowl-logo.png"
              alt="Booster Bowl"
              style={{ height: 42, maxWidth: 155, objectFit: "contain" }}
            />
          </Link>

          <div className="bb-account-control">
            <button
              type="button"
              aria-label={user ? "Open my account" : "Open player login"}
              title={user ? `Signed in as ${user.email}` : "Player login"}
              onClick={() => { setSportsOpen(false); setMessage(""); if(user && router.pathname!=="/dashboard"){setAccountOpen(false);router.push("/dashboard");}else{setAccountOpen(open=>!open);} }}
              style={{
                minWidth: 82,
                height: 42,
                padding: "0 12px",
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: user ? "var(--selection)" : "var(--surface-solid)",
                color: "var(--text)",
                cursor: "pointer",
                fontSize: 15,
                fontWeight: 800,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                whiteSpace: "nowrap",
              }}
            >
              {user ? "Account" : "Login"}
            </button>

            {accountOpen ? (
              <>
                <button
                  type="button"
                  aria-label="Close login window"
                  onClick={() => setAccountOpen(false)}
                  style={{
                    position: "fixed",
                    inset: 0,
                    border: 0,
                    background: "rgba(0, 0, 0, 0.72)",
                    zIndex: 99,
                  }}
                />
              <div
                role="dialog"
                aria-modal="true"
                aria-label={user ? "Player account" : "Player login"}
                className="card"
                style={{
                  position: "fixed",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  width: "min(380px, calc(100vw - 32px))",
                  maxHeight: "calc(100vh - 32px)",
                  overflowY: "auto",
                  color: "var(--text)",
                  zIndex: 100,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: ".04em", marginBottom: 10 }}>
                  {user ? "✅ PLAYER ACCOUNT" : "🔐 PLAYER LOGIN"}
                </div>
                <div style={{ display: "grid", gap: 10 }}>
                  <input
                    value={playerName}
                    onChange={(event) => setPlayerName(event.target.value)}
                    placeholder="Your name"
                  />
                  {!user ? (
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="Email address"
                      disabled={authStep !== "email"}
                    />
                  ) : (
                    <div style={{ fontWeight: 700, overflowWrap: "anywhere" }}>{user.email}</div>
                  )}

                  {!user && authStep === "email" ? (
                    <button className="button" onClick={sendSignInLink} disabled={busy || cooldown > 0}>
                      {busy ? "Sending..." : cooldown > 0 ? `Try Again in ${cooldown}s` : "Email Me a Sign-In Code"}
                    </button>
                  ) : null}

                  {!user && authStep === "otp-sent" ? (
                    <>
                      <input
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={otp}
                        onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="6-digit verification code"
                        aria-label="Verification code"
                      />
                      <button className="button" onClick={verifyCode} disabled={busy || otp.length !== 6}>
                        {busy ? "Verifying..." : "Verify Code"}
                      </button>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button className="button" onClick={sendSignInLink} disabled={busy || cooldown > 0}>
                          {busy ? "Sending..." : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend Code"}
                        </button>
                        <button className="button secondary" onClick={changeEmail} disabled={busy}>
                          Change Email
                        </button>
                      </div>
                    </>
                  ) : null}

                  {user ? (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button className="button" onClick={updateName} disabled={busy}>Save Name</button>
                      <Link href="/dashboard" className="button secondary" onClick={() => setAccountOpen(false)}>My Account &amp; Stats</Link>
                      <Link href="/my-picks" className="button secondary" onClick={() => setAccountOpen(false)}>Football Pick History</Link>
                      {user.email?.toLowerCase() === ADMIN_EMAIL ? <><Link href="/score-admin" className="button secondary" onClick={() => setAccountOpen(false)}>Score Admin · All Sports</Link></> : null}
                      <button className="button secondary" onClick={signOut} disabled={busy}>
                        {busy ? "Signing out..." : "Sign Out"}
                      </button>
                    </div>
                  ) : null}

                  <label className="bb-theme-control"><span>Appearance</span><select aria-label="Appearance" value={themePreference} onChange={e=>chooseTheme(e.target.value)} title="Auto follows Richmond sunrise and sunset"><option value="auto">Auto</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
                  <button type="button" className="button secondary" onClick={()=>setAccountOpen(false)}>Close</button>
                  {message ? <div role="status" style={{ padding: 10, border: "1px solid var(--border)", borderRadius: 12 }}>{message}</div> : null}
                </div>
              </div>
              </>
            ) : null}
          </div>

          <nav className="bb-header-nav" aria-label="Main navigation">
            <Link href="/" aria-current={router.pathname==="/"?"page":undefined}>Home</Link>
            <button ref={sportsButton} type="button" className="bb-sports-toggle" aria-expanded={sportsOpen} aria-controls="bb-sports-menu" onClick={()=>{setAccountOpen(false);setSportsOpen(v=>!v);}}>Sports <span aria-hidden="true">{sportsOpen?"▴":"▾"}</span></button>
            <Link href={{pathname:"/basketball",query:{sport:router.pathname==="/basketball"&&router.query.sport==="girls"?"girls":"boys",view:"picks"}}} aria-current={router.pathname==="/basketball"&&(!router.query.view||router.query.view==="overview"||router.query.view==="picks")?"page":undefined}>Make Picks</Link>
            <Link href="/community" aria-current={router.pathname==="/community"||router.pathname==="/leaderboard"||(router.pathname==="/basketball"&&router.query.view==="standings")?"page":undefined}>Community</Link>
          </nav>
          {sportsOpen&&<div ref={sportsPanel} id="bb-sports-menu" className="bb-sports-menu" aria-label="Select a sport"><p className="kicker">SPORTS · SELECT A SPORT</p><div className="bb-sports-grid">{SPORTS.map(s=><Link key={s.slug} href={s.href} onClick={()=>setSportsOpen(false)} className="bb-sport-link"><span aria-hidden="true">{s.icon}</span><span>{s.label}{!s.available&&<small>{s.coverage==="schedule-results"?"Schedule & results":"Coming soon"}</small>}</span></Link>)}</div></div>}

        </div>
      </header>

      <Component {...pageProps} key={['Leaderboard', 'MyPicks'].includes(Component.name) ? (user?.id || "guest") : undefined} />
      <footer className="bb-site-footer"><Link href="/about">About Booster Bowl</Link><button type="button" onClick={()=>{setAccountOpen(true);setMessage("");}}>Appearance &amp; settings</button></footer>
    </>
  );
}

