import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { api, onSignedOut } from "../lib/api";
import { UserContext } from "../lib/user";
import type { AuthStatus } from "../lib/types";
import SignIn from "../pages/SignIn";
import UseLink from "../pages/UseLink";

/** Shows the app to a signed-in user, and the login page to anyone else. */
export default function AuthGate({ children }: { children: ReactNode }) {
  const { pathname, hash } = useLocation();
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const check = useCallback(() => {
    setError(null);
    api.me().then(setStatus).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    check();
    // A login that ran out, or was ended from another device.
    return onSignedOut(() => setStatus({ user: null, needsSetup: false }));
  }, [check]);

  if (error) {
    return (
      <div role="alert" className="p-6 pt-16 text-center">
        <p className="text-chalk-300">{error}</p>
        <button onClick={check} className="btn-primary mt-6 w-full">
          Try again
        </button>
      </div>
    );
  }
  if (!status) return <p className="p-6 text-chalk-500">Loading…</p>;
  if (pathname === "/join") return <UseLink key={hash} currentUser={status.user} />;
  if (!status.user) return <SignIn needsSetup={status.needsSetup} onDone={check} />;
  return <UserContext.Provider value={status.user}>{children}</UserContext.Provider>;
}
