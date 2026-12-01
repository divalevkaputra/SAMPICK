"use client";
import { keepBooking, takeBooking } from "../lib/booking-draft";
import { AccountEntry } from "./account-entry";
import { ScheduleStrip } from "./schedule-strip";
import { HomeMotion, MaterialDeck } from "./deck";
import { useEffect, useState, useRef } from "react";
import {
  LayoutDashboard,
  Truck,
  MapPin,
  CalendarDays,
  Layers,
  Wallet,
  History,
  BookOpen,
  Target,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
  Leaf,
  Package,
  Recycle,
  Check,
  Plus,
  Minus,
  LocateFixed,
  Search,
  Download,
  RefreshCw,
  User,
  ChevronRight,
  ExternalLink,
  CheckCircle2,
  Clock,
  HelpCircle,
} from "lucide-react";
import {
  materials,
  missions,
  estimate,
  missionProgress,
  stages,
} from "../lib/domain";
const money = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
const date = (s: string) =>
  new Date(s).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
const nav = [
  ["dashboard", "Ringkasan", LayoutDashboard],
  ["booking", "Pesan penjemputan", Truck],
  ["tracking", "Lacak pesanan", MapPin],
  ["schedule", "Jadwal saya", CalendarDays],
  ["catalog", "Katalog sampah", Layers],
  ["missions", "Misi lingkungan", Target],
  ["wallet", "SampWallet", Wallet],
  ["history", "Riwayat", History],
  ["education", "Panduan & bantuan", BookOpen],
] as const;
const fresh = {
  user: { name: "", phone: "", address: "", quizPassed: 0 },
  operatorQueue: [],
  operatorTickets: [],
  orders: [],
  claims: [],
  ledger: [],
  tickets: [],
  points: 0,
  balance: 0,
};
function MapView({
  lat,
  lng,
  accuracy,
  onChange,
}: {
  lat: number;
  lng: number;
  accuracy?: number | null;
  onChange?: (a: number, b: number) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const latest = useRef({ lat, lng, accuracy, onChange });
  latest.current = { lat, lng, accuracy, onChange };
  const sync = useRef<(() => void) | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let disposed = false;
    let map: import("leaflet").Map | undefined;
    async function init() {
      const L = await import("leaflet");
      if (disposed || !node.current) return;
      const p = latest.current;
      const view = L.map(node.current, { scrollWheelZoom: false }).setView([p.lat, p.lng], 16);
      map = view;
      const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(view);
      tiles.on("tileerror", () => setFailed(true));
      tiles.on("tileload", () => setFailed(false));
      const marker = L.marker([p.lat, p.lng], {
        draggable: !!p.onChange, title: "Titik penjemputan",
        icon: L.divIcon({ className: "pickup-pin", iconSize: [22, 22], iconAnchor: [11, 11] })
      }).addTo(view);
      let radius: import("leaflet").Circle | undefined;
      marker.on("dragend", () => {
        const next = marker.getLatLng();
        latest.current.onChange?.(next.lat, next.lng);
      });
      view.on("click", e => latest.current.onChange?.(e.latlng.lat, e.latlng.lng));
      sync.current = () => {
        const point = latest.current;
        const target: [number, number] = [point.lat, point.lng];
        marker.setLatLng(target);
        radius?.remove();
        radius = undefined;
        if (point.accuracy && point.accuracy > 0) {
          radius = L.circle(target, { radius: point.accuracy, color: "#345a40", weight: 1, fillOpacity: .13, interactive: false }).addTo(view);
          view.fitBounds(radius.getBounds(), { maxZoom: 18, padding: [18, 18], animate: false });
        } else view.panTo(target, { animate: false });
      };
      sync.current();
    }
    init().catch(() => { if (!disposed) setFailed(true); });
    return () => { disposed = true; sync.current = undefined; map?.remove(); };
  }, []);
  useEffect(() => { sync.current?.(); }, [lat, lng, accuracy]);
  return (
    <div className="map-wrap">
      <div ref={node} className="map" />
      {failed && (
        <div className="map-warning">
          Peta belum termuat. Gunakan koordinat GPS atau masukkan koordinat
          secara manual.
        </div>
      )}
      <div className="map-caption">
        <MapPin size={14} />
        {lat.toFixed(5)}, {lng.toFixed(5)}
        {accuracy
          ? ` · Akurasi GPS ±${Math.round(accuracy)} m`
          : onChange
            ? " · Klik peta untuk mengatur titik"
            : " · Titik penjemputan"}
      </div>
    </div>
  );
}
export default function SampPick() {
  const [page, setPage] = useState("dashboard"),
    [data, setData] = useState<any>(fresh),
    [loading, setLoading] = useState(true),
    [auth, setAuth] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [loadError, setLoadError] = useState(""),
    [mobile, setMobile] = useState(false),
    [modal, setModal] = useState(""),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState("Semua"),
    [selected, setSelected] = useState("");
  const [step, setStep] = useState(1),
    [service, setService] = useState("Terjadwal"),
    [weights, setWeights] = useState<Record<string, number>>({
      pet: 2,
      cardboard: 3,
    }),
    [address, setAddress] = useState(""),
    [notes, setNotes] = useState(""),
    [pickupDate, setPickupDate] = useState(""),
    [slot, setSlot] = useState("08.00–10.00"),
    [lat, setLat] = useState(-0.9471),
    [lng, setLng] = useState(100.4172),
    [accuracy, setAccuracy] = useState<number | null>(null),
    [pinConfirmed, setPinConfirmed] = useState(false),
    [gpsBusy, setGpsBusy] = useState(false),
    [requestKey, setRequestKey] = useState(""),
    [answers, setAnswers] = useState<string[]>(["", "", ""]),
    [confirmAction, setConfirmAction] = useState<any>(null);
  const [selectedDay, setSelectedDay] = useState("");
  const toast = (s: string) => {
    setMessage(s);
  };
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => setMessage(""), 6500);
      return () => clearTimeout(t);
    }
  }, [message]);
  async function refresh() {
    setLoadError("");
    try {
      const r = await fetch("/api/action");
      const d: any = await r.json();
      const url = new URL(window.location.href);
      const entry = url.searchParams.get("akses");
      if (r.status === 401) {
        if (entry) setModal(entry === "daftar" ? "signup" : "login");
        setAuth(false);
        setData(fresh);
      } else if (!r.ok) throw Error(d.error);
      else {
        if (entry === "daftar") toast("Akun SampPick ini sudah terdaftar. Selamat datang kembali.");
        setData(d);
        setAuth(true);
        setAddress(previous => previous || d.user.address || "");
      }
      if (entry) {
        url.searchParams.delete("akses");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
    } catch (e: any) {
      setLoadError(e.message || "Koneksi gagal. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    refresh();
    const isBookingReturn = location.hash === "#booking" && new URLSearchParams(location.search).has("akses");
    const draft = isBookingReturn ? takeBooking() : undefined;
    if (draft) {
      setStep(draft.step); setService(draft.service); setWeights(draft.weights);
      setAddress(draft.address); setNotes(draft.notes); setPickupDate(draft.pickupDate);
      setSlot(draft.slot); setLat(draft.lat); setLng(draft.lng); setAccuracy(draft.accuracy);
      setPinConfirmed(draft.pinConfirmed); setRequestKey(draft.requestKey);
    } else setRequestKey(crypto.randomUUID());
    const sync = () => {
      const hash = location.hash.slice(1);
      if (!hash || nav.some((n) => n[0] === hash) || hash === "operations") {
        setPage(hash || "dashboard");
        setMobile(false);
        window.scrollTo({top: 0, behavior: "instant"});
      }
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    if (!loading && page === "operations" && data.user.role !== "operator") {
      window.history.replaceState(null, "", "#dashboard");
      setPage("dashboard");
    }
  }, [loading, page, data.user.role]);
  function go(p: string) {
    setPage(p);
    location.hash = p;
    setMobile(false);
    setQuery("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function action(body: any, success: string) {
    if (!auth) {
      setModal("login");
      return false;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d: any = await r.json();
      if (!r.ok) throw Error(d.error);
      setData(d);
      toast(success);
      return true;
    } catch (e: any) {
      toast(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  function gps() {
    if (!navigator.geolocation) {
      toast("GPS tidak didukung. Silakan tentukan titik di peta.");
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLat(p.coords.latitude);
        setLng(p.coords.longitude);
        setAccuracy(p.coords.accuracy);
        setPinConfirmed(true);
        setGpsBusy(false);
        toast("Titik GPS diperbarui. Cocokkan pin dengan alamat penjemputan.");
      },
      () => {
        setGpsBusy(false);
        toast(
          "Lokasi tidak dapat diakses. Izinkan GPS atau klik titik pada peta.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }
  const items = Object.entries(weights)
    .filter(([, w]) => w > 0)
    .map(([materialId, weight]) => ({ materialId, weight }));
  const calc = estimate(items),
    fee = service === "Reguler" ? 15000 : 12000;
  const completed = data.orders.filter((o: any) => o.status === "Selesai"),
    active = data.orders.filter(
      (o: any) => !["Selesai", "Dibatalkan"].includes(o.status),
    );
  const totalWeight = completed.reduce(
    (a: number, o: any) => a + o.actualWeight,
    0,
  );
  const tracked =
    data.orders.find((o: any) => o.id === selected) ||
    active[0] ||
    data.orders[0];
  const level = Math.floor(data.points / 500) + 1,
    levelProgress = data.points % 500;
  useEffect(() => {
    if (!modal && !confirmAction) return;
    const previous = document.activeElement as HTMLElement;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        setModal("");
        setConfirmAction(null);
      }
      if (e.key === "Tab") {
        const elements = Array.from(
          document.querySelectorAll<HTMLElement>(
            ".modal button:not(:disabled),.modal a,.modal input,.modal textarea,.modal select",
          ),
        );
        const first = elements[0],
          last = elements[elements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => {
      document.removeEventListener("keydown", handler);
      previous?.focus();
    };
  }, [modal, confirmAction, busy]);
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  function exportData() {
    if (!auth) {
      setModal("login");
      return;
    }
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            profile: data.user,
            orders: data.orders,
            transactions: data.ledger,
            missions: data.claims,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u;
    a.download = "SampPick-data-saya.json";
    a.click();
    URL.revokeObjectURL(u);
  }
  const button = (label: string, p: string) => (
    <button className="button primary" onClick={() => go(p)}>
      {label}
    </button>
  );
  function orderCard(o: any) {
    return (
      <article className="order-card" key={o.id}>
        <div className="row">
          <span className={"tag " + (o.status === "Selesai" ? "green" : "")}>
            {o.status}
          </span>
          <small>SP-{o.id.slice(0, 8).toUpperCase()}</small>
        </div>
        <h3>
          {o.service} · {date(o.date + "T12:00:00+07:00")}
        </h3>
        <p>
          {o.items
            .map((i: any) => materials.find((m) => m.id === i.materialId)?.name)
            .join(", ")}
        </p>
        <div className="row">
          <span className="muted">{o.slot} WIB</span>
          <button
            className="text-button"
            onClick={() => {
              setSelected(o.id);
              go("tracking");
            }}
          >
            Detail pesanan <ChevronRight size={16} />
          </button>
        </div>
      </article>
    );
  }
  const masthead = (
                <header className="homebar">
                  <a className="wordmark" href="#dashboard" aria-label="SampPick, beranda"><img src="/favicon.svg" alt="" />SampPick</a>
                  <nav className="pill-nav" aria-label="Navigasi utama">
                    <button aria-current={page === "dashboard" ? "page" : undefined} onClick={() => go("dashboard")}>Beranda</button>
                    <button aria-current={page === "booking" ? "page" : undefined} onClick={() => go("booking")}>Penjemputan</button>
                    <button aria-current={page === "catalog" ? "page" : undefined} onClick={() => go("catalog")}>Katalog</button>
                    <button aria-current={page === "missions" ? "page" : undefined} onClick={() => go("missions")}>Misi</button>
                  </nav>
                  <div className="entry-controls">
                    {!auth && <button className="register-btn" onClick={() => setModal("signup")}>Daftar</button>}
                    <button className="account-btn" onClick={() => setModal(auth ? "profile" : "login")}><User size={17} />{auth ? "Profil saya" : "Masuk"}</button>
                    <button className="menu-home" aria-expanded={mobile} aria-controls="site-navigation" onClick={() => setMobile(true)} aria-label="Buka navigasi"><Menu size={22} /></button>
                  </div>
                </header>
  );
  return (
    <div className={"app-shell " + (page === "dashboard" ? "home-shell" : "inner-shell")}>
      <aside id="site-navigation" aria-label="Menu SampPick" className={"sidebar " + (mobile ? "open" : "")}>
        <a className="brand" href="#dashboard" onClick={() => go("dashboard")}>
          <span className="brand-icon">
            <img src="/favicon.svg" width="43" height="43" alt="" />
          </span>
          <span>
            Samp<span className="brand-green">Pick</span>
            <small>Pilah. Jemput. Berdampak.</small>
          </span>
        </a>
        <div className="nav-caption">RUANG AKTIVITAS</div>
        <nav>
          {nav.map(([id, label, Icon]) => (
            <button
              key={id}
              title={label}
              aria-label={label}
              aria-current={page === id ? "page" : undefined}
              className={"nav-link " + (page === id ? "active" : "")}
              onClick={() => go(id)}
            >
              <Icon size={19} />
              <span>{label}</span>
              {id === "tracking" && active.length > 0 && <b>{active.length}</b>}
              {id === "missions" && <span className="new-label">BARU</span>}
            </button>
          ))}
          {data.user.role === "operator" && (
            <button
              className={"nav-link " + (page === "operations" ? "active" : "")}
              title="Operasional" aria-label="Operasional" onClick={() => go("operations")}
            >
              <Truck size={19} /><span>Operasional</span>
            </button>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="community-card">
            <Leaf size={25} />
            <h3>
              Hal kecil.
              <br />
              Dampak yang besar.
            </h3>
            <p>Mulai dari memilah sampah di rumahmu.</p>
            <button className="text-button" onClick={() => go("education")}>
              Pelajari caranya <ChevronRight size={15} />
            </button>
          </div>
          <button
            className="account"
            onClick={() => { setMobile(false); setModal(auth ? "profile" : "login"); }}
          >
            <span className="avatar">
              {auth ? (
                (data.user.name || data.user.email || "S")
                  .slice(0, 2)
                  .toUpperCase()
              ) : (
                <User size={18} />
              )}
            </span>
            <span>
              <strong>
                {auth ? data.user.name || "Lengkapi profil" : "Tamu SampPick"}
              </strong>
              <small>
                {auth ? "Kelola akun saya" : "Masuk untuk simpan progres"}
              </small>
            </span>
          </button>
        </div>
      </aside>
      {mobile && (
        <button
          className="nav-overlay"
          aria-label="Tutup navigasi"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="workspace">
        {page !== "dashboard" && masthead}
        <main data-section={page}>
          {loadError && (
            <div className="alert">
              {loadError}
              <button onClick={refresh}>Coba lagi</button>
            </div>
          )}
          {loading && <div className="loading">Memuat data akun…</div>}
          {page === "dashboard" && (
            <>
              <HomeMotion />
              <section className="editorial" aria-label="Beranda SampPick">
                <div className="editorial-photo" aria-hidden="true" />
                {masthead}
                <div className="intro-copy">
                  <div className="field-label"><span className="short-rule" /> PENJEMPUTAN SAMPAH · KOTA PADANG</div>
                  <h1>Pilah dari<br/><em>rumah.</em></h1>
                  <p>Jadwalkan penjemputan sampah terpilahmu dan lihat nilai daur ulangnya di SampWallet.</p>
                  <div className="intro-actions">
                    <button className="main-cta" onClick={() => go("booking")}>Pesan penjemputan</button>
                    <button className="quiet-cta" onClick={() => go("tracking")}>Lacak pesanan</button>
                  </div>
                </div>
                <div className="editorial-dock">
                  <section className="material-card">
                    <div className="material-cover" role="img" aria-label="Kardus dan botol yang sudah dipilah" />
                    <div className="deck-body"><div className="field-label">PANDUAN PILAH</div><MaterialDeck /></div>
                  </section>
                  <section className="impact-card">
                    <div className="field-label">DAMPAK SAYA</div>
                    <div className="impact-values">
                      <div><b>{totalWeight.toLocaleString("id-ID")} <small>kg</small></b><span>Sampah terkelola</span></div>
                      <button onClick={() => go("wallet")}><b>{money(data.balance)}</b><span>SampWallet</span></button>
                      <button onClick={() => go("wallet")}><b>{data.points.toLocaleString("id-ID")}</b><span>SampPoints</span></button>
                    </div>
                    <small className="pickup-count">{completed.length} penjemputan terverifikasi</small>
                  </section>
                  <button className="journey-card" onClick={() => go("missions")}>
                    <span className="field-label">MISI LINGKUNGAN</span>
                    <strong>Level {level}</strong>
                    <progress max={500} value={levelProgress} aria-label="Progres level"/>
                    <span>{500 - levelProgress} poin ke level berikutnya</span>
                  </button>
                </div>
              </section>
              <div className="pilot">
            <span className="tag">AREA RINTISAN</span>
            <span>
              Permintaan tercatat di sistem. Jadwal menunggu konfirmasi
              operator; belum terhubung armada atau pembayaran eksternal.
            </span>
          </div>
              <div className="dashboard-grid">
                <section className="panel">
                  <div className="section-heading">
                    <div>
                      <h2>Penjemputan saya</h2>
                      <p>Semua perjalanan sampahmu, dalam pantauan.</p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => go("tracking")}
                    >
                      Lihat semua <ChevronRight size={16} />
                    </button>
                  </div>
                  {active.length ? (
                    active.slice(0, 2).map(orderCard)
                  ) : (
                    <div className="empty compact">
                      <span className="empty-icon">
                        <Truck size={30} />
                      </span>
                      <h3>Siap untuk penjemputan pertamamu?</h3>
                      <p>Pilah sampah dari rumah, kami bantu catat sisanya.</p>
                      {button("Atur penjemputan", "booking")}
                    </div>
                  )}
                </section>
                <section className="panel mission-highlight">
                  <div className="section-heading">
                    <div>
                      <span className="eyebrow">SIDE QUEST</span>
                      <h2>Misi kecil, dampak nyata</h2>
                    </div>
                    <Target size={22} />
                  </div>
                  <div className="quest-line">
                    <span className="quest-number">01</span>
                    <div>
                      <h3>{missions[0].title}</h3>
                      <p>Lengkapi profil untuk mulai perjalananmu.</p>
                      <span className="reward-text">+30 SampPoints</span>
                    </div>
                  </div>
                  <div className="quest-line">
                    <span className="quest-number">02</span>
                    <div>
                      <h3>{missions[1].title}</h3>
                      <p>Tantang pengetahuan pilah sampahmu.</p>
                      <span className="reward-text">+50 SampPoints</span>
                    </div>
                  </div>
                  <button
                    className="button outline full"
                    onClick={() => go("missions")}
                  >
                    Jelajahi semua misi
                  </button>
                </section>
              </div>
              <section className="education-banner">
                <span className="edu-icon">
                  <Layers size={28} />
                </span>
                <div>
                  <span className="eyebrow">PILAH DULU, BARU JEMPUT</span>
                  <h3>
                    Botol bersih, kardus kering. Nilainya jadi lebih berarti.
                  </h3>
                  <p>Kenali sampah yang diterima dan cara menyiapkannya.</p>
                </div>
                <button
                  className="button outline"
                  onClick={() => go("education")}
                >
                  Buka panduan
                </button>
              </section>
            </>
          )}
          {page === "booking" && (
            <>
              <Heading metric={step + " / 3"} metricLabel="Tahap pemesanan"
                eyebrow="LAYANAN JEMPUT · KOTA PADANG"
                title="Pesan penjemputan"
                desc="Pilih material, tentukan titik jemput, lalu periksa permintaanmu."
              />
              <div className="wizard-steps">
                {["Pilih sampah", "Lokasi & jadwal", "Periksa pesanan"].map(
                  (s, i) => (
                    <div
                      className={
                        step === i + 1 ? "current" : step > i + 1 ? "done" : ""
                      }
                      key={s}
                    >
                      <span>{step > i + 1 ? <Check size={15} /> : i + 1}</span>
                      {s}
                    </div>
                  ),
                )}
              </div>
              <div className="booking-grid">
                <section className="panel booking-panel">
                  {step === 1 ? (
                    <>
                      <h2>Apa yang ingin kamu daur ulang?</h2>
                      <p className="muted">
                        Pilih jenis dan perkiraan beratnya. Hasil akhir
                        mengikuti penimbangan petugas.
                      </p>
                      <div className="material-choices">
                        {materials.map((m) => (
                          <div
                            className={
                              "material-choice " +
                              (weights[m.id] > 0 ? "chosen" : "")
                            }
                            key={m.id}
                          >
                            <label>
                              <input
                                type="checkbox"
                                checked={!!weights[m.id]}
                                onChange={(e) =>
                                  setWeights({
                                    ...weights,
                                    [m.id]: e.target.checked ? 1 : 0,
                                  })
                                }
                              />
                              <img className="choice-photo" src={"/materials/" + m.id + ".webp"} width="48" height="48" alt="" />
                              <span>
                                <b>{m.name}</b>
                                <small>{money(m.price)} / kg</small>
                              </span>
                            </label>
                            {weights[m.id] > 0 && (
                              <label className="weight-input">
                                <input
                                  aria-label={"Berat " + m.name}
                                  type="number"
                                  min="0.1"
                                  max="100"
                                  step="0.1"
                                  value={weights[m.id]}
                                  onChange={(e) =>
                                    setWeights({
                                      ...weights,
                                      [m.id]: Number(e.target.value),
                                    })
                                  }
                                />{" "}
                                kg
                              </label>
                            )}
                          </div>
                        ))}
                      </div>
                      <div className="info-note">
                        Belum menerima limbah medis, baterai, atau sampah B3.
                        Hubungi pengelola limbah berizin untuk penanganannya.
                      </div>
                    </>
                  ) : step === 2 ? (
                    <>
                      <h2>Tentukan lokasi & jadwal</h2>
                      <label className="field">
                        Alamat lengkap
                        <textarea
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Nama jalan, nomor rumah, kelurahan, dan kecamatan"
                          minLength={10}
                          maxLength={500}
                        />
                      </label>
                      <div className="row map-heading">
                        <b>Titik penjemputan</b>
                        <button
                          className="text-button"
                          disabled={gpsBusy}
                          onClick={gps}
                        >
                          <LocateFixed size={16} />
                          {gpsBusy ? "Mencari lokasi…" : "Gunakan GPS"}
                        </button>
                      </div>
                      <MapView
                        lat={lat}
                        lng={lng}
                        accuracy={accuracy}
                        onChange={(a, b) => {
                          setLat(a);
                          setLng(b);
                          setAccuracy(null);
                          setPinConfirmed(true);
                        }}
                      />
                      <p className="small-text">
                        Pin awal hanya referensi Kota Padang. Geser pin ke
                        rumahmu atau gunakan GPS. Alamat diisi sendiri agar
                        tidak keliru.
                      </p>
                      <div className="two-fields">
                        <label className="field">
                          Lintang
                          <input
                            type="number"
                            step="any"
                            value={lat}
                            onChange={(e) => {
                              setLat(Number(e.target.value));
                              setAccuracy(null);
                              setPinConfirmed(false);
                            }}
                          />
                        </label>
                        <label className="field">
                          Bujur
                          <input
                            type="number"
                            step="any"
                            value={lng}
                            onChange={(e) => {
                              setLng(Number(e.target.value));
                              setAccuracy(null);
                              setPinConfirmed(false);
                            }}
                          />
                        </label>
                      </div>
                      <label className="check-field">
                        <input
                          type="checkbox"
                          checked={pinConfirmed}
                          onChange={(e) => setPinConfirmed(e.target.checked)}
                        />
                        Saya sudah memeriksa titik penjemputan.
                      </label>
                      <div className="two-fields">
                        <label className="field">
                          Layanan
                          <select
                            value={service}
                            onChange={(e) => setService(e.target.value)}
                          >
                            <option>Terjadwal</option>
                            <option>Reguler</option>
                          </select>
                        </label>
                        <label className="field">
                          Tanggal
                          <input
                            type="date"
                            min={today}
                            value={pickupDate}
                            onChange={(e) => setPickupDate(e.target.value)}
                          />
                        </label>
                      </div>
                      <label className="field">
                        Rentang waktu (WIB)
                        <select
                          value={slot}
                          onChange={(e) => setSlot(e.target.value)}
                        >
                          {[
                            "08.00–10.00",
                            "10.00–12.00",
                            "13.00–15.00",
                            "15.00–17.00",
                          ].map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        Catatan akses (opsional)
                        <textarea
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          maxLength={500}
                          placeholder="Contoh: pagar hijau, sampah di teras depan"
                        />
                      </label>
                    </>
                  ) : (
                    <>
                      <h2>Periksa sekali lagi</h2>
                      <div className="review-box">
                        <span className="tag green">{service}</span>
                        <h3>{address}</h3>
                        <p>
                          {date(pickupDate + "T12:00:00+07:00")} · {slot} WIB
                        </p>
                        <p>{notes || "Tanpa catatan tambahan"}</p>
                        <small>
                          {lat.toFixed(5)}, {lng.toFixed(5)} ·{" "}
                          {accuracy
                            ? `GPS ±${Math.round(accuracy)} m`
                            : "Pin dipilih manual"}
                        </small>
                      </div>
                      {items.map((i) => (
                        <div className="summary-row" key={i.materialId}>
                          <span>
                            {materials.find((m) => m.id === i.materialId)?.name}
                          </span>
                          <b>{i.weight} kg</b>
                        </div>
                      ))}
                      <div className="info-note">
                        Permintaan menunggu konfirmasi operator. Saldo dan poin
                        belum dikreditkan hingga penimbangan diverifikasi.
                        Estimasi tidak menjamin harga akhir atau ketersediaan
                        armada.
                      </div>
                    </>
                  )}
                  <div className="wizard-actions">
                    {step > 1 ? (
                      <button
                        className="button outline"
                        onClick={() => setStep(step - 1)}
                      >
                        Kembali
                      </button>
                    ) : (
                      <span />
                    )}
                    {step < 3 ? (
                      <button
                        className="button primary"
                        onClick={() => {
                          if (
                            step === 1 &&
                            (!items.length ||
                              items.some(
                                (i) =>
                                  !Number.isFinite(i.weight) ||
                                  i.weight < 0.1 ||
                                  i.weight > 100,
                              ))
                          ) {
                            toast(
                              "Pilih sampah dengan berat 0,1–100 kg per jenis.",
                            );
                            return;
                          }
                          if (
                            step === 2 &&
                            (!pickupDate ||
                              address.trim().length < 10 ||
                              !pinConfirmed)
                          ) {
                            toast(
                              "Lengkapi alamat, tanggal, dan konfirmasi titik pada peta.",
                            );
                            return;
                          }
                          setStep(step + 1);
                          window.scrollTo({ top: 0, behavior: "instant" });
                        }}
                      >
                        Lanjutkan
                      </button>
                    ) : (
                      <button
                        className="button primary"
                        disabled={busy}
                        onClick={async () => {
                          if (auth && (!data.user.name || !data.user.phone)) {
                            toast("Lengkapi kontak untuk petugas sebelum mengirim permintaan.");
                            setModal("profile"); return;
                          }
                          if (
                            await action(
                              {
                                action: "book",
                                requestKey,
                                service,
                                date: pickupDate,
                                slot,
                                address,
                                notes,
                                lat,
                                lng,
                                accuracy,
                                items,
                              },
                              "Permintaan penjemputan tersimpan. Menunggu konfirmasi operator.",
                            )
                          ) {
                            setStep(1);
                            setRequestKey(crypto.randomUUID());
                            go("tracking");
                          }
                        }}
                      >
                        {busy ? "Menyimpan…" : "Kirim permintaan"}
                      </button>
                    )}
                  </div>
                </section>
                <aside className="panel estimate">
                  <span className="eyebrow">ESTIMASI PENJEMPUTAN</span>
                  <h2>Sampahmu bernilai</h2>
                  <div className="estimate-main">
                    {money(calc.cash)}
                    <small>perkiraan nilai sampah</small>
                  </div>
                  <div className="summary-row">
                    <span>Total berat</span>
                    <b>{calc.weight.toLocaleString("id-ID")} kg</b>
                  </div>
                  <div className="summary-row">
                    <span>Biaya layanan</span>
                    <b>{money(fee)}</b>
                  </div>
                  <div className="summary-row">
                    <span>Potensi hasil bersih</span>
                    <b className="green-text">
                      {money(Math.max(0, calc.cash - fee))}
                    </b>
                  </div>
                  <div className="summary-row">
                    <span>Potensi biaya tambahan</span>
                    <b>{money(Math.max(0, fee - calc.cash))}</b>
                  </div>
                  <div className="estimate-points">
                    <span className="coin">P</span>Potensi +{calc.points}{" "}
                    SampPoints
                  </div>
                  <p className="small-text">
                    Harga katalog adalah acuan rintisan. Biaya yang melebihi
                    nilai sampah perlu dikonfirmasi operator sebelum
                    penjemputan.
                  </p>
                </aside>
              </div>
            </>
          )}
          {page === "tracking" && (
            <>
              <Heading metric={active.length} metricLabel="Pesanan aktif"
                eyebrow="PERJALANAN SAMPAHMU"
                title="Lacak pesanan"
                desc="Status bersumber dari pembaruan operator. Peta menunjukkan titik penjemputan."
              />
              {!data.orders.length ? (
                <Empty
                  icon={MapPin}
                  title="Belum ada pesanan untuk dilacak"
                  desc="Buat permintaan penjemputan untuk mulai memantau statusnya."
                  action={() => go("booking")}
                  label="Pesan penjemputan"
                />
              ) : (
                <>
                  <label className="field order-select">
                    Pilih pesanan
                    <select
                      value={tracked?.id}
                      onChange={(e) => setSelected(e.target.value)}
                    >
                      {data.orders.map((o: any) => (
                        <option key={o.id} value={o.id}>
                          SP-{o.id.slice(0, 8).toUpperCase()} · {o.status}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="tracking-grid">
                    <section className="panel">
                      <div className="section-heading">
                        <h2>Titik penjemputan</h2>
                        <span className="tag green">{tracked.status}</span>
                      </div>
                      <MapView
                        key={tracked.id}
                        lat={tracked.lat}
                        lng={tracked.lng}
                        accuracy={tracked.accuracy}
                      />
                      <h3>{tracked.address}</h3>
                      <p className="muted">
                        {date(tracked.date + "T12:00:00+07:00")} ·{" "}
                        {tracked.slot} WIB
                      </p>
                      <a
                        className="text-button"
                        href={`https://www.google.com/maps/search/?api=1&query=${tracked.lat},${tracked.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Buka titik di Google Maps <ExternalLink size={15} />
                      </a>
                      <div className="info-note">
                        Lokasi petugas dan perkiraan waktu tiba belum tersedia.
                        Titik peta di atas adalah lokasi penjemputan yang kamu
                        pilih.
                      </div>
                      <div className="row">
                        {tracked.status === "Diajukan" && (
                          <>
                            <button
                              className="button outline"
                              onClick={() => {
                                setSelected(tracked.id);
                                setModal("reschedule");
                              }}
                            >
                              Ubah tanggal
                            </button>
                            <button
                              className="button danger"
                              onClick={() =>
                                setConfirmAction({
                                  action: "cancel",
                                  orderId: tracked.id,
                                })
                              }
                            >
                              Batalkan
                            </button>
                          </>
                        )}
                        {tracked.status === "Selesai" && !tracked.rating && (
                          <button
                            className="button primary"
                            onClick={() => {
                              setSelected(tracked.id);
                              setModal("rating");
                            }}
                          >
                            Beri penilaian
                          </button>
                        )}
                        <button className="text-button" onClick={refresh}>
                          <RefreshCw size={15} /> Perbarui
                        </button>
                      </div>
                    </section>
                    <section className="panel">
                      <h2>Status penjemputan</h2>
                      <div className="timeline">
                        {(tracked.status === "Dibatalkan"
                          ? ["Diajukan", "Dibatalkan"]
                          : stages
                        ).map((s, i) => {
                          const ev = tracked.events.find(
                            (e: any) => e.status === s,
                          );
                          return (
                            <div key={s} className={ev ? "reached" : ""}>
                              <span className="timeline-dot">
                                {ev ? <Check size={13} /> : i + 1}
                              </span>
                              <b>{s}</b>
                              <p>
                                {ev
                                  ? new Date(ev.createdAt).toLocaleString(
                                      "id-ID",
                                      { timeZone: "Asia/Jakarta" },
                                    ) + " WIB"
                                  : "Menunggu pembaruan"}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                      <h3>Ringkasan sampah</h3>
                      {tracked.items.map((i: any) => (
                        <div key={i.id} className="summary-row">
                          <span>
                            {materials.find((m) => m.id === i.materialId)?.name}
                          </span>
                          <b>{i.estimatedWeight} kg*</b>
                        </div>
                      ))}
                      <small className="muted">
                        *Berat perkiraan saat pemesanan.
                      </small>
                      {tracked.status === "Selesai" && (
                        <div className="info-note">
                          Terverifikasi: {tracked.actualWeight} kg · Hasil
                          bersih {money(tracked.actualCash)} · +
                          {tracked.actualPoints} poin
                          {tracked.rating
                            ? ` · Penilaian ${tracked.rating}/5`
                            : ""}
                        </div>
                      )}
                    </section>
                  </div>
                </>
              )}
            </>
          )}
          {page === "schedule" && (
            <>
              <Heading metric={active.length} metricLabel="Jadwal aktif"
                eyebrow="KALENDER PENJEMPUTAN"
                title="Jadwal penjemputan"
                desc="Rencanakan waktu memilah. Jadwal pasti mengikuti konfirmasi operator."
              />
              <ScheduleStrip orders={active} selected={selectedDay} select={setSelectedDay} />
              {active.some((o: any) => !selectedDay || o.date === selectedDay) ? (
                <div className="cards-grid">
                  {active.filter((o: any) => !selectedDay || o.date === selectedDay)
                    .sort((a: any, b: any) => a.date.localeCompare(b.date))
                    .map(orderCard)}
                </div>
              ) : (
                <Empty
                  icon={CalendarDays}
                  title={selectedDay ? "Tanggal ini masih kosong" : "Belum ada jadwal aktif"}
                  desc="Atur penjemputan pada hari yang nyaman untukmu."
                  action={() => go("booking")}
                  label="Buat jadwal"
                />
              )}
              <div className="info-note">
                Pengulangan otomatis belum diaktifkan. Setiap permintaan
                memiliki tanggal dan konfirmasi tersendiri.
              </div>
            </>
          )}
          {page === "catalog" && (
            <>
              <Heading metric={materials.length} metricLabel="Material diterima"
                eyebrow="MATERIAL DAUR ULANG"
                title="Katalog sampah"
                desc="Harga acuan per kilogram. Nilai akhir ditentukan dari kondisi dan berat terverifikasi."
              />
              <div className="catalog-tools">
                <div className="search">
                  <Search size={18} />
                  <input
                    aria-label="Cari jenis sampah"
                    placeholder="Cari jenis sampah…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <div className="filters">
                  {[
                    "Semua",
                    "Plastik",
                    "Kertas",
                    "Logam",
                    "Jelantah",
                    "Kaca",
                  ].map((c) => (
                    <button
                      aria-pressed={category === c}
                      className={category === c ? "selected" : ""}
                      onClick={() => setCategory(c)}
                      key={c}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <div className="cards-grid">
                {materials
                  .filter(
                    (m) =>
                      (category === "Semua" || m.category === category) &&
                      m.name.toLowerCase().includes(query.toLowerCase()),
                  )
                  .map((m, i) => (
                    <article className="panel catalog-card" key={m.id}>
                      <div className={"material-art art-" + m.id}>
                        <img src={"/materials/" + m.id + ".webp"} alt={m.name} loading="lazy" width="508" height="508" />
                      </div>
                      <span className="eyebrow">{m.category}</span>
                      <h2>{m.name}</h2>
                      <div className="price">
                        {money(m.price)} <small>/ kg</small>
                      </div>
                      <p>{m.prep}</p>
                      <div className="row">
                        <span className="reward-text">+{m.points} poin/kg</span>
                        <button
                          className="text-button"
                          onClick={() => {
                            setWeights({ [m.id]: 1 });
                            setStep(1);
                            go("booking");
                          }}
                        >
                          Jemput ini <Plus size={16} />
                        </button>
                      </div>
                    </article>
                  ))}
              </div>
              {!materials.some(
                (m) =>
                  (category === "Semua" || m.category === category) &&
                  m.name.toLowerCase().includes(query.toLowerCase()),
              ) && (
                <Empty
                  icon={Search}
                  title="Jenis sampah tidak ditemukan"
                  desc="Coba kata kunci lain atau ubah kategori."
                />
              )}
            </>
          )}
          {page === "missions" && (
            <>
              <Heading metric={data.claims.length + " / " + missions.length} metricLabel="Hadiah diklaim"
                eyebrow="PROGRES & HADIAH"
                title="Misi lingkungan"
                desc="Side quest untuk perjalanan hijaumu. Progres tersimpan dan hadiah hanya bisa diklaim sekali."
              />
              <div className="mission-top">
                <div>
                  <div className="progress-seal" style={{ "--completed": (data.claims.length / missions.length * 100) + "%" } as React.CSSProperties}><span>{Math.round(data.claims.length / missions.length * 100)}%</span></div>
                  <span>
                    <b>
                      {data.claims.length} dari {missions.length} misi
                    </b>
                    <small>telah kamu selesaikan dan klaim</small>
                  </span>
                </div>
                <span className="tag green">
                  Level {level} · Perintis Hijau
                </span>
              </div>
              <div className="cards-grid">
                {missions.map((m) => {
                  const val = Math.min(
                    m.target,
                    missionProgress(m, data.user, data.orders),
                  );
                  const claimed = data.claims.some(
                    (c: any) => c.missionId === m.id,
                  );
                  return (
                    <article data-kind={m.kind}
                      className={
                        "panel quest-card " + (claimed ? "claimed" : "")
                      }
                      key={m.id}
                    >
                      <div className="row">
                        <span className="mission-kind">{({profile:"Profil",quiz:"Pengetahuan",orders:"Penjemputan",weight:"Penimbangan",cardboard:"Kardus",variety:"Pemilahan"} as Record<string,string>)[m.kind]}</span>
                        <span className="tag green">+{m.reward} poin</span>
                      </div>
                      <h2>{m.title}</h2>
                      <p>{m.desc}</p>
                      <div className="row small-text">
                        <span>{m.label}</span>
                        <b>
                          {val.toLocaleString("id-ID")} / {m.target}
                        </b>
                      </div>
                      <progress max={m.target} value={val} />
                      {claimed ? (
                        <button className="button claimed-button" disabled>
                          <Check size={16} /> Hadiah diklaim
                        </button>
                      ) : val >= m.target ? (
                        <button
                          className="button primary full"
                          disabled={busy}
                          onClick={() =>
                            action(
                              { action: "claim", missionId: m.id },
                              `+${m.reward} SampPoints ditambahkan.`,
                            )
                          }
                        >
                          Klaim hadiah
                        </button>
                      ) : (
                        <button
                          className="button outline full"
                          onClick={() =>
                            m.kind === "profile"
                              ? setModal(auth ? "profile" : "login")
                              : m.kind === "quiz"
                                ? go("education")
                                : go("booking")
                          }
                        >
                          {m.kind === "profile"
                            ? "Lengkapi profil"
                            : m.kind === "quiz"
                              ? "Ikuti kuis"
                              : "Mulai penjemputan"}
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            </>
          )}
          {page === "wallet" && (
            <>
              <Heading metric={data.ledger.length} metricLabel="Transaksi tercatat"
                eyebrow="DOMPET DAUR ULANG"
                title="SampWallet"
                desc="Pantau hasil daur ulang dan poin dari misi lingkunganmu."
              />
              <div className="wallet-grid">
                <div className="wallet-balance"><img className="wallet-mark" src="/favicon.svg" alt="" />
                  <span>SALDO HASIL DAUR ULANG</span>
                  <h2>{money(data.balance)}</h2>
                  <p>Bersumber dari penjemputan terverifikasi.</p>
                  <div className="wallet-bottom">
                    SampPick <span>DOMPET DAUR ULANG</span>
                  </div>
                </div>
                <div className="panel points-card">
                  <span className="coin large">P</span>
                  <div>
                    <p>SampPoints kamu</p>
                    <h2>
                      {data.points.toLocaleString("id-ID")} <small>poin</small>
                    </h2>
                    <button
                      className="text-button"
                      onClick={() => go("missions")}
                    >
                      Tambah poin dari misi <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </div>
              <div className="info-note">
                Pencairan, penukaran voucher, dan donasi belum tersedia karena
                belum ada penyedia pembayaran atau mitra yang terhubung. Poin
                saat ini menjadi catatan progres lingkungan.
              </div>
              <section className="panel">
                <div className="section-heading">
                  <h2>Aktivitas dompet</h2>
                  <button className="text-button" onClick={exportData}>
                    <Download size={16} /> Unduh data
                  </button>
                </div>
                {data.ledger.length ? (
                  <div className="transactions">
                    {data.ledger.map((l: any) => (
                      <div className="transaction" key={l.id}>
                        <span className="transaction-icon">
                          <Plus size={18} />
                        </span>
                        <div>
                          <b>{l.title}</b>
                          <small>{date(l.createdAt)}</small>
                        </div>
                        <strong>
                          {l.cash ? money(l.cash) : `+${l.points} poin`}
                        </strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty compact">
                    <Wallet size={30} />
                    <h3>Dompetmu siap mencatat manfaat</h3>
                    <p>
                      Selesaikan misi atau penjemputan untuk aktivitas
                      pertamamu.
                    </p>
                  </div>
                )}
              </section>
            </>
          )}
          {page === "history" && (
            <>
              <Heading metric={data.orders.length} metricLabel="Total pesanan"
                eyebrow="ARSIP PESANAN"
                title="Riwayat aktivitas"
                desc="Lihat pesanan dan unduh salinan data milikmu."
              />
              <div className="catalog-tools">
                <div className="search">
                  <Search size={17} />
                  <input
                    placeholder="Cari ID, alamat, atau status…"
                    aria-label="Cari riwayat"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <button className="button outline" onClick={exportData}>
                  <Download size={17} /> Unduh data saya
                </button>
              </div>
              {data.orders.filter((o: any) =>
                (o.id + o.address + o.status)
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              ).length ? (
                <div className="cards-grid">
                  {data.orders
                    .filter((o: any) =>
                      (o.id + o.address + o.status)
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .map(orderCard)}
                </div>
              ) : (
                <Empty
                  icon={History}
                  title={
                    query
                      ? "Tidak ada hasil yang sesuai"
                      : "Belum ada riwayat pesanan"
                  }
                  desc={
                    query
                      ? "Coba kata kunci lain."
                      : "Pesanan yang kamu buat akan tersimpan di sini."
                  }
                />
              )}
            </>
          )}
          {page === "operations" && data.user.role === "operator" && (
            <>
              <Heading metric={data.operatorQueue.length} metricLabel="Pesanan dalam antrean"
                eyebrow="RUANG OPERATOR"
                title="Operasional penjemputan"
                desc="Perbarui status sesuai kondisi di lapangan. Penimbangan akhir mengkreditkan saldo satu kali."
              />
              <button className="button outline" onClick={refresh}>
                <RefreshCw size={16} /> Perbarui antrean
              </button>
              <div className="cards-grid" style={{ marginTop: 22 }}>
                {(data.operatorQueue || []).map((o: any) => (
                  <section className="panel" key={o.id}>
                    <span className="tag green">{o.status}</span>
                    <h3 style={{ marginTop: 14 }}>SP-{o.id.slice(0, 8)}</h3>
                    <p className="muted">{o.address}</p>
                    <p>
                      {o.date} · {o.slot}
                    </p>
                    <p>
                      {o.customer?.name} ·{" "}
                      <a href={"tel:" + o.customer?.phone}>
                        {o.customer?.phone}
                      </a>
                    </p>
                    {o.status === "Penimbangan" ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          await action(
                            {
                              action: "operate",
                              orderId: o.id,
                              status: "Selesai",
                              items: o.items.map((i: any) => ({
                                materialId: i.materialId,
                                weight: Number(f.get(i.materialId)),
                              })),
                            },
                            "Penimbangan disimpan dan hasil dikreditkan.",
                          );
                        }}
                      >
                        {o.items.map((i: any) => (
                          <label className="field" key={i.id}>
                            {materials.find((m) => m.id === i.materialId)?.name}{" "}
                            (kg aktual)
                            <input
                              name={i.materialId}
                              type="number"
                              step="0.1"
                              min="0.1"
                              max="100"
                              required
                            />
                          </label>
                        ))}
                        <button className="button primary full" disabled={busy}>
                          Verifikasi & selesaikan
                        </button>
                      </form>
                    ) : (
                      !["Selesai", "Dibatalkan"].includes(o.status) && (
                        <button
                          style={{ marginTop: 18 }}
                          className="button primary full"
                          disabled={busy}
                          onClick={() =>
                            action(
                              {
                                action: "operate",
                                orderId: o.id,
                                status: stages[stages.indexOf(o.status) + 1],
                              },
                              "Status diperbarui.",
                            )
                          }
                        >
                          Ubah: {stages[stages.indexOf(o.status) + 1]}
                        </button>
                      )
                    )}
                  </section>
                ))}
              </div>
              <h2 style={{ margin: "28px 0 18px" }}>Tiket bantuan</h2>
              <div className="cards-grid">
                {(data.operatorTickets || []).map((t: any) => (
                  <section className="panel" key={t.id}>
                    <span className="tag">{t.status}</span>
                    <h3>#{t.id.slice(0, 8)}</h3>
                    <p>{t.message}</p>
                    {t.status !== "Selesai" && (
                      <button
                        className="button outline"
                        disabled={busy}
                        onClick={() =>
                          action(
                            { action: "resolveTicket", ticketId: t.id },
                            "Tiket ditandai selesai.",
                          )
                        }
                      >
                        Tandai selesai
                      </button>
                    )}
                  </section>
                ))}
              </div>
            </>
          )}
          {page === "education" && (
            <>
              <Heading metric={data.user.quizPassed ? "Lulus" : "3"} metricLabel={data.user.quizPassed ? "Kuis pemilahan" : "Pertanyaan kuis"}
                eyebrow="KENALI, PILAH, LAKUKAN"
                title="Panduan & bantuan"
                desc="Bekal sederhana untuk memilah sampah dengan lebih baik."
              />
              <div className="education-grid">
                <section className="panel">
                  <h2>Mulai dari tiga kebiasaan</h2>
                  {[
                    [
                      "Pisahkan dari sumbernya",
                      "Sediakan wadah berbeda untuk daur ulang, organik, dan residu. Hindari mencampur bahan berbahaya.",
                    ],
                    [
                      "Bersihkan, keringkan, ringkas",
                      "Bilas kemasan makanan, keringkan kardus, dan pipihkan botol agar mudah diangkut.",
                    ],
                    [
                      "Catat dan siapkan penjemputan",
                      "Perkirakan berat, periksa titik peta, dan simpan sampah di tempat yang mudah dijangkau.",
                    ],
                  ].map(([t, d], i) => (
                    <div className="guide-step" key={t}>
                      <img src={"/materials/" + ["glass","cardboard","pet"][i] + ".webp"} alt="" width="60" height="60" />
                      <div>
                        <h3>{t}</h3>
                        <p>{d}</p>
                      </div>
                    </div>
                  ))}
                  <h2 className="quiz-title">Kuis jago pilah</h2>
                  <p className="muted">
                    Jawab tiga pertanyaan. Lalu klaim 50 poin di halaman misi.
                  </p>
                  {[
                    {
                      q: "Bagaimana menyiapkan kardus?",
                      a: [
                        ["a", "Dicampur sisa makanan"],
                        ["b", "Dikeringkan dan dilipat"],
                        ["c", "Dibasahi agar berat"],
                      ],
                    },
                    {
                      q: "Baterai bekas sebaiknya…",
                      a: [
                        ["a", "Dicampur botol plastik"],
                        ["b", "Dibuang ke saluran air"],
                        ["c", "Dipisahkan dan diserahkan ke pengelola berizin"],
                      ],
                    },
                    {
                      q: "Minyak jelantah disimpan…",
                      a: [
                        ["a", "Dalam botol tertutup setelah dingin"],
                        ["b", "Dalam kantong terbuka"],
                        ["c", "Bersama air cucian"],
                      ],
                    },
                  ].map((q, i) => (
                    <fieldset className="quiz-question" key={q.q}>
                      <legend>
                        {i + 1}. {q.q}
                      </legend>
                      {q.a.map(([v, t]) => (
                        <label key={v}>
                          <input
                            type="radio"
                            name={"q" + i}
                            value={v}
                            checked={answers[i] === v}
                            onChange={() =>
                              setAnswers(
                                answers.map((a, n) => (n === i ? v : a)),
                              )
                            }
                          />
                          {t}
                        </label>
                      ))}
                    </fieldset>
                  ))}
                  <button
                    className="button primary"
                    disabled={
                      busy || answers.some((a) => !a) || !!data.user.quizPassed
                    }
                    onClick={() =>
                      action(
                        { action: "quiz", answers },
                        "Kuis selesai! Klaim hadiahmu di Misi lingkungan.",
                      )
                    }
                  >
                    {data.user.quizPassed
                      ? "Kuis telah diselesaikan"
                      : "Periksa jawaban"}
                  </button>
                </section>
                <aside>
                  <section className="panel faq">
                    <h2>Pertanyaan yang sering muncul</h2>
                    {[
                      [
                        "Apakah harga di katalog sudah pasti?",
                        "Harga adalah acuan rintisan. Nilai akhir mengikuti kondisi dan penimbangan yang diverifikasi operator.",
                      ],
                      [
                        "Kenapa lokasi petugas belum terlihat?",
                        "Sistem belum menerima GPS armada. Peta hanya menampilkan titik penjemputanmu agar tidak memberikan posisi atau estimasi waktu yang keliru.",
                      ],
                      [
                        "Bisakah saya mengubah jadwal?",
                        "Permintaan berstatus Diajukan dapat diubah tanggalnya atau dibatalkan. Jika sudah diproses, kirim tiket bantuan.",
                      ],
                      [
                        "Bagaimana data saya disimpan?",
                        "Data disimpan di basis data server dengan akses berdasarkan akun masuk. Unduh salinan dari halaman Riwayat.",
                      ],
                    ].map(([q, a]) => (
                      <details key={q}>
                        <summary>{q}</summary>
                        <p>{a}</p>
                      </details>
                    ))}
                  </section>
                  <section className="panel support">
                    <h2>Butuh bantuan?</h2>
                    <p>
                      Kirim pertanyaan terkait pesanan atau akun. Tiket
                      tersimpan untuk ditindaklanjuti operator.
                    </p>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const f = e.currentTarget;
                        const message = String(new FormData(f).get("message"));
                        if (
                          await action(
                            { action: "ticket", message },
                            "Tiket bantuan tersimpan.",
                          )
                        )
                          f.reset();
                      }}
                    >
                      <label className="field">
                        Pesan
                        <textarea
                          name="message"
                          minLength={10}
                          maxLength={2000}
                          required
                          placeholder="Sertakan ID pesanan jika ada."
                        />
                      </label>
                      <button className="button outline full" disabled={busy}>
                        Kirim tiket bantuan
                      </button>
                    </form>
                    {data.tickets.map((t: any) => (
                      <div className="ticket" key={t.id}>
                        <span className="tag">{t.status}</span>
                        <small> #{t.id.slice(0, 8)}</small>
                        <p>{t.message}</p>
                      </div>
                    ))}
                  </section>
                </aside>
              </div>
            </>
          )}
          {["booking","tracking","schedule"].includes(page) && (<div className="pilot">
            <span className="tag">AREA RINTISAN</span>
            <span>
              Jadwal penjemputan di Kota Padang menunggu konfirmasi operator.
            </span>
          </div>)}
          <footer>
            <span>
              Samp<span className="green-text">Pick</span>{" "}
              <span className="footer-divider">/</span> Satu rumah, satu langkah
              lebih hijau.
            </span>
            <span>Dirancang untuk kebiasaan baik.</span>
          </footer>
        </main>
      </div>
      {message && (
        <div className="toast" role="status">
          <span>{message}</span>
          <button aria-label="Tutup pesan" onClick={() => setMessage("")}>
            <X size={17} />
          </button>
        </div>
      )}
      {(modal || confirmAction) && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) {
              setModal("");
              setConfirmAction(null);
            }
          }}
        >
          <section
            className={"modal " + (["login","signup"].includes(modal) && !confirmAction ? "auth-modal" : "")}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            onKeyDown={(e) => {
              if (e.key === "Escape" && !busy) {
                setModal("");
                setConfirmAction(null);
              }
            }}
          >
            <button
              className="modal-close"
              autoFocus
              aria-label="Tutup dialog"
              onClick={() => {
                setModal("");
                setConfirmAction(null);
              }}
            >
              <X size={20} />
            </button>
            {confirmAction ? (
              <>
                <h2 id="modal-title">Batalkan penjemputan?</h2>
                <p>
                  Pesanan ini akan ditandai dibatalkan. Kamu dapat membuat
                  permintaan baru kapan saja.
                </p>
                <div className="row">
                  <button
                    className="button outline"
                    onClick={() => setConfirmAction(null)}
                  >
                    Kembali
                  </button>
                  <button
                    className="button danger"
                    disabled={busy}
                    onClick={async () => {
                      if (await action(confirmAction, "Pesanan dibatalkan."))
                        setConfirmAction(null);
                    }}
                  >
                    Ya, batalkan
                  </button>
                </div>
              </>
            ) : (modal === "login" || modal === "signup") ? (
              <AccountEntry
                mode={modal}
                switchMode={setModal}
                onComplete={async () => {
                  await refresh();
                  setModal("");
                  toast("Selamat datang di SampPick.");
                }}
              />
            ) : modal === "profile" ? (
              <>
                <h2 id="modal-title">Profil & alamat saya</h2>
                <p className="muted">{data.user.email}</p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    if (
                      await action(
                        {
                          action: "profile",
                          name: f.get("name"),
                          phone: f.get("phone"),
                          address: f.get("address"),
                        },
                        "Profil tersimpan.",
                      )
                    ) {
                      setAddress(String(f.get("address")));
                      setModal("");
                    }
                  }}
                >
                  <label className="field">
                    Nama lengkap
                    <input
                      name="name"
                      defaultValue={data.user.name}
                      required
                      minLength={2}
                      maxLength={80}
                    />
                  </label>
                  <label className="field">
                    Nomor telepon
                    <input
                      name="phone"
                      type="tel"
                      defaultValue={data.user.phone}
                      placeholder="081234567890"
                      required
                      pattern="(\+62|0)[0-9]{8,13}"
                    />
                  </label>
                  <label className="field">
                    Alamat default
                    <textarea
                      name="address"
                      defaultValue={data.user.address || address}
                      required
                      minLength={10}
                      maxLength={500}
                    />
                  </label>
                  <button className="button primary full" disabled={busy}>
                    Simpan profil
                  </button>
                </form>
                <button
                  type="button"
                  className="signout"
                  onClick={async () => {
                    await fetch("/api/auth/logout", { method: "POST" });
                    setAuth(false);
                    setData(fresh);
                    setModal("");
                    toast("Berhasil keluar akun.");
                  }}
                >
                  <LogOut size={15} /> Keluar akun
                </button>
              </>
            ) : modal === "reschedule" ? (
              <>
                <h2 id="modal-title">Ubah tanggal penjemputan</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    if (
                      await action(
                        {
                          action: "reschedule",
                          orderId: tracked.id,
                          date: f.get("date"),
                        },
                        "Tanggal penjemputan diperbarui.",
                      )
                    )
                      setModal("");
                  }}
                >
                  <label className="field">
                    Tanggal baru
                    <input
                      name="date"
                      type="date"
                      required
                      min={new Date(Date.now() + 864e5)
                        .toISOString()
                        .slice(0, 10)}
                    />
                  </label>
                  <p>Rentang waktu tetap {tracked?.slot} WIB.</p>
                  <button className="button primary" disabled={busy}>
                    Simpan tanggal
                  </button>
                </form>
              </>
            ) : (
              <>
                <h2 id="modal-title">Bagaimana penjemputanmu?</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (
                      await action(
                        {
                          action: "rate",
                          orderId: tracked.id,
                          rating: Number(
                            new FormData(e.currentTarget).get("rating"),
                          ),
                        },
                        "Terima kasih atas penilaianmu.",
                      )
                    )
                      setModal("");
                  }}
                >
                  <label className="field">
                    Penilaian
                    <select name="rating">
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} dari 5
                        </option>
                      ))}
                    </select>
                  </label>
                  <button className="button primary" disabled={busy}>
                    Kirim penilaian
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
function Heading({ eyebrow, title, desc, metric, metricLabel }: any) {
  const words = String(title).split(" ");
  const last = words.pop();
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>
          {words.length > 0 && words.join(" ") + " "}<em>{last}.</em>
        </h1>
        <p>{desc}</p>
      </div>
      <div className="heading-metric"><strong>{metric}</strong><span>{metricLabel}</span></div>
    </div>
  );
}
function Empty({ title, desc, action, label }: any) {
  return (
    <div className="panel empty">
      <div className="empty-picture" aria-hidden="true" />
      <div className="empty-content">
      <h2>{title}</h2>
      <p>{desc}</p>
      {action && (
        <button className="button primary" onClick={action}>
          {label}
        </button>
      )}
      </div>
    </div>
  );
}
