/* ==========================================================================
   STAR TO RECORD — 前端
   資料先存在手機（localStorage），每次改動排進「待送出」佇列，有網路再送到後端。
   沒設定後端網址也能用，只是資料只存在這支手機。
   數字都在 calc.js 算，這裡只負責畫面。
   ========================================================================== */
(function () {
'use strict';

const C = window.Calc;
const FRONT_VERSION = 'v12';
const BACKEND_NEEDED = 6;   // 前端需要的最低後端版本（v2 照片、v3 喊單日、v4 多付／二補與一起寄、v5 ㄒㄈㄨ 分頁、v6 賣單留在賣貨便收與寄件取件日）
const TRINKET_BACKEND = 5;  // ㄒㄈㄨ 要後端 v5 才有分頁可以存
const ENTITIES = ['groups', 'members', 'releases', 'accounts', 'parties', 'options', 'buys', 'buyItems', 'buyFees', 'sells', 'expenses', 'trinkets'];
const FLAGS = ['多帶', '重複', '自留'];
const PAY_BUY = ['匯款', '貨付', '刷卡', '現金'];
const PAY_SELL = ['匯款', '取貨付款', '現金'];
const PAY_TRINKET = ['現金', '刷卡', '匯款', '貨付'];
const ARRIVAL = ['未到', '已到', '已取消'];
const SHIP_STATUS = ['未寄', '已寄', '已取貨'];
const QUICK_SHIP_FEE = 38;   // 超商貨付最常見的運費，買單一點就帶入
const QUICK_COD = 20;        // 賣貨便最低要留的金額，賣單一點就帶入
const FEE_KINDS = ['運費', '包手', '匯款手續費', '刷卡手續費', '整單二補', '其他'];
const RENAMED_FEES = { 後補款: '整單二補' };   // 舊名稱 → 新名稱。試算表裡的舊紀錄讀進來就換成新名字
const DEFAULT_OPTIONS = {
  ship: ['賣貨便', '交貨便', '面交', '宅配'],
  expcat: ['演唱會', '周邊', '交通', '住宿', '餐飲', '其他']
};

/* ---------- 小工具 ---------- */
const $ = (sel, root) => (root || document).querySelector(sel);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 私密瀏覽等情況存不了，不影響使用 */ } };
const jsonGet = (k, d) => { try { return JSON.parse(lsGet(k, '')) || d; } catch (e) { return d; } };

/* 明細列左邊的種類圖示：買＝購物袋、賣＝標籤、花費＝錢包 */
const KIND_ICONS = {
  buy: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>',
  sell: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12l9-9h8v8l-9 9z"/><circle cx="15.5" cy="8.5" r="1.2"/></svg>',
  expense: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4z"/><path d="M4 6l11-3v3"/><circle cx="16.5" cy="13" r="1.2"/></svg>',
  // ㄒㄈㄨ＝扭蛋殼
  trinket: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M4 12h16"/><circle cx="12" cy="12" r="2"/></svg>'
};
const KIND_LABEL = { buy: '買單', sell: '賣單', expense: '花費', trinket: 'ㄒㄈㄨ' };

const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.6M6.6 6.6A17 17 0 0 0 2 12s4 7 10 7a9.7 9.7 0 0 0 4-.9"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>'
};

/* ==========================================================================
   狀態與儲存
   ========================================================================== */
const state = {
  data: {},
  outbox: jsonGet('sl.outbox', []),
  apiUrl: lsGet('sl.api', ''),
  secret: lsGet('sl.secret', ''),
  theme: lsGet('sl.theme', 'light'),
  mask: lsGet('sl.mask', '') === '1',
  tab: 'home',
  collapsed: Object.assign({ parties: true }, jsonGet('sl.collapsed', {})),   // 設定頁哪些清單收起來；對象會越來越多，預設收合
  period: 'month',          // 報表：month／all
  month: todayStr().slice(0, 7),
  filter: { kinds: ['buy', 'sell', 'expense', 'trinket'], groupId: '', memberId: '', accountId: '', partyId: '', flag: '', q: '', month: todayStr().slice(0, 7), allTime: true },
  sync: { status: 'idle', backend: lsGet('sl.backend', ''), error: '' }   // 後端版本記在手機：沒網路時也知道後端夠不夠新
};
ENTITIES.forEach((e) => { state.data[e] = []; });
Object.assign(state.data, jsonGet('sl.data', {}));
ENTITIES.forEach((e) => { if (!Array.isArray(state.data[e])) state.data[e] = []; });

/* ---------- 匯率：外幣單還沒填實付台幣時，先用今天的匯率估台幣 ----------
   每天抓一次（免費的公開匯率，只送「要台幣匯率」這個請求，不會帶任何紀錄出去）。
   抓不到就用上次抓到的；從來沒抓到過就用下面的預設值。
   掛在 state.data.rates 給 calc.js 用，但設成不可列舉，不會跟紀錄一起存進手機或匯出檔。 */
const DEFAULT_RATES = { KRW: 41.2, JPY: 4.84, USD: 0.0307 };   // 1 台幣＝多少外幣（2026-11 初的匯率）
const RATE_URLS = ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/twd.json',
  'https://latest.currency-api.pages.dev/v1/currencies/twd.json'];
let rateInfo = jsonGet('sl.rates', null) || { day: '', asOf: '', rates: {} };
rateInfo.rates = Object.assign({}, DEFAULT_RATES, rateInfo.rates);
Object.defineProperty(state.data, 'rates', { get: () => rateInfo.rates, enumerable: false });
async function fetchRates() {
  if (rateInfo.day === todayStr() || !navigator.onLine) return;
  for (const url of RATE_URLS) {
    try {
      const json = await (await fetch(url, { cache: 'no-store' })).json();
      const t = json && json.twd;
      const rates = {};
      Object.keys(DEFAULT_RATES).forEach((c) => { const v = Number(t && t[c.toLowerCase()]); if (v > 0) rates[c] = v; });
      if (!Object.keys(rates).length) continue;
      rateInfo = { day: todayStr(), asOf: String(json.date || todayStr()), rates: Object.assign({}, DEFAULT_RATES, rates) };
      lsSet('sl.rates', JSON.stringify(rateInfo));
      render();
      return;
    } catch (e) { /* 換下一個來源，都失敗就沿用上次的 */ }
  }
}
const rateText = () => ['KRW', 'JPY'].map((c) => `${Number(rateInfo.rates[c].toFixed(2))} ${C.CURRENCIES[c]}`).join('、');

/** 讀進資料後整理舊格式：「後補款」改叫「整單二補」；品項的「貨付＋」已經停用（改成多付／二補），拿掉 */
function normalizeData() {
  state.data.buyFees.forEach((f) => { if (RENAMED_FEES[f.kind]) f.kind = RENAMED_FEES[f.kind]; });
  state.data.buyItems.forEach((i) => { delete i.cod; });
}
normalizeData();

/**
 * 整理要寫回試算表的舊資料（讀到試算表之後、匯入備份之後、沒連試算表時開 App 都會跑）：
 * 1. 賣單的寄送方式以前存成選項編號，畫面會顯示一串怪字，換成名字
 * 2. 同種類、同名字的選項只留最早建的那個。舊版每台裝置第一次打開都會自己建一組預設選項，
 *    所以四台裝置就多了四組。品項的通路指到被刪的那個，改指留下的那個，其他的從試算表刪掉
 * 每台裝置看到的資料一樣，算出來要留哪個也一樣；同一列被刪兩次也不會出錯
 */
function tidyData() {
  const byId = {};
  state.data.options.forEach((o) => { byId[o.id] = o; });
  state.data.sells.filter((s) => byId[s.shipMethod] && byId[s.shipMethod].kind === 'ship')
    .forEach((s) => put('sells', Object.assign({}, s, { shipMethod: byId[s.shipMethod].name })));

  const keep = {};    // 種類|名字 → 留下的選項
  const moved = {};   // 要刪的編號 → 留下的編號
  state.data.options.slice()
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)) || String(a.id).localeCompare(String(b.id)))
    .forEach((o) => { const k = o.kind + '|' + String(o.name).trim(); if (keep[k]) moved[o.id] = keep[k].id; else keep[k] = o; });
  if (!Object.keys(moved).length) return;
  new Set(state.data.buyItems.filter((i) => moved[i.channelId]).map((i) => i.buyId)).forEach((id) => {
    const b = state.data.buys.find((x) => x.id === id);
    if (!b) return;
    const { items, fees } = buyParts(id);
    putBuy(Object.assign({}, b), items.map((i) => Object.assign({}, i, moved[i.channelId] ? { channelId: moved[i.channelId] } : {})), fees.map((f) => Object.assign({}, f)));
  });
  Object.keys(moved).forEach((id) => del('options', id));
}

let IDX = null;
const idx = () => IDX || (IDX = C.index(state.data));
function saveLocal() {
  IDX = null;
  lsSet('sl.data', JSON.stringify(state.data));
  lsSet('sl.outbox', JSON.stringify(state.outbox));
}

/* ---------- 寫入：先改本機，再排進佇列 ---------- */
function upsertLocal(entity, rec) {
  const list = state.data[entity];
  const i = list.findIndex((r) => r.id === rec.id);
  if (i >= 0) list[i] = rec; else list.push(rec);
}
function put(entity, rec) {
  if (!rec.id) rec.id = uid();
  if (!rec.createdAt) rec.createdAt = new Date().toISOString();
  upsertLocal(entity, rec);
  state.outbox.push({ action: 'save', entity, record: rec });
  saveLocal(); flush();
  return rec;
}
function del(entity, id) {
  const old = state.data[entity].find((r) => r.id === id);
  if (old && old.photoIds) dropPhotos(C.list(old.photoIds)).then(refreshPhotoStats);
  state.data[entity] = state.data[entity].filter((r) => r.id !== id);
  state.outbox.push({ action: 'remove', entity, id });
  saveLocal(); flush();
}
function putBuy(buy, items, fees) {
  if (!buy.id) buy.id = uid();
  if (!buy.createdAt) buy.createdAt = new Date().toISOString();
  items.forEach((i) => { if (!i.id) i.id = uid(); i.buyId = buy.id; });
  fees.forEach((f) => { if (!f.id) f.id = uid(); f.buyId = buy.id; });
  upsertLocal('buys', buy);
  state.data.buyItems = state.data.buyItems.filter((i) => i.buyId !== buy.id).concat(items);
  state.data.buyFees = state.data.buyFees.filter((f) => f.buyId !== buy.id).concat(fees);
  state.outbox.push({ action: 'saveBuy', buy, items, fees });
  saveLocal(); flush();
}
function delBuy(id) {
  const old = state.data.buys.find((b) => b.id === id);
  if (old && old.photoIds) dropPhotos(C.list(old.photoIds)).then(refreshPhotoStats);
  state.data.buys = state.data.buys.filter((b) => b.id !== id);
  state.data.buyItems = state.data.buyItems.filter((i) => i.buyId !== id);
  state.data.buyFees = state.data.buyFees.filter((f) => f.buyId !== id);
  state.outbox.push({ action: 'removeBuy', id });
  saveLocal(); flush();
}
const buyParts = (id) => ({
  items: state.data.buyItems.filter((i) => i.buyId === id),
  fees: state.data.buyFees.filter((f) => f.buyId === id)
});
/** 只改單頭（例如標已到貨）：品項費用原封不動重送 */
function patchBuy(id, patch) {
  const buy = Object.assign({}, idx().buys[id], patch);
  const { items, fees } = buyParts(id);
  putBuy(buy, items.map((i) => Object.assign({}, i)), fees.map((f) => Object.assign({}, f)));
}
function patchFee(fee, patch) {
  const buy = idx().buys[fee.buyId];
  const { items, fees } = buyParts(buy.id);
  putBuy(Object.assign({}, buy), items.map((i) => Object.assign({}, i)),
    fees.map((f) => Object.assign({}, f, f.id === fee.id ? patch : {})));
}

/* ---------- 同步 ---------- */
let flushing = false;
async function call(payload) {
  const res = await fetch(state.apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // 簡單請求，免 CORS 預檢
    body: JSON.stringify(Object.assign({ secret: state.secret }, payload))
  });
  const json = await res.json();
  if (json.apiVersion) { state.sync.backend = json.apiVersion; lsSet('sl.backend', json.apiVersion); }
  if (!json.ok) {
    const err = new Error(json.error || '後端回應失敗');
    err.auth = !!json.authError;
    throw err;
  }
  return json;
}

async function flush() {
  renderSync();
  if (!state.apiUrl || flushing || !state.outbox.length) return;
  if (!navigator.onLine) return void setSync('offline');
  flushing = true;
  setSync('syncing');
  try {
    while (state.outbox.length) {
      const batch = state.outbox.slice(0, 20);
      const json = await call({ action: 'batch', ops: batch });
      // 單筆失敗不能卡住後面的：丟掉並提醒，不然會永遠送不完
      const failed = json.results.filter((r) => !r.ok);
      state.outbox.splice(0, batch.length);
      saveLocal();
      if (failed.length) toast(`有 ${failed.length} 筆沒存進試算表：${failed[0].error}`);
    }
    setSync('ok');
  } catch (e) {
    setSync(e.auth ? 'auth' : 'error', e.message);
  } finally {
    flushing = false;
  }
}

async function pull() {
  if (!state.apiUrl) return;
  await flush();
  if (state.outbox.length) return;           // 還有沒送出的，別拿舊資料蓋掉
  setSync('syncing');
  try {
    const json = await call({ action: 'list' });
    // 後端沒回傳的資料表（舊後端還沒有那個分頁）保留手機上的，不要當成空的蓋掉
    ENTITIES.forEach((e) => { if (Array.isArray(json[e])) state.data[e] = json[e]; });
    normalizeData();
    saveLocal();
    setSync('ok');
    tidyData();
    ensureDefaults();
    render();
  } catch (e) {
    setSync(e.auth ? 'auth' : navigator.onLine ? 'error' : 'offline', e.message);
  }
}

function setSync(status, error) { state.sync.status = status; state.sync.error = error || ''; renderSync(); }
function renderSync() {
  const el = $('#sync');
  const n = state.outbox.length;
  let text = '', bad = false;
  if (!state.apiUrl) text = '只存在這支手機';
  else if (state.sync.status === 'syncing') text = '同步中…';
  else if (state.sync.status === 'auth') { text = '密語錯誤'; bad = true; }
  else if (state.sync.status === 'error') { text = n ? `待同步 ${n} 筆` : '同步失敗'; bad = true; }
  else if (state.sync.status === 'offline' || !navigator.onLine) { text = n ? `離線 · 待同步 ${n} 筆` : '離線'; bad = true; }
  else text = n ? `待同步 ${n} 筆` : '已同步';
  el.textContent = text;
  el.classList.toggle('bad', bad);
}

/** 通路以外的選項（寄送方式、花費類別）第一次用時補上預設值 */
function ensureDefaults() {
  let changed = false;
  Object.keys(DEFAULT_OPTIONS).forEach((kind) => {
    if (state.data.options.some((o) => o.kind === kind)) return;
    DEFAULT_OPTIONS[kind].forEach((name) => {
      // 編號固定：就算兩支手機同時第一次打開，存到試算表也是同一列，不會變成兩份
      state.data.options.push({ id: `default-${kind}-${name}`, kind, name, createdAt: new Date().toISOString() });
      state.outbox.push({ action: 'save', entity: 'options', record: state.data.options[state.data.options.length - 1] });
    });
    changed = true;
  });
  if (changed) { saveLocal(); flush(); }
}

/* ==========================================================================
   顯示用的小函式
   ========================================================================== */
const money = (n, sign) => {
  if (state.mask) return '$•••';
  const v = Math.round(Number(n) || 0);
  return (sign && v > 0 ? '+' : v < 0 ? '−' : '') + '$' + Math.abs(v).toLocaleString('en-US');
};
const foreign = (n, cur) => (state.mask ? '•••' : (C.SYMBOLS[cur] || '$') + (Number(n) || 0).toLocaleString('en-US'));
const mmdd = (d) => (!d ? '' : /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(5).replace('-', '/') : d);   // 日期不詳就原樣顯示
const joinDot = (...parts) => parts.filter(Boolean).join(' · ');
const opts = (kind) => state.data.options.filter((o) => o.kind === kind);
const nameOf = (entity, id, fallback) => (idx()[entity] && idx()[entity][id] ? idx()[entity][id].name : fallback || '');
const membersOf = (groupId) => state.data.members.filter((m) => m.groupId === groupId);
const releasesOf = (groupId) => state.data.releases.filter((r) => r.groupId === groupId);
const optionName = (id) => { const o = state.data.options.find((x) => x.id === id); return o ? o.name : ''; };
const memberNames = (item) => {
  if (item.isSet) return '一套';
  const names = C.list(item.memberIds).map((id) => nameOf('members', id)).filter(Boolean);
  return names.join('+');
};
const buyTotal = (buy) => {
  const { items, fees } = buyParts(buy.id);
  return C.buyGoods(buy, items, state.data.rates) + C.feesSum(fees.filter((f) => f.paid));
};
/** 列表上的標題：這張單買了什麼（品項最重要）。最多列兩個，其餘用「等 N 項」 */
const buyLabel = (buy) => {
  const names = buyParts(buy.id).items.filter((i) => !i.cancelled).map((i) => i.name || '（未命名）');
  if (!names.length) return '（沒有品項）';
  return names.length > 2 ? `${names[0]}、${names[1]} 等 ${names.length} 項` : names.join('、');
};
const buyReleases = (buy) => [...new Set(buyParts(buy.id).items.map((i) => (i.releaseId ? nameOf('releases', i.releaseId) : '')).filter(Boolean))].join('、');

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

/* ==========================================================================
   外觀：主題、自訂背景
   ========================================================================== */
const BG_DB = 'sl-bg';
function idb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BG_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function bgGet() {
  try {
    const db = await idb();
    return await new Promise((res) => { const r = db.transaction('kv').objectStore('kv').get('bg'); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); });
  } catch (e) { return null; }
}
async function bgSet(value) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction('kv', 'readwrite');
    value ? tx.objectStore('kv').put(value, 'bg') : tx.objectStore('kv').delete('bg');
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}

const GLOW = 'radial-gradient(circle at 20% 15%, #ff8fd0 0, transparent 38%), radial-gradient(circle at 85% 30%, #7c8cff 0, transparent 42%), radial-gradient(circle at 40% 85%, #ffb36b 0, transparent 40%), #3a2457';
let bgData = null;   // { url, lum }

function sliderVal(k, d) { const v = parseFloat(lsGet('sl.' + k, '')); return Number.isFinite(v) ? v : d; }

