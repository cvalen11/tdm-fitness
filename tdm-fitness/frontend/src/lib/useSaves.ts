import { useRef, useState } from "react";

type Run = () => Promise<unknown>;

export type Saves = {
  /** Keys of the edits that failed to save. */
  failed: ReadonlySet<string>;
  /**
   * Save one field. Resolves (never throws) to true once this value is
   * saved, or false if it failed or a newer edit of the field replaced it.
   */
  save: (key: string, run: Run) => Promise<boolean>;
  /** True while a field's latest value isn't on the server yet. */
  isUnsaved: (key: string) => boolean;
  /** Drop failed edits that no longer matter, e.g. for a deleted set. */
  forget: (keys: string[]) => void;
  /** Wait for saves in progress and retry failed ones. True = all saved. */
  flush: () => Promise<boolean>;
};

/**
 * Tracks autosaved edits so a dropped connection never loses one silently.
 * Each field has a key; a failed save is kept under its key until a retry
 * or a newer edit of the same field succeeds. Saves of one field run one at
 * a time, so quick taps on +5 can't reach the server out of order.
 */
export function useSaves(): Saves {
  const failedRuns = useRef(new Map<string, Run>());
  const inFlight = useRef(new Map<string, Promise<boolean>>());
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
    const isLatest = () => latest.current.get(key) === version;
    const job = (inFlight.current.get(key) ?? Promise.resolve(true)).then(async () => {
      if (!isLatest()) return false;
      let ok = true;
      try {
        await run();
      } catch {
        ok = false;
      }
      // A newer edit of this field decides its state instead.
      if (!isLatest()) return false;
      inFlight.current.delete(key);
      if (ok) failedRuns.current.delete(key);
      else failedRuns.current.set(key, run);
      publish();
      return ok;
    });
    inFlight.current.set(key, job);
    return job;
  }

  function isUnsaved(key: string) {
    return inFlight.current.has(key) || failedRuns.current.has(key);
  }

  function forget(keys: string[]) {
    for (const key of keys) {
      supersede(key);
      inFlight.current.delete(key);
      failedRuns.current.delete(key);
    }
    publish();
  }

  async function flush(): Promise<boolean> {
    await Promise.all(inFlight.current.values());
    await Promise.all([...failedRuns.current].map(([key, run]) => save(key, run)));
    return failedRuns.current.size === 0;
  }

  return { failed, save, isUnsaved, forget, flush };
}
