// Rest timer helpers. The end time is kept in localStorage so the countdown
// survives a reload or a look at another page.
import { useEffect } from "react";

const KEY = "rest-ends-at";

export function loadRestEnd(): number | null {
  const n = Number(localStorage.getItem(KEY));
  return n > Date.now() ? n : null;
}

export function storeRestEnd(endsAt: number | null) {
  if (endsAt === null) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, String(endsAt));
}

let audio: AudioContext | null = null;

/** Phones only allow sound after a tap, so call this while handling one. */
export function unlockSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    // No sound available - the timer still shows on screen.
  }
}

export function playRestOver() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio || audio.state !== "running") return;
  for (const [i, frequency] of [660, 660, 880].entries()) {
    const start = audio.currentTime + i * 0.22;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.25, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.2);
  }
}

/** Keeps the screen on while active. Browsers only allow this over HTTPS. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    const acquire = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (stopped) void next.release();
        else lock = next;
      } catch {
        // Refused, e.g. in low power mode.
      }
    };
    void acquire();
    // The browser drops the lock whenever the page is hidden.
    document.addEventListener("visibilitychange", acquire);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, [active]);
}