function applyTheme() {
  const root = document.documentElement;
  const pref = state.theme;
  const meta = $('#theme-color');
  if (pref === 'glow' || (pref === 'custom' && bgData)) {
    // 壓暗至少 20%：太亮的照片就算白字配深色玻璃也會刺眼
    const dim = Math.max(sliderVal('dim', .3), .2);
    const blur = sliderVal('blur', 2);
    root.dataset.theme = 'photo';
    root.dataset.tone = 'dark';
    // 自訂照片用「深色玻璃＋白字」：不管照片亮暗都一樣清楚，不再依亮度切換成淺色版
    if (pref === 'custom') root.dataset.glass = 'deep'; else delete root.dataset.glass;
    root.style.setProperty('--bg-img', pref === 'custom' ? `url(${bgData.url})` : GLOW);
    root.style.setProperty('--dim', dim);
    root.style.setProperty('--blur', blur + 'px');
    root.style.setProperty('--bg-pos', sliderVal('pos', 50) + '%');
    meta.setAttribute('content', '#2b1d3f');
  } else {
    const dark = pref === 'dark' || (pref === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    delete root.dataset.tone;
    delete root.dataset.glass;
    meta.setAttribute('content', dark ? '#16141b' : '#faf7f5');
  }
}

/** 照片縮到長邊 1600、取平均亮度，再存進 IndexedDB（不上傳） */
async function importBackground(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/jpeg', 0.82);

    const s = document.createElement('canvas'); s.width = s.height = 24;
    const sx = s.getContext('2d'); sx.drawImage(c, 0, 0, 24, 24);
    const px = sx.getImageData(0, 0, 24, 24).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
    const lum = sum / (px.length / 4);

    await bgSet({ url: dataUrl, lum });
    bgData = { url: dataUrl, lum };
    state.theme = 'custom'; lsSet('sl.theme', 'custom');
    applyTheme();
  } finally { URL.revokeObjectURL(url); }
}


/* ==========================================================================
   照片：IndexedDB（只存在這支手機）
   每張單可以有好幾張照片。紀錄上只記照片編號（photoIds，逗號隔開），
   照片本體在這裡，所以換手機要靠「匯出照片和資料」帶走。
   ========================================================================== */
const PhotoDB = (() => {
  let dbPromise = null;
  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open('sl-photos', 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('photos')) req.result.createObjectStore('photos'); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }
  async function tx(mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction('photos', mode);
      const req = fn(t.objectStore('photos'));
      t.oncomplete = () => resolve(req && req.result);
      t.onerror = () => reject(t.error);
    });
  }
  return {
    get: (id) => tx('readonly', (st) => st.get(id)),
    put: (id, value) => tx('readwrite', (st) => st.put(value, id)),
    remove: (id) => tx('readwrite', (st) => st.delete(id)),
    clear: () => tx('readwrite', (st) => st.clear()),
    async all() {
      const db = await open();
      return new Promise((resolve, reject) => {
        const out = [];
        const req = db.transaction('photos', 'readonly').objectStore('photos').openCursor();
        req.onsuccess = () => { const cur = req.result; if (!cur) return resolve(out); out.push({ id: cur.key, value: cur.value }); cur.continue(); };
        req.onerror = () => reject(req.error);
      });
    }
  };
})();

/** 縮到指定邊長後轉 JPEG，手機直接拍的大圖不會塞爆本機空間 */
async function compressImage(file, maxSide, quality) {
  let bitmap;
  try { bitmap = await createImageBitmap(file); }
  catch (e) {
    bitmap = await new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); res(img); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('無法讀取圖片')); };
      img.src = url;
    });
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  if (bitmap.close) bitmap.close();
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

const thumbUrls = new Map();     // 照片編號 → 縮圖網址
const missingPhotos = new Set(); // 這支手機上找不到的（在別支手機）
let fullUrl = null;              // 大圖檢視器目前那張，換張或關掉要釋放

/** 畫面上所有 <img data-thumb> 補上圖；找不到的標成「在別支手機」 */
async function hydratePhotos() {
  for (const img of document.querySelectorAll('img[data-thumb]')) {
    const id = img.dataset.thumb;
    if (thumbUrls.has(id)) { img.src = thumbUrls.get(id); continue; }
    if (missingPhotos.has(id)) { markMissing(img); continue; }
    const rec = await PhotoDB.get(id);
    if (!rec) { missingPhotos.add(id); markMissing(img); continue; }
    const url = URL.createObjectURL(rec.thumb || rec.full);
    thumbUrls.set(id, url);
    if (img.isConnected) img.src = url;
  }
  for (const img of document.querySelectorAll('img[data-full]')) {
    const rec = await PhotoDB.get(img.dataset.full);
    if (!rec) { img.replaceWith(Object.assign(document.createElement('p'), { className: 'hint', textContent: '這張照片在別支手機，匯入備份檔就會出現' })); continue; }
    if (fullUrl) URL.revokeObjectURL(fullUrl);
    fullUrl = URL.createObjectURL(rec.full || rec.thumb);
    if (img.isConnected) img.src = fullUrl;
  }
}
function markMissing(img) {
  const b = img.closest('.thumb');
  if (b) { b.classList.add('missing'); b.textContent = '在別支手機'; }
}
function forgetPhoto(id) {
  const url = thumbUrls.get(id);
  if (url) URL.revokeObjectURL(url);
  thumbUrls.delete(id);
  missingPhotos.delete(id);
}
async function dropPhotos(ids) {
  for (const id of ids) { try { await PhotoDB.remove(id); } catch (e) { /* 本來就不在 */ } forgetPhoto(id); }
}

/* ---------- 設定頁的照片統計 ---------- */
const photoStats = { count: 0, bytes: 0, missing: 0 };
async function refreshPhotoStats() {
  try {
    const all = await PhotoDB.all();
    photoStats.count = all.length;
    photoStats.bytes = all.reduce((n, p) => n + ((p.value.full && p.value.full.size) || 0) + ((p.value.thumb && p.value.thumb.size) || 0), 0);
    const have = new Set(all.map((p) => p.id));
    const wanted = new Set();
    ['buys', 'sells', 'expenses', 'trinkets'].forEach((e) => state.data[e].forEach((r) => C.list(r.photoIds).forEach((id) => wanted.add(id))));
    photoStats.missing = [...wanted].filter((id) => !have.has(id)).length;
  } catch (e) { /* 私密瀏覽等沒有 IndexedDB 的情況 */ }
  if (sheets.some((x) => x.id === 'settings')) refreshSheets();
}
const fmtSize = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

/* ==========================================================================
   ZIP（store 模式，不壓縮）
   照片搬家用的容器。JPEG 已經壓過了，再 deflate 只是白費 CPU，所以一律 store；
   自己寫這幾十行，就不必為了換手機引進外部函式庫。
   ========================================================================== */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/** zip 沿用 1980 年代的 MS-DOS 時間格式：日期時間各擠在 16 bits 裡 */
function dosDateTime(d) {
  return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
}
/** entries: [{ name, blob }] → zip Blob。檔名一律 ASCII（UUID、manifest.json、data.json），免得踩編碼旗標的坑 */
async function makeZip(entries) {
  const enc = new TextEncoder();
  const { time, date } = dosDateTime(new Date());
  const parts = [], central = [];
  let offset = 0;
  for (const e of entries) {
    const name = enc.encode(e.name);
    const bytes = new Uint8Array(await e.blob.arrayBuffer());
    const crc = crc32(bytes);
    const size = bytes.length;
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0, true); local.setUint16(8, 0, true);
    local.setUint16(10, time, true); local.setUint16(12, date, true); local.setUint32(14, crc, true);
    local.setUint32(18, size, true); local.setUint32(22, size, true); local.setUint16(26, name.length, true); local.setUint16(28, 0, true);
    parts.push(local.buffer, name, e.blob);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0, true); cd.setUint16(10, 0, true);
    cd.setUint16(12, time, true); cd.setUint16(14, date, true); cd.setUint32(16, crc, true);
    cd.setUint32(20, size, true); cd.setUint32(24, size, true); cd.setUint16(28, name.length, true); cd.setUint32(42, offset, true);
    central.push(cd.buffer, name);
    offset += 30 + name.length + size;
  }
  const cdSize = central.reduce((n, b) => n + b.byteLength, 0);
  const eocd = new DataView(new ArrayBuffer(22));
  eocd.setUint32(0, 0x06054b50, true); eocd.setUint16(8, entries.length, true); eocd.setUint16(10, entries.length, true);
  eocd.setUint32(12, cdSize, true); eocd.setUint32(16, offset, true);
  return new Blob([...parts, ...central, eocd.buffer], { type: 'application/zip' });
}
async function inflateRaw(blob) {
  if (typeof DecompressionStream === 'undefined') throw new Error('這個瀏覽器無法解開壓縮過的 zip，請用原本匯出的檔案');
  return new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
}
/** 解 zip → Map<檔名, Blob>。從中央目錄讀而不是掃檔頭，別人用電腦重新壓過的檔也吃得下 */
async function readZip(blob) {
  const tailSize = Math.min(blob.size, 65557);
  const tail = new DataView(await blob.slice(blob.size - tailSize).arrayBuffer());
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('這不是有效的 zip 檔');
  const count = tail.getUint16(eocd + 10, true);
  const cdSize = tail.getUint32(eocd + 12, true);
  const cdOffset = tail.getUint32(eocd + 16, true);
  const cd = new DataView(await blob.slice(cdOffset, cdOffset + cdSize).arrayBuffer());
  const dec = new TextDecoder();
  const out = new Map();
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (p + 46 > cd.byteLength || cd.getUint32(p, true) !== 0x02014b50) break;
    const method = cd.getUint16(p + 10, true);
    const size = cd.getUint32(p + 20, true);
    const nameLen = cd.getUint16(p + 28, true), extraLen = cd.getUint16(p + 30, true), commentLen = cd.getUint16(p + 32, true);
    const localOffset = cd.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(cd.buffer, p + 46, nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/')) continue;
    const lh = new DataView(await blob.slice(localOffset, localOffset + 30).arrayBuffer());
    const start = localOffset + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
    const data = blob.slice(start, start + size);
    if (method === 0) out.set(name, data);
    else if (method === 8) out.set(name, await inflateRaw(data));
    else throw new Error(`不支援的壓縮方式（${method}）`);
  }
  return out;
}

/* ==========================================================================
   照片和資料打包（換手機、備份）
   zip 裡有：photos/<照片編號>.jpg（與 .thumb.jpg）、data.json（所有紀錄）、manifest.json（人看的對照表）
   匯入是「合併」不是取代：這支手機已經有的紀錄和照片都留著，只補上沒有的。
   ========================================================================== */
const BACKUP_VERSION = 1;
const asJpeg = (b) => (b.type === 'image/jpeg' ? b : b.slice(0, b.size, 'image/jpeg'));

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function exportBackup() {
  const btn = $('[data-export]');
  if (btn) { btn.disabled = true; btn.textContent = '打包中…'; }
  try {
    const photos = (await PhotoDB.all()).filter((p) => p.value);
    const owners = {};
    [['buys', 'buy'], ['sells', 'sell'], ['expenses', 'expense'], ['trinkets', 'trinket']].forEach(([e, kind]) => state.data[e].forEach((r) => C.list(r.photoIds).forEach((id) => { owners[id] = { kind, r }; })));

    const entries = [];
    const items = [];
    for (const { id, value } of photos) {
      if (value.full) entries.push({ name: `photos/${id}.jpg`, blob: value.full });
      if (value.thumb) entries.push({ name: `photos/${id}.thumb.jpg`, blob: value.thumb });
      const o = owners[id];
      items.push({ id, kind: o ? o.kind : '', ownerId: o ? o.r.id : '', date: o ? o.r.date : '', who: o ? (o.r.partyName || o.r.content || '') : '' });
    }
    const json = (o) => new Blob([JSON.stringify(o, null, 2)], { type: 'application/json' });
    entries.push({ name: 'data.json', blob: json({ app: 'star-to-record', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data: state.data }) });
    // 對照表：萬一哪天試算表出事，光看這個檔也知道哪張照片是哪張單的
    entries.push({ name: 'manifest.json', blob: json({ app: 'star-to-record', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), photoCount: items.length, photos: items }) });

    downloadBlob(`STAR-TO-RECORD_備份_${todayStr()}.zip`, await makeZip(entries));
    toast(`已匯出 ${items.length} 張照片和全部資料`);
  } catch (err) {
    toast(`匯出失敗：${err.message}`);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '匯出照片和資料'; }
  }
}

async function importBackup(file) {
  const btn = $('[data-import]');
  if (btn) { btn.disabled = true; btn.textContent = '匯入中…'; }
  try {
    const files = await readZip(file);
    // 只認檔名不管路徑：別人用電腦解開再壓、多包一層資料夾也還原得回來
    const byName = new Map();
    for (const [path, blob] of files) {
      if (path.startsWith('__MACOSX/')) continue;
      const base = path.split('/').pop();
      if (base) byName.set(base, blob);
    }

    // --- 照片 ---
    const ids = new Set();
    for (const base of byName.keys()) { const m = base.match(/^(.+?)(\.thumb)?\.jpg$/i); if (m) ids.add(m[1]); }
    let photosAdded = 0;
    for (const id of ids) {
      let full = byName.get(`${id}.jpg`);
      let thumb = byName.get(`${id}.thumb.jpg`);
      if (!full && !thumb) continue;
      if (full) full = asJpeg(full);
      if (thumb) thumb = asJpeg(thumb);
      if (!thumb) thumb = await compressImage(full, 240, 0.7);
      await PhotoDB.put(id, { full: full || thumb, thumb });
      forgetPhoto(id);
      photosAdded++;
    }

    // --- 資料：以 id 合併，這支手機已經有的紀錄不動 ---
    let recordsAdded = 0;
    const dj = byName.get('data.json');
    if (dj) {
      const incoming = (JSON.parse(await dj.text()).data) || {};
      const have = {};
      ENTITIES.forEach((e) => { have[e] = new Set(state.data[e].map((r) => r.id)); });
      const newBuys = new Map();
      (incoming.buys || []).forEach((b) => { if (b && b.id && !have.buys.has(b.id)) { state.data.buys.push(b); newBuys.set(b.id, { buy: b, items: [], fees: [] }); recordsAdded++; } });
      (incoming.buyItems || []).forEach((i) => { if (newBuys.has(i.buyId) && !have.buyItems.has(i.id)) { state.data.buyItems.push(i); newBuys.get(i.buyId).items.push(i); } });
      (incoming.buyFees || []).forEach((f) => { if (newBuys.has(f.buyId) && !have.buyFees.has(f.id)) { state.data.buyFees.push(f); newBuys.get(f.buyId).fees.push(f); } });
      newBuys.forEach(({ buy, items, fees }) => state.outbox.push({ action: 'saveBuy', buy, items, fees }));
      ['groups', 'members', 'releases', 'accounts', 'parties', 'options', 'sells', 'expenses', 'trinkets'].forEach((e) => {
        (incoming[e] || []).forEach((r) => {
          if (!r || !r.id || have[e].has(r.id)) return;
          state.data[e].push(r); recordsAdded++;
          state.outbox.push({ action: 'save', entity: e, record: r });
        });
      });
      saveLocal(); flush();
      tidyData();   // 別台裝置的備份可能帶著另一組同名的預設選項
    }

    if (!photosAdded && !recordsAdded) throw new Error('檔案裡沒有可以匯入的東西（或這支手機都已經有了）');
    missingPhotos.clear();
    render();
    refreshPhotoStats();
    toast(`已匯入 ${photosAdded} 張照片、${recordsAdded} 筆新紀錄`);
  } catch (err) {
    toast(`匯入失敗：${err.message}`);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '匯入'; }
  }
}

/* ---------- 表單上的照片 ---------- */
const photoHolder = () => (form.kind === 'buy' ? form.model.buy : form.model);

async function addPhotos(files) {
  const h = photoHolder();
  form.added = form.added || [];
  let n = 0;
  for (const file of Array.from(files).slice(0, 10)) {
    try {
      const [full, thumb] = await Promise.all([compressImage(file, 1600, 0.8), compressImage(file, 240, 0.7)]);
      const id = uid();
      await PhotoDB.put(id, { full, thumb, kind: form.kind, createdAt: new Date().toISOString() });
      h.photoIds = C.list(h.photoIds).concat(id).join(',');
      form.added.push(id);
      n++;
    } catch (e) { toast('有一張照片打不開，換一張試試'); }
  }
  if (n) { refreshForm(); refreshPhotoStats(); }
}
function removePhoto(id) {
  const h = photoHolder();
  h.photoIds = C.list(h.photoIds).filter((x) => x !== id).join(',');
  form.removed = form.removed || [];
  form.added = form.added || [];
  if (form.added.includes(id)) { form.added = form.added.filter((x) => x !== id); dropPhotos([id]).then(refreshPhotoStats); }
  else form.removed.push(id);    // 原本就在單上的，等按「存起來」才真的刪，取消就還在
  refreshForm();
}
/** 表單結束時整理照片：存了就刪掉「被移除」的，取消就刪掉「這次新加」的 */
function settlePhotos(saved) {
  if (!form) return;
  const drop = saved ? form.removed : form.added;
  if (drop && drop.length) dropPhotos(drop).then(refreshPhotoStats);
  form.added = []; form.removed = [];
}
const photoIdsOf = (rec) => C.list(rec && rec.photoIds);

function thumbBtn(ids, i, removable) {
  return `<div class="thumb-wrap"><button class="thumb" data-pv="${ids.join(',')}" data-pvi="${i}" aria-label="看大圖"><img data-thumb="${ids[i]}" alt=""></button>${removable ? `<button class="thumb-x" data-del-photo="${ids[i]}" aria-label="移除這張照片">✕</button>` : ''}</div>`;
}
function photoCard() {
  const ids = C.list(photoHolder().photoIds);
  return `<div class="card"><h3>照片 <small class="hint">只存在這支手機</small></h3><div class="thumbs">${ids.map((_, i) => thumbBtn(ids, i, true)).join('')}<button class="thumb add" data-add-photo aria-label="加照片">＋</button></div></div>`;
}
function photoStrip(rec) {
  const ids = photoIdsOf(rec);
  return ids.length ? `<div class="card"><h3>照片 <span class="badge" style="background:var(--muted)">${ids.length}</span></h3><div class="thumbs">${ids.map((_, i) => thumbBtn(ids, i, false)).join('')}</div></div>` : '';
}

/* ---------- 大圖檢視器 ---------- */
const viewer = { ids: [], i: 0 };
function viewerHtml() {
  const n = viewer.ids.length;
  return `<div class="viewer">
    <div class="viewer-top"><button class="link" data-close>關閉</button><span>${viewer.i + 1} / ${n}</span><span style="min-width:52px"></span></div>
    <div class="viewer-img"><img data-full="${viewer.ids[viewer.i]}" alt=""></div>
    ${n > 1 ? `<div class="viewer-nav"><button class="btn ghost" data-pv-step="-1">‹ 上一張</button><button class="btn ghost" data-pv-step="1">下一張 ›</button></div>` : ''}
  </div>`;
}

/* ==========================================================================
   畫面：骨架
   ========================================================================== */
const TABS = [['home', '首頁', 'home'], ['add', '記一筆', 'plus'], ['report', '報表', 'chart'], ['history', '明細', 'list']];
const TITLES = { home: 'STAR TO RECORD', add: '記一筆', report: '報表', history: '明細' };

