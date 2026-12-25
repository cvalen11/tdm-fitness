import { useRef, useState } from "react";

type Run = () => Promise<unknown>;

export type Saves = {
  /** Keys of the edits that failed to save. */
  failed: ReadonlySet<string>;
  /** Save one field. Resolves to false (never throws) if it failed. */
  save: (key: string, run: Run) => Promise<boolean>;
  /** Drop failed edits that no longer matter, e.g. for a deleted set. */
  forget: (keys: string[]) => void;
  /** Wait for saves in progress and retry failed ones. True = all saved. */
  flush: () => Promise<boolean>;
};

/**
 * Tracks autosaved edits so a dropped connection never loses one silently.
 * Each field has a key; a failed save is kept under its key until a retry
 * or a newer edit of the same field succeeds.
 */
export function useSaves(): Saves {
  const failedRuns = useRef(new Map<string, Run>());
  const inFlight = useRef(new Set<Promise<boolean>>());
  const latest = useRef(new Map<string, number>());
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());

  const publish = () => setFailed(new Set(failedRuns.current.keys()));

  function supersede(key: string): number {
    const version = (latest.current.get(key) ?? 0) + 1;
    latest.current.set(key, version);
    return version;
  }

  function save(key: string, run: Run): Promise<boolean> {
    const version = supersede(key);
    const job = run()
      .then(
        () => true,
        () => false
      )
      .then((ok) => {
        inFlight.current.delete(job);
        // A newer edit of this field decides its state instead.
        if (latest.current.get(key) !== version) return ok;
        if (ok) failedRuns.current.delete(key);
        else failedRuns.current.set(key, run);
        publish();
        return ok;
      });
    inFlight.current.add(job);
    return job;
  }

  function forget(keys: string[]) {
    for (const key of keys) {
      supersede(key);
      failedRuns.current.delete(key);
    }
    publish();
  }

  async function flush(): Promise<boolean> {
    await Promise.all(inFlight.current);
    await Promise.all([...failedRuns.current].map(([key, run]) => save(key, run)));
    return failedRuns.current.size === 0;
  }

  return { failed, save, forget, flush };
}
