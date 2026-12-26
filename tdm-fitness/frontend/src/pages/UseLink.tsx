import { useEffect, useState, type FormEvent } from "react";
import { api } from "../lib/api";
import type { User } from "../lib/types";
import { PasswordField, UsernameField } from "../components/PasswordFields";
import { storeRestEnd } from "../lib/rest";

/** Opened from an invite or password reset link: /join#<token>. */
export default function UseLink({ currentUser }: { currentUser: User | null }) {
  // After the # so it's never sent as part of the address, only by the form.
  const [token] = useState(() => window.location.hash.slice(1));
  /** undefined = still checking, null = an invite, otherwise whose password to reset. */
  const [resetFor, setResetFor] = useState<string | null | undefined>(undefined);
  const [dead, setDead] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .checkLink(token)
      .then((link) => setResetFor(link.username))
      .catch((e) => setDead(e.message));
  }, [token]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.applyLink({ token, username: resetFor ?? username, password });
      storeRestEnd(null);
      window.location.replace("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(false);
    }
  }

  if (dead) {
    return (
      <div className="mx-auto max-w-sm p-6 pt-16 text-center">
        <h1 className="text-xl font-bold text-chalk-100">Link not working</h1>
        <p className="mt-1 text-chalk-500">{dead}</p>
        <a href="/" className="btn-primary mt-6 block w-full">
          Go to TDM Fitness
        </a>
      </div>
    );
  }
  if (resetFor === undefined) return <p className="p-6 text-chalk-500">Loading…</p>;

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4 p-6 pt-16">
      <div>
        <h1 className="text-2xl font-bold text-chalk-100">{resetFor ? "Choose a new password" : "Join TDM Fitness"}</h1>
        <p className="mt-1 text-sm text-chalk-500">
          {resetFor
            ? `For the account "${resetFor}". This logs it out everywhere else.`
            : "Create your own account. What you log isn't shown to anyone else."}
        </p>
      </div>
      {currentUser && (
        <p className="rounded-lg border border-graphite-700 bg-graphite-800 p-3 text-sm text-chalk-300">
          You're logged in as {currentUser.username}. Carrying on logs that account out on this device.
        </p>
      )}
      {resetFor ? (
        // Tells password managers which account to update.
        <input type="hidden" name="username" autoComplete="username" value={resetFor} />
      ) : (
        <UsernameField value={username} onChange={setUsername} />
      )}
      <PasswordField isNew label={resetFor ? "New password" : "Password"} value={password} onChange={setPassword} />
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
      <button disabled={busy} className="btn-primary w-full">
        {resetFor ? "Save password" : "Create account"}
      </button>
    </form>
  );
}
