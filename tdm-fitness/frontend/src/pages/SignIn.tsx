import { useState, type FormEvent } from "react";
import { api } from "../lib/api";
import { PasswordField, UsernameField } from "../components/PasswordFields";

/** The login page, or on the owner's first visit the page to set up their account. */
export default function SignIn({ needsSetup, onDone }: { needsSetup: boolean; onDone: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await (needsSetup ? api.setUp : api.logIn)({ username, password });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4 p-6 pt-16">
      <div>
        <h1 className="text-2xl font-bold text-chalk-100">TDM Fitness</h1>
        <p className="mt-1 text-sm text-chalk-500">
          {needsSetup
            ? "Create the owner's account. Everything logged so far will belong to it, and it can invite other people."
            : "Log in to your account."}
        </p>
      </div>
      <UsernameField value={username} onChange={setUsername} />
      <PasswordField isNew={needsSetup} value={password} onChange={setPassword} />
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
      <button disabled={busy} className="btn-primary w-full">
        {needsSetup ? "Create account" : "Log in"}
      </button>
      {!needsSetup && (
        <p className="text-center text-xs text-chalk-500">
          No account, or forgot your password? Ask the site's owner for a link.
        </p>
      )}
    </form>
  );
}
