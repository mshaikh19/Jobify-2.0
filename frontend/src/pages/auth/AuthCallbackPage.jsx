import React, { useEffect, useRef } from "react";
import { useToast } from "../../context/ToastContext";

export default function AuthCallbackPage({ setActiveTab, setUser, setIsAuthenticated, setRole, fetchDashboardData }) {
  const { showError, showSuccess } = useToast();
  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;

    const hash = window.location.hash.substring(1);
    const params = new URLSearchParams(hash);
    const token = params.get("token");
    const newUser = params.get("new_user") === "true";

    if (!token) {
      const err = new URLSearchParams(window.location.search).get("error");
      if (err) {
        showError(`Google sign-in failed: ${err}`);
      } else {
        showError("Google sign-in failed: no token received.");
      }
      setActiveTab("auth");
      return;
    }

    localStorage.setItem("jobify_token", token);
    localStorage.removeItem("jobify_onboarding_step");
    localStorage.removeItem("jobify_onboarding_form");

    const fetchUser = async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error("Failed to fetch user");
        const userData = await res.json();
        localStorage.setItem("jobify_user", JSON.stringify(userData));
        setUser(userData);
        setIsAuthenticated(true);
        setRole(userData.role);
        showSuccess(newUser ? "Account created! Let's complete your profile." : "Welcome back!");
        // Clean up URL after successful token extraction
        window.history.replaceState({}, document.title, window.location.pathname);
        if (newUser || !userData.onboarding_complete) {
          setActiveTab("onboarding");
        } else {
          setActiveTab(userData.role === "employer" ? "employer_dashboard" : "candidate_dashboard");
          fetchDashboardData(userData.role);
        }
      } catch (err) {
        console.error("Auth callback error:", err);
        showError("Failed to complete sign-in. Please try again.");
        window.history.replaceState({}, document.title, window.location.pathname);
        setActiveTab("auth");
      }
    };

    fetchUser();
  }, [setActiveTab, setUser, setIsAuthenticated, setRole, fetchDashboardData, showError, showSuccess]);

  return (
    <div className="w-full h-auto lg:h-screen bg-background px-4 sm:px-6 lg:px-8 py-6 overflow-x-hidden lg:overflow-x-hidden lg:overflow-y-auto">
      <div className="w-[80vw] max-w-[1200px] mx-auto flex flex-col max-w-full lg:h-full overflow-x-hidden">
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <div className="w-full max-w-md mx-auto text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary-container mb-4">
              <svg className="w-8 h-8 text-primary animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </div>
            <h2 className="font-headline-lg text-xl font-bold text-primary mb-2">Completing Sign-In</h2>
            <p className="text-on-surface-variant">Redirecting you back to Jobify...</p>
          </div>
        </div>
      </div>
    </div>
  );
}