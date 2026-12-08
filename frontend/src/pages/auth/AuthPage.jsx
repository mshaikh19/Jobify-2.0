import React, { useState, useEffect, useRef } from "react";
import api from "../../services/api";
import { useToast } from "../../context/ToastContext";
import LocationSelector from "../../components/LocationSelector";

const GOOGLE_SCRIPT_ID = "google-gsi-client";

export default function AuthPage({ onLoginSuccess }) {
  const { showError, showSuccess } = useToast();
  const [authMode, setAuthModeState] = useState(() => localStorage.getItem('jobify_auth_mode') || 'signin');
  const setAuthMode = (m) => { localStorage.setItem('jobify_auth_mode', m); setAuthModeState(m); };
  const [email, setEmail] = useState(() => localStorage.getItem('jobify_form_email') || '');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState(() => localStorage.getItem('jobify_form_firstName') || '');
  const [lastName, setLastName] = useState(() => localStorage.getItem('jobify_form_lastName') || '');
  const [companyName, setCompanyName] = useState(() => localStorage.getItem('jobify_form_companyName') || '');
  const [location, setLocationState] = useState(() => localStorage.getItem('jobify_form_location') || '');
  const setLocation = (v) => { localStorage.setItem('jobify_form_location', v || ''); setLocationState(v); };
  const [role, setRole] = useState(() => localStorage.getItem('jobify_form_role') || 'job_seeker');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    localStorage.setItem('jobify_form_email', email);
    localStorage.setItem('jobify_form_firstName', firstName);
    localStorage.setItem('jobify_form_lastName', lastName);
    localStorage.setItem('jobify_form_companyName', companyName);
    localStorage.setItem('jobify_form_role', role);
    localStorage.setItem('jobify_form_location', location);
  }, [email, firstName, lastName, companyName, role, location]);

  const googleInitialised = useRef(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const completeLogin = (data) => {
    const token = data.access_token;
    const userData = data.user || {};

    localStorage.setItem("jobify_token", token);
    localStorage.setItem("jobify_user", JSON.stringify(userData));

    const isNewUser = Boolean(data.is_new_user);
    showSuccess(isNewUser ? "Account created! Let's complete your profile." : "Welcome back!");

    setTimeout(() => {
      onLoginSuccess({
        ...userData,
        email: userData.email || email,
        full_name: userData.full_name || `${firstName} ${lastName}`.trim(),
        role: userData.role || role,
        company_name:
          userData.company_name || (role === "employer" ? companyName : null),
        redirectToOnboarding: isNewUser || !userData.onboarding_complete,
      });
    }, 700);
  };

  const googleErrorMessage = (error) => {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail.map((d) => d.msg || d.message || JSON.stringify(d)).join(", ");
    }
    if (detail) return JSON.stringify(detail);
    return error.message || "Google sign-in failed";
  };

  // GIS returns a signed ID token. Only that token is sent to the backend; it is
  // verified against Google's JWKS before an account is created or linked.
  const handleGoogleCredential = async (googleResponse) => {
    if (!googleResponse?.credential) {
      setError("Google sign-in was cancelled.");
      return;
    }
    setGoogleLoading(true);
    setError("");
    setMessage("");
    try {
      const response = await api.post("/api/v1/auth/google", {
        credential: googleResponse.credential,
        role,
      });
      completeLogin(response.data);
    } catch (error) {
      setError(googleErrorMessage(error));
      console.error("Google auth error:", error);
    } finally {
      setGoogleLoading(false);
    }
  };

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) return undefined;

    let cancelled = false;
    const initialise = () => {
      if (cancelled || !window.google?.accounts?.id) return;
      // Disable any existing instance first
      if (window.google.accounts.id.disableAutoSelect) {
        window.google.accounts.id.disableAutoSelect();
      }
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: handleGoogleCredential,
        auto_select: false,
        cancel_on_tap_outside: true,
      });
      googleInitialised.current = true;
    };

    if (window.google?.accounts?.id) {
      initialise();
      return undefined;
    }

    const existing = document.getElementById(GOOGLE_SCRIPT_ID);
    if (existing) {
      existing.addEventListener("load", initialise);
      return () => {
        cancelled = true;
        existing.removeEventListener("load", initialise);
      };
    }

    const script = document.createElement("script");
    script.id = GOOGLE_SCRIPT_ID;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.addEventListener("load", initialise);
    document.head.appendChild(script);

    return () => {
      cancelled = true;
      script.removeEventListener("load", initialise);
      // Cleanup GSI instance
      if (window.google?.accounts?.id?.disableAutoSelect) {
        window.google.accounts.id.disableAutoSelect();
      }
    };
    // Re-initialise when the selected role changes so first-time accounts get
    // the role the person chose on this form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  // Redirect fallback: used only when Google One Tap cannot render in this
  // browser. It needs GOOGLE_CLIENT_SECRET on the server, so GIS remains the
  // primary path.
  const startGoogleRedirect = (clientId) => {
    const redirectUri = `${import.meta.env.VITE_API_URL}/api/v1/auth/google/callback`;
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state: role,
      prompt: "select_account",
    });
    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  };

  const handleGoogleSignIn = () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) {
      setError("Google sign-in not configured. Set VITE_GOOGLE_CLIENT_ID.");
      return;
    }

    setError("");
    if (window.google?.accounts?.id && googleInitialised.current) {
      window.google.accounts.id.prompt((notification) => {
        // One Tap can be unavailable (third-party storage blocked, unsupported
        // browser). A real click is already in progress, so redirect instead.
        if (notification?.isNotDisplayed?.()) {
          startGoogleRedirect(clientId);
        }
      });
      return;
    }
    startGoogleRedirect(clientId);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      let authResponse;

      if (authMode === "signup") {
        authResponse = await api.post("/api/v1/auth/register", {
          email,
          password,
          full_name: `${firstName} ${lastName}`.trim(),
          role: role,
          company_name: role === "employer" ? companyName : undefined,
          phone: undefined,
          location: location || undefined,
        });
      } else {
        authResponse = await api.post("/api/v1/auth/json-login", {
          email,
          password,
        });
      }

      const data = authResponse.data;
      const token = data.access_token;
      const userData = data.user;

      localStorage.setItem("jobify_token", token);
      localStorage.setItem("jobify_user", JSON.stringify(userData));

      showSuccess(authMode === "signup" ? "Account created successfully! Let's complete your profile." : "Welcome back!");

      setTimeout(() => {
        onLoginSuccess({
          ...userData,
          email: userData.email || email,
          full_name: userData.full_name || `${firstName} ${lastName}`.trim(),
          role: userData.role || role,
          company_name:
            userData.company_name || (role === "employer" ? companyName : null),
          redirectToOnboarding: authMode === "signup" || !userData.onboarding_complete,
        });
      }, 700);
    } catch (error) {
      const detail = error.response?.data?.detail;
      let errorMsg = 'Authentication failed';
      if (typeof detail === 'string') errorMsg = detail;
      else if (Array.isArray(detail)) errorMsg = detail.map((d) => d.msg || d.message || JSON.stringify(d)).join(', ');
      else if (detail) errorMsg = JSON.stringify(detail);
      else if (error.message) errorMsg = error.message;
      setError(errorMsg);
      console.error("Auth error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen lg:h-screen overflow-y-auto lg:overflow-hidden flex items-center justify-center bg-background py-6 lg:py-0 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-[0_24px_50px_-12px_rgba(20,48,34,0.14)] bg-surface-container-lowest border border-surface-container-high/60">
        {/* LEFT BRANDING / TRUST PANEL (5 Cols) matching Stitch — hidden on smaller devices */}
        <div className="hidden lg:flex lg:col-span-5 bg-primary-container text-on-primary p-8 md:p-12 relative flex flex-col justify-between overflow-hidden">
          <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-secondary-container/10 blur-3xl pointer-events-none"></div>
          <div className="absolute bottom-0 right-0 w-80 h-80 rounded-full bg-primary/40 blur-2xl pointer-events-none"></div>

          <div className="relative z-10 flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-fixed shadow-[0_0_16px_rgba(204,242,26,0.35)]">
                <span className="material-symbols-outlined text-[24px]">
                  hub
                </span>
              </span>
              <div className="flex flex-col">
                <span className="font-headline-md text-xl tracking-tight font-extrabold text-on-primary">
                  Jobify<span className="text-secondary-container">.</span>2.0
                </span>
                <span className="font-label-caps text-[10px] uppercase tracking-wider text-on-primary-container font-bold">
                  Executive Workforce Network
                </span>
              </div>
            </div>

            <div className="pt-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-lowest/10 backdrop-blur-md text-secondary-container mb-4">
                <span className="w-2 h-2 rounded-full bg-secondary-container animate-pulse"></span>
                <span className="text-xs font-semibold tracking-wide">
                  450k+ Verified Tech & Design Leaders
                </span>
              </div>
              <h1 className="font-headline-lg text-2xl sm:text-3xl font-bold tracking-tight text-on-primary leading-tight">
                Connect with high-trajectory career pathways.
              </h1>
              <p className="font-body-md text-xs sm:text-sm text-on-primary-container mt-2 max-w-sm leading-relaxed">
                Skip traditional recruiters. Direct, transparent access to
                engineering leaders, design directors, and founders.
              </p>
            </div>

            {/* Feature Bullets */}
            <div className="flex flex-col gap-4 pt-2">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-surface-container-lowest/10 flex items-center justify-center shrink-0 text-secondary-container mt-0.5">
                  <span className="material-symbols-outlined text-[18px]">
                    bolt
                  </span>
                </div>
                <div>
                  <span className="font-headline-sm text-xs font-bold text-on-primary block">
                    Direct access to hiring teams
                  </span>
                  <span className="font-body-sm text-xs text-on-primary-container">
                    Chat directly with VP of Eng and Design Leads without cold
                    inmails.
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-surface-container-lowest/10 flex items-center justify-center shrink-0 text-secondary-container mt-0.5">
                  <span className="material-symbols-outlined text-[18px]">
                    payments
                  </span>
                </div>
                <div>
                  <span className="font-headline-sm text-xs font-bold text-on-primary block">
                    100% upfront salary & equity bands
                  </span>
                  <span className="font-body-sm text-xs text-on-primary-container">
                    Strict base pay, bonus ranges, and real dilution models
                    upfront.
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-surface-container-lowest/10 flex items-center justify-center shrink-0 text-secondary-container mt-0.5">
                  <span className="material-symbols-outlined text-[18px]">
                    visibility_off
                  </span>
                </div>
                <div>
                  <span className="font-headline-sm text-xs font-bold text-on-primary block">
                    Anonymous stealth search mode
                  </span>
                  <span className="font-body-sm text-xs text-on-primary-container">
                    Hide your profile from your current employer and
                    conglomerate automatically.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT INTERACTIVE AUTH CARD (7 Cols) matching Stitch */}
        <div className="lg:col-span-7 bg-surface-container-lowest p-8 md:p-12 flex flex-col justify-center min-h-[480px] lg:min-h-0">
          <div className="w-full max-w-md mx-auto flex flex-col">
            {/* Mode Tabs (Sign In vs Create Account) */}
            <div className="flex items-center justify-between p-1.5 rounded-full bg-surface-container mb-6">
              <button
                type="button"
                onClick={() => setAuthMode("signin")}
                className={`w-1/2 py-3 rounded-full font-label-md text-xs transition-all duration-200 text-center font-bold ${
                  authMode === "signin"
                    ? "bg-surface-container-lowest text-primary shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("signup")}
                className={`w-1/2 py-3 rounded-full font-label-md text-xs transition-all duration-200 text-center font-bold ${
                  authMode === "signup"
                    ? "bg-surface-container-lowest text-primary shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                Create Account
              </button>
            </div>

            {/* Social SSO Buttons */}
            <div className="grid grid-cols-3 gap-2 mb-6 sm:grid-cols-3">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading || googleLoading}
                title="Sign in with Google"
                className="flex items-center justify-center gap-1.5 h-12 px-3 sm:px-2 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors text-on-surface text-xs font-semibold border border-surface-container-high min-w-0 disabled:opacity-60"
              >
                {googleLoading ? (
                  <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
                ) : (
                  <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  ></path>
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  ></path>
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    fill="#FBBC05"
                  ></path>
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    fill="#EA4335"
                  ></path>
                </svg>
                )}
                <span>Google</span>
              </button>

              <button
                type="button"
                className="flex items-center justify-center gap-1.5 h-12 px-3 sm:px-2 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors text-on-surface text-xs font-semibold border border-surface-container-high min-w-0"
              >
                <svg className="w-4 h-4 fill-[#0A66C2] flex-shrink-0" viewBox="0 0 24 24">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"></path>
                </svg>
                <span>LinkedIn</span>
              </button>

              <button
                type="button"
                className="flex items-center justify-center gap-1.5 h-12 px-3 sm:px-2 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors text-on-surface text-xs font-semibold border border-surface-container-high min-w-0"
              >
                <svg className="w-4 h-4 fill-primary flex-shrink-0" viewBox="0 0 24 24">
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                  ></path>
                </svg>
                <span>GitHub</span>
              </button>
            </div>

            <div className="relative flex items-center justify-center mb-6">
              <div className="w-full h-px bg-surface-container-high"></div>
              <span className="absolute bg-surface-container-lowest px-3 text-[11px] uppercase tracking-wider text-on-surface-variant font-bold">
                or continue with email
              </span>
            </div>

            {/* Email Form */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
              {authMode === "signup" && (
                <div className="space-y-4">
                  <div>
                  {role === "employer" ? (
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                            Company / Organization Name
                          </label>
                          <input
                            type="text"
                            required
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            placeholder="e.g. Vercel Architecture Labs"
                            className="w-full px-4 py-3.5 rounded-xl border border-surface-container-high text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                          />
                        </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                            First Name
                          </label>
                          <input
                            type="text"
                            required
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            placeholder="e.g. Annie"
                            className="w-full px-4 py-3.5 rounded-xl border border-surface-container-high text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                            Last Name
                          </label>
                          <input
                            type="text"
                            required
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            placeholder="e.g. Chen"
                            className="w-full px-4 py-3.5 rounded-xl border border-surface-container-high text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                  Work Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3.5 rounded-xl border border-surface-container-high text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    Security Password
                  </label>
                  {authMode === "signin" && (
                    <a
                      href="#"
                      className="text-[11px] font-bold text-primary hover:underline"
                    >
                      Forgot?
                    </a>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3.5 pr-12 rounded-xl border border-surface-container-high text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary transition-colors"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {showPassword ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
              </div>

              {authMode !== "signin" && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-4 py-3.5 pr-12 rounded-xl border border-surface-container-high text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary transition-colors"
                      aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showConfirmPassword ? "visibility_off" : "visibility"}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {message && (
                <div className="p-3 rounded-xl bg-secondary-container/20 text-on-secondary-container text-xs font-bold flex items-center gap-2 transition-all duration-300 ease-out transform translate-y-0">
                  <span className="material-symbols-outlined text-base">
                    check_circle
                  </span>
                  <span>{message}</span>
                </div>
              )}

              {error && (
                <div className="p-2 rounded-xl bg-rose-100 text-rose-700 text-[11px] font-bold flex items-center gap-2">
                  <span className="material-symbols-outlined text-sm">error</span>
                  <span className="truncate">{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-2 w-full inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full bg-secondary-container hover:bg-secondary-fixed-dim text-on-secondary-fixed font-label-md text-xs font-bold transition-all shadow-[0_4px_16px_rgba(204,242,26,0.35)] cursor-pointer"
              >
                {loading ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-base">
                      progress_activity
                    </span>
                    <span>Authenticating Workspace...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {authMode === "signin"
                        ? "Sign In to Workspace"
                        : "Create Verified Account"}
                    </span>
                    <span className="material-symbols-outlined text-base">
                      arrow_forward
                    </span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
