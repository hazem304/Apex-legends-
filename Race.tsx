import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CircleGauge,
  Disc3,
  Download,
  Eye,
  Maximize,
  Minus,
  Pause,
  Plus,
  RotateCcw,
  Shield,
  Video,
  Zap,
  Flame,
} from "lucide-react";
import { initial, play, type Hud } from "./engine";
import { time, tracks, modes, type Save } from "./data";
function Gauge({ h }: { h: Hud }) {
  let pos = (i: number, r: number) => [
    110 + Math.sin(((i * 27 - 135) * Math.PI) / 180) * r,
    110 - Math.cos(((i * 27 - 135) * Math.PI) / 180) * r,
  ];
  return (
    <div className="gauge" dir="ltr">
      {h.drift > 0 && <strong>DRIFT {Math.floor(h.drift)} m</strong>}
      <svg viewBox="0 0 220 220">
        <circle cx="110" cy="110" r="103" fill="#030817be" stroke="#ffffff44" />
        <g transform="rotate(135 110 110)" fill="none" strokeWidth="4">
          <circle
            cx="110"
            cy="110"
            r="106"
            stroke="var(--boost)"
            strokeDasharray={`${h.nitro * 4.99} 700`}
          />
          <circle
            cx="110"
            cy="110"
            r="96"
            stroke="#fff5"
            strokeDasharray="452 700"
          />
          <circle
            cx="110"
            cy="110"
            r="96"
            stroke={h.rpm > 8 ? "red" : "#fff"}
            strokeDasharray={`${h.rpm * 45.2} 700`}
          />
        </g>
        {Array.from({ length: 51 }, (_, i) => {
          let [x, y] = pos(i / 5, 91),
            [a, b] = pos(i / 5, i % 5 ? 86 : 81),
            [tx, ty] = pos(i / 5, 70),
            color = i >= 40 ? "#ff3f44" : "white";
          return (
            <g key={i}>
              <line
                x1={x}
                y1={y}
                x2={a}
                y2={b}
                stroke={color}
                strokeWidth={i % 5 ? 1 : 3}
              />
              {i % 5 === 0 && (
                <text
                  x={tx}
                  y={ty + 5}
                  textAnchor="middle"
                  fill={color}
                  fontSize="15"
                >
                  {i / 5}
                </text>
              )}
            </g>
          );
        })}
        <path
          d="M106 54L110 12L114 54Z"
          transform={`rotate(${h.rpm * 27 - 135} 110 110)`}
          fill="#ff3030"
        />
        {Array.from({ length: 9 }, (_, i) => (
          <rect
            key={i}
            x={76 + i * 8}
            y="57"
            width="5"
            height="4"
            fill={
              h.rpm < i ? "#555" : i < 5 ? "lime" : i < 7 ? "yellow" : "red"
            }
          />
        ))}
        <g fill="white" textAnchor="middle">
          <text x="110" y="75" fontSize="10">
            RPM × 1000
          </text>
          <text
            x="110"
            y="131"
            fontSize="66"
            fill={h.boost ? "var(--boost)" : "white"}
          >
            {Math.round(h.speed)}
          </text>
          <text x="110" y="150" fontSize="15">
            KM/H
          </text>
          <text x="110" y="185" fontSize="33" fill="var(--boost)">
            {h.gear || "N"}
          </text>
        </g>
      </svg>
    </div>
  );
}
export default function Race({
  save,
  track,
  mode,
  exit,
  retry,
  finish,
  next,
  score,
}: {
  save: Save;
  track: number;
  mode: number;
  exit: () => void;
  retry: () => void;
  finish: (h: Hud) => void;
  next: () => void;
  score: number;
}) {
  const host = useRef<HTMLDivElement>(null),
    game = useRef<ReturnType<typeof play> | null>(null),
    [h, set] = useState(initial),
    [pause, setPause] = useState(0),
    [error, fail] = useState(false),
    done = useRef(false);
  useEffect(() => {
    try {
      game.current = play(host.current!, save, track, mode, set, setPause);
    } catch (e) {
      console.error(e);
      fail(true);
    }
    return () => game.current?.destroy();
  }, []);
  useEffect(() => {
    if (h.finish && !done.current) {
      done.current = true;
      finish(h);
    }
  }, [h.finish]);
  const press = (key: string) => game.current?.press(key),
    hold = (key: string) => ({
      onPointerDown: (e: React.PointerEvent) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        press(key);
      },
      onLostPointerCapture: () => game.current?.release(key),
    }),
    tap = (key: string) => {
      press(key);
      game.current?.release(key);
    };
  const colors = ["#1de7ff", "#27dfff", "#ffdf36", "#ff389b"];
  return (
    <div
      className="race"
      style={
        {
          "--boost": colors[h.boost],
          "--control": save.size / 100,
          "--alpha": save.opacity / 100,
        } as React.CSSProperties
      }
    >
      <div
        className="scene"
        ref={host}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (pause === 2 && e.currentTarget.hasPointerCapture(e.pointerId))
            game.current?.orbit(e.movementX, e.movementY);
        }}
        onWheel={(e) => game.current?.zoom(e.deltaY * 0.005)}
      />
      {h.loading ? (
        <div className="loading center">
          <CircleGauge size={52} />
          <h2>
            {error
              ? "يتطلب السباق متصفحًا يدعم WebGL 2"
              : h.notice || tracks[track]}
          </h2>
          {!error && !h.notice && (
            <>
              <div className="loader" />
              جارٍ تجهيز {modes[mode]}…
            </>
          )}
          <button className="sub" onClick={exit}>
            العودة للرئيسية
          </button>
        </div>
      ) : h.finish ? (
        <div className="result center">
          <h1>{h.rank === 1 ? "المركز الأول!" : "انتهى السباق"}</h1>
          <h3>
            {modes[mode]} • {tracks[track]} {mode === 6 && ` • ${score} نقطة`}
          </h3>
          <div className="stats">
            {[
              "المركز",
              "الوقت",
              "أعلى سرعة",
              "تحطيم",
              "زمن الطيران",
              "نقاط الأكشن",
            ].map((n, i) => (
              <div key={i}>
                {n}
                <b dir="ltr">
                  {
                    [
                      `${h.rank}/${h.count}`,
                      time(h.t),
                      Math.round(h.top),
                      h.smash,
                      h.air.toFixed(1) + "s",
                      h.points,
                    ][i]
                  }
                </b>
              </div>
            ))}
          </div>
          <h2>+{1000 + (8 - h.rank) * 300 + h.points} عملة</h2>
          <div className="flex gap-3">
            <button
              className="primary"
              onClick={mode === 6 && track < 3 ? next : retry}
            >
              {mode === 6 && track < 3 ? "الجولة التالية" : "إعادة السباق"}
            </button>
            <button className="sub" onClick={exit}>
              الرئيسية
            </button>
          </div>
        </div>
      ) : pause === 1 ? (
        <div className="overlay center">
          <h1>توقف مؤقت</h1>
          <button className="primary" onClick={() => game.current?.setPause(0)}>
            متابعة السباق
          </button>
          <button className="sub" onClick={retry}>
            إعادة السباق
          </button>
          <button className="sub" onClick={exit}>
            الخروج للرئيسية
          </button>
        </div>
      ) : pause === 2 ? (
        <div className="photo flex gap-3">
          <button className="primary" onClick={() => game.current?.capture()}>
            <Download /> حفظ الصورة
          </button>
          <button onClick={() => game.current?.zoom(-1)}>
            <Plus />
          </button>
          <button onClick={() => game.current?.zoom(1)}>
            <Minus />
          </button>
          <button onClick={() => game.current?.setPause(0)}>عودة</button>
        </div>
      ) : (
        <>
          {h.cam === 1 && (
            <div
              className="cockpit"
              style={{
                transform: `translateX(${h.steer * 1.4}%) rotate(${h.steer * 1.8}deg)`,
              }}
            />
          )}
          {(track === 1 || track === 0) && (
            <div className={"weather w" + track} />
          )}
          {h.impact > 0.12 && (
        <div
          className="impact-flash"
          style={{ opacity: Math.min(0.72, h.impact * 0.72) }}
          aria-hidden="true"
        />
      )}
      {h.boost > 0 && <div className="velocity" />}
          {h.boost === 3 && <div className="shockwave-label">SHOCKWAVE <span>MAX POWER</span></div>}
          {save.control === 1 && (
            <div className="halves" dir="ltr">
              <div {...hold("ShiftLeft")} />
              <div {...hold("Space")} />
            </div>
          )}
          <div className="raceTop flex justify-between">
            <div>
              المركز{" "}
              <b dir="ltr">
                {h.rank}/{h.count}
              </b>
              <small dir="ltr">{time(Math.max(h.t, 0))}</small>
            </div>
            <div className="nitro" dir="ltr">
              <Zap fill="currentColor" />
              {Array.from({ length: 16 }, (_, i) => (
                <i key={i} className={h.nitro > i * 6.25 ? "on" : ""} />
              ))}
            </div>
            <div className="flex gap-3 items-start">
              التقدم {Math.floor(h.progress)}%{" "}
              <button aria-label="إيقاف" onClick={() => tap("Pause")}>
                <Pause fill="white" />
              </button>
            </div>
          </div>
          <div className="vehicle-damage" dir="rtl" aria-label={`ضرر السيارة ${Math.round(h.damage)} بالمئة`}>
            <div className="vehicle-damage-head"><span>ضرر الهيكل</span><b>{Math.round(h.damage)}%</b></div>
            <div className="vehicle-damage-track"><i style={{ width: `${h.damage}%` }} /></div>
          </div>
          <div className="race-live-stats" dir="rtl" aria-live="polite">
            <span>تجاوزات <b>{h.overtakes}</b></span><i />
            <span>مرور قريب <b>{h.nearMisses}</b></span>
          </div>
          <div className="utilities flex gap-2">

            {[Maximize, Camera, RotateCcw, Video, Eye].map((Icon, i) => (
              <button
                key={i}
                aria-label={
                  [
                    "ملء الشاشة",
                    "تصوير",
                    "إعادة التموضع",
                    "تغيير الكاميرا",
                    "نظرة خلفية",
                  ][i]
                }
                {...hold(["KeyF", "KeyP", "KeyR", "KeyC", "KeyB"][i])}
              >
                <Icon />
              </button>
            ))}
          </div>
          {mode === 2 && (
            <div className="police-status" dir="rtl">
              <div className="police-status-head">
                <span><Shield size={15} /> مطاردة الشرطة</span>
                <b>{Math.round(h.pursuit)}%</b>
              </div>
              <div className="police-meter"><i style={{ width: `${h.pursuit}%` }} /></div>
              <small>{h.pursuit > 72 ? "خطر تطويق مرتفع — استخدم النيترو وغيّر مسارك" : h.pursuit > 38 ? "الوحدات تقترب منك" : "حافظ على سرعتك وحاول الإفلات"}</small>
            </div>
          )}
          <div className="challenge">
            {mode === 1 ? (
              `الإقصاء • ${20 - (Math.floor(h.t) % 20)} ث`
            ) : mode === 2 ? (
              <>
                <Flame /> الخطورة {h.heat}/5
              </>
            ) : mode === 5 ? (
              `العدوى • ${Math.ceil(h.infect)} ث`
            ) : mode === 3 ? (
              `النقاط ${h.points}`
            ) : h.smash >= 2 ? (
              "✓ اكتمل تحدي التحطيم"
            ) : (
              `حطّم خصمين (${h.smash}/2)`
            )}
          </div>
          <div className="map">
            {h.positions.map((d, i) => (
              <i key={i} style={{ bottom: clampMap(d) + "%" }} />
            ))}
            <b>▲</b>
          </div>
          <div className="notice">{h.t < 0 ? Math.ceil(-h.t) : h.notice}</div>
          <Gauge h={h} />
          <div className="leftControls controls" dir="ltr">
            <button {...hold("KeyA")}>
              <ArrowLeft />
            </button>
            <button {...hold("KeyD")}>
              <ArrowRight />
            </button>
            <button className="brake" {...hold("KeyS")}>
              فرامل
            </button>
          </div>
          <div className="rightControls controls" dir="ltr">
            <button {...hold("ShiftLeft")}>
              <Disc3 />
            </button>
            <button className="nos" {...hold("Space")}>
              <Zap fill="white" />
            </button>
            <button className="shield" {...hold("KeyE")}>
              <Shield />
              {Math.round(h.shield)}%
            </button>
          </div>
        </>
      )}
    </div>
  );
}
function clampMap(d: number) {
  return Math.min(96, Math.max(3, 25 + d * 0.58));
}
