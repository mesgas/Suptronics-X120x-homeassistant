/**
 * X120X UPS statistics view.
 *
 * A year of hourly readings, every mains outage and every rest check, drawn
 * as a page of charts. One file shared, unchanged, by the native Linux
 * dashboard and by the Home Assistant card: the host hands it an element to
 * fill and a context that says how to get the data.
 *
 *   const view = createStatsView(element, {
 *     load: (days) => Promise<stats>,   // the /api/stats or x120x/stats answer
 *     exportHref: (days) => url,        // or exportCsv: (days) => void
 *     lang: () => "it" | "en",
 *     capacity: () => number | null,    // the live charge, for "runtime now"
 *     embedded: true,                   // inside a Home Assistant card
 *     blocks: ["kpis", "level", ...],   // which parts to show (default all)
 *     days: 30,                         // range at first (else remembered)
 *   });
 *   view.show(); view.hide(); view.relabel(); view.refresh();
 *
 * Every chart is SVG drawn at the size the page gives it, and drawn again
 * when that changes.
 */

export const STATS_VERSION = "1.0.0";

export const STATS_STRINGS = {
  it: {
    days_short: "g",
    legend_window: "Finestra di carica",
    legend_outage: "Rete assente",
    st_title: "Statistiche",
    st_year: "1 anno",
    st_export: "Esporta CSV",
    st_since: "Dati dal",
    st_coverage: "copertura",
    st_no_data: "Nessun dato ancora: le statistiche si riempiono ora dopo ora.",
    st_empty: "Ancora pochi dati per questo grafico.",
    st_no_outages: "Nessuna interruzione di rete in questo periodo. 🎉",
    st_no_drain: "Serve almeno un'interruzione di 10 minuti per misurare la scarica.",
    st_no_rests: "Nessun controllo a riposo ancora: partono vicino al limite di ricarica.",
    st_level_title: "Livello e tensione",
    st_level_hint: "Media, minimo e massimo di ogni ora (di ogni giorno oltre il mese), con la tensione a destra e le interruzioni in rosso.",
    st_daily_title: "Tempo a batteria, giorno per giorno",
    st_daily_hint: "Quanto è rimasto senza rete ogni giorno.",
    st_records_title: "Record",
    st_calendar_title: "Un anno di rete",
    st_calendar_hint: "Ogni quadrato è un giorno: verde tutto dalla rete, rosso con interruzioni (più scuro, più a lungo).",
    st_clock_title: "A che ora va via la luce",
    st_clock_hint: "Le interruzioni per ora del giorno in cui sono iniziate.",
    st_weekday_title: "In che giorno",
    st_weekday_hint: "Le interruzioni per giorno della settimana.",
    st_histogram_title: "Dove passa il tempo la batteria",
    st_histogram_hint: "Il tempo trascorso in ogni fascia di carica.",
    st_curve_title: "La curva della tua batteria",
    st_curve_hint: "Tensione contro percentuale, una media per ora. La linea tratteggiata è una cella tipica a riposo.",
    st_drain_title: "Velocità di scarica",
    st_drain_hint: "Punti persi all'ora in ogni interruzione: se col tempo sale, la batteria invecchia.",
    st_monthly_title: "Mese per mese",
    st_monthly_hint: "Cicli completi equivalenti (barre) e interruzioni (linea).",
    st_outages_title: "Interruzioni di rete",
    st_rests_title: "Controlli a riposo",
    st_rests_hint: "La tensione letta a ricarica ferma, la stima che ne viene e cosa diceva il chip.",
    legend_mean: "Media",
    legend_minmax: "Min–max",
    legend_voltage: "Tensione",
    st_outage: "Interruzione",
    st_range: "Escursione",
    st_on_battery: "A batteria",
    st_on_mains: "Sempre dalla rete",
    st_on_mains_all: "Sempre dalla rete",
    st_charging: "In carica",
    st_outages_n: "interruzioni",
    st_no_readings: "Nessuna lettura",
    st_level: "Livello",
    st_mean: "media",
    st_points: "punti",
    st_peak: "ora di punta",
    st_of_all: "del totale",
    st_of_time: "del tempo",
    st_kind_battery: "A batteria",
    st_kind_charging: "In carica",
    st_kind_rest: "Dalla rete, a riposo",
    st_avg: "Media",
    st_cycles: "cicli",
    st_ongoing: "in corso",
    st_shutdown: "Pi spento",
    st_stopped: "ricarica fermata",
    st_continued: "continua",
    th_start: "Inizio",
    th_length: "Durata",
    th_level: "Livello",
    th_when: "Quando",
    th_voltage: "Tensione",
    th_estimate: "Stima",
    th_gauge: "Chip",
    k_availability: "Rete disponibile",
    k_on_battery_total: "a batteria in tutto",
    k_outages: "Interruzioni",
    k_per_week: "a settimana",
    k_blips: "sotto il minuto",
    k_none: "nessuna",
    k_longest: "La più lunga",
    k_median: "mediana",
    k_streak: "Senza blackout da",
    k_record: "record",
    k_cycles: "Cicli equivalenti",
    k_points_used: "punti usati",
    k_points_gained: "ricaricati",
    k_runtime: "Autonomia stimata",
    k_runtime_short: "autonomia",
    k_samples: "misure",
    k_now: "ora",
    k_need_outage: "serve un'interruzione per misurarla",
    k_charge_rate: "Velocità di ricarica",
    k_charging: "in carica",
    k_mean: "Livello medio",
    k_in_window: "Nella finestra",
    k_window: "finestra",
    k_shutdowns: "Spegnimenti automatici",
    k_shutdowns_sub: "batteria arrivata al limite",
    r_longest: "Interruzione più lunga",
    r_deepest: "Scarica più profonda",
    r_lowest: "Livello più basso",
    r_highest_v: "Tensione più alta",
    r_busiest: "Giorno peggiore",
    r_streak: "Più giorni senza blackout",
    r_streak_now: "adesso",
    weekdays_short: ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"],
    weekdays_long: ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"],
  },
  en: {
    days_short: "d",
    legend_window: "Charge window",
    legend_outage: "Mains lost",
    st_title: "Statistics",
    st_year: "1 year",
    st_export: "Export CSV",
    st_since: "Data since",
    st_coverage: "coverage",
    st_no_data: "No data yet: the statistics fill up hour by hour.",
    st_empty: "Not enough data for this chart yet.",
    st_no_outages: "No mains outage in this period. 🎉",
    st_no_drain: "It takes an outage of at least 10 minutes to measure the drain.",
    st_no_rests: "No rest check yet: they start near the upper charge limit.",
    st_level_title: "Level and voltage",
    st_level_hint: "Mean, lowest and highest of every hour (of every day beyond a month), voltage on the right, outages in red.",
    st_daily_title: "Time on battery, day by day",
    st_daily_hint: "How long it ran without the mains each day.",
    st_records_title: "Records",
    st_calendar_title: "A year of mains",
    st_calendar_hint: "Each square is a day: green all on the mains, red with outages (darker, longer).",
    st_clock_title: "When the power goes",
    st_clock_hint: "Outages by the hour of the day they began.",
    st_weekday_title: "On which day",
    st_weekday_hint: "Outages by day of the week.",
    st_histogram_title: "Where the battery spends its time",
    st_histogram_hint: "Time spent in each band of charge.",
    st_curve_title: "Your battery's curve",
    st_curve_hint: "Voltage against charge, one mean an hour. The dashed line is a typical cell at rest.",
    st_drain_title: "Drain rate",
    st_drain_hint: "Points lost an hour in each outage: if it rises over time, the pack is ageing.",
    st_monthly_title: "Month by month",
    st_monthly_hint: "Equivalent full cycles (bars) and outages (line).",
    st_outages_title: "Mains outages",
    st_rests_title: "Rest checks",
    st_rests_hint: "The voltage read with charging paused, what it means, and what the gauge said.",
    legend_mean: "Mean",
    legend_minmax: "Min–max",
    legend_voltage: "Voltage",
    st_outage: "Outage",
    st_range: "Range",
    st_on_battery: "On battery",
    st_on_mains: "On the mains throughout",
    st_on_mains_all: "On the mains all day",
    st_charging: "Charging",
    st_outages_n: "outages",
    st_no_readings: "No readings",
    st_level: "Level",
    st_mean: "mean",
    st_points: "points",
    st_peak: "peak hour",
    st_of_all: "of all",
    st_of_time: "of the time",
    st_kind_battery: "On battery",
    st_kind_charging: "Charging",
    st_kind_rest: "On the mains, at rest",
    st_avg: "Mean",
    st_cycles: "cycles",
    st_ongoing: "ongoing",
    st_shutdown: "Pi switched off",
    st_stopped: "charge stopped",
    st_continued: "carried on",
    th_start: "Start",
    th_length: "Length",
    th_level: "Level",
    th_when: "When",
    th_voltage: "Voltage",
    th_estimate: "Estimate",
    th_gauge: "Gauge",
    k_availability: "Mains available",
    k_on_battery_total: "on battery in all",
    k_outages: "Outages",
    k_per_week: "a week",
    k_blips: "under a minute",
    k_none: "none",
    k_longest: "Longest",
    k_median: "median",
    k_streak: "No outage for",
    k_record: "record",
    k_cycles: "Equivalent cycles",
    k_points_used: "points used",
    k_points_gained: "recharged",
    k_runtime: "Estimated runtime",
    k_runtime_short: "runtime",
    k_samples: "samples",
    k_now: "now",
    k_need_outage: "an outage is needed to measure it",
    k_charge_rate: "Charge rate",
    k_charging: "charging",
    k_mean: "Mean level",
    k_in_window: "Inside the window",
    k_window: "window",
    k_shutdowns: "Automatic shutdowns",
    k_shutdowns_sub: "the pack reached the limit",
    r_longest: "Longest outage",
    r_deepest: "Deepest discharge",
    r_lowest: "Lowest level",
    r_highest_v: "Highest voltage",
    r_busiest: "Worst day",
    r_streak: "Longest run without outages",
    r_streak_now: "now",
    weekdays_short: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    weekdays_long: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  },
};