function renderChrome() {
  $('#tabs').innerHTML = TABS.map(([k, label, icon]) =>
    `<button data-tab="${k}" class="${state.tab === k ? 'on' : ''}">${ICONS[icon]}${label}</button>`).join('');
  $('#title').textContent = TITLES[state.tab];
  $('#btn-eye').innerHTML = state.mask ? ICONS.eyeOff : ICONS.eye;
  $('#btn-gear').innerHTML = ICONS.gear;
  renderSync();
}

function render() {
  renderChrome();
  const view = $('#view');
  const keep = view.scrollTop;
  const active = document.activeElement;
  const key = view.contains(active) && active.dataset ? active.dataset.path : '';
  const caret = key ? active.selectionStart : null;
  view.innerHTML = ({ home: viewHome, add: viewAdd, report: viewReport, history: viewHistory })[state.tab]();
  view.scrollTop = keep;
  if (key) {
    const again = view.querySelector(`[data-path="${key}"]`);
    if (again) { again.focus(); try { again.setSelectionRange(caret, caret); } catch (e) { /* 不是文字欄位 */ } }
  }
  refreshSheets();
}

/* ==========================================================================
   首頁：待處理
   ========================================================================== */
function todoRow(act, id, title, sub, amount, cls) {
  if (act === 'buy') { const b = idx().buys[id]; if (b) sub = joinDot(b.partyName || '（未填賣家）', sub); }
  return `<div class="item" data-act="${act}" data-id="${id}"><div class="main"><div class="t wrap">${esc(title)}</div><div class="s">${esc(sub)}</div></div><div class="amt ${cls || ''}">${amount}</div></div>`;
}
/** 首頁一張買單的金額（含跟商品款一起付的運費等）：外幣單還沒填實付台幣就用匯率估，前面加「約」；連匯率都沒有才顯示原幣別 */
function buyAmount(buy) {
  const items = buyParts(buy.id).items;
  if (!C.isTwd(buy.currency) && !C.buyGoods(buy, items, state.data.rates)) return foreign(C.itemsSum(items), buy.currency);
  return (C.isEstimated(buy) ? '約 ' : '') + money(buyTotal(buy));
}
/** 首頁最上面：待付（之後還要付出去的，好先把錢留起來）和待收（賣單還沒收到的錢），只顯示兩個數字 */
function dueCard() {
  const due = C.dueSummary(state.data);
  const recv = C.receivable(state.data);
  if (!due.total && !due.unknown && !recv.total) return '';
  return `<div class="card due">
    <div class="due-col"><small>待付</small><b class="${due.total ? 'out' : ''}">${money(due.total)}</b></div>
    <div class="due-col"><small>待收</small><b class="${recv.total ? 'in' : ''}">${money(recv.total)}</b></div>
  </div>`;
}
/** 首頁待處理的每一組都可以點標題收合，收合狀態記在手機 */
const todoFolded = () => jsonGet('sl.todoFolded', {});
function todoCard(title, rows, extra) {
  if (!rows.length) return '';
  const folded = !!todoFolded()[title];
  return `<div class="card todo ${folded ? 'folded' : ''}"><h3 data-todo-fold="${esc(title)}">${title} <span class="badge">${rows.length}</span>${extra || ''}<span class="fold-arrow" aria-hidden="true">${folded ? '▸' : '▾'}</span></h3>${folded ? '' : rows.join('')}</div>`;
}

/** 外幣單還沒填實付台幣：要填了才算確認完；其他待確認的單只是被勾了記號，可以直接按「確認無誤」 */
const needTwd = (b) => !C.isTwd(b.currency) && !C.num(b.paidTwd);

function viewHome() {
  const t = C.todos(state.data, todayStr());
  // 「一起到貨」：有兩張以上還沒到的單才出現。放在「還沒到貨」那組，沒有的話放「預購中」
  const shipBtn = shipCandidates().length >= 2 ? '<button class="link h3-act" data-ship-open>一起到貨</button>' : '';
  const old = backendTooOld();
  const cards = [
    dueCard(),
    old ? `<div class="card warn-card"><h3>後端還沒更新</h3><p class="hint">請先重新部署 Code.gs。部署之前，賣單「留在賣貨便收」的金額和寄件、取件日存不進試算表，同步之後會不見。</p></div>` : '',
    // 順序是使用者指定的：還沒寄 → 還沒取貨 → 還沒到貨 → 還沒下單 → 待確認；要付、要收錢的排在最前面
    todoCard('還沒付', t.unpaid.map((x) => todoRow('buy', x.buy.id, buyLabel(x.buy), joinDot(x.buy.date && mmdd(x.buy.date) + ' 下單', x.buy.payMethod, x.days != null && `已 ${x.days} 天`), buyAmount(x.buy)))),
    todoCard('整單二補還沒付', t.feesUnpaid.map((x) => todoRow('buy', x.buy.id, buyLabel(x.buy), x.fee.kind + (x.fee.note ? ' · ' + x.fee.note : ''), x.fee.amount ? money(x.fee.amount) : '？'))),
    todoCard('買家還沒匯款', t.sellUnpaid.map((x) => todoRow('sell', x.sell.id, x.sell.content || '（未填內容）', joinDot(x.sell.partyName || '（未填買家）', mmdd(x.sell.date), x.sell.shipMethod), money(C.sellParts(x.sell).transfer), 'in'))),
    todoCard('還沒寄', t.notShipped.map((x) => todoRow('sell', x.sell.id, x.sell.content || '（未填內容）', joinDot(x.sell.partyName || '（未填買家）', mmdd(x.sell.date), x.sell.shipMethod || '未選寄送方式'), money(x.sell.amount), 'in'))),
    todoCard('還沒取貨', t.notPicked.map((x) => todoRow('sell', x.sell.id, x.sell.content || '（未填內容）', joinDot(x.sell.partyName || '（未填買家）', x.sell.shippedDate ? '寄出 ' + mmdd(x.sell.shippedDate) : '已寄出', x.days > 0 && `已 ${x.days} 天`), x.due ? money(x.due) : x.sell.paidDate ? '已收款' : '未收款', 'in'))),
    todoCard('還沒到貨', t.notArrived.map((x) => todoRow('buy', x.buy.id, buyLabel(x.buy), joinDot(x.buy.paidDate ? '已付款 ' + mmdd(x.buy.paidDate) : x.buy.payMethod, x.days != null && `等了 ${x.days} 天`), buyAmount(x.buy))), shipBtn),
    todoCard('預購中', t.preorder.map((x) => todoRow('buy', x.buy.id, buyLabel(x.buy), `預計 ${x.buy.expectedMonth} 到貨`, buyAmount(x.buy))), t.notArrived.length ? '' : shipBtn),
    todoCard('還沒下單', t.notOrdered.map((x) => todoRow('buy', x.buy.id, buyLabel(x.buy), joinDot(`喊單 ${mmdd(x.buy.callDate)}`, x.days != null && `已 ${x.days} 天`), buyAmount(x.buy)))),
    todoCard('待確認', t.pending.map((x) => todoRow('buy', x.buy.id, buyLabel(x.buy), needTwd(x.buy) ? `實付台幣還沒填 · ${C.CURRENCIES[x.buy.currency] || ''}單` : '金額或日期待確認', buyAmount(x.buy))))
  ].filter(Boolean);

  const recent = [...state.data.buys.map((b) => ({ d: b.date || b.callDate, html: histRow('buy', b) })),
    ...state.data.sells.map((s) => ({ d: s.date, html: histRow('sell', s) })),
    ...state.data.expenses.map((e) => ({ d: e.date, html: histRow('expense', e) })),
    ...state.data.trinkets.map((x) => ({ d: x.date, html: histRow('trinket', x) }))]
    .sort((a, b) => String(b.d).localeCompare(String(a.d))).slice(0, 5);

  const first = !state.data.groups.length && !state.data.buys.length;
  return (first
    ? `<div class="card"><h3>歡迎</h3><p class="hint" style="margin-bottom:10px">先到「設定」建立團、成員和帳戶，再按「記一筆」開始記。也可以先記，團和成員在表單裡當場新增。</p><button class="btn small" data-act="settings">打開設定</button></div>`
    : cards.length ? cards.join('') : `<div class="empty">都處理完了 ✨</div>`)
    + (recent.length ? `<div class="title-row"><h2>最近</h2></div><div class="card">${recent.map((r) => r.html).join('')}</div>` : '');
}

/* ==========================================================================
   明細的一列（首頁最近、明細頁共用）
   ========================================================================== */
function histRow(kind, r) {
  const head = `<span class="av ${kind}">${KIND_ICONS[kind]}</span>`;
  // 種類小字後面接「哪一次回歸」。賣單、花費沒有記回歸，改接團名
  const where = kind === 'buy' ? buyReleases(r) : (r.groupId ? nameOf('groups', r.groupId) : '');
  const label = `<div class="kk ${kind}">${KIND_LABEL[kind]}${where ? ` <span class="kk-x">· ${esc(where)}</span>` : ''}</div>`;
  if (kind === 'buy') {
    const { items } = buyParts(r.id);
    const flagged = items.some((i) => C.list(i.flags).includes('多帶'));
    const dim = isVoidBuy(r);
    const sub = joinDot(r.partyName || '（未填賣家）', r.date ? mmdd(r.date) : r.callDate ? `喊單 ${mmdd(r.callDate)}` : '', r.arrival === '已到' ? '已到貨' : r.arrival === '已取消' ? '已取消' : '', r.paidDate ? '' : '未付');
    return `<div class="item" data-act="buy" data-id="${r.id}" style="${dim ? 'opacity:.5' : ''}">${head}<div class="main">${label}<div class="t wrap">${esc(buyLabel(r))}</div><div class="s">${flagged ? '<span class="tag warn">多帶</span>' : ''}${photoTag(r)}${esc(sub)}</div></div><div class="amt out">${C.isEstimated(r) ? '約 ' : ''}${money(-buyTotal(r))}</div></div>`;
  }
  if (kind === 'sell') {
    return `<div class="item" data-act="sell" data-id="${r.id}">${head}<div class="main">${label}<div class="t wrap">${esc(r.content || r.partyName || '（未填內容）')}</div><div class="s">${photoTag(r)}${esc(joinDot(r.content && (r.partyName || '（未填買家）'), mmdd(r.date), r.paidDate ? '已收款' : '未收款', r.shipStatus))}</div></div><div class="amt in">${money(r.amount, true)}</div></div>`;
  }
  if (kind === 'trinket') {
    return `<div class="item" data-act="trinket" data-id="${r.id}">${head}<div class="main">${label}<div class="t wrap">${esc(r.content || 'ㄒㄈㄨ')}</div><div class="s">${photoTag(r)}${esc(joinDot(mmdd(r.date), r.payMethod))}</div></div><div class="amt out">${money(-r.amount)}</div></div>`;
  }
  return `<div class="item" data-act="expense" data-id="${r.id}">${head}<div class="main">${label}<div class="t wrap">${esc(r.content || r.category || '')}</div><div class="s">${photoTag(r)}${esc(joinDot(r.content && r.category, mmdd(r.date)))}</div></div><div class="amt out">${money(-r.amount)}</div></div>`;
}
const photoTag = (r) => (C.list(r.photoIds).length ? `<span class="tag">照片 ${C.list(r.photoIds).length}</span>` : '');   // 標籤放在文字前面：後面的文字太長被截掉時，標籤才不會跟著不見

/* ==========================================================================
   記一筆
   ========================================================================== */
const drafts = {};   // 記一筆頁的草稿，各種類各一份：切換種類或分頁時不會丟掉打到一半的內容
function newDraft(kind) {
  const model = kind === 'buy' ? newBuy() : kind === 'sell' ? newSell() : kind === 'trinket' ? newTrinket() : newExpense();
  return { kind, editing: false, inline: true, model };
}
function viewAdd() {
  if (!state.addKind) state.addKind = 'buy';
  // 從明細點進去編輯時，表單是開在面板裡，這一頁底下不用再畫
  if (form && !form.inline) return '';
  drafts[state.addKind] = drafts[state.addKind] || newDraft(state.addKind);
  form = drafts[state.addKind];
  const kinds = [['buy', '買單'], ['sell', '賣單'], ['expense', '花費'], ['trinket', 'ㄒㄈㄨ']];
  return `<div class="seg" style="margin-top:6px">${kinds.map(([k, l]) => `<button data-addkind="${k}" class="${state.addKind === k ? 'on' : ''}">${l}</button>`).join('')}</div>`
    + FORM_HTML[form.kind]();
}

/* ==========================================================================
   報表
   ========================================================================== */
function viewReport() {
  const period = state.period === 'month' ? state.month : null;
  const s = C.summary(state.data, period);
  const months = C.monthly(state.data, state.month, 6);
  const maxM = Math.max(1, ...months.map((m) => Math.max(m.spend, m.income)));
  const groups = C.byGroup(state.data, period);
  const groupIds = Object.keys(groups).sort((a, b) => groups[b].net - groups[a].net);
  const maxG = Math.max(1, ...groupIds.map((g) => Math.abs(groups[g].net)));
  const multi = C.multiSpend(state.data, period);
  const spare = C.spareCounts(state.data);
  const flows = C.accountFlows(state.data, period);
  const accountIds = state.data.accounts.map((a) => a.id).filter((id) => flows[id]);
  const est = C.events(state.data).filter((e) => e.estimated && (!period || C.ym(e.date) === period)).length;

  return `
    <div class="seg" style="margin-top:6px"><button data-period="month" class="${period ? 'on' : ''}">單月</button><button data-period="all" class="${period ? '' : 'on'}">全部</button></div>
    ${period ? `<div class="title-row"><button class="ico" data-month="-1" aria-label="上個月">‹</button><h2 style="text-align:center">${period.replace('-', ' 年 ')} 月</h2><button class="ico" data-month="1" aria-label="下個月">›</button></div>` : ''}
    ${est ? `<p class="hint" style="margin:0 2px 8px">有 ${est} 張外幣單還沒填實付台幣，先用今天的匯率估算（1 台幣 ≈ ${rateText()}）。填了實付台幣就會改用實際金額。</p>` : ''}
    <div class="sum">
      <div class="card"><small>花</small><b class="out">${money(s.spend)}</b></div>
      <div class="card"><small>收</small><b class="in">${money(s.income)}</b></div>
      <div class="card"><small>淨花費</small><b>${money(s.net)}</b></div>
    </div>
    <div class="card"><h3>最近六個月（花／收）</h3>
      <div class="bars">${months.map((m) => `<div><div class="pair"><span class="o" style="height:${(m.spend / maxM * 100).toFixed(1)}%"></span><span class="i" style="height:${(m.income / maxM * 100).toFixed(1)}%"></span></div>${Number(m.month.slice(5))}月</div>`).join('')}</div>
    </div>
    <div class="card"><h3>依團看（淨花費）</h3>
      ${groupIds.length ? groupIds.map((g) => `<div class="item" data-act="group" data-id="${g}"><div class="main"><div class="t">${esc(g ? nameOf('groups', g) : '（沒指定團）')}</div><div class="pbar"><i style="width:${(Math.abs(groups[g].net) / maxG * 100).toFixed(1)}%"></i></div></div><div class="amt">${money(groups[g].net)}</div></div>`).join('') : '<p class="hint">還沒有資料</p>'}
      <p class="hint" style="margin-top:6px">點一個團，看各回歸、各成員，還有收集表。</p>
    </div>
    <div class="card"><h3>多帶</h3>
      <div class="item" style="cursor:default"><div class="main"><div class="t">被搭售的不熱門成員卡</div><div class="s">${period ? '這個月' : '累積'}共 ${multi.count} 張</div></div><div class="amt out">${money(multi.amount)}</div></div>
      <div class="item" style="cursor:default"><div class="main"><div class="t">手上可以賣或換的</div><div class="s">已到貨的多帶 ${spare['多帶']} 張 · 重複 ${spare['重複']} 張</div></div></div>
    </div>
    <div class="card"><h3>ㄒㄈㄨ <small class="hint">無用小物總計，不算入追星花費</small></h3>
      ${(() => { const x = C.trinketSum(state.data, period); return `<div class="field"><span>${period ? '這個月' : '全部'} ${x.count} 筆</span><span class="amt out">${money(x.total)}</span></div>`; })()}
    </div>
    <div class="card"><h3>帳戶進出</h3>
      ${accountIds.length ? accountIds.map((id) => `<div class="item" style="cursor:default"><div class="main"><div class="t">${esc(nameOf('accounts', id))}</div><div class="s">出 ${money(flows[id].out)} · 進 ${money(flows[id].in)}</div></div><div class="amt">${money(flows[id].in - flows[id].out, true)}</div></div>`).join('') : '<p class="hint">記買單、賣單時選了帳戶，這裡就會有進出。</p>'}
    </div>`;
}

/* ==========================================================================
   明細
   ========================================================================== */
function applyFilter() {
  const f = state.filter;
  const q = f.q.trim().toLowerCase();
  const inMonth = (d) => f.allTime || String(d || '').slice(0, 7) === f.month;
  const rows = [];

  const memberHit = (ids, groupId) => !f.memberId || C.list(ids).includes(f.memberId);
  const groupHit = (gid) => !f.groupId || gid === f.groupId;

  if (f.kinds.includes('buy')) {
    state.data.buys.forEach((b) => {
      if (!inMonth(b.date || b.callDate)) return;
      const { items, fees } = buyParts(b.id);
      if (f.accountId && b.accountId !== f.accountId) return;
      if (f.partyId && b.partyId !== f.partyId) return;
      if ((f.groupId || f.memberId || f.flag) && !items.some((i) => groupHit(i.groupId) && memberHit(i.memberIds) && (!f.flag || C.list(i.flags).includes(f.flag)))) return;
      if (q) {
        const hay = [b.partyName, b.note, ...items.map((i) => i.name + nameOf('releases', i.releaseId) + optionName(i.channelId)), ...fees.map((x) => x.note)].join(' ').toLowerCase();
        if (!hay.includes(q)) return;
      }
      rows.push({ kind: 'buy', d: b.date || b.callDate, r: b, amount: -buyTotal(b) });
    });
  }
  if (f.kinds.includes('sell')) {
    state.data.sells.forEach((s) => {
      if (!inMonth(s.date)) return;
      if (f.accountId && s.accountId !== f.accountId) return;
      if (f.partyId && s.partyId !== f.partyId) return;
      if (f.groupId && s.groupId !== f.groupId) return;
      if (f.memberId && !C.list(s.memberIds).includes(f.memberId)) return;
      if (f.flag) return;
      if (q && ![s.partyName, s.content, s.note].join(' ').toLowerCase().includes(q)) return;
      rows.push({ kind: 'sell', d: s.date, r: s, amount: C.sellReceived(s) });
    });
  }
  if (f.kinds.includes('expense')) {
    state.data.expenses.forEach((e) => {
      if (!inMonth(e.date)) return;
      if (f.accountId && e.accountId !== f.accountId) return;
      if (f.partyId || f.flag) return;
      if (f.groupId && e.groupId !== f.groupId) return;
      if (f.memberId && e.memberId !== f.memberId) return;
      if (q && ![e.category, e.content, e.note].join(' ').toLowerCase().includes(q)) return;
      rows.push({ kind: 'expense', d: e.date, r: e, amount: -e.amount });
    });
  }
  if (f.kinds.includes('trinket')) {
    state.data.trinkets.forEach((x) => {
      if (!inMonth(x.date)) return;
      if (f.accountId && x.accountId !== f.accountId) return;
      if (f.partyId || f.flag || f.groupId || f.memberId) return;   // ㄒㄈㄨ 沒有對象、團、成員、標記
      if (q && ![x.content, x.note, x.payMethod].join(' ').toLowerCase().includes(q)) return;
      rows.push({ kind: 'trinket', d: x.date, r: x, amount: -x.amount });
    });
  }
  return rows.sort((a, b) => String(b.d).localeCompare(String(a.d)));
}

