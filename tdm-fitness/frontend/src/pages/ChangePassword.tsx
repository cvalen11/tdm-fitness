import { useState, type FormEvent } from "react";
import { api } from "../lib/api";
import { useUser } from "../lib/user";
import BackButton from "../components/BackButton";
import { PasswordField } from "../components/PasswordFields";

export default function ChangePassword() {
  const { username } = useUser();
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setDone(false);
    setError(null);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrent("");
      setNew("");
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't change it");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="p-4 pb-24">
      <BackButton />
      <h1 className="text-xl font-bold text-chalk-100">Change password</h1>
      <p className="mb-5 text-sm text-chalk-500">Your other devices will need to log in again.</p>
      <form onSubmit={submit} className="space-y-4">
        <input type="hidden" name="username" autoComplete="username" value={username} />
        <PasswordField label="Current password" value={currentPassword} onChange={setCurrent} />
        <PasswordField label="New password" isNew value={newPassword} onChange={setNew} />
        <button disabled={busy} className="btn-primary w-full">
          Change password
        </button>
      </form>
      <p role="status" className="mt-3 text-sm text-iron-400">
        {done && "Password changed"}
      </p>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
