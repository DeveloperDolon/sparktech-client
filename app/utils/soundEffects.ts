let audioCtx: AudioContext | null = null;
let ringInterval: ReturnType<typeof setInterval> | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  durationMs: number,
  gainValue = 0.08,
  type: OscillatorType = "sine",
  delayMs = 0,
) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationMs / 1000 + 0.02);
  } catch {
    // Ignore browser autoplay restrictions
  }
}

export function playMessageSound() {
  playTone(660, 120, 0.06, "sine", 0);
  playTone(880, 160, 0.06, "sine", 85);
}

export function playNotificationSound() {
  playTone(587.33, 110, 0.06, "triangle", 0);
  playTone(783.99, 180, 0.06, "triangle", 100);
}

export function startRingtone(kind: "incoming" | "outgoing") {
  stopRingtone();
  const playPattern = () => {
    if (kind === "incoming") {
      playTone(523.25, 220, 0.09, "sine", 0);
      playTone(659.25, 220, 0.09, "sine", 240);
      playTone(783.99, 300, 0.09, "sine", 480);
    } else {
      playTone(440, 600, 0.04, "sine", 0);
    }
  };
  playPattern();
  ringInterval = setInterval(playPattern, kind === "incoming" ? 2200 : 3000);
}

export function stopRingtone() {
  if (ringInterval) {
    clearInterval(ringInterval);
    ringInterval = null;
  }
}