const sel = (name, cur, options, blank) => `<select data-filter="${name}">${blank ? `<option value="">${blank}</option>` : ''}${options.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;

/** 明細下半部：列表與小計。搜尋時只重畫這一塊，輸入框不動，才不會一打字就失焦（中文輸入法也不會被打斷） */
function historyResultsHtml() {
  const rows = applyFilter();
  const paid = C.paidByBuy(state.data);
  let buy = 0, sell = 0, exp = 0, trk = 0;
  rows.forEach((x) => {
    if (x.kind === 'buy') buy -= paid[x.r.id] || 0;
    else if (x.kind === 'sell') sell += x.amount;
    else if (x.kind === 'trinket') trk += x.amount;
    else exp += x.amount;
  });
  return `
    <div class="card"><h3>本期小計</h3>
      <div class="field"><span>買單</span><span class="amt">${money(buy)}</span></div>
      <div class="field"><span>賣單</span><span class="amt in">${money(sell, true)}</span></div>
      <div class="field"><span>花費</span><span class="amt">${money(exp)}</span></div>
      <div class="field"><span>ㄒㄈㄨ</span><span class="amt">${money(trk)}</span></div>
      <p class="hint" style="margin-top:4px">只算真的付出去、收進來的錢：還沒付的、取消的單不算，賣單要收到錢才算。</p></div>
    <div class="card">${rows.length ? rows.map((x) => histRow(x.kind, x.r)).join('') : '<p class="hint">這段期間沒有符合的紀錄</p>'}</div>`;
}

function viewHistory() {
  const f = state.filter;
  const kinds = [['buy', '買單'], ['sell', '賣單'], ['expense', '花費'], ['trinket', 'ㄒㄈㄨ']];

  return `
    <div class="card" style="margin-top:6px">
      <div class="field"><span>期間</span><span style="display:flex;gap:8px;align-items:center;flex:1;justify-content:flex-end">
        ${f.allTime ? '<b>全部</b>' : `<input type="month" data-filter="month" value="${f.month}" style="flex:none;width:auto">`}
        <button class="chip ${f.allTime ? 'on' : ''}" data-filter-toggle="allTime">全部</button></span></div>
      <div class="field"><span>搜尋</span><input type="search" data-filter="q" value="${esc(f.q)}" placeholder="品項、賣家、備註"></div>
    </div>
    <div class="chips">${kinds.map(([k, l]) => `<button class="chip ${f.kinds.includes(k) ? 'on' : ''}" data-kind="${k}">${l}</button>`).join('')}</div>
    <div class="card"><div class="field"><span>團</span>${sel('groupId', f.groupId, state.data.groups.map((g) => [g.id, g.name]), '全部')}</div>
      ${f.groupId ? `<div class="field"><span>成員</span>${sel('memberId', f.memberId, membersOf(f.groupId).map((m) => [m.id, m.name]), '全部')}</div>` : ''}
      <div class="field"><span>對象</span>${sel('partyId', f.partyId, state.data.parties.map((p) => [p.id, p.name]), '全部')}</div>
      <div class="field"><span>帳戶</span>${sel('accountId', f.accountId, state.data.accounts.map((a) => [a.id, a.name]), '全部')}</div>
      <div class="field"><span>標記</span>${sel('flag', f.flag, FLAGS.map((x) => [x, x]), '全部')}</div></div>
    <div id="hist-results">${historyResultsHtml()}</div>`;
}

/* ==========================================================================
   全螢幕面板：開關與重繪
   ========================================================================== */
const sheets = [];   // [{ id, render: () => html, onOpen }]
function openSheet(id, renderFn) {
  const found = sheets.find((s) => s.id === id);
  if (found) found.render = renderFn; else sheets.push({ id, render: renderFn });
  refreshSheets();
}
function closeSheet(id) {
  const i = sheets.findIndex((s) => s.id === id);
  if (i >= 0) sheets.splice(i, 1);
  refreshSheets();
}
/** 表單動了結構（新增一行、點成員…）要重畫：內嵌的重畫這一頁，開在面板的重畫面板 */
function refreshForm() { if (form && form.inline) render(); else refreshSheets(); }
function refreshSheets() {
  const host = $('#sheets');
  // 保留正在輸入的欄位焦點，不然每次重繪都會收鍵盤
  const active = document.activeElement;
  const key = active && active.dataset && active.dataset.path;
  const caret = active && active.selectionStart;
  const scrolls = Array.from(host.querySelectorAll('.sheet-body')).map((e) => e.scrollTop);
  host.innerHTML = sheets.map((s) => `<div class="sheet" data-sheet="${s.id}">${s.render()}</div>`).join('');
  host.querySelectorAll('.sheet-body').forEach((e, i) => { e.scrollTop = scrolls[i] || 0; });
  hydratePhotos();
  if (key) {
    const again = host.querySelector(`[data-path="${key}"]`);
    if (again) { again.focus(); try { again.setSelectionRange(caret, caret); } catch (e) { /* 不是文字欄位 */ } }
  }
}
const sheetTop = (title, left, right) => `<div class="sheet-top"><button class="link" data-close>${left || '取消'}</button><h2>${esc(title)}</h2>${right ? `<button class="link" data-save>${right}</button>` : '<span style="min-width:52px"></span>'}</div>`;

/* ==========================================================================
   表單：用 data-path 把欄位綁到 model（例如 "items.0.price"）
   ========================================================================== */
let form = null;   // { kind, model, editing }

function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); }
function setPath(obj, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((o, k) => o[k], obj);
  target[last] = value;
}

const optionTags = (list, cur, blank) => (blank ? `<option value="">${blank}</option>` : '') + list.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`).join('');
const fSelect = (label, path, list, blank, addKind) => `<div class="field"><label>${label}</label><select data-path="${path}" ${addKind ? `data-add="${addKind}"` : ''}>${optionTags(list, getPath(form.model, path), blank)}${addKind ? '<option value="__new__">＋ 新增…</option>' : ''}</select></div>`;
const fInput = (label, path, type, ph, extra) => `<div class="field"><label>${label}</label><input data-path="${path}" type="${type || 'text'}" ${type === 'number' ? 'inputmode="decimal" step="any"' : ''} value="${esc(getPath(form.model, path) == null ? '' : getPath(form.model, path))}" placeholder="${esc(ph || '')}" ${extra || ''}></div>`;
const fCheck = (label, path) => `<div class="field"><label>${label}</label><input type="checkbox" data-path="${path}" ${getPath(form.model, path) ? 'checked' : ''}></div>`;

/** 賣家／買家：打字搜尋，找不到就當場新增。對象會越來越多，下拉選單翻不完 */
function partyCombo(label, path) {
  const id = getPath(form.model, path);
  return `<div class="field"><label>${label}</label><div class="cb"><input type="text" data-pcombo="${path}" value="${esc(nameOf('parties', id))}" placeholder="輸入名字搜尋" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="cb-list" hidden></div></div></div>`;
}
function comboFill(input, query) {
  const box = input.parentElement.querySelector('.cb-list');
  const q = query.trim().toLowerCase();
  let rows = state.data.parties.filter((p) => !q || (p.name + ' ' + (p.platform || '')).toLowerCase().includes(q));
  rows.sort((a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)) || a.name.localeCompare(b.name));
  const exact = state.data.parties.some((p) => p.name.toLowerCase() === q);
  box.innerHTML = rows.slice(0, 40).map((p) => `<div class="cb-opt" data-pid="${p.id}">${esc(p.name)}${p.platform ? `<small>${esc(p.platform)}</small>` : ''}</div>`).join('')
    + (q && !exact ? `<div class="cb-opt cb-new" data-newname="${esc(query.trim())}">＋ 新增「${esc(query.trim())}」</div>` : '')
    || '<div class="cb-empty">還沒有任何對象，直接打名字就能新增</div>';
  box.hidden = false;
  const card = input.closest('.card');
  if (card) card.classList.add('cb-open');
}
function comboClose(input) {
  const box = input.parentElement.querySelector('.cb-list');
  if (box) box.hidden = true;
  const card = input.closest('.card');
  if (card) card.classList.remove('cb-open');
}
function comboChoose(input, pid, newName) {
  const path = input.dataset.pcombo;
  const id = pid || put('parties', { id: '', name: newName, platform: '' }).id;
  setPath(form.model, path, id);
  setPath(form.model, path.replace(/partyId$/, 'partyName'), nameOf('parties', id));
  comboClose(input);
  refreshForm();
}
/** 離開欄位時：打的字剛好是某個對象就選它，清空就取消選擇，其他的還原成原本選的 */
function comboResolve(input) {
  const path = input.dataset.pcombo;
  const text = input.value.trim().toLowerCase();
  const cur = getPath(form.model, path);
  const hit = state.data.parties.find((p) => p.name.toLowerCase() === text);
  comboClose(input);
  if (text && hit && hit.id !== cur) return comboChoose(input, hit.id);
  if (!text && cur) { setPath(form.model, path, ''); setPath(form.model, path.replace(/partyId$/, 'partyName'), ''); return refreshForm(); }
  input.value = nameOf('parties', cur);
}
document.addEventListener('focusin', (ev) => {
  const el = ev.target;
  if (el.dataset && el.dataset.pcombo) { el.select(); comboFill(el, ''); }
});
document.addEventListener('focusout', (ev) => {
  const el = ev.target;
  if (el.dataset && el.dataset.pcombo && el.isConnected && form) comboResolve(el);
});
// 用 pointerdown 而不是 click：click 之前輸入框已經失焦、清單就收起來了
document.addEventListener('pointerdown', (ev) => {
  const opt = ev.target.closest('.cb-opt');
  if (!opt) return;
  ev.preventDefault();
  const input = opt.closest('.cb').querySelector('input');
  comboChoose(input, opt.dataset.pid, opt.dataset.newname);
});
document.addEventListener('keydown', (ev) => {
  const el = ev.target;
  if (ev.key !== 'Enter' || !(el.dataset && el.dataset.pcombo)) return;
  ev.preventDefault();
  const first = el.parentElement.querySelector('.cb-opt');
  if (first) comboChoose(el, first.dataset.pid, first.dataset.newname);
});

const partyOptions = () => state.data.parties.map((p) => [p.id, p.name + (p.platform ? `（${p.platform}）` : '')]);
const accountOptions = () => state.data.accounts.map((a) => [a.id, a.name]);
const optionList = (kind) => opts(kind).map((o) => [o.id, o.name]);
/** 存名字的選項（寄送方式）：目前的值不在清單裡也列出來，編輯時才不會被清掉 */
const nameList = (kind, cur) => { const l = opts(kind).map((o) => [o.name, o.name]); return cur && !l.some(([v]) => v === cur) ? l.concat([[cur, cur]]) : l; };

/* ---------- 買單表單 ---------- */
function newBuy() {
  const last = state.data.buys.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
  return {
    buy: { id: '', date: todayStr(), callDate: '', partyId: '', partyName: '', payMethod: '貨付', accountId: '', paidDate: '', currency: 'TWD', paidTwd: '', pending: false, arrival: '未到', arrivedDate: '', expectedMonth: '', note: '', photoIds: '' },
    items: [emptyItem(last ? buyParts(last.id).items[0] : null)],
    fees: []
  };
}
function emptyItem(prev) {
  return { id: '', groupId: prev ? prev.groupId : (state.data.groups[0] ? state.data.groups[0].id : ''), releaseId: prev ? prev.releaseId : '', memberIds: '', isSet: false, channelId: prev ? prev.channelId : '', name: '', price: '', qty: 1, extra: '', second: '', flags: '', cancelled: false };
}

function saveLabel() {
  const m = form.model;
  const goods = C.buyGoods(m.buy, m.items, state.data.rates);
  const feeAll = m.fees.filter((f) => f.paid).reduce((s, f) => s + C.num(f.amount), 0);
  if (state.mask) return '存起來';
  const tail = C.isTwd(m.buy.currency) ? money(goods + feeAll) : `${foreign(C.itemsSum(m.items), m.buy.currency)} → ${C.isEstimated(m.buy) ? '約 ' : ''}${money(goods + feeAll)}`;
  return `存起來 · 合計 ${tail}`;
}
/** 品項小計的文字：有多付或二補就把算式列出來，例如「(400＋30＋70)×4 ＝ $2,000」 */
function subText(it) {
  const cur = form.model.buy.currency;
  const total = foreign(C.itemTotal(it), cur);
  if (!C.num(it.extra) && !C.num(it.second) || state.mask) return total;
  const n = (v) => (C.num(v) || 0).toLocaleString('en-US');
  const parts = [n(it.price), C.num(it.extra) && n(it.extra), C.num(it.second) && n(it.second)].filter(Boolean).join('＋');
  return `(${parts})×${n(it.qty)} ＝ ${total}`;
}
/** 打字時只更新小計與合計，不重畫整頁 —— 重畫會把正在點的按鈕換掉，點擊就落空 */
function updateTotals() {
  if (form && form.kind === 'sell') { const el = document.querySelector('[data-codsum]'); if (el) el.innerHTML = codSum(form.model); return; }
  if (!form || form.kind !== 'buy') return;
  form.model.items.forEach((it, i) => {
    const el = document.querySelector(`[data-sub="${i}"]`);
    if (el) { el.textContent = subText(it); el.parentElement.hidden = !needSub(it); }
  });
  const btn = document.querySelector('button.btn[data-save]');
  if (btn) btn.textContent = saveLabel();
}


/** 付款／收款合成一欄：「匯款 · 銀行甲」「貨付」「刷卡」。選了就同時決定方式與帳戶 */
function payOptions(methods, cur) {
  const list = [];
  methods.forEach((m) => {
    if (m === '匯款') {
      state.data.accounts.forEach((a) => list.push([`匯款:${a.id}`, `匯款 · ${a.name}`]));
      list.push(['匯款:', state.data.accounts.length ? '匯款（不指定帳戶）' : '匯款']);
    } else list.push([`${m}:`, m]);
  });
  if (!list.some(([v]) => v === cur)) {
    const [m, id] = cur.split(':');
    list.push([cur, id ? `${m} · ${nameOf('accounts', id)}` : m]);
  }
  return list;
}
const payCombo = (label, target, obj, methods) => {
  const cur = `${obj.payMethod}:${obj.accountId || ''}`;
  return `<div class="field"><label>${label}</label><select data-paycombo="${target}">${optionTags(payOptions(methods, cur), cur)}<option value="__new__">＋ 新增帳戶…</option></select></div>`;
};
/** 團與回歸合成一欄：「團A · 回歸A」。沒有回歸就選「團A（不指定回歸）」 */
function releaseOptions() {
  const list = [];
  state.data.groups.forEach((g) => {
    releasesOf(g.id).forEach((r) => list.push([`r:${r.id}`, `${g.name} · ${r.name}`]));
    list.push([`g:${g.id}`, `${g.name}（不指定回歸）`]);
  });
  return list;
}
const releaseCombo = (it, i) => {
  const cur = it.releaseId ? `r:${it.releaseId}` : it.groupId ? `g:${it.groupId}` : '';
  return `<div class="field"><label>回歸</label><select data-relcombo="${i}">${optionTags(releaseOptions(), cur, '（選擇）')}<option value="__newrel__">＋ 新增回歸…</option><option value="__newgrp__">＋ 新增團…</option></select></div>`;
};

/* ---------- 買單的「進度」：喊單 → 已下單 → 已付款 → 已到貨 ----------
   以前下單日、還沒下單、喊單日、已付款、到貨狀態分散在好幾個地方，現在合成一排按鈕。
   點到哪一步，該步的日期自動填今天；往回點會把後面幾步的日期清掉。日期要改再點「改日期」。
   貨付沒有「已付款」這一步：取貨那天才付錢，付款日跟著到貨日。 */
const STAGES = [['called', '喊單'], ['ordered', '已下單'], ['paid', '已付款'], ['arrived', '已到貨']];
const stagesFor = (b) => (b.payMethod === '貨付' ? STAGES.filter(([k]) => k !== 'paid') : STAGES);
function buyStage(b) {
  if (b.arrival === '已取消') return 'cancelled';
  if (b.arrival === '已到') return 'arrived';
  if (b.paidDate && b.payMethod !== '貨付') return 'paid';
  if (b.date) return 'ordered';
  if (b.callDate) return 'called';
  return 'ordered';   // 舊資料：日期全空白
}
function setStage(b, stage) {
  const today = todayStr();
  if (stage === 'called') {
    Object.assign(b, { callDate: b.callDate || today, date: '', paidDate: '', arrival: '未到', arrivedDate: '' });
    return;
  }
  if (!b.date && !b.paidDate) b.date = today;      // 從喊單往後走：下單日＝今天（舊資料付款日不詳的就不硬塞下單日）
  if (stage === 'ordered') Object.assign(b, { paidDate: '', arrival: '未到', arrivedDate: '' });
  if (stage === 'paid') Object.assign(b, { paidDate: b.paidDate || today, arrival: '未到', arrivedDate: '' });
  if (stage === 'arrived') {
    b.arrival = '已到';
    b.arrivedDate = b.arrivedDate || today;
    b.paidDate = b.payMethod === '貨付' ? b.arrivedDate : (b.paidDate || today);
  }
}
/** 進度下面那行小字：各步的日期 */
function stageDates(b) {
  const paid = b.payMethod !== '貨付' && b.paidDate ? (b.paidDate === C.UNKNOWN_DATE ? '付款日期不詳' : '付款 ' + mmdd(b.paidDate)) : '';
  return joinDot(b.callDate && '喊單 ' + mmdd(b.callDate), b.date && '下單 ' + mmdd(b.date), paid,
    b.arrival === '已到' && (b.arrivedDate ? '到貨 ' + mmdd(b.arrivedDate) : '到貨日期不詳'),
    b.arrival !== '已到' && b.expectedMonth && '預計 ' + b.expectedMonth + ' 到貨');
}
/** 品項名稱沒填：用「通路 · 成員」當名稱，例如「快閃 · 成員甲」 */
const autoItemName = (it) => [optionName(it.channelId), memberNames(it)].filter(Boolean).join(' · ');

