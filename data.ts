import models from "./assets_glbs.json";
export const cars = (
  models as [string, string, string, number, number, number, string][]
).map(([id, name, tier, max, length, axis, color]) => ({
  id,
  name,
  tier,
  max,
  length,
  axis,
  color,
}));
export const tracks = [
  "جبال الألب",
  "طوكيو الليلية",
  "صحراء دبي",
  "ميناء المتوسط",
];
export const modes = [
  "سباق سريع",
  "الإقصاء",
  "مطاردة الشرطة",
  "بوابات الدريفت",
  "تحدي الزمن",
  "العدوى",
  "الجائزة الكبرى",
];
export const hints = [
  "تجاوز سبعة منافسين واعبر خط النهاية أولاً",
  "يخرج صاحب المركز الأخير كل 20 ثانية",
  "تفادَ الدوريات والحواجز مع تصاعد الخطورة",
  "انزلق بين البوابات المضيئة لجمع النقاط",
  "سابق شبح أفضل زمن لك على المضمار",
  "اصطدم بمنافس لنقل العدوى قبل نفاد الوقت",
  "أربع جولات متتالية • اجمع نقاط البطولة",
];
export const defaults = {
  coins: 25000,
  gems: 150,
  car: 0,
  tunes: cars.map(() => ({ paint: "", neon: "", rim: "", levels: [0, 0, 0] })),
  volume: true,
  music: false,
  voice: false,
  quality: 1,
  control: 0,
  size: 100,
  opacity: 80,
  sensitivity: 50,
  day: "",
  races: 0,
  claimed: 0,
  best: [0, 0, 0, 0],
  wins: 0,
};
export type Save = typeof defaults;
const boundedNumber = (value: unknown, fallback: number, min: number, max: number) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

// Keep old or partially-written saves playable instead of trusting localStorage
// to contain a complete, correctly-shaped Save object.
export const load = (): Save => {
  try {
    const raw = JSON.parse(localStorage.getItem("apexV1") || "{}") as Partial<Save>;
    const tunes = cars.map((_, i) => {
      const source = Array.isArray(raw.tunes) ? raw.tunes[i] : undefined;
      const item = source && typeof source === "object" ? source : {};
      const levels = Array.isArray((item as any).levels) ? (item as any).levels : [];
      return {
        paint: typeof (item as any).paint === "string" ? (item as any).paint : "",
        neon: typeof (item as any).neon === "string" ? (item as any).neon : "",
        rim: typeof (item as any).rim === "string" ? (item as any).rim : "",
        levels: [0, 1, 2].map((j) => boundedNumber(levels[j], 0, 0, 5)),
      };
    });
    const best = Array.isArray(raw.best) ? raw.best : [];
    return {
      ...defaults,
      ...raw,
      car: Math.floor(boundedNumber(raw.car, defaults.car, 0, cars.length - 1)),
      tunes,
      coins: Math.floor(boundedNumber(raw.coins, defaults.coins, 0, 999999999)),
      gems: Math.floor(boundedNumber(raw.gems, defaults.gems, 0, 9999999)),
      quality: Math.floor(boundedNumber(raw.quality, defaults.quality, 0, 2)),
      control: Math.floor(boundedNumber(raw.control, defaults.control, 0, 2)),
      size: boundedNumber(raw.size, defaults.size, 60, 150),
      opacity: boundedNumber(raw.opacity, defaults.opacity, 20, 100),
      sensitivity: boundedNumber(raw.sensitivity, defaults.sensitivity, 10, 100),
      races: Math.floor(boundedNumber(raw.races, defaults.races, 0, 99999999)),
      claimed: Math.floor(boundedNumber(raw.claimed, defaults.claimed, 0, 99999999)),
      wins: Math.floor(boundedNumber(raw.wins, defaults.wins, 0, 99999999)),
      best: [0, 1, 2, 3].map((i) => boundedNumber(best[i], 0, 0, 999999)),
      volume: typeof raw.volume === "boolean" ? raw.volume : defaults.volume,
      music: typeof raw.music === "boolean" ? raw.music : defaults.music,
      voice: typeof raw.voice === "boolean" ? raw.voice : defaults.voice,
      day: typeof raw.day === "string" ? raw.day : defaults.day,
    };
  } catch {
    return { ...defaults, tunes: defaults.tunes.map((t) => ({ ...t, levels: [...t.levels] })), best: [...defaults.best] };
  }
};
export function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (document.documentElement.requestFullscreen)
    document.documentElement
      .requestFullscreen()
      .catch(() => window.open(location.href, "_blank"));
  else window.open(location.href, "_blank");
}
export function sound(name: string, volume = 0.55) {
  const a = new Audio(
    "/audio/" + name + (name.startsWith("engine") ? ".wav" : ".mp3"),
  );
  a.volume = volume;
  a.play().catch(() => {});
  return a;
}
export function say(text: string) {
  if ("speechSynthesis" in window) {
    let msg = new SpeechSynthesisUtterance(text);
    msg.lang = "ar-EG";
    speechSynthesis.speak(msg);
  }
}
export const time = (v: number) =>
  Math.floor(v / 60) + ":" + (v % 60).toFixed(2).padStart(5, "0");
export function motor(save: Save) {
  const loops = ["engine-lo", "engine-hi", "nos"].map((n) => {
    let a = sound(n, 0);
    a.loop = true;
    a.preservesPitch = false;
    return a;
  });
  let ctx = new AudioContext(),
    beat = -1;
  function note(
    freq: number,
    duration: number,
    level: number,
    type: OscillatorType = "triangle",
    end = freq,
  ) {
    let o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    o.frequency.exponentialRampToValueAtTime(end, ctx.currentTime + duration);
    g.gain.value = level;
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + duration);
  }
  return {
    update(
      r: number,
      t: number,
      boost: boolean,
      drift: boolean,
      cop: boolean,
      paused: boolean,
    ) {
      loops.forEach((a, i) => {
        a.volume =
          paused || !save.volume
            ? 0
            : [0.45 * (1 - r), 0.53 * r, boost ? 0.4 : 0][i];
        a.playbackRate = (0.52 + r * 1.04) * (1 + (save.car % 4) * 0.065);
      });
      if (paused) return;
      let b = Math.floor(t * 8);
      if (b !== beat) {
        beat = b;
        if (save.music) {
          note(
            [55, 110, 55, 82, 49, 98, 65, 73][b % 8] || 55,
            0.18,
            0.07,
            "sawtooth",
          );
          if (b % 4 === 0) note(165, 0.24, 0.28, "sine", 28);
        }
        if (save.volume && drift)
          note(850 + Math.random() * 200, 0.22, 0.035, "sawtooth", 650);
        if (save.volume && cop && b % 4 === 0)
          note(b % 8 ? 900 : 600, 0.6, 0.055, "sine", b % 8 ? 600 : 900);
      }
    },
    stop() {
      loops.forEach((a) => a.pause());
      ctx.close();
    },
  };
}
