import { useEffect, useState } from "react";
import {
  Settings,
  Maximize,
  Volume2,
  VolumeX,
  Plus,
  Gift,
  ClipboardCheck,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  Flag,
  Trophy,
  Warehouse,
  ShoppingCart,
  X,
  Check,
  ArrowRight,
  Rotate3D,
  Lock,
  ExternalLink,
  PackageOpen,
  Gem,
  Coins,
  Gamepad2,
  Timer,
  Skull,
  Siren,
  Annoyed,
  Medal,
  Route,
} from "lucide-react";
import {
  cars,
  fullscreen,
  load,
  modes,
  hints,
  sound,
  tracks,
  time,
  type Save,
} from "./data";
import { Display } from "./visuals";
import Race from "./Race";
function Logo() {
  return (
    <svg className="logo" viewBox="0 0 242 84" aria-label="APEX Racing">
      <g transform="skewX(-15) translate(17 2)" fill="white" fillRule="evenodd">
        <path d="M0 51L30 0H51L68 51H49L46 42H25L20 51ZM31 30H43L39 15Z" />
        <path d="M69 51V0H111Q125 0 124 16L123 21Q122 34 110 34H86V51ZM86 13V22H104Q110 22 108 13Z" />
        <path d="M128 0H177L171 12H144V19H170L164 31H144V38H177L166 51H128Z" />
        <path
          fill="#ff650b"
          d="M175 0H196L205 14L218 0H239L214 25L235 51H213L202 36L188 51H167L194 25Z"
        />
      </g>
      <path stroke="#ff670e" strokeWidth="3" d="M3 71H46M174 71H219" />
      <text
        direction="ltr"
        x="58"
        y="77"
        fill="white"
        fontFamily="Arial"
        fontStyle="italic"
        fontWeight="900"
        fontSize="16"
        letterSpacing="7"
      >
        RACING
      </text>
    </svg>
  );
}
const panels = [
  "الرئيسية",
  "سباق سريع",
  "الفعاليات",
  "الجراج",
  "المتجر",
  "الإعدادات",
  "المكافأة اليومية",
  "المهام",
  "اختيار المضمار",
];
const palette = [
  "#ff6008",
  "#e21628",
  "#fecc10",
  "#00f0da",
  "#2680ff",
  "#ad35f3",
  "#f3f3f3",
  "#242525",
];
const today = () => new Date().toLocaleDateString("en-CA");
export default function App() {
  const [save, setSave] = useState(load),
    [page, go] = useState(0),
    [race, start] = useState(false),
    [mode, setMode] = useState(0),
    [track, setTrack] = useState(0),
    [run, restart] = useState(0),
    [focus, zoom] = useState(-1),
    [custom, choose] = useState(0),
    [score, points] = useState(0),
    [prize, reveal] = useState(""),
    [spinning, spin] = useState(false),
    [toast, notify] = useState(""),
    [tab, setTab] = useState(0);
  const car = cars[save.car],
    tune = save.tunes[save.car],
    daily = save.day !== today(),
    task = save.races > save.claimed;
  function patch(changes: Partial<Save>) {
    setSave((old) => ({ ...old, ...changes }));
  }
  function edit(changes: Partial<typeof tune>, coins = save.coins) {
    patch({
      tunes: save.tunes.map((t, i) =>
        i === save.car ? { ...t, ...changes } : t,
      ),
      coins,
    });
  }
  function open(n: number) {
    if (spinning) return;
    go(n);
    reveal("");
    zoom(-1);
    notify("");
  }
  function move(d: number) {
    patch({ car: (save.car + d + cars.length) % cars.length });
    zoom(-1);
  }
  function play(t: number, m = mode) {
    if (save.control === 1)
      (window.DeviceOrientationEvent as any)
        ?.requestPermission?.()
        .catch(() => {});
    setTrack(t);
    setMode(m);
    points(0);
    start(true);
  }
  function reward(dailySpin: boolean) {
    if (spinning) return;
    if (!dailySpin && save.gems < 30) return notify("تحتاج إلى 30 جوهرة");
    let k = Math.floor(Math.random() * 6),
      amount = [2000, 3000, 6000, 2500, 4000, 8000][k];
    spin(true);
    reveal("");
    if (save.volume) sound("whoosh");
    setTimeout(() => {
      spin(false);
      reveal("+" + amount.toLocaleString("en") + " عملة");
      patch({
        coins: save.coins + amount,
        gems: save.gems - (dailySpin ? 0 : 30),
        day: dailySpin ? today() : save.day,
      });
      if (save.volume) sound("coin");
    }, 1800);
  }
  useEffect(() => {
    try {
      localStorage.setItem("apexV1", JSON.stringify(save));
    } catch (error) {
      // Storage can be disabled or full; the current session should remain playable.
      console.warn("APEX Racing: progress could not be saved", error);
    }
  }, [save]);
  useEffect(() => {
    if (toast) {
      let t = setTimeout(() => notify(""), 2400);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (race || spinning) return;
      if (e.code === "KeyF") fullscreen();
      if (e.code === "Escape") open(0);
      if (page === 0 || page === 3) {
        if (e.code === "ArrowLeft") move(-1);
        if (e.code === "ArrowRight") move(1);
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  if (race)
    return (
      <Race
        key={run}
        mode={mode}
        track={track}
        save={save}
        score={score}
        finish={(h) => {
          let best = [...save.best];
          if (h.progress >= 100 && (!best[track] || best[track] > h.t))
            best[track] = h.t;
          const championshipComplete = mode === 6 && track === 3 && h.progress >= 100;
          const raceReward = 1000 + (8 - h.rank) * 300 + h.points;
          patch({
            best,
            coins: save.coins + raceReward + (championshipComplete ? 5000 : 0),
            gems: save.gems + 5 + (championshipComplete ? 25 : 0),
            races: save.races + 1,
            wins: save.wins + Number(h.rank === 1),
          });
          points(score + 9 - h.rank);
        }}
        next={() => {
          setTrack(track + 1);
          restart(run + 1);
        }}
        retry={() => {
          if (mode === 6) {
            setTrack(0);
            points(0);
          }
          restart(run + 1);
        }}
        exit={() => {
          start(false);
          open(0);
        }}
      />
    );
  const picker = (
    <div className="picker" dir="ltr">
      <button aria-label="السيارة السابقة" onClick={() => move(-1)}>
        <ChevronLeft />
      </button>
      <button
        className="carName"
        onClick={() => (page === 3 ? move(1) : open(3))}
      >
        <b>{car.tier}</b>
        {car.name}
      </button>
      <button aria-label="السيارة التالية" onClick={() => move(1)}>
        <ChevronRight />
      </button>
    </div>
  );
  return (
    <main
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest("button")) {
          if (save.volume) sound("click", 0.26);
          navigator.vibrate?.(9);
        }
      }}
    >
      <div className={"backdrop " + (save.car || tune.paint ? "empty" : "")} />
      {!page && (save.car !== 0 || !!tune.paint) && <Display save={save} />}
      {!page && (
        <div className="home">
          <div className="hero-kicker" dir="ltr">
            <span className="hero-kicker__line" />
            <span>APEX MOTORSPORT</span>
            <b>SEASON 01</b>
            <small>DRIVE BEYOND LIMITS</small>
          </div>
          <div className="side">
            <button onClick={() => open(6)}>
              <span>
                {daily && <i />}
                <Gift />
              </span>
              مكافأة يومية
            </button>
            <button onClick={() => open(7)}>
              <span>
                {task && <i />}
                <ClipboardCheck />
              </span>
              المهام
            </button>
          </div>
          {picker}
          <nav>
            {[Flag, Trophy, Warehouse, ShoppingCart].map((Icon, i) => (
              <button
                className={"tile tile" + i}
                key={i}
                onClick={() => {
                  if (!i) setMode(0);
                  open(i + 1);
                }}
              >
                <div className="tilePic" />
                <div className="tileContent">
                  <Icon />
                  {panels[i + 1]}
                  {!i && <ChevronsLeft />}
                </div>
              </button>
            ))}
          </nav>
        </div>
      )}
      {page !== 0 && (
        <div className={"inner " + (page === 3 ? "garage" : "")}>
          <div className="sheet" key={page}>
            {(page === 1 || page === 8) && (
              <>
                <h2>
                  {modes[mode]} <small>{hints[mode]}</small>
                </h2>
                <div className="tracks grid grid-cols-2 gap-4">
                  {tracks.map((n, i) => (
                    <button
                      key={i}
                      style={{
                        backgroundImage: `linear-gradient(0deg,#050c1bee,transparent 85%),url(/sky${i}.jpg)`,
                      }}
                      onClick={() => play(i)}
                    >
                      {n}
                      <small>
                        {save.best[i]
                          ? `أفضل زمن ${time(save.best[i])}`
                          : [
                              "ثلوج خفيفة",
                              "أمطار ليلية",
                              "غروب ذهبي",
                              "أجواء صافية",
                            ][i]}{" "}
                        • {mode === 1 ? "سباق مفتوح" : "3.6 كم"}
                      </small>
                      <ChevronsLeft />
                    </button>
                  ))}
                </div>
                <p>
                  تسارع تلقائي • الأسهم للتوجيه • Shift للدريفت • Space للنيترو
                </p>
              </>
            )}
            {page === 2 && (
              <div className="events grid grid-cols-2 gap-3">
                {[Skull, Siren, Route, Timer, Annoyed, Medal].map((Icon, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setMode(i + 1);
                      if (i === 5) play(0, 6);
                      else open(8);
                    }}
                  >
                    <Icon />
                    <div>
                      {modes[i + 1]}
                      <small>{hints[i + 1]}</small>
                    </div>
                  </button>
                ))}
              </div>
            )}
            {page === 3 && (
              <>
                <div className="showroom">
                  <Display save={save} garage focus={focus} />
                  {picker}
                  <button className="rotate" onClick={() => zoom(-1)}>
                    <Rotate3D /> اسحب للتدوير
                  </button>
                </div>
                <div className="options">
                  <h2>ترقية الأداء</h2>
                  {["السرعة", "التحكم", "النيترو"].map((n, i) => (
                    <button
                      key={n}
                      className={"upgrade " + (focus === i ? "chosen" : "")}
                      onClick={() => {
                        zoom(i);
                        if (tune.levels[i] === 5) return;
                        if (save.coins < 1500)
                          return notify("رصيد العملات غير كافٍ");
                        edit(
                          {
                            levels: tune.levels.map(
                              (l, j) => l + Number(j === i),
                            ),
                          },
                          save.coins - 1500,
                        );
                        if (save.volume) sound(i === 2 ? "nos" : "start");
                      }}
                    >
                      <div>
                        {n}{" "}
                        {i === 0 && (
                          <small>{car.max + 7 * tune.levels[0]} كم/س</small>
                        )}
                        <div className="bars">
                          {Array.from({ length: 5 }, (_, k) => (
                            <i
                              className={k < tune.levels[i] ? "active" : ""}
                              key={k}
                            />
                          ))}
                        </div>
                      </div>
                      {tune.levels[i] < 5 ? (
                        <>
                          <Coins size={18} />
                          1,500 <Plus />
                        </>
                      ) : (
                        <Check />
                      )}
                    </button>
                  ))}
                  <div className="tabs flex">
                    {["الطلاء", "النيون", "الجنوط"].map((v, i) => (
                      <button
                        className={custom === i ? "chosen" : ""}
                        key={i}
                        onClick={() => {
                          choose(i);
                          zoom(i === 2 ? 1 : -1);
                        }}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  <div className="colors flex">
                    {palette.map((c) => {
                      let field = (["paint", "neon", "rim"] as const)[custom];
                      return (
                        <button
                          aria-label={c}
                          style={{ background: c }}
                          key={c}
                          onClick={() => edit({ [field]: c })}
                        >
                          {tune[field] === c && <Check size={16} />}
                        </button>
                      );
                    })}
                  </div>
                  <button className="primary w-full" onClick={() => open(0)}>
                    اختيار السيارة <Check />
                  </button>
                </div>
              </>
            )}
            {(page === 4 || page === 6) && (
              <div className="center reward">
                <h2>{page === 4 ? "صندوق العملات" : "عجلة الحظ اليومية"}</h2>
                {page === 4 ? (
                  <div className={"crate " + (spinning ? "shake" : "")} />
                ) : (
                  <div className={"wheel " + (spinning ? "spinning" : "")}>
                    <Gift size={54} />
                  </div>
                )}
                {prize ? (
                  <h1>{prize}</h1>
                ) : (
                  <p>
                    {page === 4
                      ? "اربح من 2,000 إلى 8,000 عملة مقابل 30 جوهرة"
                      : "جرّب حظك مجانًا مرة كل يوم"}
                  </p>
                )}
                <button
                  disabled={spinning || (page === 6 && !daily)}
                  className="primary"
                  onClick={() => reward(page === 6)}
                >
                  {spinning ? (
                    "لحظة…"
                  ) : page === 4 ? (
                    <>
                      <PackageOpen /> فتح الصندوق • 30 <Gem />
                    </>
                  ) : daily ? (
                    "تدوير العجلة"
                  ) : (
                    <>
                      <Check /> تم الاستلام اليوم
                    </>
                  )}
                </button>
                {page === 4 && (
                  <button className="sub" onClick={() => open(7)}>
                    اكسب الجواهر من المهام
                  </button>
                )}
              </div>
            )}
            {page === 7 && (
              <div className="center missions">
                <Trophy size={60} />
                <h2>تحديات المتسابق</h2>
                <p>
                  السباقات المكتملة: {save.races}　•　 الانتصارات: {save.wins}
                </p>
                <h3>أكمل سباقًا واحدًا • {task ? 1 : 0}/1</h3>
                <button
                  className="primary"
                  disabled={!task}
                  onClick={() => {
                    patch({ claimed: save.claimed + 1, gems: save.gems + 15 });
                    notify("حصلت على 15 جوهرة!");
                  }}
                >
                  {task ? <Check /> : <Lock />} استلام 15 جوهرة <Gem />
                </button>
                <button
                  className="sub"
                  onClick={() => {
                    setMode(0);
                    open(1);
                  }}
                >
                  سباق سريع
                </button>
              </div>
            )}
            {page === 5 && (
              <div className="settings">
                <div className="tabs flex">
                  {["العرض والصوت", "التحكم", "الاختصارات"].map((t, i) => (
                    <button
                      key={t}
                      className={tab === i ? "chosen" : ""}
                      onClick={() => setTab(i)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                {tab === 0 ? (
                  <>
                    <h3>جودة الرسومات</h3>
                    <div className="tabs flex">
                      {["اقتصادية", "عالية", "فائقة"].map((n, i) => (
                        <button
                          key={n}
                          className={save.quality === i ? "chosen" : ""}
                          onClick={() => patch({ quality: i })}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                    {(["volume", "music", "voice"] as const).map((k, i) => (
                      <button
                        className="toggle"
                        key={k}
                        onClick={() => patch({ [k]: !save[k] })}
                      >
                        {
                          [
                            "المحرك والمؤثرات",
                            "الموسيقى",
                            "التنبيهات الصوتية العربية",
                          ][i]
                        }
                        <i className={save[k] ? "enabled" : ""} />
                      </button>
                    ))}
                    <div className="flex gap-2 flex-wrap">
                      <button className="sub" onClick={fullscreen}>
                        <Maximize />
                        ملء الشاشة
                      </button>
                      <button
                        className="sub"
                        onClick={() => window.open(location.href, "_blank")}
                      >
                        <ExternalLink />
                        نافذة مستقلة
                      </button>
                      <a href="/credits.json" target="_blank">
                        حقوق النماذج
                      </a>
                    </div>
                  </>
                ) : tab === 1 ? (
                  <>
                    <h3>نمط القيادة</h3>
                    <div className="tabs flex">
                      {["أزرار اللمس", "الإمالة واللمس", "القيادة الذكية"].map(
                        (n, i) => (
                          <button
                            key={n}
                            className={save.control === i ? "chosen" : ""}
                            onClick={() => patch({ control: i })}
                          >
                            {n}
                          </button>
                        ),
                      )}
                    </div>
                    <p>
                      {
                        [
                          "استخدم الأسهم للتوجيه مع تسارع تلقائي",
                          "أمل الهاتف للتوجيه واضغط يسارًا للدريفت ويمينًا للنيترو",
                          "السيارة تتبع الطريق تلقائيًا مع إمكانية التدخل اليدوي",
                        ][save.control]
                      }
                    </p>
                    {(["size", "opacity", "sensitivity"] as const).map(
                      (k, i) => (
                        <label key={k}>
                          {["حجم الأزرار", "الشفافية", "حساسية الإمالة"][i]}{" "}
                          {save[k]}%
                          <input
                            type="range"
                            min={i ? 15 : 70}
                            max={i ? 100 : 130}
                            value={save[k]}
                            onChange={(e) => patch({ [k]: +e.target.value })}
                          />
                        </label>
                      ),
                    )}
                  </>
                ) : (
                  <>
                    <Gamepad2 />
                    {[
                      "الأسهم أو WASD • القيادة والكبح",
                      "Space • نيترو | مرتين لموجة الصدمة",
                      "Shift • دريفت | مرتين للدوران",
                      "E • الدرع | R • إعادة التموضع",
                      "C • الكاميرا | B • النظر للخلف",
                      "P • التصوير | F • ملء الشاشة | Esc • إيقاف",
                    ].map((t) => (
                      <p key={t}>{t}</p>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <header className="flex items-center justify-between">
        {page ? (
          <button className="back" onClick={() => open(page === 8 ? 2 : 0)}>
            <ArrowRight />
            {panels[page]}
          </button>
        ) : (
          <Logo />
        )}
        <div className="hudbar flex items-center" dir="ltr">
          <button title="الإعدادات" onClick={() => open(page === 5 ? 0 : 5)}>
            <Settings />
          </button>
          <button title="ملء الشاشة" onClick={fullscreen}>
            <Maximize />
          </button>
          <button title="الصوت" onClick={() => patch({ volume: !save.volume })}>
            {save.volume ? <Volume2 /> : <VolumeX />}
          </button>
          <span className="divider" />
          <button className="money" onClick={() => open(4)}>
            <b className="coin">C</b>
            {save.coins.toLocaleString("en")}
            <Plus />
          </button>
          <button className="money" onClick={() => open(7)}>
            <Gem className="gem" />
            {save.gems}
            <Plus />
          </button>
        </div>
        {page !== 0 && (
          <button className="close" onClick={() => open(0)} aria-label="إغلاق">
            <X />
          </button>
        )}
      </header>
      {toast && <div className="toast">{toast}</div>}
    </main>
  );
}