export const STATS_BLOCKS = [
  "header", "kpis", "level", "daily", "records", "calendar", "clock",
  "weekday", "histogram", "curve", "drain", "monthly", "outages", "rests",
];

const VOLT = "#b58cff";

/* ---------------------------------------------------------------- styles */

export const STATS_CSS = `
.x-stats {
  --st-ink: var(--primary-text-color, #e8ecf1);
  --st-muted: var(--secondary-text-color, #93a0b4);
  --st-surface: var(--card-background-color, var(--ha-card-background, #171b23));
  --st-tint: var(--tint, var(--x120x-tint, #3ddc97));
  --st-danger: var(--danger, var(--error-color, #ff5c5c));
  --st-warn: var(--warn, var(--warning-color, #f6c445));
  --st-info: #6aa8ff;
  --st-volt: ${VOLT};
  --st-line: color-mix(in srgb, var(--st-ink) 9%, transparent);
  position: relative;
  container-type: inline-size;
  color: var(--st-ink);
}
.x-stats [hidden] { display: none !important; }
.x-stats .st-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin: 4px 0 16px; }
.x-stats .st-title {
  margin: 0;
  font-size: clamp(1.5rem, 5cqi, 2.3rem);
  font-weight: 850;
  letter-spacing: -.02em;
  line-height: 1.1;
  background: linear-gradient(100deg, var(--st-ink) 30%, color-mix(in srgb, var(--st-tint) 80%, var(--st-ink)));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.x-stats .st-hint { margin: 4px 0 0; color: var(--st-muted); font-size: .8rem; }
.x-stats .st-tools { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.x-stats .st-seg { display: inline-flex; padding: 3px; gap: 2px; border-radius: 999px; background: color-mix(in srgb, var(--st-ink) 6%, transparent); border: 1px solid var(--st-line); }
.x-stats .st-seg button { border: 0; background: none; padding: 4px 11px; border-radius: 999px; font: inherit; font-size: .78rem; font-weight: 650; color: var(--st-muted); cursor: pointer; }
.x-stats .st-seg button[aria-pressed="true"] { background: var(--st-surface); color: var(--st-ink); box-shadow: 0 0 0 1px var(--st-line); }
.x-stats .st-btn { display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; border-radius: 999px; border: 1px solid var(--st-line); background: transparent; color: var(--st-ink); font: inherit; font-size: .82rem; font-weight: 650; cursor: pointer; text-decoration: none; }
.x-stats .st-btn:hover { border-color: color-mix(in srgb, var(--st-tint) 50%, transparent); }

.x-stats .kpis { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; margin-bottom: 16px; }
.x-stats .kpi {
  --k: var(--st-info);
  position: relative; overflow: hidden;
  display: flex; flex-direction: column; gap: 2px;
  padding: 14px 16px; border-radius: 20px;
  border: 1px solid var(--st-line);
  background: radial-gradient(120% 90% at 100% 0%, color-mix(in srgb, var(--k) 16%, transparent), transparent 60%), color-mix(in srgb, var(--st-surface) 84%, transparent);
  box-shadow: 0 14px 30px -24px rgba(0,0,0,.5);
  animation: st-rise 520ms cubic-bezier(.22,.61,.36,1) both;
  animation-delay: calc(var(--i) * 45ms);
}
.x-stats .kpi::before { content: ""; position: absolute; left: 0; top: 14px; bottom: 14px; width: 3px; border-radius: 0 3px 3px 0; background: var(--k); box-shadow: 0 0 12px var(--k); }
.x-stats .kpi[data-tone="good"] { --k: var(--st-tint); }
.x-stats .kpi[data-tone="warn"] { --k: var(--st-warn); }
.x-stats .kpi[data-tone="bad"] { --k: var(--st-danger); }
.x-stats .kpi-label { font-size: .7rem; font-weight: 750; letter-spacing: .09em; text-transform: uppercase; color: var(--st-muted); }
.x-stats .kpi-value { font-size: 1.7rem; font-weight: 850; letter-spacing: -.02em; font-variant-numeric: tabular-nums; line-height: 1.15; color: color-mix(in srgb, var(--k) 45%, var(--st-ink)); }
.x-stats .kpi-sub { font-size: .76rem; color: var(--st-muted); min-height: 1.1em; }

.x-stats .st-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 16px; align-items: start; }
.x-stats .st-tile { grid-column: span 12; min-width: 0; }
.x-stats.embedded .st-tile {
  padding: 14px 16px 16px; border-radius: 18px;
  border: 1px solid var(--st-line);
  background: color-mix(in srgb, var(--st-ink) 3%, transparent);
  animation: st-rise 520ms cubic-bezier(.22,.61,.36,1) both;
}
.x-stats .st-tile { animation-delay: calc(var(--n, 0) * 50ms); }
@container (min-width: 1000px) {
  .x-stats .s-8 { grid-column: span 8; }
  .x-stats .s-7 { grid-column: span 7; }
  .x-stats .s-6 { grid-column: span 6; }
  .x-stats .s-5 { grid-column: span 5; }
  .x-stats .s-4 { grid-column: span 4; }
}
@container (min-width: 640px) and (max-width: 999px) {
  .x-stats .s-4 { grid-column: span 6; }
}
.x-stats .st-grid.loading { opacity: .55; transition: opacity 200ms ease; }
.x-stats .st-tile-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.x-stats .st-tile-title { margin: 0 0 10px; font-size: .72rem; font-weight: 750; letter-spacing: .11em; text-transform: uppercase; color: var(--st-muted); }
.x-stats .st-tile-head .st-tile-title { margin: 0; }
.x-stats .st-tile .st-hint { margin: -4px 0 10px; }
.x-stats .st-tile-head + .st-hint { margin-top: 4px; }
.x-stats .legend { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: .74rem; color: var(--st-muted); }
.x-stats .legend > span { display: inline-flex; align-items: center; gap: 7px; }
.x-stats .legend i { display: inline-block; width: 18px; height: 10px; border-radius: 3px; }
.x-stats .lg-line { background: var(--st-tint); height: 3px !important; }
.x-stats .lg-band { background: color-mix(in srgb, var(--st-tint) 30%, transparent); }
.x-stats .lg-volt { height: 0 !important; border-top: 2px dashed var(--st-volt); border-radius: 0 !important; }
.x-stats .lg-window { background: color-mix(in srgb, var(--st-tint) 22%, transparent); }
.x-stats .lg-outage { background: color-mix(in srgb, var(--st-danger) 30%, transparent); }

.x-stats .sc { position: relative; width: 100%; }
.x-stats .sc svg { display: block; overflow: visible; }
.x-stats .sc-empty { display: grid; place-items: center; min-height: 120px; height: 100%; color: var(--st-muted); font-size: .88rem; text-align: center; padding: 20px; }
.x-stats .sv .g { stroke: color-mix(in srgb, var(--st-ink) 8%, transparent); stroke-dasharray: 3 5; }
.x-stats .sv .ax { fill: var(--st-muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.x-stats .sv .ax.volt { fill: color-mix(in srgb, var(--st-volt) 70%, var(--st-muted)); }
.x-stats .sv .ax.warn-t { fill: color-mix(in srgb, var(--st-warn) 75%, var(--st-muted)); }
.x-stats .sv .val { fill: var(--st-ink); font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums; }
.x-stats .sv .win { fill: color-mix(in srgb, var(--st-tint) 9%, transparent); }
.x-stats .sv .out { fill: color-mix(in srgb, var(--st-danger) 10%, transparent); }
.x-stats .sv .out-tick { fill: var(--st-danger); }
.x-stats .sv .band { fill: url(#st-band); }
.x-stats .sv .band-stop { stop-color: var(--st-tint); }
.x-stats .sv .mean { fill: none; stroke: var(--st-tint); stroke-width: 2.2; stroke-linejoin: round; stroke-linecap: round; filter: drop-shadow(0 0 6px color-mix(in srgb, var(--st-tint) 55%, transparent)); }
.x-stats .sv .volt-line { fill: none; stroke: var(--st-volt); stroke-width: 1.4; stroke-opacity: .8; stroke-dasharray: 5 4; }
.x-stats .sv .cur { stroke: color-mix(in srgb, var(--st-ink) 40%, transparent); }
.x-stats .sv .cur-dot { fill: var(--st-tint); stroke: var(--st-surface); stroke-width: 2; }
.x-stats .sv .hit, .x-stats .sv .col-hit { fill: transparent; cursor: crosshair; }
.x-stats .sv .col-hit:hover { fill: color-mix(in srgb, var(--st-ink) 4%, transparent); }
.x-stats .sv .bar.bad { fill: var(--st-danger); }
.x-stats .sv .bar.warn { fill: var(--st-warn); }
.x-stats .sv .bar.ok { fill: var(--st-tint); }
.x-stats .sv .bar.inwin { filter: drop-shadow(0 0 5px color-mix(in srgb, var(--st-tint) 70%, transparent)); }
.x-stats .sv .track { fill: color-mix(in srgb, var(--st-ink) 6%, transparent); }
.x-stats .sv .nodata { fill: color-mix(in srgb, var(--st-ink) 14%, transparent); }
.x-stats .sv .bar:hover, .x-stats .sv .petal:hover, .x-stats .sv .dot:hover { filter: brightness(1.25); }
.x-stats .sv .cal.none { fill: color-mix(in srgb, var(--st-ink) 5%, transparent); }
.x-stats .sv .cal.ok { fill: color-mix(in srgb, var(--st-tint) 34%, transparent); }
.x-stats .sv .cal.bad { fill: var(--st-danger); fill-opacity: var(--a); }
.x-stats .sv .cal:hover { stroke: var(--st-ink); stroke-width: 1.5; }
.x-stats .sv .clock-ring { fill: none; stroke: color-mix(in srgb, var(--st-ink) 9%, transparent); stroke-dasharray: 2 4; }
.x-stats .sv .petal { fill: color-mix(in srgb, var(--st-warn) 70%, transparent); transform-origin: center; transform-box: view-box; }
.x-stats .sv .petal.peak { fill: var(--st-danger); filter: drop-shadow(0 0 8px color-mix(in srgb, var(--st-danger) 70%, transparent)); }
.x-stats .sv .clock-big { fill: var(--st-ink); font-size: 20px; font-weight: 850; font-variant-numeric: tabular-nums; }
.x-stats .sv .ref { fill: none; stroke: color-mix(in srgb, var(--st-ink) 45%, transparent); stroke-width: 1.6; stroke-dasharray: 6 5; }
.x-stats .sv .dot { fill-opacity: .75; }
.x-stats .sv .dot.bad { fill: var(--st-danger); }
.x-stats .sv .dot.ok { fill: var(--st-tint); }
.x-stats .sv .dot.info { fill: var(--st-info); }
.x-stats .sv .dot.big { fill-opacity: .55; stroke: var(--st-danger); stroke-width: 1.2; }
.x-stats .sv .avg { stroke: var(--st-tint); stroke-width: 1.6; stroke-dasharray: 8 5; }
.x-stats .sv .avg-label { fill: color-mix(in srgb, var(--st-tint) 75%, var(--st-ink)); font-size: 11.5px; font-weight: 700; }
.x-stats .sv .o-line { fill: none; stroke: var(--st-warn); stroke-width: 2; }
.x-stats .sv .o-dot { fill: var(--st-warn); stroke: var(--st-surface); stroke-width: 2; }

.x-stats .st-grid.animate .sv .mean { animation: st-draw 1600ms cubic-bezier(.3,.7,.4,1) both; }
.x-stats .st-grid.animate .sv .band, .x-stats .st-grid.animate .sv .volt-line { animation: st-fade 1400ms ease-out both; }
.x-stats .st-grid.animate .sv .grow { transform-box: fill-box; transform-origin: bottom; animation: st-grow-y 700ms cubic-bezier(.22,.61,.36,1) both; animation-delay: var(--d, 0ms); }
.x-stats .st-grid.animate .sv .grow-x { transform-box: fill-box; transform-origin: left; animation: st-grow-x 800ms cubic-bezier(.22,.61,.36,1) both; animation-delay: var(--d, 0ms); }
.x-stats .st-grid.animate .sv .petal { animation: st-bloom 700ms cubic-bezier(.34,1.56,.64,1) both; animation-delay: var(--d, 0ms); }
.x-stats .st-grid.animate .sv .dot { animation: st-pop 500ms cubic-bezier(.34,1.56,.64,1) both; animation-delay: var(--d, 0ms); transform-box: fill-box; transform-origin: center; }
.x-stats .st-grid.animate .sv .cal { animation: st-fade 600ms ease both; }
@keyframes st-rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes st-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes st-draw { 0% { stroke-dasharray: 1; stroke-dashoffset: 1; } 99% { stroke-dasharray: 1; stroke-dashoffset: 0; } 100% { stroke-dasharray: none; stroke-dashoffset: 0; } }
@keyframes st-grow-y { from { transform: scaleY(0); } to { transform: none; } }
@keyframes st-grow-x { from { transform: scaleX(0); } to { transform: none; } }
@keyframes st-bloom { from { transform: scale(.3); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes st-pop { from { transform: scale(0); } to { transform: none; } }
@media (prefers-reduced-motion: reduce) { .x-stats *, .x-stats *::before { animation: none !important; } }

.x-stats .cal-wrap { overflow-x: auto; scrollbar-width: thin; }
.x-stats .records { display: grid; gap: 8px; }
.x-stats .rec { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 14px; background: color-mix(in srgb, var(--st-ink) 4%, transparent); animation: st-rise 500ms ease both; animation-delay: calc(var(--i) * 60ms); }
.x-stats .rec > span { color: var(--st-muted); font-size: .82rem; }
.x-stats .rec b { text-align: right; font-variant-numeric: tabular-nums; font-size: .98rem; }
.x-stats .rec small { display: block; font-weight: 500; color: var(--st-muted); font-size: .72rem; }

.x-stats .tbl-wrap { max-height: 420px; overflow: auto; scrollbar-width: thin; }
.x-stats .tbl { width: 100%; border-collapse: collapse; font-size: .84rem; font-variant-numeric: tabular-nums; }
.x-stats .tbl th { position: sticky; top: 0; z-index: 1; text-align: left; font-size: .68rem; letter-spacing: .08em; text-transform: uppercase; color: var(--st-muted); font-weight: 750; padding: 6px 8px; background: var(--st-surface); }
.x-stats .tbl td { padding: 8px; border-top: 1px solid var(--st-line); white-space: nowrap; }
.x-stats .tbl td.num, .x-stats .tbl th.num { text-align: right; }
.x-stats .tbl small.up { color: var(--st-tint); }
.x-stats .tbl small.down { color: var(--st-danger); }
.x-stats .len { display: inline-block; vertical-align: middle; width: 56px; height: 6px; margin-right: 8px; border-radius: 3px; background: color-mix(in srgb, var(--st-ink) 8%, transparent); overflow: hidden; }
.x-stats .len i { display: block; height: 100%; background: linear-gradient(90deg, var(--st-warn), var(--st-danger)); border-radius: inherit; }
.x-stats .tag { display: inline-block; padding: 1px 8px; border-radius: 999px; font-size: .7rem; font-weight: 700; background: color-mix(in srgb, var(--st-ink) 8%, transparent); color: var(--st-muted); margin-right: 4px; }
.x-stats .tag.ok { background: color-mix(in srgb, var(--st-tint) 18%, transparent); color: var(--st-tint); }
.x-stats .tag.warn { background: color-mix(in srgb, var(--st-warn) 18%, transparent); color: var(--st-warn); }
.x-stats .tag.bad { background: color-mix(in srgb, var(--st-danger) 18%, transparent); color: var(--st-danger); }

.x-stats .st-tip {
  position: absolute; z-index: 50; pointer-events: none;
  max-width: 280px; padding: 8px 11px; border-radius: 12px;
  background: color-mix(in srgb, var(--st-surface) 94%, transparent);
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  border: 1px solid var(--st-line);
  box-shadow: 0 12px 30px -12px rgba(0,0,0,.55);
  font-size: .8rem; line-height: 1.45; font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.x-stats .st-tip b { font-size: .92rem; }
.x-stats .st-tip span { color: var(--st-muted); }
`;

