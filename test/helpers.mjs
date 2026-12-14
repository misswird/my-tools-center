import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function jsonResponse(data, ok = true, status = 200) {
  return { ok, status, json: async () => data, text: async () => JSON.stringify(data) };
}

export function mockFetchFactory(overrides = {}) {
  const calls = [];
  const fetch = async (input, init = {}) => {
    const url = String(input);
    calls.push({ url, init });
    for (const [needle, handler] of Object.entries(overrides)) {
      if (url.includes(needle)) return typeof handler === 'function' ? handler(url, init) : handler;
    }
    if (url.includes('api.open-meteo.com')) return jsonResponse({ current: { temperature_2m: 26.5, relative_humidity_2m: 70, weather_code: 1, wind_speed_10m: 8 } });
    if (url.includes('wttr.in')) return jsonResponse({ current_condition: [{ temp_C: '25', humidity: '80', windspeedKmph: '10', weatherDesc: [{ value: 'Partly cloudy' }] }] });
    if (url.includes('api.frankfurter.dev')) {
      const u = new URL(url); const base = u.searchParams.get('base'); const sym = u.searchParams.get('symbols');
      const rates = { 'USD-CNY': 7.2, 'CNY-USD': 0.1389, 'USD-EUR': 0.92, 'EUR-USD': 1.087, 'USD-USD': 1 };
      return jsonResponse({ amount: 1, base, date: '2026-12-14', rates: { [sym]: rates[`${base}-${sym}`] ?? 2 } });
    }
    if (url.includes('api.coingecko.com')) return jsonResponse({ tether: { usd: 1, eur: .92, cny: 7.2 }, 'the-open-network': { usd: 2, eur: 1.84, cny: 14.4 }, tron: { usd: .25, eur: .23, cny: 1.8 } });
    if (url.includes('api64.ipify.org') || url.includes('api6.ipify.org')) return jsonResponse({ ip: '2001:db8::1' });
    if (url.includes('api.ipify.org') || url.includes('api4.ipify.org')) return jsonResponse({ ip: '203.0.113.10' });
    if (url.includes('ipleak.net/json')) return jsonResponse({ ip: '203.0.113.10', isp_name: 'Example ISP', as_number: 64500, country_name: 'Singapore', city_name: 'Singapore', time_zone: 'Asia/Singapore' });
    if (url.includes('ipapi.co')) return jsonResponse({ ip: '203.0.113.10', city: 'Singapore', region: 'Central', country_name: 'Singapore', org: 'Example ISP', timezone: 'Asia/Singapore' });
    if (url.includes('ipwho.is')) return jsonResponse({ success: true, ip: '203.0.113.10', city: 'Singapore', region: 'Central', country: 'Singapore', connection: { isp: 'Example ISP' }, timezone: { id: 'Asia/Singapore' } });
    if (url.includes('dns.google') || url.includes('cloudflare-dns.com')) return jsonResponse({ Status: 0, Answer: [{ name: 'example.com.', type: 1, TTL: 300, data: '93.184.216.34' }] });
    if (url.includes('api.mymemory.translated.net')) return jsonResponse({ responseStatus: '200', responseData: { translatedText: 'Hello', match: 1 } });
    if (url.includes('cloudflare.com') || url.includes('google.com/generate_204') || url.includes('github.com')) return { ok: true, status: 204, json: async () => ({}), text: async () => '' };
    throw new Error(`Unmocked fetch: ${url}`);
  };
  fetch.calls = calls;
  return fetch;
}

export async function loadPage(t, options = {}) {
  const errors = [];
  const clipboard = [];
  const fetch = options.fetch || mockFetchFactory(options.fetchOverrides);
  const dom = new JSDOM(html, {
    url: options.url || 'https://tools.example.test/#index',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.AbortSignal = AbortSignal;
      window.fetch = fetch;
      window.confirm = () => options.confirm ?? true;
      window.scrollTo = () => {};
      window.HTMLElement.prototype.scrollIntoView = () => {};
      Object.defineProperty(window, 'crypto', { configurable: true, value: globalThis.crypto });
      window.HTMLCanvasElement.prototype.getContext = function () {
        return new Proxy({}, { get: (obj, prop) => prop in obj ? obj[prop] : () => {}, set: (obj, prop, value) => { obj[prop] = value; return true; } });
      };
      window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,iVBORw0KGgo=';
      Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText: async (text) => { clipboard.push(String(text)); } } });
      Object.defineProperty(window.navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok) => ok({ coords: { latitude: 1.3521, longitude: 103.8198 } }) } });
      window.URL.createObjectURL = () => 'blob:mock';
      window.URL.revokeObjectURL = () => {};
      window.AudioContext = class { constructor() { this.currentTime = 0; this.destination = {}; } createOscillator() { return { connect() {}, start() {}, stop() {}, frequency: { value: 0 } }; } createGain() { return { connect() {}, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} } }; } };
      window.webkitAudioContext = window.AudioContext;
      if (options.storage) {
        // jsdom localStorage exists in beforeParse for a real origin.
        for (const [key, value] of Object.entries(options.storage)) window.localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
      }
      window.addEventListener('error', (event) => errors.push(event.error || event.message));
    },
  });
  t.after(() => dom.window.close());
  await sleep(options.wait ?? 30);
  const { window } = dom;
  const $ = (id) => window.document.getElementById(id);
  const fire = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true, cancelable: true }));
  const set = (id, value, event = 'input') => { const el = $(id); el.value = value; fire(el, event); return el; };
  return { dom, window, document: window.document, $, fire, set, errors, clipboard, fetch };
}
