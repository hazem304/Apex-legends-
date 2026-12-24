import * as T from "three";
import { cars, fullscreen, motor, say, sound, type Save } from "./data";
import { stage, texture, vehicle, glow } from "./visuals";
export const initial = {
  speed: 0,
  rpm: 1,
  gear: 0,
  progress: 0,
  rank: 8,
  count: 8,
  t: 0,
  nitro: 100,
  boost: 0,
  drift: 0,
  air: 0,
  smash: 0,
  top: 0,
  points: 0,
  shield: 100,
  defend: 0,
  cam: 0,
  heat: 1,
  infect: 18,
  notice: "",
  loading: true,
  finish: false,
  temp: 32,
  spin: 0,
  impact: 0,
  steer: 0,
  lap: 1,
  positions: [] as number[],
  pursuit: 0,
  damage: 0,
  nearMisses: 0,
  overtakes: 0,
};
export type Hud = typeof initial;
type Car = Awaited<ReturnType<typeof vehicle>>;
const clamp = T.MathUtils.clamp,
  pi = Math.PI;
function asphalt(track: number) {
  let map = texture(1024, 1024, (c) => {
    let d = c.createImageData(1024, 1024);
    for (let i = 0; i < d.data.length; i += 4) {
      let x = (i / 4) % 1024,
        y = Math.floor(i / 4096),
        s =
          (track === 1 ? 24 : 65) +
          Math.random() * 34 +
          5 * Math.sin(x * 0.13) +
          3 * Math.sin(x * 0.32 + y * 0.003) -
          13 * Math.cos(x * 0.049);
      d.data.set([s, s + 1, s + 7, 255], i);
    }
    c.putImageData(d, 0, 0);
    for (let x of [70, 950, 292, 512, 732]) {
      c.fillStyle = "#eeeef4";
      c.fillRect(x, 0, 7, x === 70 || x === 950 ? 1024 : 360);
    }
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 2 ? "white" : track === 1 ? "#00d5ff" : "#f84313";
      for (let x of [10, 976]) c.fillRect(x, i * 64, 38, 64);
    }
    if (track === 1) {
      for (let x of [40, 970, 350, 660]) {
        let g = c.createRadialGradient(x, 450, 0, x, 450, 235);
        g.addColorStop(0, x < 512 ? "#00cdff60" : "#ff138960");
        g.addColorStop(1, "transparent");
        c.fillStyle = g;
        c.fillRect(0, 0, 1024, 1024);
      }
    }
  });
  map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}
