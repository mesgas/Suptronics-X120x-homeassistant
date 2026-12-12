/**
 * X120X UPS statistics card.
 *
 * The statistics page of the native Linux dashboard, as a Lovelace card: a
 * year of hourly readings, every mains outage and every rest check, kept by
 * the integration and fetched over the websocket (x120x/stats). It is loaded
 * by x120x-ups-card.js, so nothing has to be registered by hand.
 *
 *   type: custom:x120x-stats-card
 *   days: 7 | 30 | 90 | 365            (range at first; default: the last used)
 *   title: optional heading
 *   entry_id: optional, when more than one UPS is configured
 *   show: [kpis, level, daily, ...]    (default: everything)
 *
 * The blocks for `show`: header, kpis, level, daily, records, calendar,
 * clock, weekday, histogram, curve, drain, monthly, outages, rests. A few
 * cards with one block each fit a sections dashboard; one card with all of
 * them fills a panel view.
 */

const QUERY = new URL(import.meta.url).search;
const { createStatsView, STATS_CSS, STATS_BLOCKS } = await import(
  new URL(`./x120x-stats-view.js${QUERY}`, import.meta.url).href
);

const CARD_CSS = `
  :host { display: block; }
  ha-card { padding: 16px 16px 18px; overflow: visible; }
  .x-stats .st-head { margin-top: 0; }
`;

const REFRESH_MS = 5 * 60_000;

class X120XStatsCard extends HTMLElement {
  static getStubConfig() {
    return { days: 30 };
  }

  setConfig(config) {
    if (config.show && !Array.isArray(config.show)) {
      throw new Error("show: a list of blocks, e.g. [kpis, level, calendar]");
    }
    const unknown = (config.show || []).filter((b) => !STATS_BLOCKS.includes(b));
    if (unknown.length) throw new Error(`Unknown block(s): ${unknown.join(", ")}. Known: ${STATS_BLOCKS.join(", ")}`);
    const changed = JSON.stringify(config) !== JSON.stringify(this._config);
    this._config = { ...config };
    if (changed && this._view) this._build();
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first || !this._view) this._build();
  }

  connectedCallback() {
    if (this._view) this._view.show();
    clearInterval(this._timer);
    this._timer = setInterval(() => this._view && this._view.refresh(), REFRESH_MS);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    if (this._view) this._view.hide();
  }

  getCardSize() {
    const blocks = this._config && this._config.show ? this._config.show.length : STATS_BLOCKS.length;
    return Math.max(3, blocks * 5);
  }

  getGridOptions() {
    return { columns: "full" };
  }

  _lang() {
    const hass = this._hass;
    const code = (hass && ((hass.locale && hass.locale.language) || hass.language)) || navigator.language || "en";
    return code.toLowerCase().startsWith("it") ? "it" : "en";
  }

  _ws(type, days) {
    const msg = { type, days };
    if (this._config && this._config.entry_id) msg.entry_id = this._config.entry_id;
    return this._hass.callWS(msg);
  }

  _build() {
    if (!this._hass || !this._config) return;
    if (this._view) this._view.destroy();
    const shadow = this.shadowRoot || this.attachShadow({ mode: "open" });
    shadow.innerHTML = `<style>${STATS_CSS}${CARD_CSS}</style><ha-card><div class="body"></div></ha-card>`;
    const cfg = this._config;
    this._view = createStatsView(shadow.querySelector(".body"), {
      embedded: true,
      load: (days) => this._ws("x120x/stats", days),
      exportCsv: (days) => this._export(days),
      lang: () => this._lang(),
      blocks: cfg.show,
      days: cfg.days,
      title: cfg.title,
      storageKey: `x120x.statsDays.${cfg.entry_id || ""}`,
    });
    if (this.isConnected) this._view.show();
  }

  async _export(days) {
    const hours = await this._ws("x120x/hours", days);
    const head = [
      "hour", "capacity_mean", "capacity_min", "capacity_max", "voltage_mean",
      "voltage_min", "voltage_max", "minutes", "minutes_on_battery",
      "minutes_charging", "charged_points", "discharged_points",
    ];
    const rows = hours.map((h) =>
      [new Date(h.t * 1000).toISOString(), h.c, h.cn, h.cx, h.v, h.vn, h.vx, h.m, h.b, h.g, h.u, h.d].join(","),
    );
    const blob = new Blob([`${head.join(",")}\n${rows.join("\n")}\n`], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `x120x-${new Date().toISOString().slice(0, 10)}-${days}d.csv`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }
}

if (!customElements.get("x120x-stats-card")) {
  customElements.define("x120x-stats-card", X120XStatsCard);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === "x120x-stats-card")) {
  window.customCards.push({
    type: "x120x-stats-card",
    name: "X120X UPS statistics",
    description: "A year of the UPS: outages, time on battery, cycles, drain rate, records and more.",
    preview: false,
    documentationURL: "https://github.com/mesgas/Suptronics-X120x-homeassistant#the-statistics-card",
  });
}
