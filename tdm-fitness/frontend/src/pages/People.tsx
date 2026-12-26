import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { People as Data } from "../lib/types";
import { useUser } from "../lib/user";
import BackButton from "../components/BackButton";
import Card from "../components/Card";
import ConfirmDialog from "../components/ConfirmDialog";

const day = (timestamp: string) =>
  new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

type Link = { title: string; url: string; expiresAt: string };

/** Owner only: who has an account, and links to invite someone or reset a password. */
export default function People() {
  const me = useUser();
  const [data, setData] = useState<Data | null>(null);
  const [link, setLink] = useState<Link | null>(null);
  const [copied, setCopied] = useState(false);
  const [removing, setRemoving] = useState<Data["users"][number] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api.people().then(setData), []);
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  const makeLink = (title: string, create: () => Promise<{ token: string; expiresAt: string }>) =>
    run(async () => {
      const { token, expiresAt } = await create();
      setCopied(false);
      setLink({ title, url: `${window.location.origin}/join#${token}`, expiresAt });
    });

  return (
    <div className="space-y-5 p-4 pb-24">
      <div>
        <BackButton />
        <h1 className="text-xl font-bold text-chalk-100">People</h1>
        <p className="text-sm text-chalk-500">
          Everyone has their own separate account. You can't see what they log, and they can't see yours.
        </p>
      </div>

      <button onClick={() => makeLink("Invite link", api.createInvite)} className="btn-primary w-full">
        Invite someone
      </button>

      {link && (
        <Card>
          <p className="font-medium text-chalk-100">{link.title}</p>
          <p className="mb-3 text-sm text-chalk-500">
            Send this to them. It works once, until {day(link.expiresAt)}, and isn't shown again.
          </p>
          <input
            readOnly
            aria-label={link.title}
            value={link.url}
            onFocus={(e) => e.target.select()}
            className="field text-sm"
          />
          {/* Browsers only allow copying from a button over HTTPS. */}
          {navigator.clipboard && (
            <button
              onClick={() => navigator.clipboard.writeText(link.url).then(() => setCopied(true), () => {})}
              className="btn-secondary mt-3 w-full"
            >
              {copied ? "Copied" : "Copy link"}
            </button>
          )}
        </Card>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
      {!data && !error && <p className="text-chalk-500">Loading…</p>}

      {data && (
        <section>
          <h2 className="field-label">Accounts</h2>
          <ul className="space-y-2">
            {data.users.map((u) => (
              <li key={u.id} className="rounded-xl border border-graphite-700 bg-graphite-900 p-4">
                <p className="break-words font-medium text-chalk-100">
                  {u.username}
                  {u.id === me.id && <span className="font-normal text-chalk-500"> (you)</span>}
                </p>
                <p className="text-sm text-chalk-500">Since {day(u.createdAt)}</p>
                {u.id !== me.id && (
                  <div className="mt-3 flex gap-3">
                    <button
                      onClick={() => makeLink(`Password reset link for ${u.username}`, () => api.createResetLink(u.id))}
                      className="btn-secondary flex-1 text-sm"
                    >
                      Reset password
                    </button>
                    <button onClick={() => setRemoving(u)} className="btn-secondary flex-1 text-sm text-red-400">
                      Remove
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && data.invites.length > 0 && (
        <section>
          <h2 className="field-label">Unused invites</h2>
          <ul className="space-y-2">
            {data.invites.map((i) => (
              <li
                key={i.id}
                className="flex items-center justify-between rounded-xl border border-graphite-700 bg-graphite-900 py-1 pl-4 pr-2 text-sm text-chalk-300"
              >
                Made {day(i.createdAt)}, ends {day(i.expiresAt)}
                <button
                  onClick={() =>
                    run(async () => {
                      await api.cancelInvite(i.id);
                      setLink(null);
                    })
                  }
                  className="h-11 px-2 text-red-400"
                >
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={removing !== null}
        title={`Remove ${removing?.username}?`}
        message="This deletes their account and everything they've logged. It can't be undone."
        confirmLabel="Remove"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          const { id } = removing!;
          setRemoving(null);
          setLink(null);
          void run(() => api.removeUser(id));
        }}
      />
    </div>
  );
}
