/**
 * The one way the app gets your attention: a vibration, two soft tones and, when the page is in the
 * background and you allowed it, a notification. Shared by "avísame al llegar" (on the bus) and
 * "avísame cuando falten X min" (waiting for it).
 */

let audio: AudioContext | null = null;

/** Create the audio context inside a tap, so a later alert can sound (browsers require a gesture). */
export function primeAlerts() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx && !audio) audio = new Ctx();
    void audio?.resume();
  } catch {
    audio = null;
  }
  // Asked right after the tap: a notification helps when the phone is in a pocket.
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
  } catch {
    /* ignore */
  }
}

function chime() {
  if (!audio) return;
  const t = audio.currentTime;
  // Two soft rising tones: noticeable without being an alarm.
  [660, 880].forEach((f, i) => {
    const o = audio!.createOscillator();
    const g = audio!.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t + i * 0.28);
    g.gain.linearRampToValueAtTime(0.25, t + i * 0.28 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.28 + 0.45);
    o.connect(g).connect(audio!.destination);
    o.start(t + i * 0.28);
    o.stop(t + i * 0.28 + 0.5);
  });
}

export function alertNow(title: string, body: string, tag: string) {
  try {
    navigator.vibrate?.([250, 120, 250, 120, 400]);
  } catch {
    /* ignore */
  }
  chime();
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
      void navigator.serviceWorker?.ready.then((r) => r.showNotification(title, { body, tag }));
    }
  } catch {
    /* ignore */
  }
}