/* -------------------------------------------------------------- skeleton */

function tile(block, span, n, title, hint, inner, head = "") {
  return `<article class="tile st-tile ${span}" data-block="${block}" style="--n:${n}">
    ${head || `<h2 class="st-tile-title" data-i18n="${title}"></h2>`}
    ${hint ? `<p class="st-hint" data-i18n="${hint}"></p>` : ""}
    ${inner}
  </article>`;
}

const SKELETON = `
  <div class="st-head" data-block="header">
    <div>
      <h1 class="st-title" data-ref="title" data-i18n="st_title"></h1>
      <p class="st-hint" data-ref="since"></p>
    </div>
    <div class="st-tools">
      <div class="st-seg" data-ref="ranges">
        <button type="button" data-days="7"></button>
        <button type="button" data-days="30"></button>
        <button type="button" data-days="90"></button>
        <button type="button" data-days="365"></button>
      </div>
      <a class="st-btn" data-ref="export" download data-i18n="st_export"></a>
    </div>
  </div>
  <div class="kpis" data-ref="kpis" data-block="kpis"></div>
  <div class="st-grid" data-ref="grid">
    ${tile("level", "s-12", 1, "", "st_level_hint", `<div class="sc" data-chart="level" style="height:300px"></div>`, `
      <div class="st-tile-head">
        <h2 class="st-tile-title" data-i18n="st_level_title"></h2>
        <div class="legend">
          <span><i class="lg-line"></i><span data-i18n="legend_mean"></span></span>
          <span><i class="lg-band"></i><span data-i18n="legend_minmax"></span></span>
          <span><i class="lg-volt"></i><span data-i18n="legend_voltage"></span></span>
          <span><i class="lg-window"></i><span data-i18n="legend_window"></span></span>
          <span><i class="lg-outage"></i><span data-i18n="legend_outage"></span></span>
        </div>
      </div>`)}
    ${tile("daily", "s-8", 2, "st_daily_title", "st_daily_hint", `<div class="sc" data-chart="daily" style="height:220px"></div>`)}
    ${tile("records", "s-4", 3, "st_records_title", "", `<div class="records" data-ref="records"></div>`)}
    ${tile("calendar", "s-12", 4, "st_calendar_title", "st_calendar_hint", `<div class="sc cal-wrap" data-chart="calendar"></div>`)}
    ${tile("clock", "s-4", 5, "st_clock_title", "st_clock_hint", `<div class="sc" data-chart="clock" style="height:280px"></div>`)}
    ${tile("weekday", "s-4", 6, "st_weekday_title", "st_weekday_hint", `<div class="sc" data-chart="weekday" style="height:280px"></div>`)}
    ${tile("histogram", "s-4", 7, "st_histogram_title", "st_histogram_hint", `<div class="sc" data-chart="histogram" style="height:280px"></div>`)}
    ${tile("curve", "s-6", 8, "st_curve_title", "st_curve_hint", `<div class="sc" data-chart="curve" style="height:300px"></div>`)}
    ${tile("drain", "s-6", 9, "st_drain_title", "st_drain_hint", `<div class="sc" data-chart="drain" style="height:300px"></div>`)}
    ${tile("monthly", "s-12", 10, "st_monthly_title", "st_monthly_hint", `<div class="sc" data-chart="monthly" style="height:230px"></div>`)}
    ${tile("outages", "s-7", 11, "st_outages_title", "", `<div class="tbl-wrap" data-ref="outages"></div>`)}
    ${tile("rests", "s-5", 12, "st_rests_title", "st_rests_hint", `<div class="tbl-wrap" data-ref="rests"></div>`)}
  </div>
  <div class="st-tip" data-ref="tip" hidden></div>
`;