/** 較少用的欄位：平常收起來；有填東西的照樣顯示，才不會把資料藏起來 */
const moreKey = () => (form && form.kind === 'sell' ? 'sl.moreSell' : 'sl.moreFields');
const showMore = () => lsGet(moreKey(), '') === '1';

/** 收成一行的摘要：賣家（買家）、付款這些不是重點的欄位，點「改」才展開 */
const whoRow = (label, text) => `<div class="sum-row" data-who role="button" tabindex="0"><div><small>${label}</small><span>${esc(text)}</span></div><span class="link-btn">${form.showWho ? '收起 ▴' : '改 ▾'}</span></div>`;
const payText = (o) => (o.accountId ? `${o.payMethod} ${nameOf('accounts', o.accountId)}` : o.payMethod);
/** 最上面那一欄：買了什麼／賣了什麼，字最大 */
const bigInput = (label, path, ph, extra) => `<div class="field col big"><label>${label}</label><input data-path="${path}" type="text" value="${esc(getPath(form.model, path) || '')}" placeholder="${esc(ph || '')}" ${extra || ''}></div>`;
/** 成員：平常只有一行，點開才列出按鈕，可以連續選好幾個。key：第幾個品項；賣單用 's' */
function memberField(key, text, chips) {
  const open = form.openMember === String(key);
  return `<button class="field pick-row" data-members="${key}" aria-expanded="${open}"><span>成員</span><span>${esc(text || '選擇')} ${open ? '▴' : '▾'}</span></button>${open ? `<div class="chips">${chips}</div>` : ''}`;
}

/** 一般的運費（已付、沒備註、不是一起寄）：外面用一排按鈕選，不用開費用卡片 */
const isPlainShip = (f) => f.kind === '運費' && !f.shipId && f.paid && !f.note;
const plainShipIndex = () => form.model.fees.findIndex(isPlainShip);
function shipFeeLine() {
  const i = plainShipIndex();
  const f = form.model.fees[i];
  if (!f && form.model.fees.some((x) => x.kind === '運費')) return '';   // 一起寄、未付的運費列在「其他費用」
  const other = !!f && (form.shipOther || C.num(f.amount) !== QUICK_SHIP_FEE);
  const chip = (k, l, on) => `<button class="chip ${on ? 'on' : ''}" data-shipfee="${k}">${l}</button>`;
  return `<div class="card"><div class="field"><label>運費</label><div class="chips end">${chip('none', '沒有', !f)}${chip('quick', QUICK_SHIP_FEE, !!f && !other)}${chip('other', '其他', other)}</div></div>
    ${other ? fInput('運費金額', `fees.${i}.amount`, 'number', '0') : ''}</div>`;
}

function buyFormHtml() {
  const m = form.model;
  const b = m.buy;
  const more = showMore();
  const stage = buyStage(b);
  const dateBtn = `<button class="link-btn" data-dates>${form.showDates ? '收起日期 ▴' : '改日期 ▾'}</button>`;
  const twd = C.isTwd(b.currency);
  return `
    ${form.inline ? '' : sheetTop(form.editing ? '編輯買單' : '記買單', '取消', '存起來')}
    <div class="${form.inline ? '' : 'sheet-body'}">
      <datalist id="item-names">${[...new Set(state.data.buyItems.map((x) => x.name).filter(Boolean))].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      ${m.items.map((it, i) => itemHtml(it, i)).join('')}
      <button class="btn ghost" data-add-item style="margin-bottom:10px">＋ 再加一樣（回歸、通路會自動帶入）</button>

      ${more || !twd || b.pending || (form.editing && stage === 'cancelled') ? `<div class="card">
        ${fSelect('幣別', 'buy.currency', Object.entries(C.CURRENCIES))}
        ${twd ? '' : fInput('實付台幣', 'buy.paidTwd', 'number', '還不知道就空著')}
        ${twd && !b.pending ? '' : fCheck('待確認', 'buy.pending')}
        ${form.editing ? `<div class="field"><label>這張單已取消</label><input type="checkbox" data-cancel-buy ${stage === 'cancelled' ? 'checked' : ''}></div>` : ''}
      </div>` : ''}

      ${shipFeeLine()}
      <div class="card">${whoRow('賣家、付款、進度', joinDot(nameOf('parties', b.partyId, b.partyName) || '還沒填賣家', payText(b), stage === 'cancelled' ? '已取消' : stageDates(b) || '還沒有日期'))}
        ${form.showWho ? `
        ${partyCombo('賣家', 'buy.partyId')}
          ${payCombo('付款', 'buy', b, PAY_BUY)}
          <div class="field col"><label>進度</label>
            <div class="seg stage">${stagesFor(b).map(([k, l]) => `<button data-stage="${k}" class="${stage === k ? 'on' : ''}">${l}</button>`).join('')}</div>
            <div class="stage-dates"><span>${stage === 'cancelled' ? '這張單已取消' : esc(stageDates(b) || '還沒有日期')}</span>${dateBtn}</div>
          </div>
          ${form.showDates ? `
            ${fInput('喊單日（選填）', 'buy.callDate', 'date')}
            ${stage !== 'called' ? fInput('下單日', 'buy.date', 'date') : ''}
            ${(stage === 'paid' || stage === 'arrived') && b.payMethod !== '貨付' ? `<div class="field"><label>付款日</label><span class="pq"><input type="date" data-path="buy.paidDate" value="${esc(/^\d{4}-/.test(b.paidDate) ? b.paidDate : '')}" style="width:auto;flex:1;text-align:right"><button class="chip ${b.paidDate === C.UNKNOWN_DATE ? 'on' : ''}" data-unknown-paid>日期不詳</button></span></div>` : ''}
            ${stage === 'arrived' ? fInput('到貨日', 'buy.arrivedDate', 'date') : fInput('預計到貨', 'buy.expectedMonth', 'month', '預購才填')}` : ''}` : ''}
      </div>
      ${more || m.fees.some((f) => !isPlainShip(f)) || m.fees.filter(isPlainShip).length > 1 ? `<div class="card"><h3>其他費用</h3>
        ${m.fees.map((f, i) => i === plainShipIndex() ? '' : f.shipId ? shipFeeLocked(f) : `<div class="subitem"><div class="head"><span>${esc(f.kind)}</span><button class="x" data-del-fee="${i}" aria-label="刪除">✕</button></div>
          ${fSelect('類別', `fees.${i}.kind`, FEE_KINDS.map((x) => [x, x]))}
          ${fInput('金額', `fees.${i}.amount`, 'number', f.kind === '整單二補' ? '還不知道就空著' : '')}
          ${fCheck('已付', `fees.${i}.paid`)}
          ${fInput('備註', `fees.${i}.note`, 'text', f.kind === '整單二補' ? '例如國際運費、尾款' : '')}</div>`).join('')}
        <button class="btn ghost small" data-add-fee style="margin-top:6px">＋ 新增費用</button>
      </div>` : ''}
      ${more || C.list(b.photoIds).length ? photoCard() : ''}
      ${more || b.note ? `<div class="card"><div class="field col"><label>備註</label><textarea data-path="buy.note" rows="2">${esc(b.note)}</textarea></div></div>` : ''}

      <button class="btn ghost more-btn" data-more>${more ? '收起較少用的欄位 ▴' : '更多欄位（二補、標記、幣別、照片、備註…）▾'}</button>
      <button class="btn" data-save>${saveLabel()}</button>
      ${form.editing ? `<button class="btn danger" data-delete>刪除這張買單</button>` : ''}
    </div>`;
}

/** 試算表把空白數字讀成 0；多付、二補是選填，0 就顯示成空白 */
const blankZero = (v) => (v === '' || v == null || v === 0 || v === '0' ? '' : v);
/** 小計：只有一個品項、又沒有多付二補時，跟存起來按鈕上的合計一樣，就不用再列一次 */
const needSub = (it) => form.model.items.length > 1 || C.num(it.qty) > 1 || !!C.num(it.extra) || !!C.num(it.second);
function itemHtml(it, i) {
  const gid = it.groupId;
  const ids = C.list(it.memberIds);
  const flags = C.list(it.flags);
  const many = form.model.items.length > 1;
  const more = showMore();
  return `<div class="card"><div class="subitem">${many ? `<div class="head"><b style="color:var(--text)">品項 ${i + 1}</b><button class="x" data-del-item="${i}" aria-label="刪除">✕</button></div>` : ''}
    ${bigInput('買了什麼', `items.${i}.name`, autoItemName(it) ? `不填就叫「${autoItemName(it)}」` : '例如 簽售卡 1.0、空專', 'list="item-names"')}
    ${releaseCombo(it, i)}
    ${gid ? memberField(i, it.isSet ? '一套' : memberNames(it),
    membersOf(gid).map((mm) => `<button class="chip ${ids.includes(mm.id) && !it.isSet ? 'on' : ''}" data-member="${i}:${mm.id}">${esc(mm.name)}</button>`).join('')
      + `<button class="chip ${it.isSet ? 'on' : ''}" data-set="${i}">一套</button><button class="chip" data-new-member="${i}" aria-label="新增成員">＋</button>`) : ''}
    ${fSelect('通路', `items.${i}.channelId`, optionList('channel'), '（不指定）', 'channel')}
    <div class="field"><label>單價 × 數量</label><span class="pq"><input data-path="items.${i}.price" type="number" inputmode="decimal" step="any" value="${esc(it.price)}" placeholder="0"><i>×</i><input data-path="items.${i}.qty" type="number" inputmode="decimal" step="any" value="${esc(it.qty)}"></span></div>
    <div class="field"><label>多付（每個）</label><input data-path="items.${i}.extra" type="number" inputmode="decimal" step="any" value="${esc(blankZero(it.extra))}" placeholder="0"></div>
    ${more || C.num(it.second) ? `<div class="field"><label>二補（每個）</label><input data-path="items.${i}.second" type="number" inputmode="decimal" step="any" value="${esc(blankZero(it.second))}" placeholder="0"></div>` : ''}
    ${more || flags.length ? `<div class="chips" style="margin-top:4px">${FLAGS.map((f) => `<button class="chip warn ${flags.includes(f) ? 'on' : ''}" data-flag="${i}:${f}">${f}</button>`).join('')}</div>` : ''}
    ${form.editing && (more || it.cancelled) ? fCheck('這行已取消', `items.${i}.cancelled`) : ''}
    <div class="field" data-subrow="${i}" ${needSub(it) ? '' : 'hidden'}><span>小計</span><span class="amt" data-sub="${i}">${subText(it)}</span></div>
  </div></div>`;
}

/* ---------- 賣單、花費表單 ---------- */
function newSell() {
  const only = state.data.groups.length === 1 ? state.data.groups[0].id : '';   // 只有一個團就不用選
  const ship = opts('ship').some((o) => o.name === '賣貨便') ? '賣貨便' : '';
  return { id: '', date: todayStr(), partyId: '', partyName: '', content: '', groupId: only, memberIds: '', amount: '', payMethod: '匯款', accountId: '', paidDate: '', shipMethod: ship, shipStatus: '未寄', note: '', photoIds: '', codAmount: '', shippedDate: '', pickedDate: '' };
}
/* 賣單的「進度」：還沒收 → 已收款 → 已寄出 → 已取貨。取貨付款沒有「已收款」，取貨那天才收到錢 */
const sellStagesFor = (s) => (s.payMethod === '取貨付款'
  ? [['open', '還沒寄'], ['shipped', '已寄出'], ['picked', '已取貨']]
  : [['open', '還沒收'], ['paid', '已收款'], ['shipped', '已寄出'], ['picked', '已取貨']]);
function sellStage(s) {
  if (s.shipStatus === '已取貨') return 'picked';
  if (s.shipStatus === '已寄') return 'shipped';
  return s.paidDate && s.payMethod !== '取貨付款' ? 'paid' : 'open';
}
function setSellStage(s, stage) {
  const today = todayStr();
  const cod = s.payMethod === '取貨付款';
  s.shipStatus = stage === 'picked' ? '已取貨' : stage === 'shipped' ? '已寄' : '未寄';
  if (stage === 'open' || stage === 'paid') s.shippedDate = '';
  if (stage === 'shipped') s.shippedDate = s.shippedDate || today;
  s.pickedDate = stage === 'picked' ? (s.pickedDate || today) : '';
  if (cod) s.paidDate = s.pickedDate;
  else s.paidDate = stage === 'open' ? '' : (s.paidDate || today);
}
const sellDates = (s) => joinDot(s.date && '賣出 ' + mmdd(s.date),
  s.payMethod !== '取貨付款' && (s.paidDate ? '收款 ' + mmdd(s.paidDate) : s.shipStatus !== '未寄' && '還沒收款'),
  s.shippedDate && '寄件 ' + mmdd(s.shippedDate), s.pickedDate && '取件 ' + mmdd(s.pickedDate));
const codSum = (s) => { const p = C.sellParts(s); return `<span>匯款應收 <b>${money(p.transfer)}</b></span><span>取貨時收 <b>${money(p.cod)}</b></span>`; };
/** 留在賣貨便收：只有匯款＋賣貨便才會出現（已經有填的照樣顯示） */
function codField(s) {
  if (s.payMethod !== '匯款' || !(s.shipMethod === '賣貨便' || C.num(s.codAmount))) return '';
  const n = C.num(s.codAmount);
  const other = form.codOther || (n > 0 && n !== QUICK_COD);
  const chip = (k, l, on) => `<button class="chip ${on ? 'on' : ''}" data-cod="${k}">${l}</button>`;
  return `<div class="field"><label>留在賣貨便收</label><div class="chips end">${chip('none', '不留', !other && !n)}${chip('quick', QUICK_COD, !other && n === QUICK_COD)}${chip('other', '其他', other)}</div></div>
    ${other ? fInput('留多少', 'codAmount', 'number', '0') : ''}
    ${other || n ? `<div class="cod-sum" data-codsum>${codSum(s)}</div>` : ''}`;
}
function sellFormHtml() {
  const m = form.model;
  const more = showMore();
  const stage = sellStage(m);
  const cod = m.payMethod === '取貨付款';
  const oneGroup = state.data.groups.length === 1 && m.groupId === state.data.groups[0].id;
  return `
    ${form.inline ? '' : sheetTop(form.editing ? '編輯賣單' : '記賣單', '取消', '存起來')}
    <div class="${form.inline ? '' : 'sheet-body'}">
      <div class="card">
        ${bigInput('賣了什麼', 'content', '例如 專卡 ×3')}
        ${more || !oneGroup ? fSelect('團', 'groupId', state.data.groups.map((g) => [g.id, g.name]), '（不指定）', 'group') : ''}
        ${m.groupId ? memberField('s', memberNames(m), membersOf(m.groupId).map((mm) => `<button class="chip ${C.list(m.memberIds).includes(mm.id) ? 'on' : ''}" data-smember="${mm.id}">${esc(mm.name)}</button>`).join('')) : ''}
        ${fInput('金額（全額）', 'amount', 'number')}
        ${codField(m)}
      </div>
      <div class="card">
        <div class="field col"><label>進度</label>
          <div class="seg stage">${sellStagesFor(m).map(([k, l]) => `<button data-stage="${k}" class="${stage === k ? 'on' : ''}">${l}</button>`).join('')}</div>
          <div class="stage-dates"><span>${esc(sellDates(m) || '還沒有日期')}</span><button class="link-btn" data-dates>${form.showDates ? '收起日期 ▴' : '改日期 ▾'}</button></div>
        </div>
        ${form.showDates ? `
          ${fInput('賣出日', 'date', 'date')}
          ${!cod && stage !== 'open' ? fInput('收款日', 'paidDate', 'date') : ''}
          ${stage === 'shipped' || stage === 'picked' ? fInput('寄件日', 'shippedDate', 'date') : ''}
          ${stage === 'picked' ? fInput('取件日', 'pickedDate', 'date') : ''}` : ''}
      </div>
      <div class="card">${whoRow('買家、收款、寄送', joinDot(nameOf('parties', m.partyId, m.partyName) || '還沒填買家', payText(m), m.shipMethod || '沒選寄送方式'))}
        ${form.showWho ? partyCombo('買家', 'partyId') + payCombo('收款', 'sell', m, PAY_SELL) + fSelect('寄送方式', 'shipMethod', nameList('ship', m.shipMethod), '（不指定）', 'ship') : ''}
      </div>
      ${more || C.list(m.photoIds).length ? photoCard() : ''}
      ${more || m.note ? `<div class="card"><div class="field col"><label>備註</label><textarea data-path="note" rows="2">${esc(m.note)}</textarea></div></div>` : ''}
      <button class="btn ghost more-btn" data-more>${more ? '收起較少用的欄位 ▴' : '更多欄位（照片、備註）▾'}</button>
      <button class="btn" data-save>存起來</button>
      ${form.editing ? `<button class="btn danger" data-delete>刪除這張賣單</button>` : ''}
    </div>`;
}

function newExpense() { return { id: '', date: todayStr(), category: '', content: '', amount: '', accountId: '', groupId: '', memberId: '', note: '', photoIds: '' }; }
function expenseFormHtml() {
  const m = form.model;
  return `
    ${form.inline ? '' : sheetTop(form.editing ? '編輯花費' : '記花費', '取消', '存起來')}
    <div class="${form.inline ? '' : 'sheet-body'}">
      <div class="card">
        ${fInput('日期', 'date', 'date')}
        <div class="field"><label>類別</label><select data-path="category" data-add="expcat">${optionTags(optionList('expcat').map(([, n]) => [n, n]), m.category, '（選擇）')}<option value="__new__">＋ 新增…</option></select></div>
        ${fInput('內容', 'content', 'text', '例如 演唱會門票')}
        ${fInput('金額', 'amount', 'number')}
        ${fSelect('付款帳戶', 'accountId', accountOptions(), '（不指定）', 'account')}
        ${fSelect('團', 'groupId', state.data.groups.map((g) => [g.id, g.name]), '（不指定）', 'group')}
        ${m.groupId ? fSelect('成員', 'memberId', membersOf(m.groupId).map((mm) => [mm.id, mm.name]), '（不指定）') : ''}
      </div>
      ${photoCard()}
      <div class="card"><div class="field col"><label>備註</label><textarea data-path="note" rows="2">${esc(m.note)}</textarea></div></div>
      <button class="btn" data-save>存起來</button>
      ${form.editing ? `<button class="btn danger" data-delete>刪除這筆花費</button>` : ''}
    </div>`;
}