export function play(
  host: HTMLDivElement,
  save: Save,
  track: number,
  mode: number,
  update: (h: Hud) => void,
  pause: (p: number) => void,
) {
  const night = track === 1,
    { scene, renderer, cam, dispose } = stage(host, save.quality, night),
    audio = motor(save),
    s = { ...initial, t: -3 },
    tune = save.tunes[save.car],
    length = mode === 1 ? 16000 : 3600,
    maximum = cars[save.car].max + tune.levels[0] * 7,
    keys = new Set<string>(),
    ghostKey = "ghost" + track;
  const record: number[][] = [];
  // Storage can be disabled or contain stale/corrupt data (private mode, quota,
  // older game versions). A bad ghost must never prevent the race from loading.
  const readGhost = (): number[][] => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(ghostKey) || "[]");
      if (!Array.isArray(value)) return [];
      return value.filter(
        (entry): entry is number[] =>
          Array.isArray(entry) &&
          entry.length >= 2 &&
          entry.length <= 4 &&
          entry.every((n) => typeof n === "number" && Number.isFinite(n)),
      );
    } catch {
      return [];
    }
  };
  const ghost = readGhost();
  s.count = s.rank = mode === 4 ? 1 : 8;
  let stopped = false,
    paused = 0,
    frame = 0,
    last = 0,
    tick = 0,
    z = 0,
    x = 0,
    vx = 0,
    y = 0,
    vy = 0,
    boost = 0,
    slow = 0,
    cool = 0,
    until = 0,
    spin = 0,
    roll = 0,
    elim = 20,
    angle = 2.5,
    zoom = 6,
    height = 2,
    tilt = 0,
    lastShift = -1,
    lastNOS = -1,
    backfire = 0,
    fxClock = 0,
    driftFxClock = 0,
    policeAttackClock = 0,
    infected = mode === 5,
    blink = 0;
  let player: Car;
  let applyPlayerDamage = (_value: number) => {};
  const fx = (name: string) => save.volume && sound(name),
    message = (text: string, voice = false) => {
      s.notice = text;
      until = s.t + 1.45;
      if (voice && save.voice) say(text);
    },
    feedback = () => navigator.vibrate?.(25),
    hitDamage = (amount: number) => {
      s.damage = clamp(s.damage + amount, 0, 100);
      applyPlayerDamage(s.damage / 100);
    };
  const sky = new T.TextureLoader().load("/sky" + track + ".jpg");
  sky.colorSpace = T.SRGBColorSpace;
  scene.background = sky;
  scene.fog = new T.Fog(
    [0xbccfe6, 0x322846, 0xfac792, 0xb7dce5][track],
    60,
    280,
  );
  const path = (d: number) =>
      28 * Math.sin(d * 0.009 + track) + 17 * Math.sin(d * 0.016 + track * 2),
    roadX = (d: number) =>
      path(d) - path(z) - (d - z) * (path(z + 1) - path(z)),
    slope = (d: number) => roadX(d + 1) - roadX(d);
  function mesh(g: T.BufferGeometry, color: string, map?: T.Texture) {
    let o = new T.Mesh(
      g,
      new T.MeshBasicMaterial({ color, map: map || null, side: T.DoubleSide }),
    );
    scene.add(o);
    return o;
  }
  const floor = mesh(
    new T.PlaneGeometry(950, 950),
    ["#b9c2c9", "#141126", "#d4a169", "#979899"][track],
  );
  floor.rotation.x = -pi / 2;
  floor.position.y = -0.1;
  const surface = asphalt(track),
    road = mesh(new T.PlaneGeometry(20, 360, 1, 120), "white", surface);
  surface.repeat.y = 24;
  road.rotation.x = -pi / 2;
  road.position.z = -135;
  road.frustumCulled = false;
  const railMap = texture(512, 64, (c) => {
    c.fillStyle = "#20232c";
    c.fillRect(0, 0, 512, 64);
    c.fillStyle = night ? "#00efff" : "#ff6a00";
    c.fillRect(0, 0, 512, 6);
    c.fillStyle = "#eee";
    c.font = "italic 900 38px Arial";
    c.fillText("APEX    ///    RACING     >>>", 12, 48);
  });
  railMap.wrapS = T.RepeatWrapping;
  railMap.repeat.x = 42;
  const rails = [-1, 1].map(() => {
    let o = mesh(new T.PlaneGeometry(360, 1, 120, 1), "white", railMap);
    o.frustumCulled = false;
    return o;
  });
  const railUV = rails[0].geometry.attributes.uv;
  for (let i = 0; i < railUV.count; i++) railUV.setX(i, 1 - railUV.getX(i));
  const signs = Array.from({ length: 48 }, (_, i) => {
    let side = i % 2 ? 1 : -1,
      pole = mesh(new T.BoxGeometry(0.13, 7, 0.13), "#343545"),
      light = mesh(
        new T.BoxGeometry(3, 0.13, 0.32),
        night ? (side > 0 ? "#ff00ee" : "#15ffff") : "#ffffff",
      ),
      banner = mesh(
        new T.BoxGeometry(1.65, 4.5, 0.08),
        night ? "#aa46ff" : i % 4 < 2 ? "#ff5600" : "#232637",
      );
    return { side, pole, light, banner };
  });
  const scenery = new T.TextureLoader().load("/prop" + track + ".webp");
  scenery.colorSpace = T.SRGBColorSpace;
  const grove = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: scenery,
        alphaTest: 0.45,
        side: T.DoubleSide,
      }),
      96,
    ),
    dummy = new T.Object3D();
  grove.frustumCulled = false;
  scene.add(grove);
  const tunnel = Array.from({ length: track === 0 ? 18 : 0 }, (_, i) => {
    const tube = mesh(
      new T.CylinderGeometry(11, 11, 7, 28, 1, true, Math.PI / 2, Math.PI),
      i % 3 ? "#363e49" : "#515966",
    );
    tube.rotation.order = "YXZ";
    tube.rotation.x = Math.PI / 2;
    const lamp = mesh(new T.BoxGeometry(5, 0.16, 0.6), "#ffe6b6");
    return { tube, lamp };
  });
  const beamTexture = texture(256, 512, (c) => {
    let g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, "#ffffff00");
    g.addColorStop(0.42, "#eefaff33");
    g.addColorStop(0.91, "#eafaffaa");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(256, 0);
    c.lineTo(165, 512);
    c.lineTo(91, 512);
    c.fill();
  });
  const beams = [-1, 1].map(() => {
    const o = mesh(new T.PlaneGeometry(7, 15), "#e6faff", beamTexture);
    o.material.transparent = true;
    o.material.depthWrite = false;
    o.material.blending = T.AdditiveBlending;
    o.rotation.x = -pi / 2;
    return o;
  });
  const fragments = Array.from({ length: 16 }, (_, i) => {
    const piece = mesh(
      new T.TetrahedronGeometry(0.09 + (i % 4) * 0.053),
      i % 3 ? "#282935" : "#b5bbc9",
    );
    piece.visible = false;
    return piece;
  });
  let impactX = 0,
    impactZ = 0,
    impactTime = 0;
  const rampMap = texture(256, 256, (c) => {
    c.fillStyle = "#292832";
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = "#ff8600";
    c.lineWidth = 20;
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(0, i * 58);
      c.lineTo(128, i * 58 - 40);
      c.lineTo(256, i * 58);
      c.stroke();
    }
  });
  const ramp = mesh(new T.PlaneGeometry(5.5, 13), "white", rampMap);
  ramp.rotation.x = -pi / 2 + 0.16;
  let rampZ = 240,
    rampX = 0;
  const cones = Array.from({ length: 10 }, () =>
      mesh(new T.ConeGeometry(0.34, 1.1, 14), "#ff5710"),
    ),
    gates = [-1, 1].map(() =>
      mesh(new T.BoxGeometry(0.3, 5, 0.35), mode === 2 ? "#ff2020" : "#00ffff"),
    );
  const repairOrb = mesh(new T.IcosahedronGeometry(0.58, 1), "#55ffad");
  repairOrb.material = new T.MeshStandardMaterial({
    color: "#55ffad",
    emissive: "#12b86a",
    emissiveIntensity: 1.8,
    metalness: 0.18,
    roughness: 0.22,
  });
  const repairRing = mesh(new T.TorusGeometry(0.82, 0.045, 8, 28), "#a6ffcf");
  repairRing.material = new T.MeshBasicMaterial({ color: "#a6ffcf", transparent: true, opacity: 0.8 });
  repairRing.rotation.x = Math.PI / 2;
  let repairZ = 420;
  let gateZ = 140,
    gateX = 3;
  const finish = mesh(
    new T.BoxGeometry(21, 1.7, 0.3),
    "white",
    texture(512, 64, (c) => {
      c.fillStyle = "black";
      c.fillRect(0, 0, 512, 64);
      c.fillStyle = "white";
      c.font = "900 italic 49px sans-serif";
      c.fillText("FINISH", 161, 51);
      for (let i = 0; i < 32; i++)
        if (i < 8 || i >= 24)
          for (let j = 0; j < 4; j++)
            if ((j + i) % 2) c.fillRect(i * 16, j * 16, 16, 16);
    }),
  );
  const particles = Array.from({ length: 58 }, () => {
    let o = glow("#ffaa33", 0.16, 0.12);
    o.visible = false;
    scene.add(o);
    return { o, life: 0, dx: 0, dy: 0, dz: 0 };
  });
  let pIndex = 0;
  function burst(
    n: number,
    a: number,
    b: number,
    h: number,
    color: string,
    smoke = false,
  ) {
    for (let i = 0; i < n; i++) {
      let p = particles[pIndex++ % particles.length];
      p.o.position.set(a, h, b);
      p.o.material.color.set(color);
      p.o.scale.setScalar(smoke ? 1.05 : 0.08 + Math.random() * 0.32);
      p.dx = (Math.random() - 0.5) * (smoke ? 2 : 13);
      p.dy = Math.random() * (smoke ? 1 : 10);
      p.dz = Math.random() * 6;
      p.life = 0.68;
      p.o.visible = true;
    }
  }
  const marks = Array.from({ length: 100 }, () => {
    let o = mesh(new T.PlaneGeometry(0.26, 2.4), "#1e1d22");
    o.rotation.x = -pi / 2;
    o.visible = false;
    return o;
  });
  let mark = 0,
    prevMark = 0;
  const ring = mesh(new T.RingGeometry(1, 1.04, 60), "#00eeff");
  ring.rotation.x = -pi / 2;
  const bots: {
    car: Car;
    d: number;
    x: number;
    id: number;
    out: boolean;
    hit: number;
    badge: HTMLDivElement;
    lights: T.Sprite[];
    nearCooldown: number;
    passed: boolean;
  }[] = [];
  async function load() {
    player = await vehicle(save.car, save);
    applyPlayerDamage = player.setDamage;
    if (stopped) return player.dispose();
    scene.add(player.root);
    const ids = [1, 2, 3, 4, 5, 7, 9, 0, 6, 8].filter((id) => id !== save.car);
    await Promise.all(
      Array.from(
        { length: mode === 4 ? (ghost.length ? 1 : 0) : 7 },
        async (_, i) => {
          const car = await vehicle(mode === 4 ? save.car : ids[i], save, true);
          if (stopped) return car.dispose();
          scene.add(car.root);
          let badge = document.createElement("div");
          badge.className = "badge";
          host.append(badge);
          let lights: T.Sprite[] = [];
          if (mode === 2 && i < 3)
            lights = ["#006aff", "#ff1212"].map((c, j) => {
              let l = glow(c, 1.3, 0.48);
              l.position.set(j ? 0.4 : -0.4, 1.37, 0);
              car.pivot.add(l);
              return l;
            });
          if (mode === 4)
            car.pivot.traverse((o) => {
              if (o instanceof T.Mesh) {
                o.material.transparent = true;
                o.material.opacity = 0.35;
              }
            });
          bots.push({
            car,
            d: 9 + i * 6,
            x: [-2, 3, -6, 0, 6, -3, 3][i],
            id: i,
            out: false,
            hit: 0,
            badge,
            lights,
            nearCooldown: 0,
            passed: false,
          });
        },
      ),
    );
    if (stopped) return;
    s.loading = false;
    last = performance.now();
    fx("start");
    frame = requestAnimationFrame(loop);
  }
  load().catch((e) => {
    console.error(e);
    if (!stopped) update({ ...s, notice: "تعذّر تحميل ملفات السيارة" });
  });
  function setPause(p: number) {
    const wasPaused = paused > 0;
    paused = p;
    keys.clear();
    pause(p);
    audio.update(0, 0, false, false, false, true);
    if (p > 0) {
      // Do not keep rendering an unchanged 3D scene while a pause overlay is up
      // or the tab is in the background.
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    } else if (wasPaused && !stopped && !s.finish && !s.loading && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  }
  function press(k: string) {
    if (k === "KeyF") return fullscreen();
    if (s.finish || s.loading) return;
    if (k === "Escape" || k === "Pause") return setPause(paused ? 0 : 1);
    if (k === "KeyP") return setPause(paused === 2 ? 0 : 2);
    if (paused || keys.has(k)) return;
    keys.add(k);
    if (k === "KeyC") s.cam = (s.cam + 1) % 3;
    if (k === "KeyR") {
      x = vx = y = vy = 0;
      s.speed *= 0.75;
    }
    if (k === "KeyB") keys.add(k);
    if (s.t < 0) return;
    if (k === "Space" && (s.nitro >= 18 || infected || s.t - lastNOS < 0.35)) {
      let dbl = s.t - lastNOS < 0.35;
      s.boost = dbl ? (s.nitro >= 70 ? 3 : 2) : 1;
      boost = (dbl ? 2.8 : 1.7) + tune.levels[2] * 0.18;
      s.nitro = infected
        ? 100
        : Math.max(0, s.nitro - (s.boost === 3 ? 75 : 18));
      lastNOS = s.t;
      message(["", "نيترو", "نيترو مثالي!", "موجة الصدمة!"][s.boost]);
      fx("whoosh");
      feedback();
    }
    if (k.startsWith("Shift")) {
      if (s.t - lastShift < 0.34 && spin <= 0) {
        spin = 0.8;
        s.points += 150;
        message("دوران 360°  +150");
      }
      lastShift = s.t;
    }
    if (k === "KeyE" && s.shield >= 100) {
      s.defend = 4;
      s.shield = 0;
      fx("stunt");
      message("الدرع مفعّل");
    }
  }
  const release = (k: string) => keys.delete(k),
    down = (e: KeyboardEvent) => {
      if (!e.repeat) press(e.code);
    },
    up = (e: KeyboardEvent) => release(e.code),
    orientation = (e: DeviceOrientationEvent) => {
      tilt = clamp(((e.gamma || 0) * save.sensitivity) / 1200, -1, 1);
    },
    blur = () => {
      if (!paused && !s.finish && !s.loading) setPause(1);
    },
    visibility = () => {
      // Mobile browsers may suspend rendering without reliably firing blur.
      if (document.hidden && !paused && !s.finish && !s.loading) setPause(1);
    };
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("deviceorientation", orientation);
  window.addEventListener("blur", blur);
  document.addEventListener("visibilitychange", visibility);
  function end() {
    s.finish = true;
    s.progress = Math.min(100, s.progress);
    audio.update(0, 0, false, false, false, true);
    if (mode === 4 && (!ghost.length || s.t < ghost.length * 0.1)) {
      try {
        localStorage.setItem(ghostKey, JSON.stringify(record));
      } catch {
        // A full or unavailable storage area should not interrupt the result.
      }
    }
    if (s.rank === 1) {
      message("المركز الأول!", true);
      fx("coin");
    }
    update({ ...s });
  }
  function loop(now: number) {
    if (stopped || paused > 0) {
      frame = 0;
      return;
    }
    frame = requestAnimationFrame(loop);
    let real = Math.min(0.1, (now - last) / 1000);
    last = now;
    let dt = paused || s.finish ? 0 : real * (slow > 0 ? 0.19 : 1);
    slow -= real;
    cool -= dt;
    s.impact = Math.max(0, s.impact - real * 2.8);
    blink += real;
    if (s.t < 0 && Math.floor(s.t) !== Math.floor(s.t + dt)) {
      fx("beep");
      if (s.t + dt >= 0) message("انطلق!", true);
    }
    s.t += dt;
    if (s.t < 0) dt = 0;
    if (s.t > until) s.notice = "";
    let brake = keys.has("KeyS") || keys.has("ArrowDown"),
      drift = keys.has("ShiftLeft") || keys.has("ShiftRight"),
      accelerate = keys.has("ArrowUp") || keys.has("KeyW"),
      direction =
        Number(keys.has("ArrowRight") || keys.has("KeyD")) -
          Number(keys.has("ArrowLeft") || keys.has("KeyA")) ||
        (save.control === 1 ? tilt : 0),
      draft = bots.some(
        (b) => !b.out && b.d > z + 4 && b.d < z + 23 && Math.abs(b.x - x) < 1.6,
      );
    boost -= dt;
    if (boost <= 0) s.boost = 0;
    spin = Math.max(0, spin - dt);
    s.defend = Math.max(0, s.defend - dt);
    s.shield = Math.min(100, s.shield + dt * 4);
    s.heat = clamp(1 + Math.floor(s.t / 10), 1, 5);
    let grip =
      (night ? 0.72 : track === 0 ? 0.84 : 1) *
      (1 + tune.levels[1] * 0.09) *
      (s.temp > 105 ? 0.8 : 1) *
      (1 - s.damage * 0.0022);
    s.temp = clamp(s.temp + dt * (drift ? 12 : -3), 32, 130);
    if (save.control === 2 && !direction)
      direction = clamp(-x * 0.5 + slope(z + 14) * 5, -1, 1);
    // Shape steering input to remove tiny accidental touch/tilt movements,
    // while keeping a progressive response for deliberate steering.
    const steerMagnitude = Math.abs(direction);
    const steerInput = steerMagnitude < 0.055
      ? 0
      : Math.sign(direction) * Math.pow(steerMagnitude, 0.88);
    // Reduce lateral authority gradually at high speed so the car does not
    // snap across lanes, but retain extra authority while drifting.
    const speedSteer = clamp(1 - s.speed / 760, 0.68, 1);
    const steerTarget = steerInput * (drift ? 13 : 10) * speedSteer;
    // Exponential response keeps steering feel consistent across frame rates.
    // The previous linear clamp reacted noticeably differently on 30 FPS phones
    // versus 60/120 FPS devices, especially during quick lane changes.
    const steerResponse = 1 - Math.exp(-dt * grip * (drift ? 3.2 : 5.4));
    vx += (steerTarget - slope(z + 10) * 25 - vx) * steerResponse;
    x += vx * dt;
    s.steer = vx / 12;
    if (Math.abs(x) > 9) {
      x = clamp(x, -9, 9);
      vx *= -0.42;
      if (cool <= 0) {
        if (!s.defend) s.speed *= 0.64;
        slow = 0.3;
        cool = 0.85;
        fx("crash");
        feedback();
        s.impact = 1;
        hitDamage(14);
        burst(24, x, 0, 0.65, "#ff8525");
        burst(10, x, -0.5, 0.9, "#fff2c7");
      }
    }
    let limit =
      maximum * (1 - s.damage * 0.00075) + (draft ? 18 : 0) + s.boost * 36 - (Math.abs(x) > 8 ? 60 : 0);
    s.speed = clamp(
      s.speed +
        dt *
          (brake
            ? -125
            : drift
              ? -24
              : s.speed > limit
                ? -52
                : (accelerate ? 76 : 57) + s.boost * 60 - s.speed / 8),
      0,
      maximum + 108,
    );
    let ds = (dt * s.speed) / 3.6;
    z += ds;
    s.top = Math.max(s.top, s.speed);
    s.progress = (100 * z) / length;
    let gear = Math.min(8, Math.ceil(s.speed / (maximum / 8)));
    if (gear > s.gear && s.gear) {
      backfire = 0.115;
      fx("land");
    }
    backfire -= dt;
    s.gear = gear;
    s.rpm +=
      ((gear
        ? Math.min(
            9.45,
            (gear === 1 ? 1 : 4) +
              (s.speed / (maximum / 8) - gear + 1) * (gear === 1 ? 7.8 : 4.9),
          )
        : 1) -
        s.rpm) *
      Math.min(1, real * 18);
    if (drift && s.speed > 12) {
      s.drift += ds;
      s.nitro += dt * 16;
      if (z - prevMark > 0.85 && y < 0.1) {
        prevMark = z;
        for (let a of [-0.82, 0.82]) {
          let o = marks[mark++ % marks.length];
          o.visible = true;
          o.position.set(x + a, 0.026, 1);
          burst(1, x + a, 1.8, 0.3, "#c9c5bc", true);
        }
      }
    } else if (s.drift) {
      s.points += Math.floor(s.drift);
      message("دريفت  +" + Math.floor(s.drift));
      s.drift = 0;
    }
    if (draft && !s.notice) message("تيار هوائي");
    s.nitro = clamp(s.nitro + dt * (draft ? 6 : 1.3), 0, 100);
    marks.forEach((o) => {
      o.position.z += ds;
      if (o.position.z > 18) o.visible = false;
    });
    if (rampZ - z < 6.5 && rampZ > z && Math.abs(x - rampX) < 3 && y === 0) {
      vy = 12 + s.speed * 0.014;
      roll = rampX ? 1 : 0;
      fx("whoosh");
    }
    if (z > rampZ + 8) {
      rampZ += 510;
      rampX = rampX === 0 ? 4 : rampX === 4 ? -4 : 0;
    }
    if (vy || y) {
      vy -= 19 * dt;
      y += vy * dt;
      s.air += dt;
      if (y <= 0) {
        y = vy = roll = 0;
        fx("land");
        s.nitro = Math.min(100, s.nitro + 23);
        message("هبوط مثالي!  +200");
        s.points += 200;
      }
    }
    if (mode === 5 && dt) {
      s.infect -= dt;
      if (s.infect < 0) {
        if (infected) {
          s.rank = 8;
          end();
        } else {
          infected = true;
          s.infect = 18;
          message("أنت مصاب!");
        }
      }
    }
    if (mode === 4 && dt && record.length <= s.t * 10) record.push([z, x]);
    let active = bots.filter((b) => !b.out);
    const policeUnits = mode === 2 ? active.filter((b) => b.id < 3) : [];
    const nearestPolice = policeUnits.reduce(
      (best, b) => Math.min(best, Math.hypot(b.d - z, (b.x - x) * 1.7)),
      180,
    );
    if (mode === 2) {
      const pressure = clamp((82 - nearestPolice) * 1.55 + s.heat * 7, 0, 100);
      s.pursuit = clamp(s.pursuit + (pressure - s.pursuit) * Math.min(1, dt * 1.8), 0, 100);
      policeAttackClock = Math.max(0, policeAttackClock - dt);
      if (s.pursuit > 72 && policeAttackClock <= 0 && s.t > 8) {
        policeAttackClock = 8.5;
        message("تحذير: الشرطة تحاول تطويقك!");
      }
    } else {
      s.pursuit = 0;
    }
    s.rank = mode === 4 ? 1 : 1 + active.filter((b) => b.d > z).length;
    s.count = mode === 4 ? 1 : active.length + 1;
    if (mode === 1 && !s.finish && s.t >= elim) {
      elim += 20;
      if (s.rank === s.count) end();
      else {
        let loser = active.sort((a, b) => a.d - b.d)[0];
        loser.out = true;
        loser.badge.hidden = true;
        loser.car.root.visible = false;
        message("تم إقصاء المنافس الأخير");
        if (active.length === 1) end();
      }
    }
    if (z >= length && !s.finish) end();
    if (!s.finish)
      audio.update(s.rpm / 10, s.t, !!s.boost, drift, mode === 2, !!paused);
    let photo = paused === 2 || s.finish,
      back = keys.has("KeyB"),
      inside = s.cam === 1 && !back && !photo;
    player.dynamics(ds, s.speed, brake);
    player.root.visible = !inside;
    player.root.position.x = x;
    player.pivot.position.y = y;
    player.pivot.rotation.set(
      brake ? -0.044 : s.boost ? 0.033 : 0,
      -vx * (drift ? 0.047 : 0.016) + (spin * pi * 2) / 0.8,
      roll ? (1 - vy / 16) * pi : vx * 0.007,
    );
    player.lamps.forEach((l) =>
      l.scale.set(brake ? 1 : 0.67, brake ? 0.4 : 0.15, 1),
    );
    player.flames.forEach((l) => {
      l.visible = !!s.boost || backfire > 0;
      l.material.color.set(
        s.boost === 3 ? "#fa00ff" : s.boost === 1 ? "#00dcff" : "#ff8121",
      );
      l.scale.set(0.36 + Math.random() * 0.28, 0.48 + Math.random() * 0.42, 1);
    });
    // Short, pooled exhaust bursts add a visible trail without allocating meshes per frame.
    fxClock -= real;
    if (s.boost && fxClock <= 0) {
      fxClock = s.boost === 3 ? 0.045 : 0.075;
      const color = s.boost === 3 ? "#ff42f5" : s.boost === 1 ? "#20dfff" : "#ff9b32";
      burst(s.boost === 3 ? 4 : 2, x + (Math.random() - 0.5) * 0.62, -1.25, 0.42, color);
    }
    driftFxClock -= real;
    if (drift && s.speed > 35 && driftFxClock <= 0) {
      driftFxClock = 0.13;
      burst(2, x + (vx < 0 ? 0.9 : -0.9), 0.8, 0.28, "#b9c5d0", true);
    }
    if (infected) {
      player.neon.visible = true;
      player.neon.material.color.set("#26ff36");
    }
    ring.visible = s.defend > 0 || s.boost === 3;
    ring.position.set(x, 0.08, 0);
    ring.scale.setScalar(s.defend ? 2.9 : 2 + ((blink * 9) % 6));
    let dist = cam.aspect < 1 ? 10.5 : 7.85,
      eye = s.cam === 2 ? 3.65 : 2.35;
    cam.fov = 52 + s.speed * 0.026 + s.boost * 2.8 + (cam.aspect < 1 ? 12 : 0);
    cam.updateProjectionMatrix();
    if (photo) {
      if (s.finish) angle += real * 0.5;
      cam.position.set(
        x + zoom * Math.sin(angle),
        height + y,
        zoom * Math.cos(angle),
      );
      cam.lookAt(x, y + 0.7, 0);
    } else {
      cam.position.set(
        x * 0.94,
        inside ? 1.16 + y : eye + y * 0.48,
        back
          ? -dist
          : inside
            ? -0.38
            : dist + (s.cam === 2 ? 2 : 0) - Math.max(0, slow) * 3,
      );
      cam.lookAt(
        x + roadX(z + 18) * 0.45 + (slow > 0 ? (impactX - x) * 0.62 : 0),
        inside ? 0.72 + y : y * 0.29 - 1.15,
        back ? 17 : -17,
      );
      cam.rotateZ(-vx * (drift ? 0.011 : 0.002));
    }
    if (!photo && s.impact > 0.015) {
      const kick = s.impact * (0.045 + Math.min(1, s.speed / 180) * 0.075);
      cam.position.x += Math.sin(s.t * 91) * kick;
      cam.position.y += Math.cos(s.t * 117) * kick * 0.62;
      cam.position.z += Math.sin(s.t * 73) * kick * 0.35;
    }
    cam.updateMatrixWorld();
    sky.repeat.set(0.86, 1.85);
    sky.offset.set(0.07 + Math.sin(z * 0.009) * 0.061, -0.85);
    for (let i = 0; i <= 120; i++) {
      let d = 315 - i * 3,
        a = roadX(z + d);
      for (let j = 0; j < 2; j++) {
        road.geometry.attributes.position.setX(i * 2 + j, a + 20 * j - 10);
        let pos = rails[j].geometry.attributes.position;
        for (let k = 0; k < 2; k++)
          pos.setXYZ(i + 121 * k, a + 20 * j - 10, 1 - k, -d);
      }
    }
    for (let o of [road, ...rails])
      o.geometry.attributes.position.needsUpdate = true;
    surface.offset.y = (z - 45) / 24;
    railMap.offset.x = (z * 42) / 360;
    signs.forEach(({ side, pole, light, banner }, i) => {
      let d = ((Math.floor(i / 2) * 14 - (z % 336) + 364) % 336) - 28,
        a = roadX(z + d) + 10.3 * side;
      pole.position.set(a, 3.5, -d);
      light.position.set(a - 1.4 * side, 7, -d);
      banner.position.set(a + 0.7 * side, 3, -d - 2);
      banner.rotation.y = -side * 0.68;
    });
    for (let i = 0; i < 96; i++) {
      const side = i % 2 ? 1 : -1,
        d =
          ((Math.floor(i / 2) * 6 + Math.sin(i * 3) * 3 - (z % 288) + 316) %
            288) -
          28,
        h = [11, 44, 13, 9][track] * (1 + Math.sin(i * 13) * 0.33);
      dummy.position.set(
        roadX(z + d) + side * (13 + h * 0.24 + (i % 5) * 3),
        h * 0.46,
        -d,
      );
      dummy.scale.set(h * 0.55, h, 1);
      dummy.rotation.y = -side * 0.36;
      dummy.updateMatrix();
      grove.setMatrixAt(i, dummy.matrix);
    }
    grove.instanceMatrix.needsUpdate = true;
    const entrance = Math.floor((z + 390) / 1250) * 1250 + 635;
    tunnel.forEach(({ tube, lamp }, i) => {
      const d = entrance + i * 6;
      tube.position.set(roadX(d), 0, z - d);
      tube.rotation.y = -Math.atan(slope(d));
      lamp.position.set(roadX(d), 10.35, z - d);
    });
    beams.forEach((o, i) => {
      o.visible =
        night || (track === 0 && entrance - z < 17 && entrance - z > -112);
      o.position.set(x + (i ? 0.86 : -0.86), 0.046, -9);
    });
    if (impactTime > 0) {
      impactTime -= dt;
      fragments.forEach((p, i) => {
        const life = 1 - impactTime;
        p.visible = life < 1;
        p.rotation.x += dt * 11;
        p.rotation.z += dt * 7;
        p.position.set(
          impactX + Math.sin(i * 33) * life * 5,
          0.35 + Math.sin(life * pi) * (1 + (i % 5) * 0.65),
          z - impactZ + Math.cos(i) * life * 6,
        );
      });
    }
    ramp.position.set(roadX(rampZ) + rampX, 1, rampZ * -1 + z);
    ramp.rotation.order = "YXZ";
    ramp.rotation.y = -Math.atan(slope(rampZ));
    finish.position.set(roadX(length), 4, z - length);
    gates.forEach((o, i) => {
      o.visible = mode === 3 || mode === 2;
      o.position.set(
        roadX(gateZ) + gateX + (i ? 2.8 : -2.8),
        mode === 2 ? 0.38 : 2.5,
        z - gateZ,
      );
      o.scale.set(mode === 2 ? 13 : 1, mode === 2 ? 0.16 : 1, 1);
    });
    if (z > gateZ) {
      if (mode === 3 && Math.abs(x - gateX) < 2.8 && drift) {
        s.points += 500;
        message("بوابة دريفت  +500");
        fx("coin");
      }
      if (
        mode === 2 &&
        Math.abs(Math.abs(x - gateX) - 2.8) < 2.8 &&
        !s.defend &&
        y < 1
      ) {
        s.speed *= 0.48;
        hitDamage(12);
        fx("crash");
        slow = 0.3;
      }
      gateZ += mode === 2 ? 270 - 25 * s.heat : 160;
      gateX = -gateX;
    }
    const repairDistance = repairZ - z;
    repairOrb.visible = repairRing.visible = repairDistance > -3 && repairDistance < 190;
    repairOrb.position.set(roadX(repairZ), 1.05 + Math.sin(blink * 3) * 0.16, z - repairZ);
    repairRing.position.set(roadX(repairZ), 0.16, z - repairZ);
    repairOrb.rotation.y += real * 1.8;
    repairRing.rotation.z -= real * 0.8;
    if (Math.abs(repairDistance) < 2.2 && Math.abs(x - roadX(repairZ)) < 2.15 && y < 1.8) {
      s.damage = Math.max(0, s.damage - 32);
      s.shield = Math.min(100, s.shield + 18);
      applyPlayerDamage(s.damage / 100);
      message(s.damage > 0 ? "إصلاح سريع! -32 ضرر" : "إصلاح الهيكل واستعادة الدرع!");
      fx("coin");
      burst(22, x, -0.2, 1.1, "#55ffad");
      repairZ += 650;
    }
    if (s.damage > 42 && Math.random() < real * (s.damage / 100) * 1.8) {
      burst(2, x + (Math.random() - 0.5) * 0.7, 0.45, 0.65, "#92969d", true);
    }
    cones.forEach((o, i) => {
      let d = 100 + i * 105 - (z % 1050);
      if (d < -5) d += 1050;
      let a = i % 2 ? 6 : -6;
      if (d > 10) o.visible = true;
      o.position.set(roadX(z + d) + a, 0.55, -d);
      if (o.visible && Math.abs(d) < 2.5 && Math.abs(x - a) < 1.25 && y < 1) {
        o.visible = false;
        s.impact = Math.max(s.impact, 0.48);
        burst(16, a, -1, 0.7, "#ff721a");
        burst(7, a, -0.7, 1, "#fff0c2");
        s.nitro = Math.min(100, s.nitro + 12);
        hitDamage(4);
        s.points += 50;
        message("تحطيم  +50");
        fx("cone");
      }
    });
    for (let b of active) {
      let police = mode === 2 && b.id < 3,
        delta = b.d - z;
      if (mode === 4) {
        let sample = ghost[Math.floor(Math.max(0, s.t) * 10)];
        if (sample) [b.d, b.x] = sample;
      } else {
        b.hit = Math.max(0, b.hit - dt);
        if (police && !b.hit) {
          // Police units use distinct pursuit lanes: one pressures the rear,
          // while the other two attempt a controlled flank without snapping.
          // Tactical pursuit: rear unit predicts the player's next lane while
          // flank units narrow the escape corridor as pursuit pressure rises.
          const pressureFactor = clamp(s.pursuit / 100, 0, 1);
          const flank = b.id === 1 ? -3.15 : b.id === 2 ? 3.15 : 0;
          const evasiveRead = clamp(vx * (0.16 + pressureFactor * 0.12), -1.5, 1.5);
          const formationTightness = 1 - pressureFactor * 0.28 - (s.heat >= 4 ? 0.08 : 0);
          const predictedPlayerX = x + clamp(vx * 0.32, -1.4, 1.4);
          const targetX = clamp(
            predictedPlayerX + flank * formationTightness - evasiveRead +
              (b.id === 0 ? (s.pursuit > 58 ? Math.sign(x - b.x) * 1.15 : 0) : Math.sin(s.t * 1.35 + b.id) * 0.45),
            -7.6,
            7.6,
          );
          const chaseSpeed =
            s.speed / 3.6 + (delta > 0 ? -delta * (0.12 + pressureFactor * 0.05) : 7) + s.heat * 2.4 + pressureFactor * 5;
          b.d += dt * clamp(chaseSpeed, 12, 78);
          b.x += (targetX - b.x) * Math.min(1, dt * (1.5 + s.heat * 0.22));
        } else {
          // Adaptive rival pace reacts gently to race position and player pace.
          // It avoids impossible catch-up spikes while keeping the pack competitive.
          const playerPace = clamp(s.speed / Math.max(1, maximum), 0.72, 1.12);
          const positionPressure = clamp((5 - s.rank) * 0.018, -0.045, 0.075);
          const adaptivePace = clamp(0.94 + (playerPace - 0.9) * 0.18 + positionPressure, 0.88, 1.075);
          b.d +=
            dt *
            (b.hit
              ? 18
              : Math.min(
                  17 + s.t * 13,
                  (maximum / 3.6) * (0.83 + b.id * 0.021) * adaptivePace +
                    Math.sin(s.t * 0.6 + b.id) * 4 -
                    clamp(delta * 0.095, -14, 17),
                ));
          const lanes = [-6, -3, 0, 3, 6];
          const laneCost = (lane: number) => {
            let cost = Math.abs(lane - b.x) * 0.24;
            if (delta > 0 && delta < 34) {
              const lateralGap = Math.abs(lane - x);
              if (lateralGap < 2.35) cost += (34 - delta) * (2.35 - lateralGap) * 0.16;
            }
            for (const other of active) {
              if (other === b || Math.abs(other.d - b.d) > 12) continue;
              const gap = Math.abs(lane - other.x);
              if (gap < 2.5) cost += (2.5 - gap) * 2.2;
            }
            return cost;
          };
          const targetLane = lanes.reduce((best, lane) => laneCost(lane) < laneCost(best) ? lane : best, lanes[0]);
          b.x += (targetLane - b.x) * Math.min(1, dt * 1.25);
        }
        b.nearCooldown = Math.max(0, b.nearCooldown - dt);
        if (!police && !b.passed && b.d < z - 2) {
          b.passed = true;
          s.overtakes++;
          s.points += 75;
        }
        if (!police && b.nearCooldown <= 0 && s.speed > 70 && Math.abs(delta) < 3.8) {
          const lateralGap = Math.abs(b.x - x);
          if (lateralGap >= 1.9 && lateralGap <= 4.1) {
            b.nearCooldown = 2.1;
            s.nearMisses++;
            s.points += 100;
            message("مرور قريب! +100");
          }
        }
        if (
          !b.hit &&
          cool <= 0 &&
          Math.abs(delta) < (s.boost === 3 ? 10 : 4.25) &&
          Math.abs(b.x - x) < (s.boost === 3 ? 6 : 1.88) &&
          y < 1.4
        ) {
          slow = 0.31;
          cool = 0.65;
          feedback();
          let slam =
            s.boost ||
            s.defend ||
            spin ||
            Math.abs(b.x) > 6 ||
            vy < -2 ||
            drift;
          if (slam) {
            s.smash++;
            b.hit = 1.65;
            fx("takedown");
            message("تحطيم خصم!", true);
            s.points += 300;
          } else {
            fx("crash");
            hitDamage(police ? 12 : 9);
            s.speed *= 0.81;
            b.x += x > b.x ? -2.2 : 2.2;
            b.x = clamp(b.x, -8, 8);
            vx += x > b.x ? 6 : -6;
          }
          if (mode === 5) {
            infected = false;
            s.infect = 12;
            message("نقلت العدوى!");
          }
          impactX = b.x;
          impactZ = b.d;
          impactTime = 1;
          s.impact = 1;
          burst(35, b.x, -delta, 0.85, slam ? "#ffcf48" : "#ff9434");
          burst(16, b.x, -delta - 0.3, 1.05, "#fff4d6");
        }
      }
      let a = roadX(b.d) + b.x;
      b.car.root.position.set(a, 0, z - b.d);
      b.car.root.visible = Math.abs(delta) < 170;
      b.car.pivot.rotation.set(
        0,
        -Math.atan(slope(b.d)) + b.hit * 5,
        b.hit * 3.8,
      );
      b.car.pivot.position.y = b.hit ? Math.sin((pi * b.hit) / 1.65) * 2 : 0;
      b.lights.forEach((l, i) => (l.visible = Math.floor(blink * 8) % 2 === i));
      let v = new T.Vector3(a, 1.95, z - b.d).project(cam);
      b.badge.hidden =
        photo ||
        v.z > 1 ||
        v.z < 0 ||
        Math.abs(delta) > 65 ||
        Math.abs(v.x) > 1 ||
        b.out;
      b.badge.textContent =
        mode === 4
          ? "الشبح"
          : police
            ? "شرطة"
            : String(
                1 + active.filter((q) => q.d > b.d).length + Number(z > b.d),
              );
      b.badge.style.left = 50 + 50 * v.x + "%";
      b.badge.style.top = 50 - 50 * v.y + "%";
    }
    if (s.finish && Math.random() < 0.15)
      burst(14, x + (Math.random() - 0.5) * 14, -2, 3, "#ffd22a");
    for (let p of particles) {
      if (!p.o.visible) continue;
      let step = s.finish ? real : dt;
      p.life -= step;
      p.o.visible = p.life > 0;
      p.o.position.x += p.dx * step;
      p.o.position.y += p.dy * step;
      p.dy -= 9 * step;
      p.o.position.z += ds + p.dz * step;
      p.o.material.opacity = p.life;
    }
    renderer.render(scene, cam);
    if (now - tick > 42 && !s.finish) {
      tick = now;
      s.positions = active.map((b) => b.d - z);
      update({ ...s });
    }
  }
  return {
    press,
    release,
    setPause,
    orbit(dx: number, dy: number) {
      angle += dx * 0.011;
      height = clamp(height + dy * 0.025, 0.4, 8);
    },
    zoom(d: number) {
      zoom = clamp(zoom + d, 3.5, 13);
    },
    capture() {
      renderer.render(scene, cam);
      let a = document.createElement("a");
      a.download = "APEX.png";
      a.href = renderer.domElement.toDataURL();
      a.click();
    },
    destroy() {
      stopped = true;
      cancelAnimationFrame(frame);
      bots.forEach((b) => b.badge.remove());
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("deviceorientation", orientation);
      audio.stop();
      sky.dispose();
      dispose();
    },
  };
}