/* ------------------------------------------------------------------ view */

export function createStatsView(root, ctx) {
  const storageKey = ctx.storageKey || "x120x.statsDays";
  let data = null;
  let loadedAt = 0;
  let days = ctx.days || Number(localStorage.getItem(storageKey)) || 30;
  let visible = false;
  let animate = true;
  let T = STATS_STRINGS.en;
  let lang = "en";

  root.classList.add("x-stats");
  if (ctx.embedded) root.classList.add("embedded");
  root.innerHTML = SKELETON;

  const $ = {};
  for (const node of root.querySelectorAll("[data-ref]")) $[node.dataset.ref] = node;
  const charts = {};
  for (const node of root.querySelectorAll("[data-chart]")) charts[node.dataset.chart] = node;

  const blocks = new Set(ctx.blocks && ctx.blocks.length ? ctx.blocks : STATS_BLOCKS);
  for (const node of root.querySelectorAll("[data-block]")) node.hidden = !blocks.has(node.dataset.block);
  const on = (name) => blocks.has(name);

  for (const b of $.ranges.querySelectorAll("button")) {
    b.addEventListener("click", () => {
      days = Number(b.dataset.days);
      localStorage.setItem(storageKey, String(days));
      markRange();
      animate = true;
      load();
    });
  }
  if (ctx.exportCsv) {
    $.export.removeAttribute("download");
    $.export.href = "#";
    $.export.addEventListener("click", (ev) => {
      ev.preventDefault();
      ctx.exportCsv(days);
    });
  }

  let resizeTimer = null;
  const observer = new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => visible && data && render(false), 120);
  });
  observer.observe($.grid);

  // One tooltip for every chart: whatever is under the pointer and carries
  // a data-tip gets it shown.
  root.addEventListener("pointermove", (ev) => {
    const el = ev.target.closest && ev.target.closest("[data-tip]");
    if (el) showTip(el.dataset.tip, ev.clientX, ev.clientY);
    else if (!(ev.target.closest && ev.target.closest("[data-hover]"))) hideTip();
  });
  root.addEventListener("pointerleave", hideTip);

  function relabel() {
    lang = ctx.lang && ctx.lang() === "it" ? "it" : "en";
    T = STATS_STRINGS[lang];
    for (const node of root.querySelectorAll("[data-i18n]")) {
      const value = T[node.dataset.i18n];
      if (typeof value === "string") node.textContent = value;
    }
    if (ctx.title) $.title.textContent = ctx.title;
    for (const b of $.ranges.querySelectorAll("button")) {
      const d = Number(b.dataset.days);
      b.textContent = d === 365 ? T.st_year : `${d} ${T.days_short}`;
    }
    markRange();
  }

  function markRange() {
    for (const b of $.ranges.querySelectorAll("button")) {
      b.setAttribute("aria-pressed", String(Number(b.dataset.days) === days));
    }
    if (ctx.exportHref) $.export.href = ctx.exportHref(days);
    $.export.hidden = !ctx.exportHref && !ctx.exportCsv;
  }

  async function load() {
    $.grid.classList.add("loading");
    try {
      data = await ctx.load(days);
      loadedAt = Date.now();
    } catch (err) {
      $.grid.classList.remove("loading");
      $.since.textContent = String((err && err.message) || err);
      return;
    }
    $.grid.classList.remove("loading");
    if (visible) render(animate);
    animate = false;
  }

  /* ------------------------------------------------------------ helpers */

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const loc = () => (lang === "it" ? "it-IT" : "en-GB");
  const num = (v, digits = 0) => Number(v || 0).toLocaleString(loc(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const pct = (v, digits = 0) => `${num(v, digits)}%`;
  function dur(seconds) {
    const s = Math.max(0, Math.round(seconds || 0));
    if (s < 60) return `${s} s`;
    if (s < 3600) return `${Math.round(s / 60)} min`;
    if (s < 86400) {
      const h = Math.floor(s / 3600);
      const m = Math.round((s % 3600) / 60);
      return m ? `${h} h ${String(m).padStart(2, "0")} min` : `${h} h`;
    }
    const d = Math.floor(s / 86400);
    const h = Math.round((s % 86400) / 3600);
    return h ? `${d} ${T.days_short} ${h} h` : `${d} ${T.days_short}`;
  }
  const hoursText = (h) => dur(h * 3600);
  const fmtDay = (ms) => new Date(ms).toLocaleDateString(loc(), { weekday: "short", day: "numeric", month: "short" });
  const fmtDate = (ms) => new Date(ms).toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" });
  const fmtShort = (ms) => new Date(ms).toLocaleDateString(loc(), { day: "numeric", month: "short" });
  const fmtMonth = (ms) => new Date(ms).toLocaleDateString(loc(), { month: "short" });
  const fmtHour = (ms) => new Date(ms).toLocaleString(loc(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const fmtWhen = (ms) => new Date(ms).toLocaleString(loc(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  function size(el, height) {
    const w = Math.max(240, Math.floor(el.clientWidth));
    return [w, height || el.clientHeight || 260];
  }
  const svg = (w, h, body) => `<svg class="sv" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">${body}</svg>`;
  function empty(el, text) {
    el.innerHTML = `<div class="sc-empty">${esc(text || T.st_empty)}</div>`;
  }
  function niceMax(v) {
    if (v <= 0) return 1;
    const p = 10 ** Math.floor(Math.log10(v));
    for (const m of [1, 2, 2.5, 5, 10]) if (v <= m * p) return m * p;
    return 10 * p;
  }
  const tip = (lines) => esc(lines.filter(Boolean).join("\n"));

  function showTip(text, x, y) {
    const el = $.tip;
    el.hidden = false;
    el.innerHTML = text
      .split("\n")
      .map((l, i) => (i === 0 ? `<b>${l}</b>` : `<span>${l}</span>`))
      .join("<br>");
    const box = root.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    let left = x - box.left + 14;
    let top = y - box.top + 14;
    if (x + 14 + r.width > Math.min(innerWidth, box.right) - 4) left = x - box.left - r.width - 14;
    if (y + 14 + r.height > innerHeight - 8) top = y - box.top - r.height - 14;
    el.style.left = `${Math.max(0, left)}px`;
    el.style.top = `${Math.max(0, top)}px`;
  }
  function hideTip() {
    $.tip.hidden = true;
  }

  /* ------------------------------------------------------------- render */

  function render(withAnimation) {
    const d = data;
    if (!d) return;
    $.grid.classList.toggle("animate", !!withAnimation);
    renderSince(d);
    if (on("kpis")) renderKpis(d, withAnimation);
    if (on("level")) drawLevel(d);
    if (on("daily")) drawDaily(d);
    if (on("records")) renderRecords(d);
    if (on("calendar")) drawCalendar(d);
    if (on("clock")) drawClock(d);
    if (on("weekday")) drawWeekday(d);
    if (on("histogram")) drawHistogram(d);
    if (on("curve")) drawCurve(d);
    if (on("drain")) drawDrain(d);
    if (on("monthly")) drawMonthly(d);
    if (on("outages")) renderOutages(d);
    if (on("rests")) renderRests(d);
  }

  function renderSince(d) {
    if (!d.data_from) {
      $.since.textContent = T.st_no_data;
      return;
    }
    $.since.textContent = `${T.st_since} ${fmtDate(Date.parse(d.data_from))} · ${T.st_coverage} ${pct(d.coverage * 100, 1)}`;
  }

  /* ------------------------------------------------------------------- KPIs */

  function renderKpis(d, withAnimation) {
    const m = d.mains;
    const b = d.battery;
    const r = d.records;
    const nowCap = (ctx.capacity && ctx.capacity()) ?? d.capacity ?? null;
    const tiles = [
      { tone: m.availability >= 0.999 ? "good" : m.availability >= 0.99 ? "warn" : "bad", value: m.availability * 100, digits: 2, unit: "%", label: T.k_availability, sub: d.minutes ? `${dur(m.battery_seconds)} ${T.k_on_battery_total}` : "" },
      { tone: m.outages ? "warn" : "good", value: m.outages, label: T.k_outages, sub: m.outages ? `${num(m.per_week, 1)} ${T.k_per_week} · ${m.blips} ${T.k_blips}` : T.k_none },
      { tone: "info", text: m.longest_seconds ? dur(m.longest_seconds) : "—", label: T.k_longest, sub: m.outages ? `${T.k_median} ${dur(m.median_seconds)}` : "" },
      { tone: "good", value: r.streak_days, digits: 1, unit: ` ${T.days_short}`, label: T.k_streak, sub: `${T.k_record} ${num(r.best_streak, 1)} ${T.days_short}` },
      { tone: "info", value: b.cycles, digits: 1, label: T.k_cycles, sub: `${num(b.discharged, 0)} ${T.k_points_used} · ${num(b.charged, 0)} ${T.k_points_gained}` },
      { tone: "info", text: d.drain.runtime ? hoursText(d.drain.runtime) : "—", label: T.k_runtime, sub: d.drain.rate ? `${num(d.drain.rate, 1)} %/h · ${d.drain.samples} ${T.k_samples}` + (nowCap ? ` · ${T.k_now} ${hoursText(nowCap / d.drain.rate)}` : "") : T.k_need_outage },
      { tone: "info", text: b.charge_rate ? `${num(b.charge_rate, 1)} %/h` : "—", label: T.k_charge_rate, sub: b.charge_minutes ? `${dur(b.charge_minutes * 60)} ${T.k_charging}` : "" },
      { tone: "info", value: b.mean, digits: 1, unit: "%", label: T.k_mean, sub: d.minutes ? `${pct(b.min, 0)} – ${pct(b.max, 0)} · ${num(b.v_mean, 2)} V` : "" },
      { tone: b.in_window >= 0.8 ? "good" : "warn", value: b.in_window * 100, digits: 0, unit: "%", label: T.k_in_window, sub: `${T.k_window} ${d.window[0]}–${d.window[1]}%` },
      { tone: m.shutdowns ? "bad" : "good", value: m.shutdowns, label: T.k_shutdowns, sub: m.shutdowns ? T.k_shutdowns_sub : T.k_none },
    ];
    $.kpis.innerHTML = tiles
      .map((k, i) => {
        const value = k.text != null ? esc(k.text) : `<span data-count="${k.value}" data-digits="${k.digits || 0}">${num(withAnimation ? 0 : k.value, k.digits || 0)}</span>${esc(k.unit || "")}`;
        return `<div class="kpi" data-tone="${k.tone}" style="--i:${i}"><span class="kpi-label">${esc(k.label)}</span><b class="kpi-value">${value}</b><span class="kpi-sub">${esc(k.sub || "")}</span></div>`;
      })
      .join("");
    if (withAnimation) countUp($.kpis);
  }

  function countUp(root) {
    const nodes = [...root.querySelectorAll("[data-count]")];
    const t0 = performance.now();
    const span = 1100;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / span);
      const e = 1 - (1 - k) ** 3;
      for (const n of nodes) n.textContent = num(Number(n.dataset.count) * e, Number(n.dataset.digits));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------ level chart */

  function drawLevel(d) {
    const el = charts.level;
    const hourly = d.hourly && d.hourly.length;
    const pts = (hourly ? d.hourly : d.daily).filter((p) => p.m > 0);
    if (pts.length < 2) return empty(el);
    const step = hourly ? 3600_000 : 86400_000;
    const [w, h] = size(el, 300);
    const L = 40, R = 46, Tp = 12, B = 26;
    const pw = w - L - R, ph = h - Tp - B;
    const t0 = Date.parse(d.from), t1 = Date.parse(d.to);
    const x = (ms) => L + ((ms - t0) / (t1 - t0)) * pw;
    const y = (c) => Tp + ph - (Math.max(0, Math.min(100, c)) / 100) * ph;
    let vmin = Infinity, vmax = -Infinity;
    for (const p of pts) { vmin = Math.min(vmin, p.vn ?? p.v); vmax = Math.max(vmax, p.vx ?? p.v); }
    vmin = Math.floor((vmin - 0.02) * 20) / 20;
    vmax = Math.ceil((vmax + 0.02) * 20) / 20;
    if (vmax - vmin < 0.2) vmax = vmin + 0.2;
    const yv = (v) => Tp + ph - ((v - vmin) / (vmax - vmin)) * ph;

    let body = "";
    // Grid and axes.
    for (const c of [0, 25, 50, 75, 100]) {
      body += `<line class="g" x1="${L}" x2="${L + pw}" y1="${y(c)}" y2="${y(c)}"/><text class="ax" x="${L - 6}" y="${y(c) + 4}" text-anchor="end">${c}%</text>`;
    }
    for (let i = 0; i <= 4; i += 1) {
      const v = vmin + ((vmax - vmin) * i) / 4;
      body += `<text class="ax volt" x="${L + pw + 6}" y="${yv(v) + 4}">${num(v, 2)} V</text>`;
    }
    const ticks = Math.max(2, Math.min(8, Math.floor(pw / 110)));
    for (let i = 0; i <= ticks; i += 1) {
      const ms = t0 + ((t1 - t0) * i) / ticks;
      body += `<text class="ax" x="${x(ms)}" y="${h - 6}" text-anchor="${i === 0 ? "start" : i === ticks ? "end" : "middle"}">${esc(d.days <= 7 ? fmtDay(ms) : fmtShort(ms))}</text>`;
    }
    // The charge window.
    if (d.window[1] < 100) {
      body += `<rect class="win" x="${L}" width="${pw}" y="${y(d.window[1])}" height="${y(d.window[0]) - y(d.window[1])}"/>`;
    }
    // Outages: a faint band and a red tick at the foot.
    for (const o of d.outages) {
      const s = Date.parse(o.start), e = o.end ? Date.parse(o.end) : Date.now();
      const x0 = Math.max(L, x(s)), x1 = Math.min(L + pw, x(e));
      if (x1 < L || x0 > L + pw) continue;
      body += `<rect class="out" x="${x0}" width="${Math.max(1.5, x1 - x0)}" y="${Tp}" height="${ph}"/><rect class="out-tick" x="${x0}" width="${Math.max(2, x1 - x0)}" y="${Tp + ph - 5}" height="5" data-tip="${tip([T.st_outage, fmtWhen(s), dur(o.seconds), `${pct(o.cap_start, 0)} → ${pct(o.cap_min, 0)}`])}"/>`;
    }
    // Segments, broken where readings are missing.
    const segs = [];
    let cur = [];
    for (const p of pts) {
      const ms = p.t * 1000;
      if (cur.length && ms - cur[cur.length - 1].t * 1000 > step * 1.6) { segs.push(cur); cur = []; }
      cur.push(p);
    }
    if (cur.length) segs.push(cur);
    const mid = (p) => p.t * 1000 + step / 2;
    let band = "", line = "", volt = "";
    for (const s of segs) {
      if (s.length < 2) continue;
      band += `M${s.map((p) => `${x(mid(p)).toFixed(1)},${y(p.cx).toFixed(1)}`).join("L")}L${[...s].reverse().map((p) => `${x(mid(p)).toFixed(1)},${y(p.cn).toFixed(1)}`).join("L")}Z`;
      line += `M${s.map((p) => `${x(mid(p)).toFixed(1)},${y(p.c).toFixed(1)}`).join("L")}`;
      volt += `M${s.map((p) => `${x(mid(p)).toFixed(1)},${yv(p.v).toFixed(1)}`).join("L")}`;
    }
    body += `<defs><linearGradient id="st-band" x1="0" y1="0" x2="0" y2="1"><stop class="band-stop" offset="0" stop-opacity=".42"/><stop class="band-stop" offset="1" stop-opacity=".08"/></linearGradient></defs>`;
    body += `<path class="band" d="${band}"/><path class="volt-line" d="${volt}"/><path class="mean draw" pathLength="1" d="${line}"/>`;
    body += `<line class="cur" visibility="hidden" x1="0" x2="0" y1="${Tp}" y2="${Tp + ph}"/><circle class="cur-dot" visibility="hidden" r="4.5" cx="0" cy="0"/>`;
    body += `<rect class="hit" data-hover x="${L}" y="${Tp}" width="${pw}" height="${ph}"/>`;
    el.innerHTML = svg(w, h, body);

    const svgEl = el.querySelector("svg");
    const cursor = svgEl.querySelector(".cur");
    const dot = svgEl.querySelector(".cur-dot");
    const hit = svgEl.querySelector(".hit");
    hit.addEventListener("pointermove", (ev) => {
      const r = svgEl.getBoundingClientRect();
      const ms = t0 + ((ev.clientX - r.left - L) / pw) * (t1 - t0);
      let best = pts[0];
      for (const p of pts) if (Math.abs(mid(p) - ms) < Math.abs(mid(best) - ms)) best = p;
      const px = x(mid(best));
      cursor.setAttribute("visibility", "visible");
      dot.setAttribute("visibility", "visible");
      cursor.setAttribute("x1", px);
      cursor.setAttribute("x2", px);
      dot.setAttribute("cx", px);
      dot.setAttribute("cy", y(best.c));
      const when = hourly ? fmtHour(best.t * 1000) : fmtDay(best.t * 1000);
      showTip(tip([
        `${pct(best.c, 1)}  ·  ${num(best.v, 3)} V`,
        when,
        `${T.st_range} ${pct(best.cn, 1)} – ${pct(best.cx, 1)}`,
        best.b ? `${T.st_on_battery} ${dur(best.b * 60)}` : T.st_on_mains,
        best.g ? `${T.st_charging} ${dur(best.g * 60)}` : "",
        best.o ? `${best.o} ${T.st_outages_n}` : "",
      ]), ev.clientX, ev.clientY);
    });
    hit.addEventListener("pointerleave", () => {
      cursor.setAttribute("visibility", "hidden");
      dot.setAttribute("visibility", "hidden");
      hideTip();
    });
  }

  /* ------------------------------------------------------- daily bar chart */

  function drawDaily(d) {
    const el = charts.daily;
    const pts = d.daily;
    if (!pts.length || !pts.some((p) => p.m)) return empty(el);
    const [w, h] = size(el, 220);
    const L = 44, R = 10, Tp = 14, B = 26;
    const pw = w - L - R, ph = h - Tp - B;
    // Minutes, on a scale whose quarters read well: 15′, 30′, 1 h, 2 h...
    const top = Math.max(...pts.map((p) => p.b));
    const maxB = [20, 40, 60, 120, 240, 360, 480, 720, 960, 1440].find((m) => m >= top) || 1440;
    const bw = pw / pts.length;
    const y = (v) => Tp + ph - (v / maxB) * ph;
    let body = "";
    for (let i = 0; i <= 4; i += 1) {
      const v = (maxB * i) / 4;
      body += `<line class="g" x1="${L}" x2="${L + pw}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v >= 60 ? `${num(v / 60, v % 60 ? 1 : 0)} h` : `${num(v)}′`}</text>`;
    }
    pts.forEach((p, i) => {
      const x0 = L + i * bw + Math.min(2, bw * 0.15);
      const bwi = Math.max(1, bw - Math.min(4, bw * 0.3));
      const lines = [fmtDay(p.t * 1000)];
      if (!p.m) lines.push(T.st_no_readings);
      else {
        lines.push(p.b ? `${T.st_on_battery} ${dur(p.b * 60)}` : T.st_on_mains_all);
        if (p.o) lines.push(`${p.o} ${T.st_outages_n}`);
        lines.push(`${T.st_level} ${pct(p.cn, 0)} – ${pct(p.cx, 0)} (${T.st_mean} ${pct(p.c, 0)})`);
        lines.push(`+${num(p.u, 1)} / −${num(p.d, 1)} ${T.st_points}`);
      }
      const tipText = tip(lines);
      body += `<rect class="col-hit" x="${L + i * bw}" y="${Tp}" width="${bw}" height="${ph}" data-tip="${tipText}"/>`;
      if (!p.m) body += `<rect class="nodata" x="${x0}" y="${Tp + ph - 3}" width="${bwi}" height="3" data-tip="${tipText}"/>`;
      else if (p.b) body += `<rect class="bar bad grow" style="--d:${(i / pts.length) * 500}ms" x="${x0}" y="${y(p.b)}" width="${bwi}" height="${Tp + ph - y(p.b)}" rx="${Math.min(3, bwi / 3)}" data-tip="${tipText}"/>`;
      else body += `<rect class="bar ok" x="${x0}" y="${Tp + ph - 2}" width="${bwi}" height="2" data-tip="${tipText}"/>`;
    });
    const ticks = Math.max(2, Math.min(8, Math.floor(pw / 90)));
    for (let k = 0; k <= ticks; k += 1) {
      const i = Math.min(pts.length - 1, Math.round(((pts.length - 1) * k) / ticks));
      body += `<text class="ax" x="${L + i * bw + bw / 2}" y="${h - 6}" text-anchor="${k === 0 ? "start" : k === ticks ? "end" : "middle"}">${esc(fmtShort(pts[i].t * 1000))}</text>`;
    }
    el.innerHTML = svg(w, h, body);
  }

  /* ---------------------------------------------------------------- records */

  function renderRecords(d) {
    const r = d.records;
    const rows = [
      [T.r_longest, r.longest ? `${dur(r.longest.seconds)}<small>${esc(fmtWhen(Date.parse(r.longest.start)))}</small>` : "—"],
      [T.r_deepest, r.deepest ? `${pct(r.deepest.cap_start, 0)} → ${pct(r.deepest.cap_min, 0)}<small>${esc(fmtWhen(Date.parse(r.deepest.start)))}</small>` : "—"],
      [T.r_lowest, r.lowest_t ? `${pct(r.lowest, 1)}<small>${esc(fmtWhen(Date.parse(r.lowest_t)))}</small>` : "—"],
      [T.r_highest_v, r.highest_v_t ? `${num(r.highest_v, 3)} V<small>${esc(fmtWhen(Date.parse(r.highest_v_t)))}</small>` : "—"],
      [T.r_busiest, r.busiest_day ? `${r.busiest_count} ${T.st_outages_n}<small>${esc(fmtDate(Date.parse(r.busiest_day)))}</small>` : "—"],
      [T.r_streak, `${num(r.best_streak, 1)} ${T.days_short}<small>${T.r_streak_now} ${num(r.streak_days, 1)} ${T.days_short}</small>`],
    ];
    $.records.innerHTML = rows.map(([k, v], i) => `<div class="rec" style="--i:${i}"><span>${esc(k)}</span><b>${v}</b></div>`).join("");
  }

  /* --------------------------------------------------------------- calendar */

  function drawCalendar(d) {
    const el = charts.calendar;
    const cells = d.calendar;
    if (!cells.length) return empty(el);
    const weeks = Math.ceil(cells.length / 7);
    const [w] = size(el, 10);
    const L = 26, Tp = 18;
    const gap = 3;
    const cell = Math.max(6, Math.min(17, Math.floor((w - L - 4) / weeks) - gap));
    const h = Tp + 7 * (cell + gap) + 4;
    const maxBat = Math.max(30, ...cells.map((c) => c.b));
    let body = "";
    const wd = T.weekdays_short;
    for (const r of [0, 2, 4]) body += `<text class="ax" x="${L - 6}" y="${Tp + r * (cell + gap) + cell - 1}" text-anchor="end">${esc(wd[r])}</text>`;
    let lastMonth = -1;
    cells.forEach((c, i) => {
      const col = Math.floor(i / 7), row = i % 7;
      const x0 = L + col * (cell + gap), y0 = Tp + row * (cell + gap);
      const date = new Date(c.t * 1000);
      if (row === 0 && date.getMonth() !== lastMonth) {
        lastMonth = date.getMonth();
        if (col < weeks - 2) body += `<text class="ax" x="${x0}" y="${Tp - 6}">${esc(fmtMonth(c.t * 1000))}</text>`;
      }
      let cls = "cal none";
      let style = "";
      if (c.m) {
        if (c.o || c.b) {
          cls = "cal bad";
          style = ` style="--a:${(0.35 + 0.65 * Math.sqrt(c.b / maxBat)).toFixed(2)}"`;
        } else cls = "cal ok";
      }
      const lines = [fmtDay(c.t * 1000)];
      if (!c.m) lines.push(T.st_no_readings);
      else if (c.o || c.b) lines.push(`${c.o} ${T.st_outages_n}`, `${T.st_on_battery} ${dur(c.b * 60)}`);
      else lines.push(T.st_on_mains_all);
      body += `<rect class="${cls}"${style} x="${x0}" y="${y0}" width="${cell}" height="${cell}" rx="${Math.min(4, cell / 4)}" data-tip="${tip(lines)}"/>`;
    });
    el.innerHTML = svg(Math.min(w, L + weeks * (cell + gap) + 4), h, body);
  }

  /* ------------------------------------------------------------------ clock */

  function drawClock(d) {
    const el = charts.clock;
    const v = d.by_hour;
    const total = v.reduce((a, b) => a + b, 0);
    if (!total) return empty(el, T.st_no_outages);
    const [w, h] = size(el, 280);
    const cx = w / 2, cy = h / 2;
    const R = Math.min(w, h) / 2 - 22;
    const r0 = R * 0.34;
    const max = Math.max(...v);
    let body = `<circle class="clock-ring" cx="${cx}" cy="${cy}" r="${R}"/><circle class="clock-ring" cx="${cx}" cy="${cy}" r="${r0}"/>`;
    const peak = v.indexOf(max);
    for (let i = 0; i < 24; i += 1) {
      const a0 = ((i / 24) * 360 - 90 + 1.2) * (Math.PI / 180);
      const a1 = (((i + 1) / 24) * 360 - 90 - 1.2) * (Math.PI / 180);
      const r1 = r0 + (R - r0) * (v[i] / max);
      const p = (a, r) => `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
      const path = `M${p(a0, r0)}L${p(a0, r1)}A${r1},${r1} 0 0 1 ${p(a1, r1)}L${p(a1, r0)}A${r0},${r0} 0 0 0 ${p(a0, r0)}Z`;
      body += `<path class="petal${i === peak ? " peak" : ""}" style="--d:${i * 25}ms" d="${path}" data-tip="${tip([`${String(i).padStart(2, "0")}:00 – ${String(i + 1).padStart(2, "0")}:00`, `${v[i]} ${T.st_outages_n}`, `${pct((v[i] / total) * 100, 0)} ${T.st_of_all}`])}"/>`;
    }
    for (const hr of [0, 6, 12, 18]) {
      const a = ((hr / 24) * 360 - 90) * (Math.PI / 180);
      body += `<text class="ax" x="${cx + Math.cos(a) * (R + 12)}" y="${cy + Math.sin(a) * (R + 12) + 4}" text-anchor="middle">${hr}</text>`;
    }
    body += `<text class="clock-big" x="${cx}" y="${cy + 2}" text-anchor="middle">${String(peak).padStart(2, "0")}–${String(peak + 1).padStart(2, "0")}</text><text class="ax" x="${cx}" y="${cy + 18}" text-anchor="middle">${esc(T.st_peak)}</text>`;
    el.innerHTML = svg(w, h, body);
  }

  /* ---------------------------------------------------------------- weekday */

  function drawWeekday(d) {
    const el = charts.weekday;
    const v = d.by_weekday;
    if (!v.some(Boolean)) return empty(el, T.st_no_outages);
    const [w, h] = size(el, 280);
    const L = 12, R = 12, Tp = 22, B = 26;
    const pw = w - L - R, ph = h - Tp - B;
    const max = Math.max(...v);
    const bw = pw / 7;
    let body = "";
    v.forEach((n, i) => {
      const bh = (n / max) * ph;
      const x0 = L + i * bw + bw * 0.18;
      body += `<rect class="bar warn grow" style="--d:${i * 60}ms" x="${x0}" y="${Tp + ph - bh}" width="${bw * 0.64}" height="${Math.max(2, bh)}" rx="6" data-tip="${tip([T.weekdays_long[i], `${n} ${T.st_outages_n}`])}"/>`;
      body += `<text class="val" x="${x0 + bw * 0.32}" y="${Tp + ph - bh - 6}" text-anchor="middle">${n}</text>`;
      body += `<text class="ax" x="${x0 + bw * 0.32}" y="${h - 6}" text-anchor="middle">${esc(T.weekdays_short[i])}</text>`;
    });
    el.innerHTML = svg(w, h, body);
  }

  /* -------------------------------------------------------------- histogram */

  function drawHistogram(d) {
    const el = charts.histogram;
    const v = d.histogram;
    const total = v.reduce((a, b) => a + b, 0);
    if (!total) return empty(el);
    const [w, h] = size(el, 280);
    const L = 62, R = 46, Tp = 6, B = 6;
    const pw = w - L - R;
    const rh = (h - Tp - B) / 10;
    const max = Math.max(...v);
    let body = "";
    for (let i = 9; i >= 0; i -= 1) {
      const row = 9 - i;
      const y0 = Tp + row * rh;
      const share = v[i] / total;
      const bw = (v[i] / max) * pw;
      const inWin = i * 10 + 5 >= d.window[0] && i * 10 + 5 <= d.window[1];
      const tone = i < 1 ? "bad" : i < 3 ? "warn" : "ok";
      body += `<text class="ax" x="${L - 8}" y="${y0 + rh / 2 + 4}" text-anchor="end">${i * 10}–${i * 10 + 10}%</text>`;
      body += `<rect class="track" x="${L}" y="${y0 + rh * 0.18}" width="${pw}" height="${rh * 0.64}" rx="${rh * 0.32}"/>`;
      body += `<rect class="bar ${tone} grow-x${inWin ? " inwin" : ""}" style="--d:${row * 40}ms" x="${L}" y="${y0 + rh * 0.18}" width="${Math.max(v[i] ? 3 : 0, bw)}" height="${rh * 0.64}" rx="${rh * 0.32}" data-tip="${tip([`${i * 10}–${i * 10 + 10}%`, `${dur(v[i] * 60)}`, `${pct(share * 100, 1)} ${T.st_of_time}`])}"/>`;
      body += `<text class="val" x="${L + pw + 6}" y="${y0 + rh / 2 + 4}">${share >= 0.001 ? pct(share * 100, share < 0.1 ? 1 : 0) : ""}</text>`;
    }
    el.innerHTML = svg(w, h, body);
  }

  /* ------------------------------------------------------------------ curve */

  function drawCurve(d) {
    const el = charts.curve;
    const pts = d.curve;
    if (pts.length < 3) return empty(el);
    const [w, h] = size(el, 300);
    const L = 48, R = 12, Tp = 12, B = 28;
    const pw = w - L - R, ph = h - Tp - B;
    let vmin = Math.min(...pts.map((p) => p.v), 3.6), vmax = Math.max(...pts.map((p) => p.v), 4.1);
    vmin = Math.floor(vmin * 10) / 10;
    vmax = Math.ceil(vmax * 10) / 10;
    const x = (c) => L + (c / 100) * pw;
    const y = (v) => Tp + ph - ((v - vmin) / (vmax - vmin)) * ph;
    let body = "";
    for (let v = vmin; v <= vmax + 1e-9; v += 0.1) {
      body += `<line class="g" x1="${L}" x2="${L + pw}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${num(v, 1)} V</text>`;
    }
    for (const c of [0, 20, 40, 60, 80, 100]) body += `<text class="ax" x="${x(c)}" y="${h - 8}" text-anchor="middle">${c}%</text>`;
    const ref = d.rest_curve.filter(([v]) => v >= vmin && v <= vmax);
    body += `<path class="ref" d="M${ref.map(([v, c]) => `${x(c).toFixed(1)},${y(v).toFixed(1)}`).join("L")}"/>`;
    const kinds = { b: ["bad", T.st_kind_battery], g: ["ok", T.st_kind_charging], r: ["info", T.st_kind_rest] };
    pts.forEach((p, i) => {
      const [cls, label] = kinds[p.k] || kinds.r;
      body += `<circle class="dot ${cls}" style="--d:${(i % 60) * 8}ms" cx="${x(p.c).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3.2" data-tip="${tip([`${pct(p.c, 1)} · ${num(p.v, 3)} V`, label])}"/>`;
    });
    el.innerHTML = svg(w, h, body);
  }

  /* ------------------------------------------------------------------ drain */

  function drawDrain(d) {
    const el = charts.drain;
    const pts = d.drain.trend;
    if (!pts.length) return empty(el, T.st_no_drain);
    const [w, h] = size(el, 300);
    const L = 48, R = 12, Tp = 16, B = 28;
    const pw = w - L - R, ph = h - Tp - B;
    const t0 = Date.parse(d.from), t1 = Date.parse(d.to);
    const maxR = niceMax(Math.max(...pts.map((p) => p.rate), d.drain.rate) * 1.15);
    const x = (ms) => L + ((ms - t0) / (t1 - t0)) * pw;
    const y = (r) => Tp + ph - (r / maxR) * ph;
    const maxS = Math.max(...pts.map((p) => p.seconds));
    let body = "";
    for (let i = 0; i <= 4; i += 1) {
      const r = (maxR * i) / 4;
      body += `<line class="g" x1="${L}" x2="${L + pw}" y1="${y(r)}" y2="${y(r)}"/><text class="ax" x="${L - 6}" y="${y(r) + 4}" text-anchor="end">${num(r, r % 1 ? 1 : 0)}%/h</text>`;
    }
    const ticks = Math.max(2, Math.min(6, Math.floor(pw / 110)));
    for (let i = 0; i <= ticks; i += 1) {
      const ms = t0 + ((t1 - t0) * i) / ticks;
      body += `<text class="ax" x="${x(ms)}" y="${h - 8}" text-anchor="${i === 0 ? "start" : i === ticks ? "end" : "middle"}">${esc(fmtShort(ms))}</text>`;
    }
    body += `<line class="avg" x1="${L}" x2="${L + pw}" y1="${y(d.drain.rate)}" y2="${y(d.drain.rate)}"/><text class="avg-label" x="${L + pw - 4}" y="${y(d.drain.rate) - 6}" text-anchor="end">${esc(T.st_avg)} ${num(d.drain.rate, 1)}%/h · ${esc(T.k_runtime_short)} ${esc(hoursText(d.drain.runtime))}</text>`;
    pts.forEach((p, i) => {
      const ms = Date.parse(p.t);
      const r = 3 + 7 * Math.sqrt(p.seconds / maxS);
      body += `<circle class="dot bad big" style="--d:${i * 15}ms" cx="${x(ms).toFixed(1)}" cy="${y(p.rate).toFixed(1)}" r="${r.toFixed(1)}" data-tip="${tip([`${num(p.rate, 1)} %/h`, fmtWhen(ms), `${dur(p.seconds)} · −${num(p.drop, 1)} ${T.st_points}`])}"/>`;
    });
    el.innerHTML = svg(w, h, body);
  }

  /* ---------------------------------------------------------------- monthly */

  function drawMonthly(d) {
    const el = charts.monthly;
    const pts = d.monthly;
    if (!pts.some((p) => p.m)) return empty(el);
    const [w, h] = size(el, 230);
    const L = 40, R = 40, Tp = 22, B = 30;
    const pw = w - L - R, ph = h - Tp - B;
    const maxC = niceMax(Math.max(0.5, ...pts.map((p) => p.cycles)));
    const maxO = niceMax(Math.max(1, ...pts.map((p) => p.o)));
    const bw = pw / pts.length;
    const y = (v) => Tp + ph - (v / maxC) * ph;
    const yo = (v) => Tp + ph - (v / maxO) * ph;
    let body = "";
    for (let i = 0; i <= 4; i += 1) {
      const v = (maxC * i) / 4;
      body += `<line class="g" x1="${L}" x2="${L + pw}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${num(v, v % 1 ? (Math.round(v * 100) % 10 ? 2 : 1) : 0)}</text><text class="ax warn-t" x="${L + pw + 6}" y="${yo((maxO * i) / 4) + 4}">${num((maxO * i) / 4)}</text>`;
    }
    let line = "";
    pts.forEach((p, i) => {
      const cx = L + i * bw + bw / 2;
      const bwi = Math.min(46, bw * 0.56);
      const lines = [new Date(p.t * 1000).toLocaleDateString(loc(), { month: "long", year: "numeric" }), `${num(p.cycles, 2)} ${T.st_cycles}`, `${p.o} ${T.st_outages_n}`, p.m ? `${T.st_mean} ${pct(p.c, 0)}` : T.st_no_readings, p.b ? `${T.st_on_battery} ${dur(p.b * 60)}` : ""];
      body += `<rect class="col-hit" x="${L + i * bw}" y="${Tp}" width="${bw}" height="${ph}" data-tip="${tip(lines)}"/>`;
      body += `<rect class="bar ok grow" style="--d:${i * 50}ms" x="${cx - bwi / 2}" y="${y(p.cycles)}" width="${bwi}" height="${Tp + ph - y(p.cycles)}" rx="5" data-tip="${tip(lines)}"/>`;
      body += `<text class="ax" x="${cx}" y="${h - 10}" text-anchor="middle">${esc(fmtMonth(p.t * 1000))}</text>`;
      line += `${i ? "L" : "M"}${cx.toFixed(1)},${yo(p.o).toFixed(1)}`;
    });
    body += `<path class="o-line" d="${line}"/>`;
    pts.forEach((p, i) => {
      body += `<circle class="o-dot" cx="${L + i * bw + bw / 2}" cy="${yo(p.o)}" r="4" data-tip="${tip([fmtMonth(p.t * 1000), `${p.o} ${T.st_outages_n}`])}"/>`;
    });
    el.innerHTML = svg(w, h, body);
  }

  /* ---------------------------------------------------------------- tables */

  function renderOutages(d) {
    if (!d.outages.length) {
      $.outages.innerHTML = `<div class="sc-empty">${esc(T.st_no_outages)}</div>`;
      return;
    }
    const maxS = Math.max(...d.outages.map((o) => o.seconds));
    const rows = d.outages
      .map((o) => {
        const s = Date.parse(o.start);
        const tags = [o.open ? `<span class="tag warn">${esc(T.st_ongoing)}</span>` : "", o.shutdown ? `<span class="tag bad">${esc(T.st_shutdown)}</span>` : ""].join("");
        const lenW = Math.max(2, (Math.log1p(o.seconds) / Math.log1p(maxS)) * 100);
        return `<tr><td>${esc(fmtWhen(s))}</td><td><span class="len"><i style="width:${lenW.toFixed(0)}%"></i></span>${esc(dur(o.seconds))}</td><td class="num">${pct(o.cap_start, 0)} → ${pct(o.cap_min, 0)}</td><td>${tags}</td></tr>`;
      })
      .join("");
    $.outages.innerHTML = `<table class="tbl"><thead><tr><th>${esc(T.th_start)}</th><th>${esc(T.th_length)}</th><th class="num">${esc(T.th_level)}</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function renderRests(d) {
    if (!d.rests.length) {
      $.rests.innerHTML = `<div class="sc-empty">${esc(T.st_no_rests)}</div>`;
      return;
    }
    const rows = d.rests
      .map((r) => {
        const diff = r.capacity - r.gauge;
        return `<tr><td>${esc(fmtWhen(Date.parse(r.at)))}</td><td class="num">${num(r.voltage, 3)} V</td><td class="num">${pct(r.capacity, 1)}</td><td class="num">${pct(r.gauge, 1)} <small class="${diff > 0 ? "up" : "down"}">${diff >= 0 ? "+" : "−"}${num(Math.abs(diff), 1)}</small></td><td>${r.stopped ? `<span class="tag ok">${esc(T.st_stopped)}</span>` : `<span class="tag">${esc(T.st_continued)}</span>`}</td></tr>`;
      })
      .join("");
    $.rests.innerHTML = `<table class="tbl"><thead><tr><th>${esc(T.th_when)}</th><th class="num">${esc(T.th_voltage)}</th><th class="num">${esc(T.th_estimate)}</th><th class="num">${esc(T.th_gauge)}</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  relabel();
  return {
    show() {
      visible = true;
      relabel();
      if (!data || Date.now() - loadedAt > 5 * 60_000) load();
      else render(false);
    },
    hide() {
      visible = false;
      hideTip();
    },
    relabel() {
      relabel();
      if (visible && data) render(false);
    },
    refresh() {
      return load();
    },
    destroy() {
      observer.disconnect();
    },
  };
}