/* ---------- ㄒㄈㄨ：姊姊自己亂花錢的紀錄（扭蛋、捏捏、玩偶…），跟追星無關 ---------- */
function newTrinket() { return { id: '', date: todayStr(), content: '', amount: '', payMethod: '現金', accountId: '', note: '', photoIds: '' }; }
/** 有連試算表、但後端還沒有 ㄒㄈㄨ 分頁：先不給存，不然存了進不去，下次同步就不見 */
const trinketBlocked = () => !!state.apiUrl && Number(String(state.sync.backend || 'v0').slice(1)) < TRINKET_BACKEND;
function trinketFormHtml() {
  const m = form.model;
  const blocked = trinketBlocked();
  return `
    ${form.inline ? '' : sheetTop(form.editing ? '編輯 ㄒㄈㄨ' : '記 ㄒㄈㄨ', '取消', blocked ? '' : '存起來')}
    <div class="${form.inline ? '' : 'sheet-body'}">
      ${blocked ? '<div class="card warn-card"><h3>後端還沒更新</h3><p class="hint">要先重新部署 Code.gs，試算表才會有「ㄒㄈㄨ」分頁。在那之前先不能記，不然存了會不見。</p></div>' : ''}
      <div class="card">
        ${fInput('日期', 'date', 'date')}
        ${fInput('內容', 'content', 'text', '例如 扭蛋、捏捏、玩偶')}
        ${fInput('金額', 'amount', 'number')}
        ${payCombo('付款', 'trinket', m, PAY_TRINKET)}
      </div>
      ${photoCard()}
      <div class="card"><div class="field col"><label>備註</label><textarea data-path="note" rows="2">${esc(m.note)}</textarea></div></div>
      ${blocked ? '' : '<button class="btn" data-save>存起來</button>'}
      ${form.editing && !blocked ? `<button class="btn danger" data-delete>刪除這筆 ㄒㄈㄨ</button>` : ''}
    </div>`;
}
const FORM_HTML = { buy: () => buyFormHtml(), sell: () => sellFormHtml(), expense: () => expenseFormHtml(), trinket: () => trinketFormHtml() };

function openForm(kind, existing) {
  if (kind === 'buy') {
    if (existing) {
      const { items, fees } = buyParts(existing.id);
      form = { kind, editing: true, model: { buy: Object.assign({}, existing), items: items.map((x) => Object.assign({}, x)), fees: fees.map((x) => Object.assign({}, x)) } };
    } else form = { kind, editing: false, model: newBuy() };
  } else {
    form = { kind, editing: !!existing, model: existing ? Object.assign({}, existing) : kind === 'sell' ? newSell() : kind === 'trinket' ? newTrinket() : newExpense() };
  }
  openSheet('form', () => FORM_HTML[form.kind]());
}

/** 新增選項時要問的名字；回傳 null 代表取消 */
function askName(label) {
  const v = prompt(label);
  return v && v.trim() ? v.trim() : null;
}

function addEntity(kind, ctx) {
  // 回傳新紀錄的 id，沒新增就回 null
  if (kind === 'group') { const n = askName('團的名字'); return n ? put('groups', { id: '', name: n }).id : null; }
  if (kind === 'release') { const n = askName('回歸（專輯或活動）的名字'); return n && ctx ? put('releases', { id: '', groupId: ctx, name: n }).id : null; }
  if (kind === 'channel') { const n = askName('通路的名字'); return n ? put('options', { id: '', kind: 'channel', name: n }).id : null; }
  if (kind === 'ship') { const n = askName('寄送方式'); if (!n) return null; put('options', { id: '', kind: 'ship', name: n }); return n; }
  if (kind === 'expcat') { const n = askName('花費類別'); if (!n) return null; put('options', { id: '', kind: 'expcat', name: n }); return n; }
  if (kind === 'account') { const n = askName('帳戶的名字（例如銀行名）'); return n ? put('accounts', { id: '', name: n }).id : null; }
  if (kind === 'party') {
    const n = askName('對象的暱稱'); if (!n) return null;
    const platform = prompt('在哪個平台認識的？（X、Threads、IG、蝦皮…，可空白）') || '';
    return put('parties', { id: '', name: n, platform: platform.trim() }).id;
  }
  return null;
}

function validateForm() {
  const m = form.model;
  if (form.kind === 'buy') {
    if (!m.items.some((i) => i.name || C.num(i.price))) return '至少要有一個品項';
    if (m.items.some((i) => (i.name || C.num(i.price)) && !i.groupId)) return '每個品項都要選團';
    if (m.items.some((i) => C.num(i.extra) < 0 || C.num(i.second) < 0)) return '多付、二補不能是負的';
  } else if (form.kind === 'trinket' && trinketBlocked()) {
    return '後端還沒更新，ㄒㄈㄨ 先不能記';
  } else if (!C.num(m.amount)) return '金額要填';
  else if (form.kind === 'sell' && m.payMethod === '匯款' && (C.num(m.codAmount) < 0 || C.num(m.codAmount) > C.num(m.amount))) return '留在賣貨便收的不能比金額多';
  return '';
}

function saveForm() {
  const err = validateForm();
  if (err) return toast(err);
  const m = form.model;
  if (form.kind === 'buy') {
    const buy = Object.assign({}, m.buy);
    buy.partyName = nameOf('parties', buy.partyId, buy.partyName);
    // 貨付：取貨那天才付錢，付款日跟著到貨日。到貨日空白（舊資料常這樣）就保持空白，
    // 付款日沿用原本的；原本也沒有就當作「日期不詳」——已經取貨就一定付過錢了
    if (buy.payMethod === '貨付') buy.paidDate = buy.arrival === '已到' ? (buy.arrivedDate || buy.paidDate || C.UNKNOWN_DATE) : '';
    const optNum = (v) => (v === '' || v == null ? '' : C.num(v));
    const items = m.items.filter((i) => i.name || C.num(i.price)).map((i) => Object.assign({}, i, {
      name: String(i.name || '').trim() || autoItemName(i) || nameOf('releases', i.releaseId),
      price: C.num(i.price), qty: C.num(i.qty) || 1, extra: optNum(i.extra), second: optNum(i.second) }));
    const fees = m.fees.filter((f) => !(isPlainShip(f) && !C.num(f.amount))).map((f) => Object.assign({}, f, { amount: C.num(f.amount), paidDate: f.paid ? (f.paidDate || '') : '' }));
    buy.paidTwd = C.isTwd(buy.currency) ? '' : (buy.paidTwd === '' ? '' : C.num(buy.paidTwd));
    putBuy(buy, items, fees);
    rebalanceShipsOf(buy.id);
  } else if (form.kind === 'sell') {
    const s = Object.assign({}, m, { amount: C.num(m.amount) });
    s.partyName = nameOf('parties', s.partyId, s.partyName);
    if (s.payMethod === '取貨付款') s.paidDate = s.shipStatus === '已取貨' ? (s.pickedDate || s.paidDate || todayStr()) : '';
    s.codAmount = C.sellParts(s).cod || '';
    put('sells', s);
  } else if (form.kind === 'trinket') {
    put('trinkets', Object.assign({}, m, { amount: C.num(m.amount), accountId: m.payMethod === '匯款' ? m.accountId : '' }));
  } else {
    put('expenses', Object.assign({}, m, { amount: C.num(m.amount) }));
  }
  settlePhotos(true);
  if (form.inline) { drafts[form.kind] = null; $('#view').scrollTop = 0; } else closeSheet('form');
  form = null;
  render();
  $('#view').scrollTop = 0;
  toast('存好了');
}

/* ==========================================================================
   詳細面板：快速改狀態
   ========================================================================== */
function detailBuy(id) {
  const b = idx().buys[id];
  if (!b) return '';
  const { items, fees } = buyParts(id);
  const cur = b.currency;
  return `
    ${sheetTop(items.length === 1 ? joinDot(buyLabel(b), !buyLabel(b).includes(memberNames(items[0])) && memberNames(items[0])) : buyLabel(b), '關閉')}
    <div class="sheet-body">
      <div class="card"><h3>品項</h3>${items.map((i) => `<div class="item" style="cursor:default"><div class="main"><div class="t">${esc(i.name || '（未命名）')}</div><div class="s">${C.list(i.flags).map((f) => `<span class="tag warn">${f}</span>`).join('')}${i.cancelled ? '<span class="tag">已取消</span>' : ''}${esc([nameOf('groups', i.groupId), nameOf('releases', i.releaseId), optionName(i.channelId), memberNames(i)].filter(Boolean).join(' · '))}</div>${unitLine(i, cur)}</div><div class="amt">${foreign(C.itemTotal(i), cur)}</div></div>`).join('')}
        <div class="field total"><span>合計</span><span class="amt">${C.isEstimated(b) ? '約 ' : ''}${money(buyTotal(b))}</span></div></div>
      ${fees.length ? `<div class="card"><h3>費用</h3>${fees.map((f) => `<div class="item" style="cursor:default"><div class="main"><div class="t">${esc(f.kind)} ${f.paid ? '' : '<span class="tag warn">未付</span>'}</div><div class="s">${esc(f.note || '')}</div></div><div class="amt">${f.amount ? money(f.amount) : '？'}</div>${f.paid ? '' : `<button class="btn small" data-fee-paid="${f.id}">已付</button>`}</div>`).join('')}</div>` : ''}
      <div class="card">
        <div class="field"><span>下單日</span><span>${b.date ? esc(b.date) : '還沒下單'}</span></div>
        ${b.callDate ? `<div class="field"><span>喊單日</span><span>${esc(b.callDate)}</span></div>` : ''}
        <div class="field"><span>付款</span><span>${esc(b.payMethod)}${b.accountId ? ' · ' + esc(nameOf('accounts', b.accountId)) : ''} · ${b.paidDate ? '已付 ' + mmdd(b.paidDate) : '未付'}</span></div>
        <div class="field"><span>到貨</span><span>${esc(b.arrival)}${b.arrivedDate ? ' ' + mmdd(b.arrivedDate) : ''}${b.expectedMonth && b.arrival === '未到' ? ' · 預計 ' + b.expectedMonth : ''}</span></div>
        ${C.isTwd(cur) ? '' : `<div class="field"><span>實付台幣</span><span>${C.num(b.paidTwd) ? money(b.paidTwd) : '還沒填，先用今天匯率估'}</span></div>`}
        <div class="field"><span>賣家</span><span>${esc(nameOf('parties', b.partyId, b.partyName) || '（未填）')}</span></div>
        ${b.note ? `<div class="field col"><span>備註</span><span>${esc(b.note)}</span></div>` : ''}
      </div>
      ${shipCard(b)}
      ${photoStrip(b)}
      <div class="btn-row">
        ${b.pending && !needTwd(b) ? '<button class="btn" data-quick="confirmed">確認無誤</button>' : ''}
        ${!b.date ? '<button class="btn" data-quick="ordered">標示已下單（今天）</button>' : ''}
        ${!b.paidDate && b.payMethod !== '貨付' ? '<button class="btn" data-quick="paid">標示已付款</button>' : ''}
        ${b.arrival === '未到' ? '<button class="btn" data-quick="arrived">標示已到貨</button>' : ''}
      </div>
      ${b.arrival === '未到' && isShipCandidate(b) && shipCandidates().length >= 2 ? '<div class="btn-row"><button class="btn ghost" data-quick="together">跟別張單一起到貨（平分運費）</button></div>' : ''}
      <div class="btn-row">
        <button class="btn ghost" data-quick="edit">編輯</button>
        <button class="btn ghost" data-quick="copy">複製成新單</button>
        ${b.arrival !== '已取消' ? '<button class="btn ghost" data-quick="cancel">標示已取消</button>' : ''}
      </div>
    </div>`;
}

/* ==========================================================================
   一起到貨：好幾張單一起寄到超商，超商運費平分到每張單上
   每張單還是各自一張（喊單日、下單日、付款日、賣家都不動），
   只是各多一筆「運費 · 一起寄」，同一批的費用帶著同一個 shipId，之後改運費才找得到彼此。
   ========================================================================== */
const clone = (x) => Object.assign({}, x);
/** 排序固定（下單日舊的在前），平分時「零頭放第一張」才每次都是同一張 */
const byOrderDate = (a, b) => String(a.date || a.callDate || '').localeCompare(String(b.date || b.callDate || '')) || String(a.id).localeCompare(String(b.id));
/** 可以一起到貨的單：還沒到、沒取消、已經下單的 */
const isShipCandidate = (b) => !isVoidBuy(b) && b.arrival === '未到' && !(b.callDate && !b.date);
const shipCandidates = () => state.data.buys.filter(isShipCandidate).sort(byOrderDate);
const shipFees = (shipId) => state.data.buyFees.filter((f) => f.shipId === shipId);
const shipTotal = (shipId) => shipFees(shipId).reduce((n, f) => n + C.num(f.amount), 0);
const shipBuys = (shipId) => [...new Set(shipFees(shipId).map((f) => f.buyId))].map((id) => idx().buys[id]).filter(Boolean).sort(byOrderDate);
const backendTooOld = () => !!state.sync.backend && Number(String(state.sync.backend).slice(1)) < BACKEND_NEEDED;

let shipForm = null;   // { date, amount, ids }
function openShip(ids) {
  shipForm = { date: todayStr(), amount: '', ids: ids || [] };
  openSheet('ship', shipSheet);
}
/** 勾起來的單與各自分到的運費 */
function shipPlan() {
  const picked = shipCandidates().filter((b) => shipForm.ids.includes(b.id));
  const total = C.num(shipForm.amount);
  const shares = C.splitEven(total, picked.length);
  return { picked, total, share: (id) => { const k = picked.findIndex((b) => b.id === id); return k >= 0 && total > 0 ? shares[k] : null; } };
}
const shipGoLabel = (plan) => (plan.picked.length >= 2 && plan.total > 0 ? `${plan.picked.length} 張標成已到貨 · 運費共 ${money(plan.total)}` : '標成已到貨');
function shipSheet() {
  const f = shipForm;
  const plan = shipPlan();
  return `
    ${sheetTop('一起到貨', '取消')}
    <div class="sheet-body">
      <p class="hint" style="margin:0 2px 10px">一起寄到超商的單，選起來一次標成已到貨，超商運費平分到每張單上（除不盡的零頭放第一張）。每張單的喊單日、下單日、付款日都不會變。</p>
      <div class="card">
        <div class="field"><label>到貨日</label><input type="date" data-ship="date" value="${esc(f.date)}"></div>
        <div class="field"><label>超商運費（共）</label><input type="number" inputmode="decimal" step="any" data-ship="amount" value="${esc(f.amount)}" placeholder="例如 38"></div>
      </div>
      <div class="card"><h3>選要一起到的單 <span class="badge" style="background:var(--muted)">${plan.picked.length}</span></h3>
        ${shipCandidates().map((b) => { const sh = plan.share(b.id); return `<div class="item pickrow ${f.ids.includes(b.id) ? 'on' : ''}" data-ship-pick="${b.id}"><span class="pick" aria-hidden="true">✓</span><div class="main"><div class="t wrap">${esc(buyLabel(b))}</div><div class="s">${esc(joinDot(b.partyName || '（未填賣家）', b.date && mmdd(b.date) + ' 下單', b.expectedMonth && `預計 ${b.expectedMonth}`))}</div></div><div class="amt" data-ship-share="${b.id}">${sh != null ? '分 ' + money(sh) : ''}</div></div>`; }).join('')}
      </div>
      <button class="btn" data-ship-go>${shipGoLabel(plan)}</button>
    </div>`;
}
/** 打運費時只更新每張分多少，不重畫（重畫會收鍵盤） */
function updateShipShares() {
  const plan = shipPlan();
  document.querySelectorAll('[data-ship-share]').forEach((el) => { const sh = plan.share(el.dataset.shipShare); el.textContent = sh != null ? '分 ' + money(sh) : ''; });
  const btn = document.querySelector('[data-ship-go]');
  if (btn) btn.textContent = shipGoLabel(plan);
}
function shipGo() {
  const plan = shipPlan();
  if (plan.picked.length < 2) return toast('至少選兩張單');
  if (!(plan.total > 0)) return toast('超商運費要填');
  if (!shipForm.date) return toast('到貨日要填');
  const date = shipForm.date;
  const shipId = uid();
  plan.picked.forEach((b) => {
    const { items, fees } = buyParts(b.id);
    // 貨付的單：取貨那天才付錢，所以付款日跟著到貨日
    const buy = Object.assign({}, b, { arrival: '已到', arrivedDate: date, paidDate: b.payMethod === '貨付' ? date : b.paidDate });
    putBuy(buy, items.map(clone), fees.map(clone).concat({ id: '', kind: '運費', amount: plan.share(b.id), paid: true, paidDate: date, note: '一起寄', shipId }));
  });
  closeSheet('ship');
  shipForm = null;
  render();
  toast(`${plan.picked.length} 張單標成已到貨，運費分好了`);
}
const isVoidBuy = (b) => C.isVoid(b, buyParts(b.id).items);
/**
 * 照總額重新平分給同一批「還算數」的單：運費總額改了、其中一張被刪掉、被取消（或取消後又恢復）都走這裡。
 * 取消的單分到 0，錢不會跟著消失；全部都取消了就不動。金額沒變的單不重存，免得白白送一次試算表。
 */
function resplitShip(shipId, total) {
  const buys = shipBuys(shipId);
  const live = buys.filter((b) => !isVoidBuy(b));
  if (!live.length) return;
  const shares = C.splitEven(total, live.length);
  buys.forEach((b) => {
    const k = live.indexOf(b);
    const amount = k >= 0 ? shares[k] : 0;
    const { items, fees } = buyParts(b.id);
    if (fees.every((f) => f.shipId !== shipId || C.num(f.amount) === amount)) return;
    putBuy(Object.assign({}, b), items.map(clone), fees.map((f) => Object.assign({}, f, f.shipId === shipId ? { amount } : {})));
  });
}
/** 這張單存過之後（可能剛取消或恢復），同一批一起寄的運費重新平分 */
function rebalanceShipsOf(buyId) {
  [...new Set(buyParts(buyId).fees.filter((f) => f.shipId).map((f) => f.shipId))].forEach((sid) => resplitShip(sid, shipTotal(sid)));
}
function undoShip(shipId) {
  shipBuys(shipId).forEach((b) => {
    const { items, fees } = buyParts(b.id);
    putBuy(Object.assign({}, b), items.map(clone), fees.filter((f) => f.shipId !== shipId).map(clone));
  });
}
/** 詳細頁：這張單跟哪幾張一起寄、各分多少 */
function shipCard(b) {
  const fee = buyParts(b.id).fees.find((f) => f.shipId);
  if (!fee) return '';
  const all = shipFees(fee.shipId);
  const mates = shipBuys(fee.shipId).filter((o) => o.id !== b.id);
  const live = shipBuys(fee.shipId).filter((o) => !isVoidBuy(o)).length;
  const shareOf = (o) => all.filter((f) => f.buyId === o.id).reduce((n, f) => n + C.num(f.amount), 0);
  return `<div class="card"><h3>一起寄</h3>
    <p class="hint" style="margin-bottom:4px">${/^\d{4}-/.test(fee.paidDate) ? mmdd(fee.paidDate) + ' 到貨，' : ''}超商運費共 ${money(shipTotal(fee.shipId))}，${live} 張單平分，${isVoidBuy(b) ? '這張取消了，不分運費' : '這張分 ' + money(fee.amount)}。取貨時付現金，不算進銀行帳戶。</p>
    ${mates.map((o) => todoRow('buy', o.id, buyLabel(o), isVoidBuy(o) ? '已取消，不分運費' : '', money(shareOf(o)))).join('')}
    <div class="btn-row" style="margin:8px 0 0"><button class="btn ghost" data-ship-edit="${fee.shipId}">改運費</button><button class="btn ghost" data-ship-undo="${fee.shipId}">取消一起寄</button></div>
  </div>`;
}
/** 編輯表單裡的一起寄運費：不能直接改（改了其他張就對不上），請她到詳細頁改 */
const shipFeeLocked = (f) => `<div class="subitem"><div class="head"><span>${esc(f.kind)} · 一起寄</span></div><div class="field"><span>這張分到</span><span class="amt">${money(f.amount)}</span></div><p class="hint">跟別張單一起寄的運費。要改金額，到這張單的詳細頁按「改運費」。</p></div>`;
/** 詳細頁品項下面的算式：有多付或二補才出現 */
function unitLine(i, cur) {
  if (!C.num(i.extra) && !C.num(i.second)) return '';
  const parts = [`單價 ${foreign(i.price, cur)}`, C.num(i.extra) && `多付 ${foreign(i.extra, cur)}`, C.num(i.second) && `二補 ${foreign(i.second, cur)}`].filter(Boolean);
  return `<div class="s wrap-s">${esc(parts.join(' ＋ '))}，× ${esc(C.num(i.qty))}</div>`;
}

