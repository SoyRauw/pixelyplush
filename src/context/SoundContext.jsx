import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useLocation } from "react-router-dom";

const SoundContext = createContext({
  enabled: true,
  toggle: () => {},
  play: () => {},
});

export const useSound = () => useContext(SoundContext);

const STORAGE_KEY = "px_sound_v1";
let sharedContext = null;

function getAudioContext() {
  if (typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedContext) sharedContext = new AudioCtx();
  return sharedContext;
}

const SOUNDS = {
  click: [{ freq: 520, to: 660, duration: 0.045, type: "square", gain: 0.035 }],
  nav: [
    { freq: 392, to: 523, duration: 0.06, type: "triangle", gain: 0.04 },
    { freq: 659, to: 784, duration: 0.07, type: "triangle", gain: 0.035, delay: 0.06 },
  ],
  add: [
    { freq: 659, duration: 0.055, type: "square", gain: 0.04 },
    { freq: 880, duration: 0.055, type: "square", gain: 0.04, delay: 0.055 },
    { freq: 1046, duration: 0.09, type: "square", gain: 0.04, delay: 0.11 },
  ],
  success: [
    { freq: 523, duration: 0.08, type: "triangle", gain: 0.05 },
    { freq: 659, duration: 0.08, type: "triangle", gain: 0.05, delay: 0.08 },
    { freq: 784, duration: 0.08, type: "triangle", gain: 0.05, delay: 0.16 },
    { freq: 1046, duration: 0.16, type: "triangle", gain: 0.05, delay: 0.24 },
  ],
  error: [{ freq: 196, to: 98, duration: 0.22, type: "sawtooth", gain: 0.045 }],
  filter: [{ freq: 330, to: 440, duration: 0.04, type: "square", gain: 0.03 }],
  open: [{ freq: 440, to: 660, duration: 0.08, type: "triangle", gain: 0.035 }],
  close: [{ freq: 660, to: 330, duration: 0.08, type: "triangle", gain: 0.03 }],
};

function scheduleTone(ac, note, startAt) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const start = startAt + (note.delay || 0);
  const end = start + note.duration;
  osc.type = note.type || "square";
  osc.frequency.setValueAtTime(note.freq, start);
  if (note.to) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, note.to), end);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(note.gain || 0.04, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(start);
  osc.stop(end + 0.02);
}

export function SoundProvider({ children }) {
  const location = useLocation();
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const enabledRef = useRef(enabled);
  const firstRoute = useRef(true);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    const unlock = () => {
      const ac = getAudioContext();
      if (ac?.state === "suspended") ac.resume().catch(() => {});
    };
    window.addEventListener("pointerdown", unlock, { once: true, passive: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const play = useCallback((name = "click") => {
    if (!enabledRef.current) return;
    if (typeof window === "undefined") return;
    if (window.location.pathname.startsWith("/admin")) return;

    const ac = getAudioContext();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});

    const notes = SOUNDS[name] || SOUNDS.click;
    const now = ac.currentTime + 0.01;
    notes.forEach((note) => scheduleTone(ac, note, now));
  }, []);

  useEffect(() => {
    if (firstRoute.current) {
      firstRoute.current = false;
      return;
    }
    play("nav");
  }, [location.pathname, play]);

  useEffect(() => {
    const onClick = (event) => {
      if (window.location.pathname.startsWith("/admin")) return;
      const target = event.target.closest(
        "button, [role='button'], a[data-sound], [data-sound]"
      );
      if (!target || target.disabled) return;
      if (target.getAttribute("aria-disabled") === "true") return;
      if (target.dataset.sound === "off") return;
      const name = target.dataset.sound;
      if (!name) {
        if (target.tagName === "BUTTON") play("click");
        return;
      }
      play(name);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [play]);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // noop
      }
      if (next) window.setTimeout(() => play("click"), 0);
      return next;
    });
  }, [play]);

  return (
    <SoundContext.Provider value={{ enabled, toggle, play }}>
      {children}
    </SoundContext.Provider>
  );
}
