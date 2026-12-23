const axios = require("axios");
const config = require("../../config");

function normalizeTwelveDataInterval(timeframe) {
  const map = {
    "1d": "1day", "1day": "1day", "daily": "1day",
    "4h": "4h", "1h": "1h", "15m": "15min", "15min": "15min",
    "5m": "5min", "30m": "30min"
  };
  const key = String(timeframe || "15min").toLowerCase();
  const interval = map[key];
  if (!interval) throw new Error(`Unsupported timeframe: ${timeframe}`);
  return interval;
}

async function getCandles(pair, timeframe = "15min", limit = 100) {
  const base = config.MARKET?.CANDLES_URL;
  const key = config.MARKET?.API_KEY;
  if (!base || !key || key.startsWith("YOUR_")) {
    throw new Error("Market-data provider is not configured. Set MARKET.CANDLES_URL and MARKET.API_KEY.");
  }
  const endpoint = `${String(base).replace(/\/+$/, "")}/time_series`;
  const res = await axios.get(endpoint, {
    params: {
      symbol: String(pair).toUpperCase(),
      interval: normalizeTwelveDataInterval(timeframe),
      outputsize: Math.min(Math.max(Number(limit) || 100, 1), 5000),
      apikey: key,
      format: "JSON"
    },
    timeout: 20000
  });
  if (res.data?.status === "error" || res.data?.code) {
    throw new Error(res.data.message || res.data.status || "Market provider rejected the request.");
  }
  const rows = res.data?.values || res.data?.data || res.data?.candles;
  if (!Array.isArray(rows) || !rows.length) {
    throw new Error(res.data?.message || "Market provider returned no usable candle data.");
  }
  return rows.map(x => ({
    time: x.datetime || x.time || x.timestamp,
    open: Number(x.open), high: Number(x.high),
    low: Number(x.low), close: Number(x.close)
  })).filter(x => [x.open, x.high, x.low, x.close].every(Number.isFinite)).reverse();
}

async function getCalendar({
  currencies = "USD,EUR,GBP,JPY,AUD,NZD,CAD,CHF",
  impact = "high,medium",
  days = 7
} = {}) {
  const market = config.MARKET || {};
  if (market.CALENDAR_ENABLED === false) {
    throw new Error("Economic calendar is disabled in config.js.");
  }
  const base = market.CALENDAR_URL;
  if (!base) throw new Error("Economic-calendar provider is not configured.");
  const url = new URL(base);
  url.searchParams.set("currency", currencies);
  url.searchParams.set("impact", impact);
  url.searchParams.set("days", String(days));
  url.searchParams.set("format", "json");
  const res = await axios.get(url.toString(), {
    headers: { Accept: "application/json" },
    timeout: 20000
  });
  const events = Array.isArray(res.data) ? res.data : res.data?.events;
  if (!Array.isArray(events)) throw new Error("Calendar provider returned an unexpected response.");
  return events;
}

module.exports = { getCandles, getCalendar, normalizeTwelveDataInterval };