function detailSell(id) {
  const s = idx().sells[id];
  if (!s) return '';
  return `
    ${sheetTop(s.content || '賣單', '關閉')}
    <div class="sheet-body">
      <div class="card">
        <div class="field"><span>賣了什麼</span><span>${esc(joinDot(s.content || '（未填內容）', memberNames(s)))}</span></div>
        <div class="field"><span>金額</span><span class="amt in">${money(s.amount)}</span></div>
        <div class="field"><span>收款</span><span>${esc(s.payMethod)}${s.accountId ? ' · ' + esc(nameOf('accounts', s.accountId)) : ''} · ${C.sellParts(s).cod ? money(C.sellParts(s).transfer) + ' ' : ''}${s.paidDate ? '已收 ' + mmdd(s.paidDate) : '未收'}</span></div>
        ${C.sellParts(s).cod ? `<div class="field"><span>留在賣貨便收</span><span>${money(C.sellParts(s).cod)} · ${s.shipStatus === '已取貨' ? '已收' + (s.pickedDate ? ' ' + mmdd(s.pickedDate) : '') : '取貨時收'}</span></div>` : ''}
        <div class="field"><span>寄送</span><span>${esc(joinDot(s.shipMethod, s.shipStatus, s.shippedDate && '寄件 ' + mmdd(s.shippedDate), s.pickedDate && '取件 ' + mmdd(s.pickedDate)))}</span></div>
        <div class="field"><span>賣出日</span><span>${esc(s.date)}</span></div>
        <div class="field"><span>買家</span><span>${esc(nameOf('parties', s.partyId, s.partyName) || '（未填）')}</span></div>
        ${s.note ? `<div class="field col"><span>備註</span><span>${esc(s.note)}</span></div>` : ''}
      </div>
      ${photoStrip(s)}
      <div class="btn-row">
        ${!s.paidDate && s.payMethod === '匯款' ? '<button class="btn" data-quick="paid">標示已收款</button>' : ''}
        ${s.shipStatus === '未寄' ? '<button class="btn" data-quick="shipped">標示已寄出</button>' : ''}
        ${s.shipStatus === '已寄' ? '<button class="btn" data-quick="picked">標示已取貨</button>' : ''}
      </div>
      <div class="btn-row"><button class="btn ghost" data-quick="edit">編輯</button><button class="btn ghost" data-quick="copy">複製成新單</button></div>
    </div>`;
}

/* ---------- 依團看：回歸、成員、收集表 ---------- */
function groupSheet(groupId) {
  const period = state.period === 'month' ? state.month : null;
  const d = C.groupDetail(state.data, groupId, period);
  const rels = Object.keys(d.byRelease).sort((a, b) => d.byRelease[b] - d.byRelease[a]);
  const mems = Object.keys(d.byMember).sort((a, b) => d.byMember[b] - d.byMember[a]);
  return `
    ${sheetTop(groupId ? nameOf('groups', groupId) : '（沒指定團）', '關閉')}
    <div class="sheet-body">
      <div class="card"><h3>各回歸支出（${period ? period : '累積'}）</h3>
        ${rels.length ? rels.map((r) => `<div class="item" ${r ? `data-act="collection" data-id="${r}"` : 'style="cursor:default"'}><div class="main"><div class="t">${esc(r ? nameOf('releases', r) : '（沒指定回歸）')}</div>${r ? '<div class="s">點開看收集表</div>' : ''}</div><div class="amt">${money(d.byRelease[r])}</div></div>`).join('') : '<p class="hint">還沒有支出</p>'}
      </div>
      <div class="card"><h3>各成員支出</h3>
        ${mems.length ? mems.map((m) => `<div class="item" style="cursor:default"><div class="main"><div class="t">${esc(m ? nameOf('members', m) : '（整套或未指定成員）')}</div></div><div class="amt">${money(d.byMember[m])}</div></div>`).join('') : '<p class="hint">還沒有支出</p>'}
      </div>
    </div>`;
}

