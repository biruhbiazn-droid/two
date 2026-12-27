"use strict";

/* ==========================================================================
   CONFIGURATION, CONSTANTS, SUPABASE CLIENT, API & AUDIO (CANONICAL)
   ========================================================================== */

const SUPABASE_URL = "https://eloyzaemgkwbptwfdvbv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Rs9_oL8xlInrDW1dOcecQQ_PB6dR2T0";

const SUPABASE_CONFIG = Object.freeze({
  url: SUPABASE_URL,
  anonKey: SUPABASE_PUBLISHABLE_KEY
});

const API_CONFIG = Object.freeze({
  baseUrl: "https://YOUR_API_BASE_URL",
  timeoutMs: 8000,
  endpoints: Object.freeze({
    config: "/v1/config",
    roundResult: "/v1/rounds/result",
    walletRequest: "/v1/wallet/requests"
  })
});

const TABLES = Object.freeze({
  users: "bingo_users",
  walletRequests: "bingo_wallet_requests",
  requests: "bingo_wallet_requests",
  games: "bingo_games",
  settings: "bingo_settings",
  roundCards: "bingo_round_cards"
});

const ADMIN_CONFIG = Object.freeze({
  deleteAccountPassword: "CHANGE_ME_ADMIN_PASS",
  deleteAccountPasswordSha256: ""
});

const GAME_CONFIG = Object.freeze({
  testMode: false,
  totalCards: 600,
  maxMyCards: 3,
  startingBalance: 70,
  defaultCardBet: 10,
  defaultOtherPlayers: 30,
  otherPlayersMin: 10,
  otherPlayersMax: 30,
  otherPlayerBet: 10,
  otherPlayerPickWindowMs: 40000,
  minWithdrawAmount: 200,
  countdownSeconds: 45,
  drawIntervalMs: 2000,
  nextGameDelayMs: 5000,
  winnerPercent: 80,
  housePercent: 20,
  referralBonus: 30,
  referralGamesRequired: 5,
  activeUserWindowMs: 24 * 60 * 60 * 1000,
  activeUserMinGames: 5,
  depositAccountName: "Biruh",
  depositAccountNumber: "0981460819",
  gameEpochUtc: Date.UTC(2026, 0, 1, 0, 0, 0),
  gameIntervalMs: 180000
});

const AUDIO_CONFIG = Object.freeze({
  soundEnabledDefault: true,
  ballDrawStartFreq: 520,
  ballDrawEndFreq: 780,
  ballDrawDurationSec: 0.14,
  ballDrawGain: 0.12,
  speechLang: "en-US",
  speechRate: 1.15,
  speechPitch: 1.0
});

const VOICE_CONFIG = Object.freeze({
  enabled: true,
  lang: "en-US",
  rate: 1.15,
  pitch: 1.0,
  volume: 1.0
});

const UI_CONFIG = Object.freeze({
  currencyUnit: "BIRR",
  currencyLabel: "BIRR",
  payoutStatLabel: "EST. PAYOUT",
  defaultTheme: { red: 53, green: 0, blue: 66 }
});

const TEST_MODE = GAME_CONFIG.testMode;
const ALLOW_MULTIPLE_ACCOUNTS_PER_DEVICE = TEST_MODE;
const TOTAL_CARDS = GAME_CONFIG.totalCards;
const MAX_MY_CARDS = GAME_CONFIG.maxMyCards;
const STARTING_BALANCE = GAME_CONFIG.startingBalance;
const MIN_WITHDRAW_AMOUNT = GAME_CONFIG.minWithdrawAmount;
const REFERRAL_BONUS = GAME_CONFIG.referralBonus;
const REFERRAL_GAMES_REQUIRED = GAME_CONFIG.referralGamesRequired;
const ACTIVE_USER_WINDOW_MS = GAME_CONFIG.activeUserWindowMs;
const ACTIVE_USER_MIN_GAMES = GAME_CONFIG.activeUserMinGames;
const DEPOSIT_ACCOUNT_NAME = GAME_CONFIG.depositAccountName;
const DEPOSIT_ACCOUNT_NUMBER = GAME_CONFIG.depositAccountNumber;

const DEFAULT_THEME = Object.freeze({ ...UI_CONFIG.defaultTheme });

const DEFAULT_SETTINGS = Object.freeze({
  otherPlayers: GAME_CONFIG.defaultOtherPlayers,
  otherPlayerBet: GAME_CONFIG.otherPlayerBet,
  minWithdrawAmount: GAME_CONFIG.minWithdrawAmount,
  countdown: GAME_CONFIG.countdownSeconds,
  drawInterval: GAME_CONFIG.drawIntervalMs,
  nextGameDelay: GAME_CONFIG.nextGameDelayMs,
  winnerPercent: GAME_CONFIG.winnerPercent,
  housePercent: GAME_CONFIG.housePercent,
  bet: GAME_CONFIG.defaultCardBet
});

const db = (() => {
  try {
    const sdk = window.supabase;
    if (!sdk || typeof sdk.createClient !== "function") return null;
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(SUPABASE_URL.trim())) return null;
    if (!SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY.includes("YOUR_SUPABASE_ANON_KEY")) return null;
    return sdk.createClient(SUPABASE_URL.trim(), SUPABASE_PUBLISHABLE_KEY.trim());
  } catch (err) {
    console.warn("Supabase client initialization failed:", err);
    return null;
  }
})();

function getApiAuthHeaders() {
  const headers = { "Content-Type": "application/json" };
  const initData = window.Telegram?.WebApp?.initData;
  if (initData) headers["X-Telegram-Init-Data"] = initData;
  return headers;
}

