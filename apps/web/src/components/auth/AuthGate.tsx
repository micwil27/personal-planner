import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import "./AuthGate.css";

export interface Account {
  id: number;
  displayName: string;
  email: string;
}

interface AuthGateProps {
  children: (account: Account, signOut: () => void, isSigningOut: boolean) => ReactNode;
}

export default function AuthGate({ children }: AuthGateProps) {
  const [account, setAccount] = useState<Account | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [isRegistering, setIsRegistering] = useState(false);
  const [registrationEnabled, setRegistrationEnabled] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/session", { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) {
          const result = await response.json() as { registrationEnabled?: boolean };
          if (!controller.signal.aborted) setRegistrationEnabled(result.registrationEnabled === true);
          return null;
        }
        if (!response.ok) throw new Error("Failed to check session");
        return response.json() as Promise<Account>;
      })
      .then((user) => {
        if (!controller.signal.aborted) setAccount(user);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [loadAttempt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const fields = new FormData(event.currentTarget);
    if (isRegistering && fields.get("password") !== fields.get("confirmPassword")) {
      setError("Passwords do not match.");
      return;
    }

    fields.delete("confirmPassword");
    setIsSubmitting(true);
    try {
      const response = await fetch(isRegistering ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(fields)),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.message ?? "Unable to sign in. Please try again.");
        return;
      }
      setAccount(result as Account);
      setIsRegistering(false);
    } catch {
      setError("Unable to reach the planner. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function signOut() {
    setIsSigningOut(true);
    setError("");
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!response.ok) throw new Error("Unable to sign out");
      setAccount(null);
      setIsLoading(true);
      setLoadAttempt((attempt) => attempt + 1);
    } catch {
      setError("Unable to sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  }

  if (account) {
    return (
      <>
        {children(account, () => void signOut(), isSigningOut)}
        {error && <p className="planner auth-error" role="alert">{error}</p>}
      </>
    );
  }

  return (
    <main className="planner">
      <header className="planner-header"><h1>Personal Planner</h1></header>
      <section className="planner-panel auth-panel" aria-labelledby="auth-heading">
        <h2 id="auth-heading">{isRegistering ? "Create account" : "Sign in"}</h2>
        {isLoading ? <p role="status">Checking your session...</p> : loadFailed ? (
          <div>
            <p role="alert">Unable to check your session.</p>
            <button type="button" onClick={() => {
              setLoadFailed(false);
              setIsLoading(true);
              setLoadAttempt((attempt) => attempt + 1);
            }}>Retry</button>
          </div>
        ) : (
          <>
            <form className="planner-form auth-form" onSubmit={submit}>
              {isRegistering && (
                <label>Name<input name="displayName" autoComplete="name" maxLength={100} required /></label>
              )}
              <label>Email<input name="email" type="email" autoComplete="email" maxLength={255} required /></label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  autoComplete={isRegistering ? "new-password" : "current-password"}
                  minLength={isRegistering ? 15 : undefined}
                  maxLength={128}
                  required
                />
              </label>
              {isRegistering && (
                <>
                  <label>
                    Confirm password
                    <input name="confirmPassword" type="password" autoComplete="new-password" maxLength={128} required />
                  </label>
                  <p>Use at least 15 characters.</p>
                </>
              )}
              {error && <p role="alert">{error}</p>}
              <button type="submit" className="primary-button" disabled={isSubmitting}>
                {isSubmitting ? "Please wait..." : isRegistering ? "Create account" : "Sign in"}
              </button>
            </form>
            {registrationEnabled && <button type="button" disabled={isSubmitting} onClick={() => {
              setIsRegistering((value) => !value);
              setError("");
            }}>
              {isRegistering ? "Back to sign in" : "Create an account"}
            </button>}
          </>
        )}
      </section>
    </main>
  );
}