function collectionSheet(releaseId) {
  const rel = idx().releases[releaseId];
  const { members, rows } = C.collection(state.data, releaseId);
  const channelIds = Object.keys(rows);
  const cols = members.concat(channelIds.some((c) => rows[c]['']) ? [{ id: '', name: '（無成員）' }] : []);
  const fmt = (n) => (Math.round(n * 10) / 10).toString();
  const cell = (c) => {
    if (!c || (!c.have && !c.pending)) return '<td class="none">–</td>';
    const bits = [];
    if (c.pending) bits.push(`待到 ${fmt(c.pending)}`);
    if (c.multi) bits.push(`多帶 ${fmt(c.multi)}`);
    if (c.dup) bits.push(`重複 ${fmt(c.dup)}`);
    return `<td class="has">${c.have ? fmt(c.have) : '–'}${bits.length ? `<small>${bits.join(' · ')}</small>` : ''}</td>`;
  };
  return `
    ${sheetTop(rel ? rel.name : '收集表', '關閉')}
    <div class="sheet-body">
      <div class="card">
        ${channelIds.length ? `<div class="matrix-wrap"><table class="matrix"><thead><tr><th>通路</th>${cols.map((m) => `<th>${esc(m.name)}</th>`).join('')}</tr></thead>
        <tbody>${channelIds.map((ch) => `<tr><td>${esc(ch ? optionName(ch) : '（沒填通路）')}</td>${cols.map((m) => cell(rows[ch][m.id])).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="hint">這個回歸還沒有買單品項。</p>'}
      </div>
      <p class="hint">數字是已到貨的張數；「待到」是還沒到的。「一套」算每位成員各一張。選了好幾位成員的品項，數量平分給他們。空格（–）就是還沒收到的。</p>
    </div>`;
}

/* ==========================================================================
   設定
   ========================================================================== */
function settingsSheet() {
  const themes = [['light', '淺色', '#faf7f5', '#333'], ['dark', '深色', '#16141b', '#eee'], ['auto', '自動', 'linear-gradient(90deg,#faf7f5 50%,#16141b 50%)', '#888'], ['glow', '粉紫', 'linear-gradient(135deg,#ff8fd0,#7c8cff)', '#fff'], ['custom', '自訂', bgData ? `url(${bgData.url}) center/cover` : '#3a2457', '#fff']];
  const custom = state.theme === 'custom';
  const photo = state.theme === 'glow' || custom;
  const isOpen = (k) => !state.collapsed[k];
  const collHead = (k, label, count) => `<button class="coll" data-collapse="${k}"><span>${label} <small>${count}</small></span><span class="arrow">${isOpen(k) ? '▾' : '▸'}</span></button>`;
  const group = (g) => `<div class="item" data-act="edit-group" data-id="${g.id}"><div class="main"><div class="t">${esc(g.name)}</div><div class="s">${membersOf(g.id).length} 位成員 · ${releasesOf(g.id).length} 個回歸</div></div><span class="hint">›</span></div>`;
  const simple = (kind, list, label) => `<div class="card">${collHead(kind, label, list.length)}${!isOpen(kind) ? '' : list.map((o) => `<div class="item" data-act="edit-simple" data-kind="${kind}" data-id="${o.id}"><div class="main"><div class="t">${esc(o.name)}${o.platform ? ' · ' + esc(o.platform) : ''}</div></div><span class="hint">›</span></div>`).join('') + `<button class="btn ghost small" data-add-simple="${kind}" style="margin-top:6px">＋ 新增</button>`}</div>`;
  return `
    ${sheetTop('設定', '關閉')}
    <div class="sheet-body">
      <div class="card"><h3>連線（Google 試算表）</h3>
        <div class="field col"><label>後端網址</label><input id="set-url" type="url" value="${esc(state.apiUrl)}" placeholder="https://script.google.com/macros/s/…/exec"></div>
        <div class="field col"><label>通關密語</label><input id="set-secret" type="password" value="${esc(state.secret)}" autocomplete="off"></div>
        <button class="btn" data-save-conn style="margin-top:8px">儲存並測試</button>
        <p class="hint" style="margin-top:8px">${state.apiUrl ? (state.sync.error ? '⚠ ' + esc(state.sync.error) : '') : '還沒連線，資料只存在這支手機。'}</p>
      </div>

      <div class="card"><h3>外觀</h3>
        <div class="swatches">${themes.map(([k, l, bg, fg]) => `<button class="sw ${state.theme === k ? 'on' : ''}" data-theme-pick="${k}" style="background:${bg}"><span>${l}</span></button>`).join('')}</div>
        ${photo ? `
          ${custom ? `<input type="file" id="bg-file" accept="image/*" hidden><button class="btn ghost" data-pick-bg style="margin:6px 0 10px">${bgData ? '換一張照片' : '從相簿挑一張照片'}</button>` : ''}
          <div class="slider"><div class="lab"><span>背景壓暗</span><span>${Math.round(Math.max(sliderVal('dim', .3), .2) * 100)}%</span></div><input type="range" min="20" max="80" value="${Math.round(Math.max(sliderVal('dim', .3), .2) * 100)}" data-slider="dim"></div>
          <div class="slider"><div class="lab"><span>背景模糊</span><span>${sliderVal('blur', 2)}px</span></div><input type="range" min="0" max="20" value="${sliderVal('blur', 2)}" data-slider="blur"></div>
          ${custom ? `<div class="slider"><div class="lab"><span>照片位置</span><span>${sliderVal('pos', 50)}%</span></div><input type="range" min="0" max="100" value="${sliderVal('pos', 50)}" data-slider="pos"></div>` : ''}
          <p class="hint">卡片是深色玻璃配白字。照片太亮、字不夠清楚，就把「壓暗」拉高。照片只存在這支手機，換手機要重新上傳。</p>
          ${custom && bgData ? '<button class="btn danger" data-remove-bg>移除自訂背景</button>' : ''}` : ''}
      </div>

      <div class="card">${collHead('groups', '團與成員', state.data.groups.length)}${!isOpen('groups') ? '' : (state.data.groups.map(group).join('') || '<p class="hint">還沒有團</p>') + '<button class="btn ghost small" data-add-group style="margin-top:6px">＋ 新增團</button>'}</div>
      ${simple('accounts', state.data.accounts, '帳戶')}
      ${simple('parties', state.data.parties, '對象（賣家與買家）')}
      ${simple('channel', opts('channel'), '通路')}
      ${simple('ship', opts('ship'), '寄送方式')}
      ${simple('expcat', opts('expcat'), '花費類別')}

      <div class="card"><h3>照片與資料</h3>
        <p class="hint" style="margin-bottom:8px">單上的照片只存在這支手機，共 ${photoStats.count} 張、約 ${fmtSize(photoStats.bytes)}。${photoStats.missing ? `<b style="color:var(--warn)">還有 ${photoStats.missing} 張在別支手機</b>，` : ''}清除瀏覽器資料或換手機，照片就會不見，所以換手機前先匯出。</p>
        <div class="btn-row"><button class="btn" data-export>匯出照片和資料</button><button class="btn ghost" data-import>匯入</button></div>
        <p class="hint">匯出的 zip 會放在手機的「檔案」，裡面有所有照片和全部紀錄。匯入是合併：這支手機已經有的不會被蓋掉，只補上沒有的。</p>
        <button class="btn danger" data-clear-photos>清除這支手機上的照片</button>
      </div>

      <div class="card"><h3>關於</h3><p class="hint">外幣單還沒填實付台幣時的估算匯率：1 台幣 ≈ ${rateText()}${rateInfo.asOf ? `（${esc(rateInfo.asOf)} 的匯率）` : '（預設值，連上網路後會自動更新）'}</p><p class="hint">STAR TO RECORD ${FRONT_VERSION} · 後端 ${esc(state.sync.backend || '—')}</p>${backendTooOld() ? '<p class="hint" style="color:var(--warn);margin-top:6px">後端版本太舊，請重新部署 Code.gs，不然有些欄位（照片、喊單日、多付、二補、一起寄）存不進試算表。</p>' : ''}</div>
    </div>`;
}

function editGroupSheet(gid) {
  const g = idx().groups[gid];
  if (!g) return '';
  return `
    ${sheetTop(g.name, '關閉')}
    <div class="sheet-body">
      <div class="card"><h3>成員</h3>${membersOf(gid).map((m) => `<div class="item" data-act="edit-simple" data-kind="members" data-id="${m.id}"><div class="main"><div class="t">${esc(m.name)}</div></div><span class="hint">›</span></div>`).join('')}<button class="btn ghost small" data-add-member-g="${gid}" style="margin-top:6px">＋ 新增成員</button></div>
      <div class="card"><h3>回歸</h3>${releasesOf(gid).map((r) => `<div class="item" data-act="edit-simple" data-kind="releases" data-id="${r.id}"><div class="main"><div class="t">${esc(r.name)}</div></div><span class="hint">›</span></div>`).join('')}<button class="btn ghost small" data-add-release-g="${gid}" style="margin-top:6px">＋ 新增回歸</button></div>
      <button class="btn ghost" data-rename-group="${gid}">改團名</button>
      <button class="btn danger" data-del-group="${gid}">刪除這個團</button>
      <p class="hint">刪除只會移除團本身，已經記過的買單品項不會消失，但會變成「沒指定團」。</p>
    </div>`;
}

const editingSimple = {};
function editSimple(kind, id) {
  const rec = state.data[kind === 'channel' || kind === 'ship' || kind === 'expcat' ? 'options' : kind].find((r) => r.id === id);
  if (!rec) return;
  const entity = rec.kind ? 'options' : kind;
  const name = prompt('名稱（留空並按確定＝刪除）', rec.name);
  if (name === null) return;
  if (!name.trim()) {
    if (confirm(`刪除「${rec.name}」？已經記過的紀錄不會消失。`)) del(entity, id);
  } else {
    put(entity, Object.assign({}, rec, { name: name.trim() }));
    if (kind === 'parties') {
      const platform = prompt('平台（可空白）', rec.platform || '');
      if (platform !== null) put('parties', Object.assign({}, rec, { name: name.trim(), platform: platform.trim() }));
    }
  }
  render();
}

/* ==========================================================================
   事件
   ========================================================================== */
document.addEventListener('click', async (ev) => {
  const t = ev.target.closest('button, [data-act], [data-tab], [data-ship-pick], [data-todo-fold], [data-who]');
  if (!t) return;
  const d = t.dataset;

  /* ----- 分頁、頂部 ----- */
  if (d.tab) { state.tab = d.tab; return render(); }
  if (t.id === 'btn-eye') { state.mask = !state.mask; lsSet('sl.mask', state.mask ? '1' : ''); return render(); }
  if (t.id === 'btn-gear' || d.act === 'settings') { refreshPhotoStats(); return openSheet('settings', settingsSheet); }
  if (d.addkind) { state.addKind = d.addkind; form = null; return render(); }
  if (d.period) { state.period = d.period; return render(); }
  if (d.month) {
    const [y, m] = state.month.split('-').map(Number);
    const nd = new Date(y, m - 1 + Number(d.month), 1);
    state.month = `${nd.getFullYear()}-${pad(nd.getMonth() + 1)}`;
    return render();
  }

  /* ----- 明細篩選 ----- */
  if (d.kind && t.classList.contains('chip') && !d.id) {
    const k = state.filter.kinds;
    state.filter.kinds = k.includes(d.kind) ? k.filter((x) => x !== d.kind) : k.concat(d.kind);
    return render();
  }
  if (d.filterToggle) { state.filter.allTime = !state.filter.allTime; return render(); }

  /* ----- 列表上的點擊 ----- */
  if (t.hasAttribute('data-ship-open')) return openShip([]);
  if (d.todoFold) { const f = todoFolded(); if (f[d.todoFold]) delete f[d.todoFold]; else f[d.todoFold] = true; lsSet('sl.todoFolded', JSON.stringify(f)); return render(); }
  if (d.act === 'buy') { detailId = d.id; return openSheet('detail', () => detailBuy(d.id)); }
  if (d.act === 'sell') { detailId = d.id; return openSheet('detail', () => detailSell(d.id)); }
  if (d.act === 'expense') return openForm('expense', state.data.expenses.find((e) => e.id === d.id));
  if (d.act === 'trinket') return openForm('trinket', state.data.trinkets.find((x) => x.id === d.id));
  if (d.act === 'group') return openSheet('group', () => groupSheet(d.id));
  if (d.act === 'collection') return openSheet('collection', () => collectionSheet(d.id));
  if (d.act === 'edit-group') return openSheet('group-edit', () => editGroupSheet(d.id));
  if (d.act === 'edit-simple') return editSimple(d.kind, d.id);

  /* ----- 照片：看大圖（任何地方的縮圖都一樣） ----- */
  if (d.pv != null) {
    viewer.ids = d.pv.split(','); viewer.i = Number(d.pvi) || 0;
    return openSheet('pv', viewerHtml);
  }
  if (d.pvStep) {
    viewer.i = (viewer.i + Number(d.pvStep) + viewer.ids.length) % viewer.ids.length;
    return refreshSheets();
  }
  if (t.hasAttribute('data-add-photo')) return $('#photo-file').click();
  if (d.delPhoto) return removePhoto(d.delPhoto);

  /* ----- 面板內 ----- */
  const sheetEl = t.closest('.sheet');
  const sheetId = sheetEl ? sheetEl.dataset.sheet : '';
  if (t.hasAttribute('data-close')) {
    if (sheetId === 'form') { settlePhotos(false); form = null; }
    if (sheetId === 'pv' && fullUrl) { URL.revokeObjectURL(fullUrl); fullUrl = null; }
    closeSheet(sheetId); return render();
  }
  if (t.hasAttribute('data-save') && sheetId === 'form') return saveForm();
  if (t.hasAttribute('data-delete') && sheetId === 'form') {
    if (!confirm('確定刪除？（這張單的照片也會一起刪掉）')) return;
    form.removed = []; form.added = [];
    if (form.kind === 'buy') {
      // 一起寄的單被刪掉：運費總額不變，改由同一批剩下的單平分
      const id = form.model.buy.id;
      const groups = [...new Set(buyParts(id).fees.filter((f) => f.shipId).map((f) => f.shipId))].map((sid) => [sid, shipTotal(sid)]);
      delBuy(id);
      groups.forEach(([sid, total]) => resplitShip(sid, total));
    } else del({ sell: 'sells', expense: 'expenses', trinket: 'trinkets' }[form.kind], form.model.id);
    form = null; closeSheet('form'); closeSheet('detail'); render(); return toast('已刪除');
  }

  if (!sheetEl && form && form.inline && t.closest('#view')) {
    if (t.hasAttribute('data-save')) return saveForm();
    return formClick(t, d);
  }
  if (sheetId === 'form') return formClick(t, d);
  if (sheetId === 'detail') return detailClick(t, d);
  if (sheetId === 'ship') return shipClick(t, d);
  if (sheetId === 'settings' || sheetId === 'group-edit') return settingsClick(t, d);
});

let detailId = null;

function formClick(t, d) {
  const m = form.model;
  if (d.stage) { if (form.kind === 'sell') setSellStage(m, d.stage); else setStage(m.buy, d.stage); return refreshForm(); }
  if (t.hasAttribute('data-who')) { form.showWho = !form.showWho; return refreshForm(); }
  if (d.members != null) { form.openMember = form.openMember === d.members ? '' : d.members; return refreshForm(); }
  if (d.cod) {
    form.codOther = d.cod === 'other';
    m.codAmount = d.cod === 'quick' ? QUICK_COD : '';
    return refreshForm();
  }
  if (d.shipfee) {
    const i = plainShipIndex();
    form.shipOther = d.shipfee === 'other';
    if (d.shipfee === 'none') { if (i >= 0) m.fees.splice(i, 1); return refreshForm(); }
    const amount = d.shipfee === 'quick' ? QUICK_SHIP_FEE : '';
    if (i >= 0) m.fees[i].amount = amount; else m.fees.unshift({ id: '', kind: '運費', amount, paid: true, paidDate: '', note: '' });
    return refreshForm();
  }
  if (t.hasAttribute('data-dates')) { form.showDates = !form.showDates; return refreshForm(); }
  if (t.hasAttribute('data-unknown-paid')) { const b = form.model.buy; b.paidDate = b.paidDate === C.UNKNOWN_DATE ? '' : C.UNKNOWN_DATE; return refreshForm(); }
  if (t.hasAttribute('data-more')) { lsSet(moreKey(), showMore() ? '' : '1'); return refreshForm(); }
  if (t.hasAttribute('data-add-item')) { m.items.push(emptyItem(m.items[m.items.length - 1])); return refreshForm(); }
  if (d.delItem != null) { form.openMember = ''; m.items.splice(Number(d.delItem), 1); if (!m.items.length) m.items.push(emptyItem(null)); return refreshForm(); }
  if (t.hasAttribute('data-add-fee')) { m.fees.push({ id: '', kind: '包手', amount: '', paid: true, paidDate: '', note: '' }); return refreshForm(); }
  if (d.delFee != null) { m.fees.splice(Number(d.delFee), 1); return refreshForm(); }

  if (d.member) {
    const [i, mid] = d.member.split(':');
    const it = m.items[Number(i)];
    let ids = C.list(it.memberIds);
    ids = ids.includes(mid) ? ids.filter((x) => x !== mid) : ids.concat(mid);
    it.memberIds = ids.join(',');
    it.isSet = false;
    // 多選時數量預設跟人數一樣（各一張），除非已經手動改過
    if (ids.length > 1 && (C.num(it.qty) <= 1 || C.num(it.qty) === ids.length - 1)) it.qty = ids.length;
    else if (ids.length <= 1 && C.num(it.qty) === ids.length + 1) it.qty = 1;
    return refreshForm();
  }
  if (d.set != null) { const it = m.items[Number(d.set)]; it.isSet = !it.isSet; if (it.isSet) { it.memberIds = ''; it.qty = 1; } return refreshForm(); }
  if (d.newMember != null) {
    const it = m.items[Number(d.newMember)];
    const n = askName('成員的名字');
    if (!n) return;
    const rec = put('members', { id: '', groupId: it.groupId, name: n });
    it.memberIds = C.list(it.memberIds).concat(rec.id).join(',');
    it.isSet = false;
    return refreshForm();
  }
  if (d.flag) {
    const [i, f] = d.flag.split(':');
    const it = m.items[Number(i)];
    const fl = C.list(it.flags);
    it.flags = (fl.includes(f) ? fl.filter((x) => x !== f) : fl.concat(f)).join(',');
    return refreshForm();
  }
  if (d.smember) {
    const ids = C.list(m.memberIds);
    m.memberIds = (ids.includes(d.smember) ? ids.filter((x) => x !== d.smember) : ids.concat(d.smember)).join(',');
    return refreshForm();
  }
}

function detailClick(t, d) {
  const id = detailId;
  const sheet = sheets.find((s) => s.id === 'detail');
  const isBuy = !!idx().buys[id];
  if (d.feePaid) {
    const fee = state.data.buyFees.find((f) => f.id === d.feePaid);
    patchFee(fee, { paid: true, paidDate: todayStr() });
    return render();
  }
  if (d.shipEdit) {
    const n = shipBuys(d.shipEdit).filter((b) => !isVoidBuy(b)).length;
    const v = prompt(`超商運費共多少？（${n} 張單平分）`, shipTotal(d.shipEdit));
    if (v === null) return;
    const total = Number(v);
    if (!(total > 0)) return toast('運費要大於 0；不想分攤就按「取消一起寄」');
    resplitShip(d.shipEdit, total);
    return render();
  }
  if (d.shipUndo) {
    if (!confirm('取消一起寄？這幾張單上「一起寄」的運費會刪掉，到貨狀態不變。')) return;
    undoShip(d.shipUndo);
    return render();
  }
  if (!d.quick) return;
  if (d.quick === 'together') return openShip([id]);
  if (isBuy) {
    const b = idx().buys[id];
    if (d.quick === 'confirmed') patchBuy(id, { pending: false });
    if (d.quick === 'ordered') patchBuy(id, { date: todayStr() });
    if (d.quick === 'paid') patchBuy(id, { paidDate: todayStr() });
    if (d.quick === 'arrived') patchBuy(id, { arrival: '已到', arrivedDate: todayStr(), paidDate: b.payMethod === '貨付' ? todayStr() : b.paidDate });
    if (d.quick === 'cancel') { if (!confirm('這張單標成已取消？取消後不會計入花費。')) return; patchBuy(id, { arrival: '已取消' }); rebalanceShipsOf(id); }
    if (d.quick === 'edit') { closeSheet('detail'); return openForm('buy', idx().buys[id]); }
    if (d.quick === 'copy') {
      closeSheet('detail');
      const { items, fees } = buyParts(id);
      form = { kind: 'buy', editing: false, model: { buy: Object.assign({}, b, { id: '', date: todayStr(), paidDate: '', arrival: '未到', arrivedDate: '', createdAt: '', photoIds: '' }), items: items.map((i) => Object.assign({}, i, { id: '' })), fees: fees.filter((f) => !f.shipId).map((f) => Object.assign({}, f, { id: '', paid: f.kind === '整單二補' ? false : f.paid, paidDate: '' })) } };
      return openSheet('form', buyFormHtml);
    }
  } else {
    const s = idx().sells[id];
    if (d.quick === 'paid') put('sells', Object.assign({}, s, { paidDate: todayStr() }));
    if (d.quick === 'shipped') put('sells', Object.assign({}, s, { shipStatus: '已寄', shippedDate: s.shippedDate || todayStr() }));
    if (d.quick === 'picked') put('sells', Object.assign({}, s, { shipStatus: '已取貨', pickedDate: s.pickedDate || todayStr(), paidDate: s.paidDate || (s.payMethod === '取貨付款' ? todayStr() : s.paidDate) }));
    if (d.quick === 'edit') { closeSheet('detail'); return openForm('sell', s); }
    if (d.quick === 'copy') {
      closeSheet('detail');
      form = { kind: 'sell', editing: false, model: Object.assign({}, s, { id: '', date: todayStr(), paidDate: '', shipStatus: '未寄', shippedDate: '', pickedDate: '', createdAt: '', photoIds: '' }) };
      return openSheet('form', sellFormHtml);
    }
  }
  if (sheet) sheet.render = () => (isBuy ? detailBuy(id) : detailSell(id));
  render();
}

function shipClick(t, d) {
  if (d.shipPick) {
    const ids = shipForm.ids;
    shipForm.ids = ids.includes(d.shipPick) ? ids.filter((x) => x !== d.shipPick) : ids.concat(d.shipPick);
    return refreshSheets();
  }
  if (t.hasAttribute('data-ship-go')) return shipGo();
}

function settingsClick(t, d) {
  if (t.hasAttribute('data-export')) return exportBackup();
  if (t.hasAttribute('data-import')) return $('#import-file').click();
  if (t.hasAttribute('data-clear-photos')) {
    if (!confirm('刪掉這支手機上所有的照片？單上的紀錄還在，只是照片不見了。建議先匯出備份。')) return;
    return PhotoDB.clear().then(() => { thumbUrls.forEach((u) => URL.revokeObjectURL(u)); thumbUrls.clear(); missingPhotos.clear(); render(); refreshPhotoStats(); toast('已清除照片'); });
  }
  if (d.collapse) {
    state.collapsed[d.collapse] = !state.collapsed[d.collapse];
    lsSet('sl.collapsed', JSON.stringify(state.collapsed));
    return refreshSheets();
  }
  if (d.themePick) {
    if (d.themePick === 'custom' && !bgData) {
      state.theme = 'custom'; lsSet('sl.theme', 'custom');
      applyTheme(); refreshSheets();
      return;
    }
    state.theme = d.themePick; lsSet('sl.theme', d.themePick);
    applyTheme(); return refreshSheets();
  }
  if (t.hasAttribute('data-pick-bg')) return $('#bg-file').click();
  if (t.hasAttribute('data-remove-bg')) {
    bgSet(null); bgData = null; state.theme = 'light'; lsSet('sl.theme', 'light');
    applyTheme(); return refreshSheets();
  }
  if (t.hasAttribute('data-save-conn')) {
    state.apiUrl = $('#set-url').value.trim(); state.secret = $('#set-secret').value.trim();
    lsSet('sl.api', state.apiUrl); lsSet('sl.secret', state.secret);
    if (!state.apiUrl) { setSync('idle'); return toast('已清除連線設定'); }
    toast('連線中…');
    return pull().then(() => { refreshSheets(); if (state.sync.status === 'ok') toast('已同步'); });
  }
  if (t.hasAttribute('data-add-group')) { const id = addEntity('group'); if (id) openSheet('group-edit', () => editGroupSheet(id)); return refreshSheets(); }
  if (d.addSimple) {
    const map = { accounts: 'account', parties: 'party', channel: 'channel', ship: 'ship', expcat: 'expcat' };
    addEntity(map[d.addSimple]); return refreshSheets();
  }
  if (d.addMemberG) { const n = askName('成員的名字'); if (n) put('members', { id: '', groupId: d.addMemberG, name: n }); return refreshSheets(); }
  if (d.addReleaseG) { addEntity('release', d.addReleaseG); return refreshSheets(); }
  if (d.renameGroup) {
    const g = idx().groups[d.renameGroup];
    const n = askName('新的團名');
    if (n) put('groups', Object.assign({}, g, { name: n }));
    return refreshSheets();
  }
  if (d.delGroup) {
    if (!confirm('刪除這個團？成員與回歸也會一起移除。')) return;
    membersOf(d.delGroup).forEach((m) => del('members', m.id));
    releasesOf(d.delGroup).forEach((r) => del('releases', r.id));
    del('groups', d.delGroup);
    closeSheet('group-edit'); return render();
  }
}

/* ---------- 輸入欄位：改了就寫回 model ---------- */
function onFieldChange(ev) {
  const el = ev.target;
  if (!el.dataset) return;

  if (el.dataset.filter) {
    const k = el.dataset.filter;
    state.filter[k] = el.value;
    if (k === 'groupId') state.filter.memberId = '';
    return k === 'q' ? render() : render();
  }
  if (el.dataset.ship && shipForm) { shipForm[el.dataset.ship] = el.value; return updateShipShares(); }
  if (el.dataset.slider) {
    const k = el.dataset.slider;
    lsSet('sl.' + k, k === 'dim' ? (Number(el.value) / 100) : el.value);
    applyTheme();
    return refreshSheets();
  }
  if (el.id === 'photo-file') { const f = el.files; if (f && f.length && form) addPhotos(f); return; }
  if (el.id === 'import-file') { const f = el.files[0]; el.value = ''; if (f) importBackup(f); return; }
  if (el.id === 'bg-file' && el.files[0]) {
    return importBackground(el.files[0]).then(() => refreshSheets()).catch(() => toast('這張照片打不開，換一張試試'));
  }

  if (form && el.dataset.paycombo) {
    const target = el.dataset.paycombo === 'buy' ? form.model.buy : form.model;
    if (el.value === '__new__') {
      const id = addEntity('account');
      if (id) target.accountId = id;
    } else {
      const [method, id] = el.value.split(':');
      target.payMethod = method; target.accountId = id || '';
      if ((method === '貨付' || method === '取貨付款') && 'paidDate' in target) target.paidDate = '';
    }
    return refreshForm();
  }
  if (form && el.dataset.relcombo != null) {
    const it = form.model.items[Number(el.dataset.relcombo)];
    const v = el.value;
    const setGroup = (gid, rid) => {
      if (it.groupId !== gid) { it.memberIds = ''; it.isSet = false; }
      it.groupId = gid; it.releaseId = rid;
    };
    if (v.startsWith('r:')) { const r = idx().releases[v.slice(2)]; if (r) setGroup(r.groupId, r.id); }
    else if (v.startsWith('g:')) setGroup(v.slice(2), '');
    else if (v === '__newgrp__') { const id = addEntity('group'); if (id) setGroup(id, ''); }
    else if (v === '__newrel__') {
      if (!it.groupId) toast('先選團，再新增回歸');
      else { const id = addEntity('release', it.groupId); if (id) it.releaseId = id; }
    } else setGroup('', '');
    return refreshForm();
  }
  if (form && el.dataset.cancelBuy != null) {
    const b = form.model.buy;
    // 取消掉勾：有到貨日就回到已到貨，沒有就回到還沒到，其他日期都不動
    b.arrival = el.checked ? '已取消' : (b.arrivedDate ? '已到' : '未到');
    return refreshForm();
  }
  if (form && el.dataset.paidchk != null) {
    const target = form.kind === 'buy' ? form.model.buy : form.model;
    target.paidDate = el.checked ? (target.paidDate || todayStr()) : '';
    return refreshForm();
  }

  if (!form || !el.dataset.path) return;
  let value = el.type === 'checkbox' ? el.checked : el.value;

  // 下拉裡的「＋ 新增…」
  if (value === '__new__') {
    const kind = el.dataset.add;
    const ctx = kind === 'release' ? getPath(form.model, el.dataset.path.replace(/releaseId$/, 'groupId')) : null;
    const id = addEntity(kind, ctx);
    if (id) setPath(form.model, el.dataset.path, id);
    return refreshForm();
  }
  setPath(form.model, el.dataset.path, value);

  // 連動：換了團，回歸與成員要清掉；付款方式變了，帳戶與付款日跟著整理
  const path = el.dataset.path;
  if (/(^|\.)groupId$/.test(path)) {
    const base = path.replace(/groupId$/, '');
    if (base) { setPath(form.model, base + 'releaseId', ''); setPath(form.model, base + 'memberIds', ''); setPath(form.model, base + 'isSet', false); }
    else if ('memberId' in form.model) form.model.memberId = '';
    if (base === '' && form.kind === 'sell') form.model.memberIds = '';
  }
  if (path === 'buy.arrival' && value === '已到' && !form.model.buy.arrivedDate) form.model.buy.arrivedDate = todayStr();
  if (path === 'payMethod' && form.kind === 'sell' && value !== '匯款') form.model.accountId = '';

  const structural = el.tagName === 'SELECT' || el.type === 'checkbox' || /date|month/.test(el.type);
  if (structural) refreshForm(); else updateTotals();
}
document.addEventListener('change', onFieldChange);
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.dataset && el.dataset.pcombo) return comboFill(el, el.value);
  if (el.dataset && el.dataset.filter === 'q') {
    state.filter.q = el.value;
    const box = $('#hist-results');
    if (box) box.innerHTML = historyResultsHtml();   // 只換結果，輸入框原封不動
    return;
  }
  if (el.dataset && el.dataset.slider) return onFieldChange(ev);
  if (el.dataset && el.dataset.ship && shipForm) { shipForm[el.dataset.ship] = el.value; return updateShipShares(); }
  if (form && el.dataset && el.dataset.path && el.tagName !== 'SELECT' && el.type !== 'checkbox' && !/date|month/.test(el.type)) {
    setPath(form.model, el.dataset.path, el.value);
    updateTotals();
  }
});

/* ==========================================================================
   啟動
   ========================================================================== */
window.addEventListener('online', () => { flush(); fetchRates(); });
window.addEventListener('offline', renderSync);

/** 開發用：網址加 ?seed=local，就把 www/_local-seed.json 灌進本機資料（只存手機本機，不送後端）。
    那個檔案放真實紀錄，已被 .gitignore 擋掉，不會進 repo；檔案不存在就什麼都不做。 */
async function loadLocalSeed() {
  if (new URLSearchParams(location.search).get('seed') !== 'local') return;
  try {
    const res = await fetch('_local-seed.json', { cache: 'no-store' });
    if (!res.ok) return;
    const seed = await res.json();
    ENTITIES.forEach((e) => { state.data[e] = seed[e] || []; });
    normalizeData();
    state.outbox = [];
    saveLocal();
    history.replaceState(null, '', location.pathname);
  } catch (e) { /* 沒有檔案或格式不對，照常啟動 */ }
}

async function boot() {
  await loadLocalSeed();
  const saved = await bgGet();
  if (saved) bgData = saved;
  if (state.theme === 'custom' && !bgData) state.theme = 'glow';
  applyTheme();
  // 有連試算表時要等第一次讀回來再補預設選項，不然新手機會在讀到之前先自己建一份
  if (!state.apiUrl) { tidyData(); ensureDefaults(); }
  render();
  if (state.apiUrl) pull();
  fetchRates();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();

// 給 scripts 測試用
window.__sl = { state, put, putBuy, render, openForm, openSheet, settingsSheet, applyTheme, PhotoDB, photoStats };
})();