function isApiConfigured() {
  return Boolean(API_CONFIG.baseUrl) && !API_CONFIG.baseUrl.includes("YOUR_API_BASE_URL");
}

async function apiRequest(path, options = {}) {
  if (!isApiConfigured()) {
    return { ok: false, status: 0, data: null, error: "API base URL not configured" };
  }
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), Number(options.timeoutMs) || API_CONFIG.timeoutMs)
    : null;
  try {
    const cleanBase = API_CONFIG.baseUrl.replace(/\/+$/, "");
    const cleanPath = String(path || "").startsWith("/") ? path : `/${path}`;
    const response = await fetch(`${cleanBase}${cleanPath}`, {
      method: options.method || "GET",
      headers: { ...getApiAuthHeaders(), ...(options.headers || {}) },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller ? controller.signal : undefined
    });
    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json") ? await response.json() : await response.text();
    return { ok: response.ok, status: response.status, data, error: response.ok ? null : `HTTP ${response.status}` };
  } catch (err) {
    return { ok: false, status: 0, data: null, error: err?.name === "AbortError" ? "Request timed out" : String(err?.message || err) };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function loadRemoteConfigFromApi() {
  if (!isApiConfigured()) return null;
  const res = await apiRequest(API_CONFIG.endpoints.config);
  if (!res.ok || !res.data || typeof res.data !== "object") return null;
  if (res.data.settings && typeof settings !== "undefined") {
    settings = { ...settings, ...res.data.settings };
  }
  return res.data;
}

let noticeTimeout = null;
let lastModalTrigger = null;

function isSoundActive() {
  return typeof soundEnabled === "boolean" ? soundEnabled : Boolean(AUDIO_CONFIG.soundEnabledDefault);
}

function showNotice(message, durationMs = 3200) {
  const el = document.getElementById("arenaNotice");
  if (!el) return;
  el.textContent = String(message || "");
  el.classList.toggle("hidden", !message);
  clearTimeout(noticeTimeout);
  if (message && durationMs > 0) {
    noticeTimeout = setTimeout(() => el.classList.add("hidden"), durationMs);
  }
}

function money(n) {
  return Math.floor(Number(n) || 0).toLocaleString("en-US");
}

function formatCurrency(n) {
  const unit = UI_CONFIG.currencyUnit || UI_CONFIG.currencyLabel || "BIRR";
  return `${money(n)} ${unit}`;
}

function safe(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove("show");
  if (lastModalTrigger && typeof lastModalTrigger.focus === "function" && lastModalTrigger.isConnected) {
    const trigger = lastModalTrigger;
    lastModalTrigger = null;
    if (!trigger.closest(".modal-bg.show")) trigger.focus();
  }
}

function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  if (document.activeElement && !el.contains(document.activeElement)) {
    lastModalTrigger = document.activeElement;
  }
  el.classList.add("show");
  const focusable = el.querySelector("button:not([disabled]), input:not([disabled]), select:not([disabled])");
  if (focusable) focusable.focus();
}

function getBingoLetter(num) {
  const n = Number(num);
  if (!Number.isInteger(n) || n < 1 || n > 75) return "";
  return ["B", "I", "N", "G", "O"][Math.floor((n - 1) / 15)];
}

function formatBingoBall(num) {
  const n = Number(num);
  if (!Number.isInteger(n) || n < 1 || n > 75) return "--";
  return `${getBingoLetter(n)}-${n}`;
}

let audioCtx = null;
let cachedSpeechVoices = [];

function getAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  return audioCtx;
}

function refreshSpeechVoices() {
  if (!("speechSynthesis" in window)) return [];
  try {
    cachedSpeechVoices = window.speechSynthesis.getVoices() || [];
  } catch (_) {
    cachedSpeechVoices = [];
  }
  return cachedSpeechVoices;
}

if ("speechSynthesis" in window) {
  refreshSpeechVoices();
  window.speechSynthesis.onvoiceschanged = refreshSpeechVoices;
}

function toggleSound() {
  const next = !isSoundActive();
  if (typeof soundEnabled === "boolean") soundEnabled = next;
  const btn = document.getElementById("soundButton");
  if (btn) btn.textContent = next ? "SOUND: ON" : "SOUND: OFF";
  if (!next && "speechSynthesis" in window) {
    try { window.speechSynthesis.cancel(); } catch (_) {}
  }
}

function playBallDrawSound() {
  if (!isSoundActive()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(AUDIO_CONFIG.ballDrawStartFreq, now);
    osc.frequency.exponentialRampToValueAtTime(AUDIO_CONFIG.ballDrawEndFreq, now + AUDIO_CONFIG.ballDrawDurationSec);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.ballDrawGain, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + AUDIO_CONFIG.ballDrawDurationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + AUDIO_CONFIG.ballDrawDurationSec + 0.02);
  } catch (_) {}
}

function speakBingoBall(num) {
  if (!isSoundActive() || !VOICE_CONFIG.enabled || !("speechSynthesis" in window)) return;
  const formatted = formatBingoBall(num);
  if (formatted === "--") return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(formatted.replace("-", " "));
    utter.lang = VOICE_CONFIG.lang;
    utter.rate = VOICE_CONFIG.rate;
    utter.pitch = VOICE_CONFIG.pitch;
    utter.volume = VOICE_CONFIG.volume;
    const match = cachedSpeechVoices.find(v => v.lang && v.lang.toLowerCase().startsWith("en"));
    if (match) utter.voice = match;
    window.speechSynthesis.speak(utter);
  } catch (_) {}
}