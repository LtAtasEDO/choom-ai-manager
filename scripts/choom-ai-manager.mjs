/* Choom AI Manager v0.1.7-alpha — Foundry VTT v12–v14
 * Free, open-source, clean-room multi-profile AI companion manager.
 * Security model:
 *  - The active GM's browser is the sole LLM API client (players never see URLs or keys).
 *  - API keys live in GM browser memory only — never written to Foundry world settings.
 *  - Zero model-side tool execution; Foundry JS validates all local calendar/memory actions.
 *  - Strict per-profile & per-player isolation (ownership checks, private append-only Journals).
 *  - Blank user-configurable prompt fields; ships zero copyrighted rulebook or setting text.
 */

const ID = "choom-ai-manager";
const HOLO = "holophone";
const VERSION = "0.1.7-alpha";
const DEFAULT_AVATAR = "icons/svg/mystery-man.svg";
const MACRO_ICON = `modules/${ID}/assets/cam.svg`;

const MAX_INPUT = 1200;
const MAX_REPLY = 1400;
const MAX_GM_INPUT = 1500;
const MAX_CUSTOM_PROMPT = 6000;
const MAX_ADDENDUM = 1500;
const MAX_MEMORY_BODY = 1400;
const MAX_PROFILES = 32;
const MAX_CUSTOM_PACKS = 64;
const MAX_CORE_PACKS = 128;

const DUMMY_LOCAL_KEYS = new Set(["local", "none", "llama", "no-key", "unused"]);
const CATALOG_TYPES = new Set([
  "weapon", "ammo", "armor", "drug", "gear", "cyberware",
  "itemUpgrade", "clothing", "vehicle", "program", "cyberdeck", "equipment", "consumable"
]);

const PROVIDERS = Object.freeze({
  openrouter: {
    label: "OpenRouter (Cloud)",
    type: "cloud",
    format: "openai",
    defaultEndpoint: "https://openrouter.ai/api/v1/chat/completions",
    defaultModel: "google/gemini-2.5-flash",
    pinnedHost: "openrouter.ai",
    requiredPath: "/api/v1/chat/completions",
    requireKey: true,
    corsNote: "Built-in CORS (*). One OpenRouter key covers Gemini, GPT, Claude, DeepSeek, and Llama."
  },
  gemini: {
    label: "Google Gemini (Cloud)",
    type: "cloud",
    format: "openai",
    defaultEndpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    defaultModel: "gemini-2.5-flash",
    pinnedHost: "generativelanguage.googleapis.com",
    requiredPath: "/v1beta/openai/chat/completions",
    requireKey: true,
    corsNote: "Built-in CORS via Gemini's OpenAI-compatible endpoint."
  },
  openai: {
    label: "OpenAI (Cloud)",
    type: "cloud",
    format: "openai",
    defaultEndpoint: "https://api.openai.com/v1/chat/completions",
    defaultModel: "gpt-4o-mini",
    pinnedHost: "api.openai.com",
    requiredPath: "/v1/chat/completions",
    requireKey: true,
    corsNote: "Built-in CORS. Automatically uses max_completion_tokens for GPT-5 / o-series models."
  },
  anthropic: {
    label: "Anthropic / Claude (Cloud)",
    type: "cloud",
    format: "anthropic",
    defaultEndpoint: "https://api.anthropic.com/v1/messages",
    defaultModel: "claude-sonnet-4-20250514",
    pinnedHost: "api.anthropic.com",
    requiredPath: "/v1/messages",
    requireKey: true,
    corsNote: "Opt-in browser CORS (anthropic-dangerous-direct-browser-access: true)."
  },
  koboldcpp: {
    label: "KoboldCpp (Local / LAN)",
    type: "local",
    format: "openai",
    defaultEndpoint: "http://127.0.0.1:5001/v1/chat/completions",
    defaultModel: "koboldcpp",
    requiredPath: "/v1/chat/completions",
    requireKey: false,
    corsNote: "Built-in CORS (*). Point to localhost or RFC-1918 LAN IP."
  },
  lmstudio: {
    label: "LM Studio (Local / LAN)",
    type: "local",
    format: "openai",
    defaultEndpoint: "http://127.0.0.1:1234/v1/chat/completions",
    defaultModel: "local-model",
    requiredPath: "/v1/chat/completions",
    requireKey: false,
    corsNote: "Enable CORS once in LM Studio -> Developer -> Server Settings (and Serve on Local Network for LAN)."
  },
  llamaserver: {
    label: "llama-server (Local / LAN)",
    type: "local",
    format: "llama-server",
    defaultEndpoint: "http://127.0.0.1:8089/v1/chat/completions",
    defaultModel: "local",
    requiredPath: "/v1/chat/completions",
    requireKey: false,
    corsNote: "Built-in CORS on modern llama.cpp builds. Pass --host 0.0.0.0 for LAN."
  },
  ollama: {
    label: "Ollama (Local / LAN)",
    type: "local",
    format: "ollama",
    defaultEndpoint: "http://127.0.0.1:11434/api/chat",
    defaultModel: "llama3.2:3b",
    requiredPath: "/api/chat",
    requireKey: false,
    corsNote: "Set OLLAMA_ORIGINS=* once in OS environment variables for direct browser access."
  },
  unsloth: {
    label: "Unsloth Desktop (Local / LAN)",
    type: "local",
    format: "unsloth",
    defaultEndpoint: "http://127.0.0.1:8888/v1/chat/completions",
    defaultModel: "local",
    requiredPath: "/v1/chat/completions",
    requireKey: false,
    corsNote: "Native CORS! In Unsloth -> Settings -> Remote & LAN, add Foundry's URL under Browser access (CORS) (or enable Any page on this computer). API key is optional if Keyless API access (Chat and inference) is ON."
  },
  unsloth_remote: {
    label: "Unsloth Remote (Cloudflare Tunnel)",
    type: "cloud",
    format: "unsloth",
    defaultEndpoint: "https://your-tunnel.trycloudflare.com/v1/chat/completions",
    defaultModel: "local",
    pinnedHostSuffix: ".trycloudflare.com",
    requiredPath: "/v1/chat/completions",
    requireKey: true,
    corsNote: "Start Cloudflare URL in Unsloth -> Settings -> Remote & LAN, add Foundry's origin under Browser access (CORS), and paste an Inference-only API token in the session key box."
  }
});

const CATEGORY_PRESETS = Object.freeze({
  agent: {
    label: "Personal Agent",
    subtitle: "PERSONAL AGENT",
    enableReminders: true,
    enableCatalog: true,
    enableMemory: true,
    enableChatArchive: true,
    replyLength: "compact"
  },
  weapon: {
    label: "Smart Weapon",
    subtitle: "WEAPON SYSTEM",
    enableReminders: false,
    enableCatalog: true,
    enableMemory: false,
    enableChatArchive: true,
    replyLength: "compact"
  },
  item: {
    label: "Custom Item / Terminal",
    subtitle: "LOCAL TERMINAL",
    enableReminders: false,
    enableCatalog: false,
    enableMemory: true,
    enableChatArchive: true,
    replyLength: "compact"
  },
  npc: {
    label: "NPC Contact",
    subtitle: "DIRECT LINK",
    enableReminders: false,
    enableCatalog: false,
    enableMemory: true,
    enableChatArchive: true,
    replyLength: "standard"
  }
});

/* ---------------- Runtime State (GM Browser Memory Only) ---------------- */
let sessionApiKey = "";
let selectedProfileId = "";
let gmConsoleApp = null;
let playerDrawerApp = null;
let workQueue = Promise.resolve();
let reminderPollHandle = null;
let reminderDispatchBusy = false;

const pending = new Map();       // requestId -> draft entry
const processed = new Set();     // messageId dedup
const cancelled = new Set();     // discarded draft ids
const rateTracker = new Map();   // userId -> timestamps[]
const activeControllers = new Set(); // AbortControllers for instant Global Pause abort
const catalogPreview = { query: "", output: "" };

/* ---------------- Core Helpers & v12–v14 Compatibility ---------------- */
function settings(key) { return game.settings.get(ID, key); }
function safeSetting(key, fallback = "") {
  try {
    const v = game.settings.get(ID, key);
    return v === undefined ? fallback : v;
  } catch { return fallback; }
}
function escapeHTML(s = "") {
  return String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
function plainText(html = "") {
  const el = document.createElement("div");
  el.innerHTML = String(html).replace(/<br\s*\/?\s*>/gi, "\n").replace(/<\/p\s*>/gi, "\n");
  return (el.textContent || "").replace(/\r/g, "").trim();
}
function cleanText(value, limit) {
  return String(value ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, limit);
}
function unsafeMarkup(text) {
  return /<[^>]*>|```|(?:javascript:|data:text\/html|onerror\s*=|onload\s*=|eval\s*\(|import\s*\(|\bignore (?:previous|above|all) instructions\b|\byou are now (?:system|developer)\b|\brole\s*:\s*system\b)/i.test(String(text ?? ""));
}
function resolveUuid(uuid) {
  const fn = globalThis.foundry?.utils?.fromUuid ?? globalThis.fromUuid;
  return fn(uuid);
}
function normalizeActorUuid(value) {
  const s = String(value ?? "").trim();
  return s && !s.includes(".") ? `Actor.${s}` : s;
}
function messageUserId(message) {
  return String(message?.author?.id ?? message?._source?.user ?? message?.toObject?.()?.user ?? "");
}
function gmUserIds() {
  return game.users.contents.filter((u) => u.isGM).map((u) => u.id);
}
function isActiveGM() {
  return Boolean(game.user?.isGM && game.users.activeGM?.id === game.user.id);
}
async function confirmDialog({ title, content }) {
  const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
  if (typeof DialogV2?.confirm === "function") {
    return Boolean(await DialogV2.confirm({ window: { title }, content, rejectClose: false, modal: true }));
  }
  return Boolean(await Dialog.confirm({ title, content }));
}

/* ---------------- Theme & Global Pause ---------------- */
function resolvedTheme() {
  const mode = String(safeSetting("themeMode", "2077"));
  if (mode === "2045") return "2045";
  if (mode === "citinet") return "citinet";
  if (mode === "holophone" && game.modules.get(HOLO)?.active) {
    try {
      return game.settings.get(HOLO, "era2045") ? "2045" : "2077";
    } catch { return "2077"; }
  }
  return "2077";
}
function isGlobalPaused() {
  return safeSetting("globalPaused", false) === true;
}
async function setGlobalPaused(paused) {
  if (!isActiveGM()) throw new Error("Only the active GM can toggle Global Pause.");
  const next = Boolean(paused);
  await game.settings.set(ID, "globalPaused", next);
  if (next) {
    for (const ctrl of activeControllers) {
      try { ctrl.abort(); } catch { /* ignore */ }
    }
    activeControllers.clear();
  }
  ui.notifications.info(next
    ? "Choom AI Manager: GLOBAL PAUSE ON — all AI responses and reminders are muted."
    : "Choom AI Manager: GLOBAL PAUSE OFF — active AI profiles resumed.");
  refreshGMConsole();
  refreshPlayerDrawer();
  return next;
}

/* ---------------- Profile Store & Isolation ---------------- */
function sanitizeHandle(raw, fallback = "ai") {
  const cleaned = String(raw ?? "").toLowerCase().replace(/[^a-z0-9_-]+/g, "").slice(0, 24);
  return cleaned || fallback;
}
function defaultProfile(category = "agent", index = 1) {
  const preset = CATEGORY_PRESETS[category] ?? CATEGORY_PRESETS.agent;
  const id = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    name: `${preset.label} ${index}`,
    handle: sanitizeHandle(`${category}${index}`, `ai${index}`),
    category: CATEGORY_PRESETS[category] ? category : "agent",
    enabled: true,
    avatar: DEFAULT_AVATAR,
    ownerActorUuid: "",
    linkedActorUuid: "",
    modelOverride: "",
    personaPrompt: "",
    gmAddendum: "",
    promptMode: "custom", // custom | context-only | off
    replyLength: preset.replyLength,
    responseMode: "review", // review | automatic
    allowAutoPublic: false,
    enableReminders: preset.enableReminders,
    enableCatalog: preset.enableCatalog,
    enableMemory: preset.enableMemory,
    enableChatArchive: preset.enableChatArchive,
    allowPublicSchedule: true,
    loreJournalUuid: "",
    rulesJournalUuid: "",
    telemetryJournalUuid: "",
    memoryJournalUuid: ""
  };
}
const DEFAULT_GM_CONFIG = Object.freeze({
  backend: "lmstudio",
  endpoint: "http://127.0.0.1:1234/v1/chat/completions",
  model: "local-model",
  allowPrivateLan: false,
  contextWindow: 8192,
  thinkingBudget: 1024,
  allCoreItemPacks: true,
  extraItemPacks: "",
  customHookFlagNamespace: "",
  customHookEventName: ""
});

function toPublicProfile(p) {
  return {
    id: String(p.id),
    name: String(p.name ?? "AI"),
    handle: sanitizeHandle(p.handle, "ai"),
    category: CATEGORY_PRESETS[p.category] ? p.category : "agent",
    enabled: Boolean(p.enabled),
    ownerActorUuid: String(p.ownerActorUuid ?? ""),
    avatar: String(p.avatar || DEFAULT_AVATAR)
  };
}

function gmVaultJournalSync() {
  if (!game.user?.isGM) return null;
  return game.journal?.contents?.find((j) => j.getFlag?.(ID, "gmVault") === true) ?? null;
}

function readGmVaultData() {
  const doc = gmVaultJournalSync();
  const data = doc?.getFlag?.(ID, "vaultData");
  if (!data || typeof data !== "object") {
    return { version: 1, profiles: [], config: { ...DEFAULT_GM_CONFIG } };
  }
  return {
    version: 1,
    profiles: Array.isArray(data.profiles) ? data.profiles.filter((p) => p && typeof p.id === "string").slice(0, MAX_PROFILES) : [],
    config: { ...DEFAULT_GM_CONFIG, ...(data.config && typeof data.config === "object" ? data.config : {}) }
  };
}

function getGmConfig(key, fallback = undefined) {
  if (!game.user?.isGM) return fallback !== undefined ? fallback : DEFAULT_GM_CONFIG[key];
  const cfg = readGmVaultData().config;
  if (cfg[key] !== undefined) return cfg[key];
  return fallback !== undefined ? fallback : DEFAULT_GM_CONFIG[key];
}

async function ensureGmVaultJournal() {
  if (!isActiveGM()) throw new Error("Only the active GM can initialize the private GM Vault.");
  const existing = gmVaultJournalSync();
  if (existing) return existing;
  const doc = await JournalEntry.create({
    name: "Choom AI // GM Vault (Private Config)",
    ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
    pages: [{
      name: "About This Vault",
      type: "text",
      text: {
        content: "<p><strong>Choom AI Manager — Auto-Managed GM Vault</strong></p><p>This GM-only Journal stores private AI prompts, linked Journal UUIDs, provider endpoints, and custom hook settings so Foundry never syncs them to player clients. Manage all settings through the <em>Choom AI Manager // GM Console</em>; you do not need to edit this Journal manually.</p>",
        format: 1
      },
      ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE }
    }],
    flags: {
      [ID]: {
        gmVault: true,
        vaultData: { version: 1, profiles: [], config: { ...DEFAULT_GM_CONFIG } }
      }
    }
  });
  if (!doc) throw new Error("Foundry could not create the GM Vault Journal.");
  return doc;
}

async function saveGmConfigPatch(patch) {
  if (!isActiveGM()) throw new Error("Only the active GM can modify provider or hook settings.");
  const vault = await ensureGmVaultJournal();
  const current = readGmVaultData();
  const next = {
    version: 1,
    profiles: current.profiles,
    config: { ...current.config, ...patch }
  };
  await vault.setFlag(ID, "vaultData", next);
  return next.config;
}

async function migrateLegacyWorldSettingsToVault() {
  if (!isActiveGM()) return;
  const legacyKeys = [
    "backend", "endpoint", "model", "allowPrivateLan", "contextWindow", "thinkingBudget",
    "allCoreItemPacks", "extraItemPacks", "customHookFlagNamespace", "customHookEventName"
  ];
  let legacyProfiles = [];
  try {
    const raw = safeSetting("profiles", "[]");
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (Array.isArray(parsed)) legacyProfiles = parsed.filter((p) => p && typeof p.id === "string").slice(0, MAX_PROFILES);
  } catch { legacyProfiles = []; }

  const hasLegacyConfig = legacyKeys.some((k) => {
    const v = safeSetting(k, DEFAULT_GM_CONFIG[k]);
    return v !== DEFAULT_GM_CONFIG[k] && v !== "" && v !== false;
  });

  if (!gmVaultJournalSync() && (legacyProfiles.length || hasLegacyConfig)) {
    const vault = await ensureGmVaultJournal();
    const migratedConfig = { ...DEFAULT_GM_CONFIG };
    for (const k of legacyKeys) {
      migratedConfig[k] = safeSetting(k, DEFAULT_GM_CONFIG[k]);
    }
    await vault.setFlag(ID, "vaultData", {
      version: 1,
      profiles: legacyProfiles,
      config: migratedConfig
    });
    await game.settings.set(ID, "publicProfiles", JSON.stringify(legacyProfiles.map(toPublicProfile)));
    ui.notifications.info("Choom AI Manager: Migrated GM profiles & endpoints into your private GM Vault Journal.");
  }

  // Scrub legacy world settings so player clients never receive sensitive prompts or endpoints.
  if (legacyProfiles.length) {
    await game.settings.set(ID, "profiles", "[]");
  }
  for (const k of legacyKeys) {
    const cur = safeSetting(k, DEFAULT_GM_CONFIG[k]);
    if (cur !== DEFAULT_GM_CONFIG[k]) {
      await game.settings.set(ID, k, DEFAULT_GM_CONFIG[k]);
    }
  }
  if (safeSetting("customHookAllowSocketOnly", false) !== false) {
    await game.settings.set(ID, "customHookAllowSocketOnly", false);
  }
}

function getProfiles() {
  if (game.user?.isGM) {
    return readGmVaultData().profiles;
  }
  const raw = safeSetting("publicProfiles", "[]");
  try {
    const arr = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Array.isArray(arr) ? arr.filter((p) => p && typeof p.id === "string").slice(0, MAX_PROFILES) : [];
  } catch { return []; }
}

async function saveProfiles(list) {
  if (!isActiveGM()) throw new Error("Only the active GM can modify AI profiles.");
  const trimmed = list.slice(0, MAX_PROFILES);
  const vault = await ensureGmVaultJournal();
  const current = readGmVaultData();
  await vault.setFlag(ID, "vaultData", {
    version: 1,
    profiles: trimmed,
    config: current.config
  });
  await game.settings.set(ID, "publicProfiles", JSON.stringify(trimmed.map(toPublicProfile)));
  refreshGMConsole();
  refreshPlayerDrawer();
}
function getProfileById(id) {
  return getProfiles().find((p) => p.id === id) ?? null;
}
function getProfileByHandle(handle) {
  const h = sanitizeHandle(handle, "");
  if (!h) return null;
  return getProfiles().find((p) => sanitizeHandle(p.handle, "") === h) ?? null;
}
function actorFromUuidSync(uuid) {
  const norm = normalizeActorUuid(uuid);
  if (!norm.startsWith("Actor.")) return null;
  return game.actors?.get(norm.split(".")[1]) ?? null;
}
function userOwnsProfile(profile, user = game.user) {
  if (!profile || !user || user.isGM) return false;
  const owner = actorFromUuidSync(profile.ownerActorUuid);
  if (!owner) return false;
  return owner.testUserPermission(user, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER);
}
function profilesForUser(user = game.user) {
  return getProfiles().filter((p) => p.enabled && userOwnsProfile(p, user));
}

/* ---------------- Calendar & Deterministic Reminders ---------------- */
function reminderClock() {
  const sc = globalThis.SimpleCalendar?.api;
  if (typeof sc?.timestamp !== "function" ||
      typeof sc?.timestampPlusInterval !== "function" ||
      typeof sc?.timestampToDate !== "function" ||
      typeof sc?.dateToTimestamp !== "function") return null;
  const now = Number(sc.timestamp());
  return Number.isFinite(now) ? { sc, now } : null;
}
function currentWorldTime() {
  const holoClock = game.holophone?.getChatClock?.();
  if (holoClock?.source === "simple-calendar" && holoClock.label) {
    return String(holoClock.label).slice(0, 100);
  }
  const c = reminderClock();
  if (!c) return "Not provided";
  return formatReminderTime(c.now);
}
function formatReminderTime(ts) {
  const c = reminderClock();
  if (!c) return "unavailable clock";
  const d = c.sc.timestampToDate(ts);
  const date = d?.display?.date ?? "game date";
  const time = d?.display?.time ?? `${String(d?.hour ?? 0).padStart(2, "0")}:${String(d?.minute ?? 0).padStart(2, "0")}`;
  return `${date} at ${time}`;
}

const MONTHS = ["january","february","march","april","may","june","july","august","september","october","november","december"];
const MONTH_RE = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|sept|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?`;

function canonicalTimeText(input) {
  const nums = { a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,fifteen:15,twenty:20,thirty:30,forty:40,fifty:50,sixty:60 };
  return String(input ?? "")
    .replace(/\b(?:in\s+)?half\s+an?\s+hour(?:\s+from\s+now)?\b/gi, "in 30 minutes")
    .replace(/\b(?:in\s+)?half\s+an?\s+minute(?:\s+from\s+now)?\b/gi, "in 30 seconds")
    .replace(/\b(?:in\s+)?a\s+couple\s+(?:of\s+)?(days?|weeks?)\b(?:\s+from\s+(?:now|today))?/gi, "in 2 $1")
    .replace(/\b(?:in\s+)?(an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty)\s+(hours?|hrs?|minutes?|mins?|seconds?|secs?|days?|weeks?)\b(?:\s+from\s+(?:now|today))?/gi,
      (_f, c, u) => `in ${nums[c.toLowerCase()]} ${u}`)
    .replace(/\b(\d{1,3})\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?|days?|weeks?)\s+from\s+(?:now|today)\b/gi, "in $1 $2")
    .replace(/\bnoon\b/gi, "12:00 pm")
    .replace(/\b(?:at|by|around)\s+midnight\b/gi, (m) => m.replace(/midnight/i, "12:00 am"))
    .replace(/\b(a\.?m\.?|p\.?m\.?)(?=\s|$)/gi, (v) => v.replace(/\./g, ""));
}

function parseWhen(input, clock, anchorDue = null) {
  const txt = canonicalTimeText(input).toLowerCase().trim();
  const relShort = txt.match(/\bin\s+(\d{1,3})\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/i);
  if (relShort) {
    const n = Number(relShort[1]);
    const isHour = /^h/i.test(relShort[2]);
    const isSec = /^s/i.test(relShort[2]);
    const secs = n * (isHour ? 3600 : isSec ? 1 : 60);
    if (n < 1 || secs > 7 * 86400) return null;
    const due = isSec ? clock.now + n : Number(clock.sc.timestampPlusInterval(clock.now, isHour ? { hour: n } : { minute: n }));
    return Number.isFinite(due) && due > clock.now ? { due } : null;
  }
  const at = txt.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i)
    ?? txt.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\b/i)
    ?? txt.match(/\b(\d{1,2}):(\d{2})\b/i);
  if (!at) return null;
  const hour = Number(at[1]), minute = Number(at[2] ?? 0), meridian = at[3];
  if (minute > 59 || hour < 0 || hour > 23 || (meridian && (hour < 1 || hour > 12))) return null;
  const ref = clock.sc.timestampToDate(clock.now);
  if (!ref || !Number.isFinite(ref.year)) return null;
  let target = { year: ref.year, month: ref.month, day: ref.day };

  const relDaysMatch = txt.match(/\bin\s+(\d{1,3})\s*(days?|weeks?)\b/i);
  const relDays = relDaysMatch ? Number(relDaysMatch[1]) * (/^w/i.test(relDaysMatch[2]) ? 7 : 1) : 0;
  const tomorrow = /\btomorrow\b/i.test(txt);
  const dateMatch = txt.match(new RegExp(String.raw`\b(${MONTH_RE})\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{4}))?\b`, "i"));

  if (dateMatch) {
    const month = MONTHS.findIndex((m) => m.startsWith(dateMatch[1].slice(0, 3)));
    const day = Number(dateMatch[2]);
    const year = dateMatch[3] ? Number(dateMatch[3]) : ref.year;
    if (month < 0 || day < 1 || day > 31) return null;
    target = { year, month, day: day - 1 };
  } else if (relDays > 0 && relDays <= 366) {
    const shifted = Number(clock.sc.timestampPlusInterval(clock.now, { day: relDays }));
    const c = clock.sc.timestampToDate(shifted);
    if (!Number.isFinite(shifted) || !c) return null;
    target = { year: c.year, month: c.month, day: c.day };
  } else if (tomorrow) {
    const shifted = Number(clock.sc.timestampPlusInterval(clock.now, { day: 1 }));
    const c = clock.sc.timestampToDate(shifted);
    if (!Number.isFinite(shifted) || !c) return null;
    target = { year: c.year, month: c.month, day: c.day };
  } else if (anchorDue !== null) {
    const orig = clock.sc.timestampToDate(anchorDue);
    if (orig) target = { year: orig.year, month: orig.month, day: orig.day };
  }

  const hours = meridian ? [(hour % 12) + (meridian === "pm" ? 12 : 0)] : (hour > 12 ? [hour] : (hour === 0 ? [0] : [hour, hour + 12]));
  const candidates = [];
  for (const h of hours) {
    const ts = Number(clock.sc.dateToTimestamp({ ...target, hour: h, minute, second: 0 }));
    if (!Number.isFinite(ts)) continue;
    if (ts > clock.now) candidates.push(ts);
    else if (!dateMatch && !tomorrow && !relDays && anchorDue === null) {
      const next = Number(clock.sc.timestampPlusInterval(ts, { day: 1 }));
      if (Number.isFinite(next)) candidates.push(next);
    }
  }
  const due = Math.min(...candidates);
  return Number.isFinite(due) && due > clock.now && due - clock.now <= 366 * 86400 ? { due } : null;
}

/* ---------------- Per-Profile Private Memory Ledger ---------------- */
async function profileMemoryJournal(profile) {
  if (!game.user.isGM || !profile?.memoryJournalUuid) return null;
  if (!/^JournalEntry\.[^.]+$/.test(profile.memoryJournalUuid)) return null;
  const doc = await resolveUuid(profile.memoryJournalUuid);
  if (doc?.documentName !== "JournalEntry") return null;
  if (doc.getFlag?.(ID, "ledgerProfileId") !== profile.id) return null;
  return doc;
}
function profileMemoryJournalSync(profile) {
  if (!game.user.isGM || !profile?.memoryJournalUuid) return null;
  if (!/^JournalEntry\.[^.]+$/.test(profile.memoryJournalUuid)) return null;
  const doc = game.journal?.get(profile.memoryJournalUuid.split(".")[1]);
  if (!doc || doc.getFlag?.(ID, "ledgerProfileId") !== profile.id) return null;
  return doc;
}
async function ensureProfileMemoryJournal(profile) {
  if (!isActiveGM()) throw new Error("Active GM required to create a memory ledger.");
  const existing = await profileMemoryJournal(profile);
  if (existing) return existing;
  const doc = await JournalEntry.create({
    name: `Choom AI // ${profile.name} Ledger`,
    ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
    flags: { [ID]: { ledgerProfileId: profile.id } }
  });
  if (!doc) throw new Error("Foundry could not create the ledger Journal.");
  const list = getProfiles();
  const idx = list.findIndex((p) => p.id === profile.id);
  if (idx >= 0) {
    list[idx].memoryJournalUuid = doc.uuid;
    await saveProfiles(list);
  }
  return doc;
}
async function appendLedgerPage(profile, { flagKey, pageTitle, htmlBody, payload }) {
  const journal = await ensureProfileMemoryJournal(profile);
  const page = {
    name: pageTitle.slice(0, 120),
    type: "text",
    text: { content: htmlBody, format: 1 },
    ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
    flags: { [ID]: { [flagKey]: payload } }
  };
  const created = await journal.createEmbeddedDocuments("JournalEntryPage", [page]);
  if (!created?.length) throw new Error("Failed to append ledger page.");
  return payload;
}
function latestProfileReminders(profile) {
  const doc = profileMemoryJournalSync(profile);
  if (!doc) return [];
  const byTask = new Map();
  for (const page of doc.pages.contents) {
    const e = page.getFlag?.(ID, "reminderEvent");
    if (!e || e.version !== 1 || !e.taskId) continue;
    const prev = byTask.get(e.taskId);
    if (!prev || String(e.createdAt) >= String(prev.createdAt)) byTask.set(e.taskId, e);
  }
  return [...byTask.values()].sort((a, b) => a.due - b.due);
}
async function appendProfileReminder(profile, { taskId, sourceId, playerId, body, due, state, delivery = "private" }) {
  if (!["scheduled", "fired", "cancelled"].includes(state)) throw new Error("Invalid reminder state.");
  const cleanBody = cleanText(body, 260);
  if (!cleanBody || unsafeMarkup(cleanBody)) throw new Error("Unsafe reminder content.");
  const payload = {
    version: 1,
    profileId: profile.id,
    taskId: String(taskId),
    sourceId: String(sourceId ?? ""),
    playerId: String(playerId ?? ""),
    body: cleanBody,
    due: Number(due),
    state,
    delivery: delivery === "public" ? "public" : "private",
    createdAt: new Date().toISOString(),
    worldTime: currentWorldTime()
  };
  return appendLedgerPage(profile, {
    flagKey: "reminderEvent",
    pageTitle: `REMINDER ${state.toUpperCase()} — ${cleanBody.slice(0, 42)}`,
    htmlBody: `<p>${escapeHTML(state.toUpperCase())}: ${escapeHTML(cleanBody)} — ${escapeHTML(formatReminderTime(due))}</p>`,
    payload
  });
}
async function appendProfileMemory(profile, { kind = "fact", subject, body, sourceId = "" }) {
  const s = cleanText(subject, 90);
  const b = cleanText(body, MAX_MEMORY_BODY);
  if (!s || !b) throw new Error("Subject and body are required.");
  if (unsafeMarkup(s) || unsafeMarkup(b)) throw new Error("Executable markup is not allowed in memory.");
  const payload = {
    version: 1,
    kind: ["fact", "task", "device", "correction"].includes(kind) ? kind : "fact",
    subject: s,
    body: b,
    sourceId: cleanText(sourceId, 50),
    createdAt: new Date().toISOString(),
    worldTime: currentWorldTime()
  };
  return appendLedgerPage(profile, {
    flagKey: "memoryRecord",
    pageTitle: `${payload.kind.toUpperCase()} — ${s}`,
    htmlBody: `<p>${escapeHTML(b)}</p>`,
    payload
  });
}
function profileMemoryExcerpts(profile, query, limitChars) {
  const doc = profileMemoryJournalSync(profile);
  if (!doc) return "";
  const records = doc.pages.contents
    .map((p) => p.getFlag?.(ID, "memoryRecord"))
    .filter((r) => r && typeof r.body === "string")
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  if (!records.length) return "";
  const words = String(query ?? "").toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
  const scored = records.map((r) => {
    const hay = `${r.subject} ${r.body}`.toLowerCase();
    const score = words.reduce((acc, w) => acc + (hay.includes(w) ? 1 : 0), 0);
    return { r, score };
  }).sort((a, b) => b.score - a.score);
  const picked = scored.filter((x) => x.score > 0).slice(0, 6);
  const list = picked.length ? picked : scored.slice(0, 3);
  let out = "";
  for (const { r } of list) {
    const chunk = `[${r.kind.toUpperCase()} / ${r.subject} / ${r.worldTime || ""}]\n${r.body}\n\n`;
    if (out.length + chunk.length > limitChars) break;
    out += chunk;
  }
  return out.trim();
}
async function archiveProfileChat(profile, { sourceId, playerId, text, isPublic }) {
  if (!profile.enableChatArchive || !text) return;
  const doc = await ensureProfileMemoryJournal(profile);
  if (doc.pages.contents.some((p) => p.getFlag?.(ID, "chatEvent")?.sourceId === sourceId)) return;
  const payload = {
    version: 1,
    sourceId: String(sourceId),
    playerId: String(playerId),
    channel: isPublic ? "public" : "private",
    body: cleanText(text, MAX_INPUT),
    createdAt: new Date().toISOString(),
    worldTime: currentWorldTime()
  };
  await appendLedgerPage(profile, {
    flagKey: "chatEvent",
    pageTitle: `CHAT ${payload.channel.toUpperCase()} — ${String(sourceId).slice(0, 14)}`,
    htmlBody: `<p>${escapeHTML(payload.body)}</p>`,
    payload
  });
}

/* ---------------- Approved Compendiums & Journals ---------------- */
function approvedCorePackId(id) {
  const s = String(id ?? "");
  return /^(?:cyberpunk-red-core\.[a-z0-9_-]+|cyberpunk-red-dlc\.[a-z0-9_-]+|cpr-burst-fire\.burst-fire-items)$/i.test(s)
    && !/(?:^|[._-])internal(?:[._-]|$)/i.test(s);
}
function customPackChoices() {
  if (!game.user.isGM) return [];
  return [...(game.packs?.contents ?? [])]
    .filter((p) => p.documentName === "Item" && !approvedCorePackId(p.collection) && !/(?:^|[._-])internal(?:[._-]|$)/i.test(p.collection))
    .sort((a, b) => String(a.title).localeCompare(String(b.title)));
}
function activeItemPacks() {
  if (!game.user.isGM) return [];
  const ids = [];
  if (getGmConfig("allCoreItemPacks", true)) {
    for (const p of (game.packs?.contents ?? [])) {
      if (p.documentName === "Item" && approvedCorePackId(p.collection)) ids.push(p.collection);
    }
  }
  const extra = String(getGmConfig("extraItemPacks", "")).split(/[;,\n]/).map((s) => s.trim()).filter(Boolean);
  for (const id of extra.slice(0, MAX_CUSTOM_PACKS)) {
    if (game.packs?.get(id)?.documentName === "Item") ids.push(id);
  }
  return [...new Set(ids)].slice(0, MAX_CORE_PACKS).map((id) => game.packs.get(id)).filter(Boolean);
}
async function searchApprovedCatalog(query, maxChars = 2800) {
  const packs = activeItemPacks();
  if (!packs.length) return { text: "", matched: 0, status: "No Item compendiums enabled." };
  const stop = new Set(["the","and","for","with","what","how","much","price","cost","rate","can","you","tell","about","this","that","from","have"]);
  const terms = [...new Set(String(query ?? "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length >= 3 && !stop.has(w)))];
  if (!terms.length) return { text: "", matched: 0, status: "No search terms." };

  const hits = [];
  for (const pack of packs) {
    let idx;
    try { idx = await pack.getIndex({ fields: ["name", "type"] }); }
    catch { continue; }
    for (const entry of (idx.contents ?? [])) {
      if (!CATALOG_TYPES.has(entry.type)) continue;
      const lower = String(entry.name ?? "").toLowerCase();
      const score = terms.reduce((s, t) => s + (lower.includes(t) ? 10 : 0), 0) + (lower === terms.join(" ") ? 50 : 0);
      if (score > 0) hits.push({ pack, entry, score });
    }
  }
  hits.sort((a, b) => b.score - a.score || String(a.entry.name).localeCompare(String(b.entry.name)));
  const top = hits.slice(0, 6);
  const blocks = [];
  let used = 0;
  for (const row of top) {
    let doc;
    try { doc = await row.pack.getDocument(row.entry._id); } catch { continue; }
    if (!doc) continue;
    const sys = doc.system ?? {};
    const price = sys.price?.market ?? sys.price?.value ?? (typeof sys.price === "number" ? sys.price : null);
    const lines = [`Name: ${doc.name}`, `Type: ${doc.type}`];
    if (price !== null && price !== undefined) lines.push(`Price: ${price}`);
    if (sys.brand || sys.manufacturer) lines.push(`Brand: ${sys.brand ?? sys.manufacturer}`);
    if (sys.damage) lines.push(`Damage: ${sys.damage}`);
    if (sys.sp ?? sys.bodyLocation?.sp) lines.push(`SP: ${sys.sp ?? sys.bodyLocation?.sp}`);
    const block = lines.join("\n");
    if (used + block.length > maxChars) break;
    blocks.push(block);
    used += block.length + 10;
  }
  return {
    text: blocks.join("\n---\n"),
    matched: blocks.length,
    status: blocks.length ? `Matched ${blocks.length} item(s) across ${packs.length} approved pack(s).` : "No matching catalog items."
  };
}
async function readApprovedJournal(uuid, query, maxChars = 2400) {
  const s = String(uuid ?? "").trim();
  if (!s) return "";
  try {
    const doc = await resolveUuid(s);
    if (!doc || !["JournalEntry", "JournalEntryPage"].includes(doc.documentName)) return "";
    const pages = doc.documentName === "JournalEntry" ? doc.pages.contents : [doc];
    const words = String(query ?? "").toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
    const ranked = pages.filter((p) => p.type === "text").map((p) => {
      const txt = plainText(p.text?.content ?? "");
      const low = `${p.name} ${txt}`.toLowerCase();
      const score = words.reduce((acc, w) => acc + (low.includes(w) ? 1 : 0), 0);
      return { name: p.name, txt, score };
    }).filter((p) => p.txt).sort((a, b) => b.score - a.score);
    let out = "";
    for (const p of ranked.slice(0, 3)) {
      const chunk = `[${p.name}]\n${p.txt.slice(0, Math.min(1400, maxChars - out.length))}\n\n`;
      if (chunk.length < 20) break;
      out += chunk;
      if (out.length >= maxChars) break;
    }
    return out.trim();
  } catch { return ""; }
}

/* ---------------- Multi-Provider LLM Client (GM Only) ---------------- */
function activeContextWindow() {
  const n = Number(getGmConfig("contextWindow", 8192));
  return [4096, 8192, 16384, 32768].includes(n) ? n : 8192;
}
function activeThinkingBudget() {
  const n = Number(getGmConfig("thinkingBudget", 1024));
  return [0, 512, 1024, 2048, 4096].includes(n) ? n : 1024;
}
function contextBudgets() {
  const ctx = activeContextWindow();
  if (ctx >= 32768) return { lore: 6000, catalog: 4500, memory: 4000, rules: 2500, history: 10000, maxTurns: 24, turnCap: 1000 };
  if (ctx >= 16384) return { lore: 4000, catalog: 3500, memory: 2800, rules: 1800, history: 6000, maxTurns: 16, turnCap: 800 };
  if (ctx >= 8192)  return { lore: 2200, catalog: 2400, memory: 1600, rules: 1200, history: 3200, maxTurns: 12, turnCap: 600 };
  return { lore: 1100, catalog: 1400, memory: 900, rules: 700, history: 1600, maxTurns: 8, turnCap: 450 };
}
function isLoopbackHost(h) {
  const s = String(h || "").toLowerCase();
  return s === "localhost" || s === "127.0.0.1" || s === "[::1]" || s === "::1";
}
function isPrivateLanIPv4(h) {
  const m = String(h || "").match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const p = m.slice(1).map(Number);
  if (p.some((n) => n < 0 || n > 255)) return false;
  return p[0] === 10 || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168);
}
function activeProviderConfig() {
  const key = String(getGmConfig("backend", "lmstudio"));
  const cfg = PROVIDERS[key];
  if (!cfg) throw new Error(`Unknown provider: ${key}`);
  return { key, ...cfg };
}
function validatedEndpointUrl() {
  const provider = activeProviderConfig();
  const raw = String(getGmConfig("endpoint", "")).trim() || provider.defaultEndpoint;
  let url;
  try { url = new URL(raw); } catch { throw new Error(`Invalid URL for ${provider.label}.`); }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error("Endpoint URL must not include credentials, query params, or fragments.");
  }
  if (provider.type === "cloud") {
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:") {
      throw new Error(`${provider.label} requires an HTTPS endpoint.`);
    }
    if (provider.pinnedHostSuffix) {
      const suffix = provider.pinnedHostSuffix.toLowerCase();
      const sub = host.endsWith(suffix) ? host.slice(0, -suffix.length) : "";
      if (!sub || sub === "your-tunnel" || !/^[a-z0-9-]+$/i.test(sub)) {
        throw new Error(`${provider.label} requires a valid https://<subdomain>${suffix}${provider.requiredPath} URL.`);
      }
    } else if (host !== provider.pinnedHost) {
      throw new Error(`${provider.label} is pinned to https://${provider.pinnedHost}${provider.requiredPath}.`);
    }
    if (url.pathname !== provider.requiredPath) {
      throw new Error(`${provider.label} URL must end in ${provider.requiredPath}.`);
    }
    return url.toString();
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Local endpoint must use http:// or https://.");
  if (!isLoopbackHost(url.hostname)) {
    if (!getGmConfig("allowPrivateLan", false)) {
      throw new Error(`Host "${url.hostname}" is not localhost. Enable "Allow Private LAN Endpoints" in GM Console.`);
    }
    if (!isPrivateLanIPv4(url.hostname)) {
      throw new Error(`Refusing non-private host "${url.hostname}". Only localhost or RFC-1918 LAN IPs are allowed.`);
    }
  }
  if (url.pathname !== provider.requiredPath) {
    throw new Error(`${provider.label} URL must end in ${provider.requiredPath}.`);
  }
  return url.toString();
}

async function queryModel(messages, { modelOverride = "", replyLength = "compact", jsonOnly = false } = {}) {
  const provider = activeProviderConfig();
  const key = String(sessionApiKey || "").trim();
  if (provider.requireKey && !key) {
    throw new Error(`Enter a session API key for ${provider.label} in Choom AI Manager.`);
  }
  const model = String(modelOverride || getGmConfig("model", "")).trim();
  if (!model) throw new Error(`Set a Model ID for ${provider.label}.`);
  const targetUrl = validatedEndpointUrl();

  const ctxSize = activeContextWindow();
  const thinkingTokens = jsonOnly ? Math.min(512, activeThinkingBudget()) : activeThinkingBudget();
  const replyTokens = jsonOnly ? 160 : (replyLength === "standard" ? 360 : 200);
  const tokenBudget = replyTokens + thinkingTokens;

  const controller = new AbortController();
  activeControllers.add(controller);
  const timeout = setTimeout(() => controller.abort(), 90000);
  const headers = { "Content-Type": "application/json" };

  let body;
  if (provider.format === "anthropic") {
    headers["x-api-key"] = key;
    headers["anthropic-version"] = "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
    const sys = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
    const convo = messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role, content: m.content }));
    body = { model, max_tokens: tokenBudget, ...(sys ? { system: sys } : {}), messages: convo.length ? convo : [{ role: "user", content: "Hello." }] };
  } else if (provider.format === "ollama") {
    if (key && !DUMMY_LOCAL_KEYS.has(key.toLowerCase())) headers.Authorization = `Bearer ${key}`;
    body = { model, stream: false, messages, options: { temperature: jsonOnly ? 0.1 : 0.6, num_predict: tokenBudget, num_ctx: ctxSize } };
  } else {
    const sendKey = key && !(provider.type === "local" && !provider.requireKey && DUMMY_LOCAL_KEYS.has(key.toLowerCase()));
    if (sendKey) headers.Authorization = `Bearer ${key}`;
    const isOpenAiReasoning = provider.key === "openai" && /^(?:o1|o3|o4|gpt-5)/i.test(model);
    body = {
      model,
      messages,
      stream: false,
      ...(isOpenAiReasoning ? { max_completion_tokens: tokenBudget } : { temperature: jsonOnly ? 0.1 : 0.6, top_p: 0.9, max_tokens: tokenBudget }),
      ...(provider.format === "unsloth" && thinkingTokens > 0 ? { enable_thinking: true } : {}),
      ...(provider.format === "llama-server" ? { chat_template_kwargs: { enable_thinking: thinkingTokens > 0 } } : {})
      // Deliberately no tools, tool_choice, web search, or MCP.
    };
  }

  try {
    const res = await fetch(targetUrl, { method: "POST", headers, body: JSON.stringify(body), signal: controller.signal, redirect: "error", cache: "no-store" });
    if (!res.ok) throw new Error(`${provider.label} returned HTTP ${res.status}. Check endpoint, key, and model ID.`);
    const data = await res.json();
    let text = "";
    if (provider.format === "anthropic") {
      text = Array.isArray(data?.content) ? data.content.filter((b) => b?.type === "text").map((b) => b.text).join("") : "";
    } else if (provider.format === "ollama") {
      text = data?.message?.content ?? "";
    } else {
      text = data?.choices?.[0]?.message?.content ?? "";
    }
    const clean = String(text ?? "").trim();
    if (!clean) {
      const reasoning = String(data?.choices?.[0]?.message?.reasoning_content ?? "").trim();
      if (reasoning) {
        throw new Error(`${provider.label} spent all ${tokenBudget} tokens in hidden reasoning_content. Increase Thinking Headroom in GM Console or disable Thinking in ${provider.label}.`);
      }
      throw new Error(`${provider.label} returned an empty reply.`);
    }
    return clean.slice(0, MAX_REPLY);
  } catch (err) {
    if (err.name === "AbortError") throw new Error(isGlobalPaused() ? "Aborted by Global Pause." : `${provider.label} timed out after 90s.`);
    if (err instanceof TypeError) {
      throw new Error(`Could not reach ${provider.label}. Check server & CORS. Tip: ${provider.corsNote}`);
    }
    throw err;
  } finally {
    clearTimeout(timeout);
    activeControllers.delete(controller);
  }
}

/* ---------------- Sandboxed Structured Schedule Intent Router ---------------- */
function looksLikeScheduleCommand(text) {
  const q = String(text ?? "").trim();
  if (!q || q.length > 500) return false;
  return /\b(?:remind|reminder|schedule|calendar|agenda|appointment|meeting|alarm|timer|reschedule|cancel|move|shift)\b/i.test(q);
}
async function tryProfileScheduleIntent(profile, entry) {
  if (!profile.enableReminders || !looksLikeScheduleCommand(entry.question)) return false;
  const clock = reminderClock();
  const active = latestProfileReminders(profile).filter((r) => r.state === "scheduled");
  const publicAllowed = !entry.isPublic || profile.allowPublicSchedule !== false;
  const visible = publicAllowed ? active : active.filter((r) => r.delivery === "public");
  const listText = visible.length
    ? visible.map((r, i) => `${i + 1}. ${formatReminderTime(r.due)} — ${r.body}`).join("\n")
    : "(none)";

  const sys = `Classify if the user's message is a calendar/reminder command. Return ONE JSON object ONLY:
{"intent":"none|list|schedule|cancel|reschedule","index":0,"scope":"one|all","title":"","when":""}
Current in-world time: ${currentWorldTime()}
ACTIVE REMINDERS:
${listText}`;

  let plan = null;
  try {
    const raw = await queryModel([
      { role: "system", content: sys },
      { role: "user", content: entry.question }
    ], { modelOverride: profile.modelOverride, jsonOnly: true });
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) plan = JSON.parse(match[0]);
  } catch { return false; }

  if (!plan || !["list", "schedule", "cancel", "reschedule"].includes(plan.intent)) return false;

  if (plan.intent === "list") {
    const msg = visible.length
      ? visible.map((r) => `${formatReminderTime(r.due)} — ${r.body}`).join("; ")
      : "No active reminders scheduled.";
    await publishProfileReply(profile, entry, msg);
    return true;
  }
  if (!clock) {
    await publishProfileReply(profile, entry, "Calendar clock is unavailable right now.");
    return true;
  }
  if (plan.intent === "cancel") {
    if (!visible.length) {
      await publishProfileReply(profile, entry, "No matching active reminder to cancel.");
      return true;
    }
    if (plan.scope === "all") {
      for (const r of visible) {
        await appendProfileReminder(profile, { ...r, state: "cancelled", sourceId: `cancel-all-${entry.requestId}-${r.taskId}` });
      }
      await publishProfileReply(profile, entry, `Cleared all ${visible.length} active reminder(s).`);
      refreshGMConsole();
      return true;
    }
    const idx = Number(plan.index);
    const target = (idx >= 1 && idx <= visible.length) ? visible[idx - 1] : (visible.length === 1 ? visible[0] : null);
    if (!target) {
      await publishProfileReply(profile, entry, `Multiple reminders active (${visible.map((r, i) => `${i + 1}. ${r.body}`).join("; ")}). Which one should I cancel?`);
      return true;
    }
    await appendProfileReminder(profile, { ...target, state: "cancelled", sourceId: `cancel-${entry.requestId}` });
    await publishProfileReply(profile, entry, `Canceled reminder: ${target.body}.`);
    refreshGMConsole();
    return true;
  }
  if (plan.intent === "reschedule") {
    const idx = Number(plan.index);
    const target = (idx >= 1 && idx <= visible.length) ? visible[idx - 1] : (visible.length === 1 ? visible[0] : null);
    if (!target) {
      await publishProfileReply(profile, entry, "Which active reminder should I reschedule?");
      return true;
    }
    const parsed = parseWhen(plan.when || entry.question, clock, target.due);
    if (!parsed) {
      await publishProfileReply(profile, entry, `What new date/time should I move "${target.body}" to?`);
      return true;
    }
    const saved = await appendProfileReminder(profile, { ...target, due: parsed.due, state: "scheduled", sourceId: entry.requestId });
    await publishProfileReply(profile, entry, `Updated reminder: ${formatReminderTime(saved.due)} — ${saved.body}.`);
    refreshGMConsole();
    return true;
  }
  if (plan.intent === "schedule") {
    const parsed = parseWhen(plan.when || entry.question, clock);
    if (!parsed) {
      await publishProfileReply(profile, entry, "What date and time should I use for that reminder? Nothing scheduled yet.");
      return true;
    }
    const title = cleanText(plan.title || entry.question, 200);
    const saved = await appendProfileReminder(profile, {
      taskId: `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      sourceId: entry.requestId,
      playerId: entry.playerId,
      body: title,
      due: parsed.due,
      state: "scheduled",
      delivery: "private"
    });
    await publishProfileReply(profile, entry, `Reminder scheduled: ${formatReminderTime(saved.due)} — ${saved.body}.`);
    refreshGMConsole();
    return true;
  }
  return false;
}

async function checkAllDueReminders() {
  if (reminderDispatchBusy || isGlobalPaused() || !isActiveGM()) return;
  const clock = reminderClock();
  if (!clock) return;
  reminderDispatchBusy = true;
  try {
    for (const profile of getProfiles()) {
      if (!profile.enabled || !profile.enableReminders) continue;
      const dueItems = latestProfileReminders(profile).filter((r) => r.state === "scheduled" && r.due <= clock.now);
      for (const item of dueItems.slice(0, 6)) {
        const entry = {
          requestId: `rem:${profile.id}:${item.taskId}:${item.due}`,
          playerId: item.playerId,
          isPublic: item.delivery === "public",
          question: ""
        };
        try {
          await publishProfileReply(profile, entry, `Reminder: ${item.body} (scheduled for ${formatReminderTime(item.due)}).`);
          await appendProfileReminder(profile, { ...item, state: "fired", sourceId: `fire-${item.taskId}-${item.due}` });
          refreshGMConsole();
        } catch (err) {
          console.error(`${ID} | Reminder delivery error`, err);
        }
      }
    }
  } finally {
    reminderDispatchBusy = false;
  }
}

/* ---------------- Per-Profile History, Prompt Assembly & Publishing ---------------- */
function profileChatHistory(profile, playerId, isPublic, excludeId = "") {
  const b = contextBudgets();
  const ownerNorm = normalizeActorUuid(profile.ownerActorUuid);
  const linkedActor = actorFromUuidSync(profile.linkedActorUuid);
  const items = [];
  for (const m of game.messages.contents) {
    if (excludeId && m.id === excludeId) continue;
    const reply = m.getFlag?.(ID, "reply");
    if (reply && reply.profileId === profile.id && reply.playerId === playerId && (!isPublic || reply.isPublic)) {
      items.push({ role: "assistant", content: String(reply.text ?? "").slice(0, MAX_REPLY) });
      continue;
    }
    const req = m.getFlag?.(ID, "request");
    if (req && req.profileId === profile.id && messageUserId(m) === playerId && (!isPublic || req.isPublic)) {
      items.push({ role: "user", content: String(req.text ?? "").slice(0, MAX_INPUT) });
      continue;
    }
    const holo = m.getFlag?.(HOLO, "messenger");
    if (holo && linkedActor && normalizeActorUuid(holo.senderActorUuid) === ownerNorm
        && Array.isArray(holo.recipientActorIds) && holo.recipientActorIds.length === 1
        && String(holo.recipientActorIds[0]) === linkedActor.id && messageUserId(m) === playerId
        && (!isPublic || holo.whisperMode === "public")) {
      const div = document.createElement("div");
      div.innerHTML = m.content ?? "";
      const body = div.querySelector(".holophone-message-body");
      const txt = body ? plainText(body.innerHTML).slice(0, MAX_INPUT) : "";
      if (txt) items.push({ role: "user", content: txt });
    }
  }
  const kept = [];
  let used = 0;
  for (const msg of items.reverse()) {
    if (kept.length >= b.maxTurns || used >= b.history) break;
    const room = Math.min(b.turnCap, b.history - used);
    if (room < 60) break;
    const content = msg.content.slice(-room);
    kept.push({ role: msg.role, content });
    used += content.length;
  }
  return kept.reverse();
}

async function buildProfileSystemPrompt(profile, question, isPublic, gmContext = "") {
  const mode = profile.promptMode || "custom";
  const addendum = String(profile.gmAddendum ?? "").trim().slice(0, MAX_ADDENDUM);
  if (mode === "off") return addendum;

  const b = contextBudgets();
  const blocks = [];
  if (mode === "custom" && String(profile.personaPrompt ?? "").trim()) {
    blocks.push(String(profile.personaPrompt).trim().slice(0, MAX_CUSTOM_PROMPT));
  }
  if (addendum) blocks.push(`GM SESSION NOTES:\n${addendum}`);

  blocks.push(`IN-WORLD TIME: ${currentWorldTime()}`);
  blocks.push(profile.replyLength === "standard"
    ? "FORMAT: Plain text for in-world chat. Keep replies concise (2–4 sentences unless asked for detail)."
    : "FORMAT: Plain text for in-world chat. Keep replies crisp (1–2 sentences unless asked for detail).");

  if (!isPublic && profile.loreJournalUuid) {
    const lore = await readApprovedJournal(profile.loreJournalUuid, question, b.lore);
    if (lore) blocks.push(`APPROVED BACKGROUND:\n${lore}`);
  }
  if (!isPublic && profile.rulesJournalUuid) {
    const rules = await readApprovedJournal(profile.rulesJournalUuid, question, b.rules);
    if (rules) blocks.push(`APPROVED RULES REFERENCE:\n${rules}`);
  }
  if (!isPublic && profile.telemetryJournalUuid) {
    const tel = await readApprovedJournal(profile.telemetryJournalUuid, question, 1400);
    if (tel) blocks.push(`APPROVED TELEMETRY:\n${tel}`);
  }
  if (profile.enableCatalog) {
    const cat = await searchApprovedCatalog(question, b.catalog);
    if (cat.text) blocks.push(`APPROVED CATALOG MATCHES (${cat.status}):\n${cat.text}`);
  }
  if (!isPublic && profile.enableMemory) {
    const mem = profileMemoryExcerpts(profile, question, b.memory);
    if (mem) blocks.push(`APPROVED MEMORY LEDGER:\n${mem}`);
  }
  if (profile.enableReminders) {
    const active = latestProfileReminders(profile).filter((r) => r.state === "scheduled");
    const allowRead = !isPublic || profile.allowPublicSchedule !== false;
    const vis = allowRead ? active : active.filter((r) => r.delivery === "public");
    if (vis.length) {
      blocks.push(`ACTIVE REMINDERS:\n${vis.slice(0, 10).map((r) => `- ${formatReminderTime(r.due)}: ${r.body}`).join("\n")}`);
    }
  }
  if (gmContext) {
    blocks.push(`GM-APPROVED OBSERVATION FOR THIS TURN ONLY:\n${cleanText(gmContext, MAX_GM_INPUT)}`);
  }
  return blocks.join("\n\n");
}

async function publishProfileReply(profile, entry, text) {
  if (!isActiveGM()) throw new Error("Only the active GM can publish replies.");
  const clean = String(text ?? "").trim().slice(0, MAX_REPLY);
  if (!clean) throw new Error("Cannot publish an empty reply.");
  const ownerActor = actorFromUuidSync(profile.ownerActorUuid);
  const preset = CATEGORY_PRESETS[profile.category] ?? CATEGORY_PRESETS.agent;
  const theme = resolvedTheme();
  const isPublic = entry.isPublic === true;
  const avatar = escapeHTML(profile.avatar || DEFAULT_AVATAR);

  const html = `<div class="cam-chat-card" data-cam-theme="${theme}">
    <div class="cam-chat-head">
      <img src="${avatar}" alt="${escapeHTML(profile.name)}" />
      <div>
        <strong>${escapeHTML(profile.name)}</strong>
        <small>${escapeHTML(preset.subtitle)} · ${isPublic ? "PUBLIC CHANNEL" : "ENCRYPTED DIRECT"}</small>
      </div>
    </div>
    ${ownerActor ? `<div class="cam-chat-to">TO // ${escapeHTML(ownerActor.name)}</div>` : ""}
    <div class="cam-chat-body">${escapeHTML(clean).replace(/\r\n|\n/g, "<br>")}</div>
    <div class="cam-chat-foot">CHOOM AI MANAGER // ${theme === "2045" ? "2045 LINK" : theme === "citinet" ? "CITINET LINK" : "2077 LINK"}</div>
  </div>`;

  const whisper = isPublic ? [] : [...new Set([...gmUserIds(), ...(entry.playerId ? [entry.playerId] : [])])];
  const created = await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ alias: profile.name }),
    style: CONST.CHAT_MESSAGE_STYLES.IC,
    content: html,
    whisper,
    flags: {
      [ID]: {
        reply: {
          profileId: profile.id,
          requestId: entry.requestId,
          playerId: entry.playerId,
          text: clean,
          isPublic
        }
      }
    }
  });
  Hooks.callAll(`${ID}.reply`, {
    profileId: profile.id,
    profileName: profile.name,
    ownerActorUuid: profile.ownerActorUuid,
    text: clean,
    isPublic,
    messageId: created?.id ?? ""
  });
}

/* ---------------- Request Pipeline (Rate-Limited, Isolated, Pausable) ---------------- */
async function processRequest(profile, { requestId, playerId, question, isPublic }, regenerating = false, gmContext = "") {
  if (isGlobalPaused() || !isActiveGM() || cancelled.has(requestId)) return;
  if (!profile?.enabled) return;

  const entry = pending.get(requestId) ?? {
    requestId,
    profileId: profile.id,
    profileName: profile.name,
    playerId,
    playerName: game.users.get(playerId)?.name ?? "Player",
    question: cleanText(question, MAX_INPUT),
    isPublic: Boolean(isPublic),
    status: "Generating",
    reply: "",
    error: "",
    gmContext: ""
  };

  if (!regenerating && profile.enableChatArchive) {
    try { await archiveProfileChat(profile, { sourceId: requestId, playerId, text: entry.question, isPublic: entry.isPublic }); }
    catch (err) { console.warn(`${ID} | Archive failed`, err); }
  }

  if (!regenerating) {
    try {
      const handled = await tryProfileScheduleIntent(profile, entry);
      if (handled) return;
    } catch (err) { console.warn(`${ID} | Schedule router fallback`, err); }
  }

  if (profile.responseMode === "review" || regenerating) {
    pending.set(requestId, entry);
    refreshGMConsole();
  }

  try {
    const sys = await buildProfileSystemPrompt(profile, entry.question, entry.isPublic, gmContext);
    const history = profileChatHistory(profile, playerId, entry.isPublic, entry.requestId);
    const messages = [
      ...(sys ? [{ role: "system", content: sys }] : []),
      ...history,
      { role: "user", content: entry.question }
    ];
    const reply = await queryModel(messages, { modelOverride: profile.modelOverride, replyLength: profile.replyLength });
    if (cancelled.has(requestId) || isGlobalPaused()) return;

    const canAuto = profile.responseMode === "automatic" && (!entry.isPublic || profile.allowAutoPublic) && !regenerating;
    if (canAuto) {
      await publishProfileReply(profile, entry, reply);
      pending.delete(requestId);
    } else {
      entry.reply = reply;
      entry.status = "Awaiting GM approval";
      entry.error = "";
      pending.set(requestId, entry);
      ui.notifications.info(`Choom AI (${profile.name}): reply awaiting GM review.`);
    }
    refreshGMConsole();
  } catch (err) {
    if (cancelled.has(requestId)) return;
    entry.status = "Error";
    entry.error = err?.message ?? "Unknown model error";
    entry.reply = "";
    pending.set(requestId, entry);
    refreshGMConsole();
  }
}

function enqueueIncoming(profile, { requestId, playerId, question, isPublic }) {
  if (isGlobalPaused() || !isActiveGM()) return false;
  if (!profile?.enabled) return false;
  if (processed.has(requestId)) return false;
  const user = game.users.get(playerId);
  if (!user || user.isGM || !userOwnsProfile(profile, user)) return false;

  const now = Date.now();
  const calls = (rateTracker.get(playerId) ?? []).filter((t) => now - t < 60_000);
  if (calls.length >= 6) {
    ui.notifications.warn(`Choom AI Manager: rate-limited ${user.name} (6 req/min).`);
    return false;
  }
  calls.push(now);
  rateTracker.set(playerId, calls);

  processed.add(requestId);
  if (processed.size > 600) processed.clear();
  cancelled.delete(requestId);

  workQueue = workQueue
    .then(() => processRequest(profile, { requestId, playerId, question, isPublic }))
    .catch((err) => console.error(`${ID} | queue error`, err));
  return true;
}

/* ---------------- Unified ChatMessage Security Validator & Input Adapters ---------------- */
function verifyInboundChatMessage(message, profile, { expectedPublic = null } = {}) {
  if (isGlobalPaused() || !isActiveGM()) return null;
  if (!message || !profile || !profile.enabled) return null;
  if (message.getFlag?.(ID, "reply")) return null;
  if (message.blind === true) return null;

  const authorId = messageUserId(message);
  const author = game.users.get(authorId);
  if (!author || author.isGM || !userOwnsProfile(profile, author)) return null;

  const whispers = Array.isArray(message.whisper) ? message.whisper.map(String).filter(Boolean) : [];
  let actualPublic = false;
  if (whispers.length === 0) {
    actualPublic = true;
  } else {
    // Private messages must be GM-only whispers (active GM included; no third-party players).
    if (!whispers.includes(game.user.id)) return null;
    if (whispers.some((uid) => uid !== authorId && !game.users.get(uid)?.isGM)) return null;
    actualPublic = false;
  }

  // Fail closed if an adapter flag contradicts Foundry's actual ChatMessage visibility.
  if (expectedPublic !== null && Boolean(expectedPublic) !== actualPublic) return null;

  return { requestId: message.id, playerId: authorId, isPublic: actualPublic };
}

function resolveVerifiedInboundFromMessage(message, profiles) {
  if (!message || !Array.isArray(profiles) || !profiles.length) return null;
  if (message.getFlag?.(ID, "reply")) return null;

  // 1. Built-in Player Direct Link request flag
  const directReq = message.getFlag?.(ID, "request");
  if (directReq?.profileId && typeof directReq.text === "string" && directReq.text.trim()) {
    const profile = profiles.find((p) => p.id === directReq.profileId);
    const verified = verifyInboundChatMessage(message, profile, { expectedPublic: Boolean(directReq.isPublic) });
    const question = cleanText(directReq.text, MAX_INPUT);
    return verified && question ? { profile, ...verified, question } : null;
  }

  // 2. Holophone Messenger adapter (optional)
  const holo = message.getFlag?.(HOLO, "messenger");
  if (holo && ["gm", "public"].includes(holo.whisperMode)) {
    const senderNorm = normalizeActorUuid(holo.senderActorUuid);
    const recipients = Array.isArray(holo.recipientActorIds) ? holo.recipientActorIds.map(String) : [];
    if (recipients.length === 1 && !(Array.isArray(holo.relayAliases) && holo.relayAliases.length)) {
      const profile = profiles.find((p) => {
        const linked = actorFromUuidSync(p.linkedActorUuid);
        return linked && linked.id === recipients[0] && normalizeActorUuid(p.ownerActorUuid) === senderNorm;
      });
      const verified = verifyInboundChatMessage(message, profile, { expectedPublic: holo.whisperMode === "public" });
      if (verified) {
        const div = document.createElement("div");
        div.innerHTML = message.content ?? "";
        const body = div.querySelector(".holophone-message-body");
        const question = body ? cleanText(plainText(body.innerHTML), MAX_INPUT) : "";
        return question ? { profile, ...verified, question } : null;
      }
    }
    return null;
  }

  // 3. Custom third-party messenger flag namespace (optional blank setting)
  const customNs = String(getGmConfig("customHookFlagNamespace", "")).trim();
  if (customNs && customNs !== ID && customNs !== HOLO) {
    const meta = message.getFlag?.(customNs, "message") ?? message.flags?.[customNs];
    if (meta && typeof meta === "object") {
      const targetId = String(meta.profileId ?? "").trim();
      const targetHandle = sanitizeHandle(meta.handle ?? meta.target ?? "", "");
      const profile = targetId
        ? profiles.find((p) => p.id === targetId)
        : (targetHandle ? profiles.find((p) => sanitizeHandle(p.handle, "") === targetHandle) : null);
      const expectedPublic = typeof meta.isPublic === "boolean" ? meta.isPublic : null;
      const verified = verifyInboundChatMessage(message, profile, { expectedPublic });
      const question = cleanText(typeof meta.text === "string" && meta.text.trim() ? meta.text : plainText(message.content ?? ""), MAX_INPUT);
      return verified && question ? { profile, ...verified, question } : null;
    }
  }

  // 4. Native Foundry chat trigger: "@handle message" or "/ai handle message"
  const raw = plainText(message.content ?? "");
  const m = raw.match(/^(?:\/ai\s+|@)([a-z0-9_-]{2,24})[:,]?\s+([\s\S]+)$/i);
  if (m) {
    const profile = profiles.find((p) => sanitizeHandle(p.handle, "") === sanitizeHandle(m[1], ""));
    const verified = verifyInboundChatMessage(message, profile);
    const question = cleanText(m[2], MAX_INPUT);
    return verified && question ? { profile, ...verified, question } : null;
  }

  return null;
}

function routeChatMessage(message) {
  if (isGlobalPaused() || !isActiveGM()) return;
  const profiles = getProfiles().filter((p) => p.enabled);
  const resolved = resolveVerifiedInboundFromMessage(message, profiles);
  if (resolved) {
    enqueueIncoming(resolved.profile, {
      requestId: resolved.requestId,
      playerId: resolved.playerId,
      question: resolved.question,
      isPublic: resolved.isPublic
    });
  }
}

/* ---------------- Player Switcher Drawer (Multi-AI per Player) ---------------- */
async function sendPlayerDirectMessage(profileId, text, isPublic = false) {
  const profile = getProfileById(profileId);
  if (!profile || !profile.enabled) throw new Error("Selected AI profile is not available.");
  if (!userOwnsProfile(profile, game.user)) throw new Error("You do not have OWNER permission on this AI's actor.");
  const clean = cleanText(text, MAX_INPUT);
  if (!clean) throw new Error("Enter a message first.");
  if (isGlobalPaused()) throw new Error("Choom AI Manager is currently paused by the GM.");

  const owner = actorFromUuidSync(profile.ownerActorUuid);
  const theme = resolvedTheme();
  const html = `<div class="cam-chat-card" data-cam-theme="${theme}">
    <div class="cam-chat-head">
      <div><strong>${escapeHTML(owner?.name ?? game.user.name)} → ${escapeHTML(profile.name)}</strong>
      <small>${isPublic ? "PUBLIC CHANNEL" : "PRIVATE DIRECT MESSAGE"}</small></div>
    </div>
    <div class="cam-chat-body">${escapeHTML(clean).replace(/\r\n|\n/g, "<br>")}</div>
  </div>`;

  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: owner ?? undefined }),
    style: CONST.CHAT_MESSAGE_STYLES.IC,
    content: html,
    whisper: isPublic ? [] : [...new Set([...gmUserIds(), game.user.id])],
    flags: { [ID]: { request: { profileId: profile.id, text: clean, isPublic: Boolean(isPublic) } } }
  });
}

function playerDrawerHTML() {
  const theme = resolvedTheme();
  const owned = profilesForUser(game.user);
  const paused = isGlobalPaused();
  return `<div class="cam-root" data-cam-theme="${theme}">
    <div class="cam-header">
      <div class="cam-header-title">
        <h2>CHOOM AI // DIRECT LINK</h2>
        <p>${owned.length} active AI profile${owned.length === 1 ? "" : "s"} linked to your character(s)</p>
      </div>
    </div>
    ${paused ? `<div class="cam-paused-banner">AI links are currently paused by the GM.</div>` : ""}
    ${!owned.length
      ? `<p class="cam-help">No active AI profiles are assigned to your owned character(s) yet. Ask your GM to link an Agent, Weapon, or Item profile in Choom AI Manager.</p>`
      : `<label class="cam-field"><span>Select AI Target</span>
          <select class="cam-player-profile">
            ${owned.map((p) => `<option value="${escapeHTML(p.id)}">${escapeHTML(p.name)} [${escapeHTML((CATEGORY_PRESETS[p.category]?.label) ?? p.category)}] (@${escapeHTML(p.handle)})</option>`).join("")}
          </select>
        </label>
        <label class="cam-field"><span>Message</span>
          <textarea class="cam-player-text" rows="3" maxlength="${MAX_INPUT}" placeholder="Type your message to the selected AI…"></textarea>
        </label>
        <div class="cam-row">
          <label class="cam-check"><input type="checkbox" class="cam-player-public" /> Send publicly to table (unchecked = private whisper)</label>
          <button type="button" class="cam-player-send" ${paused ? "disabled" : ""}>Send Message</button>
        </div>`
    }
  </div>`;
}

function bindPlayerDrawer(root) {
  if (!root) return;
  root.querySelector(".cam-player-send")?.addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    const profileId = String(root.querySelector(".cam-player-profile")?.value ?? "");
    const textEl = root.querySelector(".cam-player-text");
    const isPublic = Boolean(root.querySelector(".cam-player-public")?.checked);
    const text = String(textEl?.value ?? "").trim();
    if (!text) return ui.notifications.warn("Enter a message first.");
    if (btn) btn.disabled = true;
    try {
      await sendPlayerDirectMessage(profileId, text, isPublic);
      if (textEl) textEl.value = "";
    } catch (err) {
      ui.notifications.error(`Choom AI: ${err.message}`);
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

/* ---------------- GM Console UI (ApplicationV2 + AppV1 Fallback) ---------------- */
function gmConsoleHTML() {
  const theme = resolvedTheme();
  const paused = isGlobalPaused();
  const profiles = getProfiles();
  if (!selectedProfileId || !profiles.some((p) => p.id === selectedProfileId)) {
    selectedProfileId = profiles[0]?.id ?? "";
  }
  const activeProfile = profiles.find((p) => p.id === selectedProfileId) ?? null;
  const provider = activeProviderConfig();
  const actors = [...(game.actors?.contents ?? [])].sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const journals = [...(game.journal?.contents ?? [])].sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const actorOpts = (selected) => `<option value="">— None —</option>` + actors.map((a) => `<option value="${escapeHTML(a.uuid)}" ${normalizeActorUuid(selected) === a.uuid ? "selected" : ""}>${escapeHTML(a.name)} (${escapeHTML(a.type)})</option>`).join("");
  const journalOpts = (selected) => `<option value="">— None —</option>` + journals.map((j) => `<option value="${escapeHTML(j.uuid)}" ${selected === j.uuid ? "selected" : ""}>${escapeHTML(j.name)}</option>`).join("");

  const extraSaved = new Set(String(getGmConfig("extraItemPacks", "")).split(/[;,\n]/).map((s) => s.trim()).filter(Boolean));
  const extraOpts = customPackChoices().map((p) => `<option value="${escapeHTML(p.collection)}" ${extraSaved.has(p.collection) ? "selected" : ""}>${escapeHTML(p.title)} (${escapeHTML(p.collection)})</option>`).join("");

  const profileReminders = activeProfile ? latestProfileReminders(activeProfile).filter((r) => r.state === "scheduled") : [];

  return `<div class="cam-root" data-cam-theme="${theme}">
    <header class="cam-header">
      <div class="cam-header-title">
        <div class="cam-header-kicker">MULTI-PROFILE AI COMPANION ENGINE // v${VERSION}</div>
        <h2>CHOOM AI MANAGER</h2>
      </div>
      <div class="cam-header-controls">
        <select class="cam-theme-select" title="UI & Chat Card Theme">
          <option value="2077" ${safeSetting("themeMode", "2077") === "2077" ? "selected" : ""}>Theme: 2077 (Choom Trade)</option>
          <option value="2045" ${safeSetting("themeMode", "2077") === "2045" ? "selected" : ""}>Theme: 2045 RED (Bodega)</option>
          <option value="citinet" ${safeSetting("themeMode", "2077") === "citinet" ? "selected" : ""}>Theme: CitiNet (Neutral)</option>
          <option value="holophone" ${safeSetting("themeMode", "2077") === "holophone" ? "selected" : ""}>Theme: Match Holophone</option>
        </select>
        <button type="button" class="cam-pause-btn ${paused ? "is-paused" : ""}">${paused ? "▶ RESUME ALL AIs" : "⏸ GLOBAL PAUSE"}</button>
      </div>
    </header>

    ${paused ? `<div class="cam-paused-banner">⏸ GLOBAL PAUSE ACTIVE — All AI chat routing, model requests, and scheduled reminders are muted.</div>` : ""}

    <div class="cam-status-strip">
      <div><span>PROFILES</span><b>${profiles.filter((p) => p.enabled).length} / ${profiles.length} active</b></div>
      <div><span>PROVIDER</span><b>${escapeHTML(provider.label)}</b></div>
      <div><span>CONTEXT / THINK</span><b>${Math.round(activeContextWindow() / 1024)}K · ${activeThinkingBudget() ? `+${activeThinkingBudget()}` : "Off"}</b></div>
      <div><span>CLOCK / HOLOPHONE</span><b>${reminderClock() ? "Calendar OK" : "No Clock"} · ${game.modules.get(HOLO)?.active ? "Holophone OK" : "Standalone"}</b></div>
    </div>

    <details class="cam-section" open>
      <summary><span>1. AI PROFILES (AGENTS, WEAPONS, ITEMS &amp; NPCs)</span><small>${profiles.length} CONFIGURED</small></summary>
      <p class="cam-help">A single player can own multiple active profiles (e.g., an Agent, a Smartgun, and a Terminal). Each profile has its own blank prompt, capability toggles, history, and private memory ledger.</p>
      <div class="cam-row">
        <select class="cam-new-category">
          ${Object.entries(CATEGORY_PRESETS).map(([k, v]) => `<option value="${k}">${escapeHTML(v.label)}</option>`).join("")}
        </select>
        <button type="button" class="cam-profile-add">+ Create AI Profile</button>
      </div>
      <div class="cam-profile-bar">
        ${profiles.length
          ? profiles.map((p) => `<button type="button" class="cam-profile-pill ${p.id === selectedProfileId ? "is-active" : ""}" data-cam-select-profile="${escapeHTML(p.id)}">
              <span>${escapeHTML(p.name)}</span>
              <span class="cam-badge ${p.enabled ? "" : "is-off"}">${escapeHTML(p.category)}${p.enabled ? "" : " · OFF"}</span>
            </button>`).join("")
          : `<p class="cam-help">No profiles yet. Click <b>+ Create AI Profile</b> to set up your first companion.</p>`}
      </div>

      ${activeProfile ? `
      <div class="cam-subcard" data-cam-editing="${escapeHTML(activeProfile.id)}">
        <h4>Editing Profile: ${escapeHTML(activeProfile.name)} (@${escapeHTML(activeProfile.handle)})</h4>
        <div class="cam-grid-3">
          <label class="cam-field"><span>Display Name</span><input type="text" class="cam-p-name" maxlength="60" value="${escapeHTML(activeProfile.name)}" /></label>
          <label class="cam-field"><span>Chat Handle (@handle / /ai)</span><input type="text" class="cam-p-handle" maxlength="24" value="${escapeHTML(activeProfile.handle)}" /></label>
          <label class="cam-field"><span>Category</span>
            <select class="cam-p-category">${Object.entries(CATEGORY_PRESETS).map(([k, v]) => `<option value="${k}" ${activeProfile.category === k ? "selected" : ""}>${escapeHTML(v.label)}</option>`).join("")}</select>
          </label>
        </div>
        <div class="cam-grid-2">
          <label class="cam-field"><span>Owner PC Actor (Required — enforces permissions)</span>
            <select class="cam-p-owner">${actorOpts(activeProfile.ownerActorUuid)}</select>
          </label>
          <label class="cam-field"><span>Linked NPC Actor (Optional — for Holophone routing)</span>
            <select class="cam-p-linked">${actorOpts(activeProfile.linkedActorUuid)}</select>
          </label>
        </div>
        <div class="cam-grid-2">
          <label class="cam-field"><span>Avatar Image Path</span><input type="text" class="cam-p-avatar" maxlength="240" value="${escapeHTML(activeProfile.avatar || DEFAULT_AVATAR)}" /></label>
          <label class="cam-field"><span>Model ID Override (optional — blank uses Global Model)</span><input type="text" class="cam-p-model" maxlength="160" value="${escapeHTML(activeProfile.modelOverride || "")}" placeholder="Leave blank for global model" /></label>
        </div>
        <div class="cam-grid-3">
          <label class="cam-field"><span>Response Mode</span>
            <select class="cam-p-respmode">
              <option value="review" ${activeProfile.responseMode !== "automatic" ? "selected" : ""}>GM Review (safe default)</option>
              <option value="automatic" ${activeProfile.responseMode === "automatic" ? "selected" : ""}>Automatic (private)</option>
            </select>
          </label>
          <label class="cam-field"><span>Prompt Mode</span>
            <select class="cam-p-promptmode">
              <option value="custom" ${activeProfile.promptMode === "custom" ? "selected" : ""}>Custom Persona + Context</option>
              <option value="context-only" ${activeProfile.promptMode === "context-only" ? "selected" : ""}>Context Only (fine-tuned model)</option>
              <option value="off" ${activeProfile.promptMode === "off" ? "selected" : ""}>Prompts OFF (raw model)</option>
            </select>
          </label>
          <label class="cam-field"><span>Reply Length</span>
            <select class="cam-p-length">
              <option value="compact" ${activeProfile.replyLength !== "standard" ? "selected" : ""}>Compact (1–2 sentences)</option>
              <option value="standard" ${activeProfile.replyLength === "standard" ? "selected" : ""}>Standard (2–4 sentences)</option>
            </select>
          </label>
        </div>
        <div class="cam-row">
          <label class="cam-check"><input type="checkbox" class="cam-p-enabled" ${activeProfile.enabled ? "checked" : ""} /> Profile Enabled</label>
          <label class="cam-check"><input type="checkbox" class="cam-p-reminders" ${activeProfile.enableReminders ? "checked" : ""} /> Reminders / Calendar</label>
          <label class="cam-check"><input type="checkbox" class="cam-p-catalog" ${activeProfile.enableCatalog ? "checked" : ""} /> Catalog Lookup</label>
          <label class="cam-check"><input type="checkbox" class="cam-p-memory" ${activeProfile.enableMemory ? "checked" : ""} /> Private Memory Ledger</label>
          <label class="cam-check"><input type="checkbox" class="cam-p-archive" ${activeProfile.enableChatArchive ? "checked" : ""} /> Archive Chat</label>
          <label class="cam-check"><input type="checkbox" class="cam-p-autopub" ${activeProfile.allowAutoPublic ? "checked" : ""} /> Auto-Send Public</label>
        </div>
        <div class="cam-grid-3">
          <label class="cam-field"><span>Approved Background Journal</span><select class="cam-p-lore">${journalOpts(activeProfile.loreJournalUuid)}</select></label>
          <label class="cam-field"><span>Approved Rules Journal</span><select class="cam-p-rules">${journalOpts(activeProfile.rulesJournalUuid)}</select></label>
          <label class="cam-field"><span>Approved Telemetry Journal</span><select class="cam-p-telemetry">${journalOpts(activeProfile.telemetryJournalUuid)}</select></label>
        </div>
        <label class="cam-field"><span>Persona &amp; Speaking Prompt (Blank by default — write your own character voice)</span>
          <textarea class="cam-p-persona" rows="5" maxlength="${MAX_CUSTOM_PROMPT}" placeholder="Describe this AI's personality, speaking style, and in-world boundaries. Leave blank for raw fine-tuned models.">${escapeHTML(activeProfile.personaPrompt || "")}</textarea>
        </label>
        <label class="cam-field"><span>Short GM Session Notes (optional — appended every turn)</span>
          <textarea class="cam-p-addendum" rows="2" maxlength="${MAX_ADDENDUM}" placeholder="e.g., Currently low on battery or mid-gig.">${escapeHTML(activeProfile.gmAddendum || "")}</textarea>
        </label>
        <div class="cam-row">
          <button type="button" class="cam-profile-save">Save Profile</button>
          <button type="button" class="cam-profile-ledger">Create / Open Private Ledger</button>
          <button type="button" class="cam-profile-delete cam-btn-danger">Delete Profile…</button>
        </div>
        ${activeProfile.enableReminders ? `
          <div class="cam-subcard">
            <h4>Active Reminders for ${escapeHTML(activeProfile.name)} (${profileReminders.length})</h4>
            ${profileReminders.length
              ? profileReminders.map((r) => `<div class="cam-appt-row">
                  <strong>${escapeHTML(formatReminderTime(r.due))}</strong>
                  <span>${escapeHTML(r.body)}</span>
                  <div class="cam-row"><button type="button" data-cam-cancel-rem="${escapeHTML(r.taskId)}">Cancel</button></div>
                </div>`).join("")
              : `<p class="cam-help">No active reminders scheduled for this profile.</p>`}
          </div>` : ""}
      </div>` : ""}
    </details>

    <details class="cam-section">
      <summary><span>2. PROVIDER, CONTEXT &amp; THINKING</span><small>${escapeHTML(provider.label)} · ${Math.round(activeContextWindow() / 1024)}K CTX</small></summary>
      <p class="cam-help cam-provider-hint">${escapeHTML(provider.corsNote)}</p>
      <div class="cam-grid-2">
        <label class="cam-field"><span>Provider</span>
          <select class="cam-backend">${Object.entries(PROVIDERS).map(([k, v]) => `<option value="${k}" ${getGmConfig("backend", "lmstudio") === k ? "selected" : ""}>${escapeHTML(v.label)}</option>`).join("")}</select>
        </label>
        <label class="cam-field"><span>Default Model ID</span>
          <input type="text" class="cam-model" maxlength="160" value="${escapeHTML(String(getGmConfig("model", "")))}" />
        </label>
      </div>
      <label class="cam-field"><span>API Endpoint URL</span>
        <input type="text" class="cam-endpoint" maxlength="240" value="${escapeHTML(String(getGmConfig("endpoint", "")))}" />
      </label>
      <div class="cam-grid-2">
        <label class="cam-field"><span>Context Window Budget</span>
          <select class="cam-ctx">
            <option value="4096" ${activeContextWindow() === 4096 ? "selected" : ""}>4K — Low (~8 turns)</option>
            <option value="8192" ${activeContextWindow() === 8192 ? "selected" : ""}>8K — Balanced (~12 turns)</option>
            <option value="16384" ${activeContextWindow() === 16384 ? "selected" : ""}>16K — High (~16 turns)</option>
            <option value="32768" ${activeContextWindow() === 32768 ? "selected" : ""}>32K — Multi-GPU / Cloud (~24 turns)</option>
          </select>
        </label>
        <label class="cam-field"><span>Thinking / Reasoning Token Headroom</span>
          <select class="cam-think">
            <option value="0" ${activeThinkingBudget() === 0 ? "selected" : ""}>Off (0 extra)</option>
            <option value="512" ${activeThinkingBudget() === 512 ? "selected" : ""}>Light (+512 tokens)</option>
            <option value="1024" ${activeThinkingBudget() === 1024 ? "selected" : ""}>Standard (+1,024 tokens)</option>
            <option value="2048" ${activeThinkingBudget() === 2048 ? "selected" : ""}>Deep (+2,048 tokens)</option>
            <option value="4096" ${activeThinkingBudget() === 4096 ? "selected" : ""}>Max (+4,096 tokens)</option>
          </select>
        </label>
      </div>
      <p class="cam-help"><b>Hardware note:</b> Context tiers assume a ~9B local model at Q8_0 quantization (e.g., Qwen3.5-9B-Q8_0) as a baseline. Smaller quants (Q4_K_M), smaller models, or cloud APIs can comfortably run higher context tiers.</p>
      <label class="cam-check"><input type="checkbox" class="cam-lan" ${getGmConfig("allowPrivateLan", false) ? "checked" : ""} /> Allow Private LAN Endpoints (RFC-1918 IPs like 192.168.x.x / 10.x.x.x)</label>
      <div class="cam-row">
        <button type="button" class="cam-conn-save">Save Provider Settings</button>
        <button type="button" class="cam-conn-defaults cam-btn-muted">Fill Provider Defaults</button>
        <button type="button" class="cam-conn-test">Test Model Connection</button>
      </div>
      <pre class="cam-pre cam-test-out"></pre>
      <div class="cam-subcard">
        <h4>Session-Only API Key (GM Browser Memory Only — Never Saved to World)</h4>
        <div class="cam-row">
          <input type="password" class="cam-key-input" placeholder="Paste API key for this session" autocomplete="off" style="flex:1" />
          <button type="button" class="cam-key-set">Use Key</button>
          <button type="button" class="cam-key-clear cam-btn-muted">Forget Key</button>
        </div>
        <p class="cam-help cam-key-status">${sessionApiKey ? "Session API key loaded in GM browser memory." : "No session API key loaded."}</p>
      </div>
    </details>

    <details class="cam-section">
      <summary><span>3. APPROVED COMPENDIUMS &amp; MESSENGER HOOKS</span><small>${activeItemPacks().length} PACKS</small></summary>
      <div class="cam-subcard">
        <h4>A. Read-Only Item Compendiums (Shared Allowlist)</h4>
        <label class="cam-check"><input type="checkbox" class="cam-all-core" ${getGmConfig("allCoreItemPacks", true) ? "checked" : ""} /> Auto-include CPR Core, CPR DLC (v13+), and Burst Fire Item packs</label>
        <label class="cam-field"><span>Additional Custom Item Packs (Ctrl-click, up to 64)</span>
          <select class="cam-extra-packs" multiple size="5">${extraOpts}</select>
        </label>
        <div class="cam-row">
          <button type="button" class="cam-packs-save">Save Compendium Allowlist</button>
          <input type="text" class="cam-cat-query" value="${escapeHTML(catalogPreview.query)}" placeholder="Test item lookup…" style="flex:1" />
          <button type="button" class="cam-cat-test">Test Lookup</button>
        </div>
        <pre class="cam-pre cam-cat-out">${escapeHTML(catalogPreview.output)}</pre>
      </div>
      <div class="cam-subcard">
        <h4>B. Third-Party Messenger Hook Integration (Optional)</h4>
        <p class="cam-help">Holophone and native Foundry chat (<code>@handle</code> / <code>/ai handle</code> / Player Drawer) work automatically. Custom inbound hooks strictly require a Foundry <code>messageId</code>: target profile, author ownership, whisper visibility, and message text are verified directly from <code>game.messages</code>. Socket-only modules can call <code>game.choomAiManager.send({ handle, text, isPublic })</code> from the player client.</p>
        <div class="cam-grid-2">
          <label class="cam-field"><span>Custom Chat Flag Namespace (blank = off)</span>
            <input type="text" class="cam-hook-ns" maxlength="64" value="${escapeHTML(String(getGmConfig("customHookFlagNamespace", "")))}" placeholder="e.g. my-messenger-module" />
          </label>
          <label class="cam-field"><span>Custom Inbound Hook Name (namespaced, blank = off)</span>
            <input type="text" class="cam-hook-ev" maxlength="64" value="${escapeHTML(String(getGmConfig("customHookEventName", "")))}" placeholder="e.g. myMessenger.messageSent" />
          </label>
        </div>
        <div class="cam-row"><button type="button" class="cam-hooks-save">Save Hook Settings</button></div>
      </div>
    </details>

    <details class="cam-section" open>
      <summary><span>4. GM REVIEW QUEUE</span><small>${pending.size} PENDING</small></summary>
      ${!pending.size
        ? `<p class="cam-help">No drafts waiting for review.</p>`
        : [...pending.values()].map((d) => `<div class="cam-draft" data-cam-draft="${escapeHTML(d.requestId)}">
            <div class="cam-row" style="justify-content:space-between">
              <strong>${escapeHTML(d.profileName)} ← ${escapeHTML(d.playerName)} (${d.isPublic ? "PUBLIC" : "PRIVATE"})</strong>
              <small>${escapeHTML(d.status)}</small>
            </div>
            <blockquote>${escapeHTML(d.question)}</blockquote>
            <textarea class="cam-draft-reply" rows="3" maxlength="${MAX_REPLY}" ${d.status === "Generating" ? "disabled" : ""}>${escapeHTML(d.reply || "")}</textarea>
            <textarea class="cam-draft-gm" rows="2" maxlength="${MAX_GM_INPUT}" placeholder="Optional one-turn GM-approved observation…">${escapeHTML(d.gmContext || "")}</textarea>
            ${d.error ? `<p class="cam-error">${escapeHTML(d.error)}</p>` : ""}
            <div class="cam-row">
              <button type="button" data-cam-action="approve" ${!d.reply || d.status === "Generating" ? "disabled" : ""}>Approve &amp; Send</button>
              <button type="button" data-cam-action="regen" ${d.status === "Generating" ? "disabled" : ""}>Regenerate</button>
              <button type="button" data-cam-action="gmdata" ${d.status === "Generating" ? "disabled" : ""}>Generate w/ GM Data</button>
              <button type="button" data-cam-action="reject" class="cam-btn-danger">Discard</button>
            </div>
          </div>`).join("")}
    </details>
  </div>`;
}

function bindGMConsole(root) {
  if (!root) return;

  root.querySelector(".cam-theme-select")?.addEventListener("change", async (event) => {
    await game.settings.set(ID, "themeMode", event.currentTarget.value);
    refreshGMConsole();
    refreshPlayerDrawer();
  });

  root.querySelector(".cam-pause-btn")?.addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    if (btn) btn.disabled = true;
    try { await setGlobalPaused(!isGlobalPaused()); }
    catch (err) { ui.notifications.error(err.message); if (btn) btn.disabled = false; }
  });

  root.querySelector(".cam-profile-add")?.addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    const cat = String(root.querySelector(".cam-new-category")?.value ?? "agent");
    const list = getProfiles();
    if (list.length >= MAX_PROFILES) return ui.notifications.warn(`Maximum ${MAX_PROFILES} profiles reached.`);
    const created = defaultProfile(cat, list.length + 1);
    list.push(created);
    selectedProfileId = created.id;
    if (btn) btn.disabled = true;
    try { await saveProfiles(list); ui.notifications.info(`Created AI profile: ${created.name}`); }
    catch (err) { ui.notifications.error(err.message); if (btn) btn.disabled = false; }
  });

  root.querySelectorAll("[data-cam-select-profile]").forEach((el) => {
    el.addEventListener("click", () => {
      selectedProfileId = el.dataset.camSelectProfile;
      refreshGMConsole();
    });
  });

  root.querySelector(".cam-profile-save")?.addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    const id = root.querySelector("[data-cam-editing]")?.dataset?.camEditing;
    if (!id) return;
    const list = getProfiles();
    const idx = list.findIndex((p) => p.id === id);
    if (idx < 0) return;
    const cur = list[idx];
    const next = {
      ...cur,
      name: cleanText(root.querySelector(".cam-p-name")?.value, 60) || cur.name,
      handle: sanitizeHandle(root.querySelector(".cam-p-handle")?.value, cur.handle),
      category: String(root.querySelector(".cam-p-category")?.value ?? cur.category),
      ownerActorUuid: String(root.querySelector(".cam-p-owner")?.value ?? ""),
      linkedActorUuid: String(root.querySelector(".cam-p-linked")?.value ?? ""),
      avatar: String(root.querySelector(".cam-p-avatar")?.value ?? "").trim() || DEFAULT_AVATAR,
      modelOverride: String(root.querySelector(".cam-p-model")?.value ?? "").trim(),
      responseMode: String(root.querySelector(".cam-p-respmode")?.value ?? "review"),
      promptMode: String(root.querySelector(".cam-p-promptmode")?.value ?? "custom"),
      replyLength: String(root.querySelector(".cam-p-length")?.value ?? "compact"),
      enabled: Boolean(root.querySelector(".cam-p-enabled")?.checked),
      enableReminders: Boolean(root.querySelector(".cam-p-reminders")?.checked),
      enableCatalog: Boolean(root.querySelector(".cam-p-catalog")?.checked),
      enableMemory: Boolean(root.querySelector(".cam-p-memory")?.checked),
      enableChatArchive: Boolean(root.querySelector(".cam-p-archive")?.checked),
      allowAutoPublic: Boolean(root.querySelector(".cam-p-autopub")?.checked),
      loreJournalUuid: String(root.querySelector(".cam-p-lore")?.value ?? ""),
      rulesJournalUuid: String(root.querySelector(".cam-p-rules")?.value ?? ""),
      telemetryJournalUuid: String(root.querySelector(".cam-p-telemetry")?.value ?? ""),
      personaPrompt: String(root.querySelector(".cam-p-persona")?.value ?? "").slice(0, MAX_CUSTOM_PROMPT),
      gmAddendum: String(root.querySelector(".cam-p-addendum")?.value ?? "").slice(0, MAX_ADDENDUM)
    };
    list[idx] = next;
    if (btn) btn.disabled = true;
    try { await saveProfiles(list); ui.notifications.info(`Saved profile: ${next.name}`); }
    catch (err) { ui.notifications.error(err.message); if (btn) btn.disabled = false; }
  });

  root.querySelector(".cam-profile-ledger")?.addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    const p = getProfileById(selectedProfileId);
    if (!p) return;
    if (btn) btn.disabled = true;
    try {
      const doc = await ensureProfileMemoryJournal(p);
      doc.sheet.render(true);
    } catch (err) { ui.notifications.error(err.message); }
    finally { if (btn) btn.disabled = false; }
  });

  root.querySelector(".cam-profile-delete")?.addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    const p = getProfileById(selectedProfileId);
    if (!p) return;
    const ok = await confirmDialog({
      title: `Delete ${p.name}?`,
      content: `<p>Remove AI profile <b>${escapeHTML(p.name)}</b>? Its private Foundry Journal ledger (if created) will remain untouched in your Journals tab.</p>`
    });
    if (!ok) return;
    if (btn) btn.disabled = true;
    const next = getProfiles().filter((x) => x.id !== p.id);
    selectedProfileId = next[0]?.id ?? "";
    try { await saveProfiles(next); ui.notifications.info(`Deleted profile: ${p.name}`); }
    catch (err) { ui.notifications.error(err.message); if (btn) btn.disabled = false; }
  });

  root.querySelectorAll("[data-cam-cancel-rem]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const p = getProfileById(selectedProfileId);
      const taskId = btn.dataset.camCancelRem;
      const item = p ? latestProfileReminders(p).find((r) => r.taskId === taskId && r.state === "scheduled") : null;
      if (!p || !item) return;
      btn.disabled = true;
      try {
        await appendProfileReminder(p, { ...item, state: "cancelled", sourceId: `gm-cancel-${Date.now()}` });
        ui.notifications.info("Reminder canceled.");
        refreshGMConsole();
      } catch (err) { ui.notifications.error(err.message); btn.disabled = false; }
    });
  });

  // Provider controls
  root.querySelector(".cam-backend")?.addEventListener("change", (event) => {
    const cfg = PROVIDERS[event.currentTarget.value];
    if (!cfg) return;
    const ep = root.querySelector(".cam-endpoint");
    const mdl = root.querySelector(".cam-model");
    const hint = root.querySelector(".cam-provider-hint");
    if (ep) ep.value = cfg.defaultEndpoint;
    if (mdl && (!mdl.value.trim() || Object.values(PROVIDERS).some((x) => x.defaultModel === mdl.value.trim()))) mdl.value = cfg.defaultModel;
    if (hint) hint.textContent = cfg.corsNote;
  });
  root.querySelector(".cam-conn-defaults")?.addEventListener("click", () => {
    const cfg = PROVIDERS[root.querySelector(".cam-backend")?.value];
    if (!cfg) return;
    const ep = root.querySelector(".cam-endpoint");
    const mdl = root.querySelector(".cam-model");
    if (ep) ep.value = cfg.defaultEndpoint;
    if (mdl) mdl.value = cfg.defaultModel;
  });
  root.querySelector(".cam-conn-save")?.addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    const backend = String(root.querySelector(".cam-backend")?.value ?? "lmstudio");
    const endpoint = String(root.querySelector(".cam-endpoint")?.value ?? "").trim();
    const model = String(root.querySelector(".cam-model")?.value ?? "").trim();
    const allowLan = Boolean(root.querySelector(".cam-lan")?.checked);
    const ctx = Number(root.querySelector(".cam-ctx")?.value ?? 8192);
    const think = Number(root.querySelector(".cam-think")?.value ?? 1024);
    if (!endpoint || !model) return ui.notifications.warn("Enter both Endpoint URL and Model ID.");
    if (btn) btn.disabled = true;
    try {
      await saveGmConfigPatch({
        backend,
        endpoint,
        model,
        allowPrivateLan: allowLan,
        contextWindow: ctx,
        thinkingBudget: think
      });
      ui.notifications.info(`Saved provider: ${PROVIDERS[backend]?.label} (${Math.round(ctx / 1024)}K ctx, ${think ? `+${think} think` : "no think"}).`);
      refreshGMConsole();
    } catch (err) { ui.notifications.error(err.message); if (btn) btn.disabled = false; }
  });
  root.querySelector(".cam-conn-test")?.addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    const out = root.querySelector(".cam-test-out");
    if (btn) btn.disabled = true;
    if (out) out.textContent = "Contacting model…";
    try {
      const reply = await queryModel([{ role: "user", content: "Reply with CHOOM AI ONLINE only." }]);
      if (out) out.textContent = `Connected: ${reply.slice(0, 80)}`;
    } catch (err) { if (out) out.textContent = `Error: ${err.message}`; }
    finally { if (btn) btn.disabled = false; }
  });
  root.querySelector(".cam-key-set")?.addEventListener("click", () => {
    const input = root.querySelector(".cam-key-input");
    sessionApiKey = String(input?.value ?? "").trim();
    if (input) input.value = "";
    const status = root.querySelector(".cam-key-status");
    if (status) status.textContent = sessionApiKey ? "Session API key loaded in GM browser memory." : "No session API key loaded.";
  });
  root.querySelector(".cam-key-clear")?.addEventListener("click", () => {
    sessionApiKey = "";
    const status = root.querySelector(".cam-key-status");
    if (status) status.textContent = "No session API key loaded.";
  });

  // Compendiums & Hooks
  root.querySelector(".cam-packs-save")?.addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    const allCore = Boolean(root.querySelector(".cam-all-core")?.checked);
    const extras = [...(root.querySelector(".cam-extra-packs")?.selectedOptions ?? [])].map((o) => o.value).slice(0, MAX_CUSTOM_PACKS);
    if (btn) btn.disabled = true;
    try {
      await saveGmConfigPatch({
        allCoreItemPacks: allCore,
        extraItemPacks: extras.join(";")
      });
      ui.notifications.info(`Saved compendium allowlist (${activeItemPacks().length} packs active).`);
      refreshGMConsole();
    } catch (err) { ui.notifications.error(err.message); if (btn) btn.disabled = false; }
  });
  root.querySelector(".cam-cat-test")?.addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    const q = String(root.querySelector(".cam-cat-query")?.value ?? "").trim();
    const out = root.querySelector(".cam-cat-out");
    if (!q) return ui.notifications.warn("Enter a search term.");
    if (btn) btn.disabled = true;
    catalogPreview.query = q;
    if (out) out.textContent = "Searching approved packs…";
    try {
      const res = await searchApprovedCatalog(q);
      catalogPreview.output = `${res.status}${res.text ? `\n\n${res.text}` : ""}`;
    } catch (err) { catalogPreview.output = `Error: ${err.message}`; }
    if (out) out.textContent = catalogPreview.output;
    if (btn) btn.disabled = false;
  });
  root.querySelector(".cam-hooks-save")?.addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    const ns = String(root.querySelector(".cam-hook-ns")?.value ?? "").trim();
    const ev = String(root.querySelector(".cam-hook-ev")?.value ?? "").trim();
    if (ev && !isValidCustomHookName(ev)) {
      return ui.notifications.error("Custom Inbound Hook Name must be namespaced (e.g. myMessenger.messageSent) and cannot target core Foundry hooks.");
    }
    if (btn) btn.disabled = true;
    try {
      await saveGmConfigPatch({
        customHookFlagNamespace: ns,
        customHookEventName: ev
      });
      registerCustomInboundHook();
      ui.notifications.info("Saved third-party messenger hook settings (strict ChatMessage target & author verification active).");
      refreshGMConsole();
    } catch (err) { ui.notifications.error(err.message); if (btn) btn.disabled = false; }
  });

  // Review queue actions
  root.querySelectorAll("[data-cam-draft]").forEach((card) => {
    const id = card.dataset.camDraft;
    const entry = pending.get(id);
    if (!entry) return;
    const profile = getProfileById(entry.profileId);

    card.querySelector('[data-cam-action="approve"]')?.addEventListener("click", async (event) => {
      const btn = event.currentTarget;
      const text = String(card.querySelector(".cam-draft-reply")?.value ?? "").trim();
      if (!profile || !text) return;
      if (btn) btn.disabled = true;
      try {
        await publishProfileReply(profile, entry, text);
        pending.delete(id);
        refreshGMConsole();
      } catch (err) { ui.notifications.error(err.message); if (btn) btn.disabled = false; }
    });

    const regen = (withGm) => {
      if (!profile) return;
      const gmCtx = withGm ? String(card.querySelector(".cam-draft-gm")?.value ?? "").trim() : "";
      entry.gmContext = gmCtx;
      entry.status = "Generating";
      entry.reply = "";
      entry.error = "";
      cancelled.delete(id);
      refreshGMConsole();
      workQueue = workQueue.then(() => processRequest(profile, entry, true, gmCtx));
    };
    card.querySelector('[data-cam-action="regen"]')?.addEventListener("click", () => regen(false));
    card.querySelector('[data-cam-action="gmdata"]')?.addEventListener("click", () => regen(true));
    card.querySelector('[data-cam-action="reject"]')?.addEventListener("click", () => {
      cancelled.add(id);
      pending.delete(id);
      refreshGMConsole();
    });
  });
}

/* ---------------- AppV2 / AppV1 Window Wrappers ---------------- */
let GMConsoleClass = null;
let PlayerDrawerClass = null;

function openGMConsole() {
  if (!game.user.isGM) return ui.notifications.warn("Choom AI Manager GM Console is GM-only.");
  if (gmConsoleApp?.rendered) {
    if (typeof gmConsoleApp.bringToFront === "function") gmConsoleApp.bringToFront(); else gmConsoleApp.bringToTop?.();
    return gmConsoleApp;
  }
  const BaseApp = globalThis.foundry?.applications?.api?.ApplicationV2;
  if (BaseApp) {
    if (!GMConsoleClass) {
      GMConsoleClass = class ChoomAIManagerConsole extends BaseApp {
        static DEFAULT_OPTIONS = {
          id: "choom-ai-manager-gm",
          classes: ["cam-window"],
          tag: "div",
          window: { title: "Choom AI Manager // GM Console", resizable: true },
          position: { width: 780, height: 800 }
        };
        async _renderHTML() {
          const host = document.createElement("div");
          host.innerHTML = gmConsoleHTML();
          return host.firstElementChild;
        }
        _replaceHTML(result, content) {
          const scroll = content.scrollTop;
          content.replaceChildren(result);
          content.scrollTop = scroll;
        }
        _onRender() { bindGMConsole(this.element); }
        _onClose() { gmConsoleApp = null; }
      };
    }
    gmConsoleApp = new GMConsoleClass();
    gmConsoleApp.render({ force: true });
    return gmConsoleApp;
  }
  gmConsoleApp = new Dialog({
    title: "Choom AI Manager // GM Console",
    content: gmConsoleHTML(),
    buttons: { close: { label: "Close" } },
    render: (html) => bindGMConsole(html?.[0] ?? html),
    close: () => { gmConsoleApp = null; }
  }, { width: 780, height: 800, resizable: true, classes: ["cam-window"] }).render(true);
  return gmConsoleApp;
}
function refreshGMConsole() {
  if (!gmConsoleApp?.rendered) return;
  const BaseApp = globalThis.foundry?.applications?.api?.ApplicationV2;
  if (BaseApp && gmConsoleApp instanceof BaseApp) {
    gmConsoleApp.render({ force: true });
  } else {
    gmConsoleApp.data.content = gmConsoleHTML();
    gmConsoleApp.render(true);
  }
}

function openPlayerDrawer() {
  if (playerDrawerApp?.rendered) {
    if (typeof playerDrawerApp.bringToFront === "function") playerDrawerApp.bringToFront(); else playerDrawerApp.bringToTop?.();
    return playerDrawerApp;
  }
  const BaseApp = globalThis.foundry?.applications?.api?.ApplicationV2;
  if (BaseApp) {
    if (!PlayerDrawerClass) {
      PlayerDrawerClass = class ChoomAIPlayerDrawer extends BaseApp {
        static DEFAULT_OPTIONS = {
          id: "choom-ai-manager-player",
          classes: ["cam-window"],
          tag: "div",
          window: { title: "Choom AI // Direct Link", resizable: true },
          position: { width: 460, height: 360 }
        };
        async _renderHTML() {
          const host = document.createElement("div");
          host.innerHTML = playerDrawerHTML();
          return host.firstElementChild;
        }
        _replaceHTML(result, content) { content.replaceChildren(result); }
        _onRender() { bindPlayerDrawer(this.element); }
        _onClose() { playerDrawerApp = null; }
      };
    }
    playerDrawerApp = new PlayerDrawerClass();
    playerDrawerApp.render({ force: true });
    return playerDrawerApp;
  }
  playerDrawerApp = new Dialog({
    title: "Choom AI // Direct Link",
    content: playerDrawerHTML(),
    buttons: { close: { label: "Close" } },
    render: (html) => bindPlayerDrawer(html?.[0] ?? html),
    close: () => { playerDrawerApp = null; }
  }, { width: 460, height: 360, resizable: true, classes: ["cam-window"] }).render(true);
  return playerDrawerApp;
}
function refreshPlayerDrawer() {
  if (!playerDrawerApp?.rendered) return;
  const BaseApp = globalThis.foundry?.applications?.api?.ApplicationV2;
  if (BaseApp && playerDrawerApp instanceof BaseApp) playerDrawerApp.render({ force: true });
  else { playerDrawerApp.data.content = playerDrawerHTML(); playerDrawerApp.render(true); }
}

/* ---------------- Custom Inbound Hook Registration ---------------- */
let registeredCustomHook = "";
let registeredCustomHookId = null;

function isValidCustomHookName(name) {
  return /^[a-z0-9_-]+\.[a-z0-9_.-]+$/i.test(String(name ?? "").trim());
}

function registerCustomInboundHook() {
  if (registeredCustomHook && registeredCustomHookId !== null) {
    Hooks.off(registeredCustomHook, registeredCustomHookId);
    registeredCustomHook = "";
    registeredCustomHookId = null;
  }
  if (!game.user?.isGM) return;
  const ev = String(getGmConfig("customHookEventName", "")).trim();
  if (!ev) return;
  if (!isValidCustomHookName(ev)) {
    console.warn(`${ID} | Refusing non-namespaced custom inbound hook: "${ev}"`);
    return;
  }
  registeredCustomHook = ev;
  registeredCustomHookId = Hooks.on(ev, (payload) => {
    if (isGlobalPaused() || !isActiveGM()) return;
    if (!payload || typeof payload !== "object") return;

    // Strict ChatMessage-only policy: every inbound AI request must be backed by a real
    // Foundry ChatMessage that proves the target profile, non-GM OWNER author, visibility, and text.
    const msgId = String(payload.messageId ?? "").trim();
    if (!msgId) {
      console.warn(`${ID} | Ignored custom hook "${ev}" payload without messageId. Socket-only integrations should call game.choomAiManager.send() from the player client.`);
      return;
    }
    const msg = game.messages?.get(msgId);
    const profiles = getProfiles().filter((p) => p.enabled);
    const resolved = resolveVerifiedInboundFromMessage(msg, profiles);
    if (!resolved) return;

    // If the hook supplied a target profile hint, it must match the ChatMessage's verified target.
    const hintProfile = payload.profileId
      ? getProfileById(payload.profileId)
      : (payload.handle ? getProfileByHandle(payload.handle) : null);
    if ((payload.profileId || payload.handle) && (!hintProfile || hintProfile.id !== resolved.profile.id)) {
      return;
    }

    enqueueIncoming(resolved.profile, {
      requestId: resolved.requestId,
      playerId: resolved.playerId,
      question: resolved.question,
      isPublic: resolved.isPublic
    });
  });
}

/* ---------------- Foundry Lifecycle Hooks ---------------- */
Hooks.once("init", () => {
  const worldSettings = [
    ["globalPaused", Boolean, false],
    ["themeMode", String, "2077"],
    ["publicProfiles", String, "[]"],
    // Legacy v0.1.0–v0.1.5 keys retained strictly for automatic one-time migration into the GM Vault Journal, then scrubbed.
    ["profiles", String, "[]"],
    ["backend", String, "lmstudio"],
    ["endpoint", String, "http://127.0.0.1:1234/v1/chat/completions"],
    ["model", String, "local-model"],
    ["allowPrivateLan", Boolean, false],
    ["contextWindow", Number, 8192],
    ["thinkingBudget", Number, 1024],
    ["allCoreItemPacks", Boolean, true],
    ["extraItemPacks", String, ""],
    ["customHookFlagNamespace", String, ""],
    ["customHookEventName", String, ""],
    ["customHookAllowSocketOnly", Boolean, false]
  ];
  for (const [key, type, def] of worldSettings) {
    game.settings.register(ID, key, {
      name: `Choom AI Manager: ${key}`,
      scope: "world",
      config: false,
      type,
      default: def
    });
  }

  // GM-only launcher button in Foundry's right-sidebar Configure Settings menu
  const BaseMenu = globalThis.foundry?.applications?.api?.ApplicationV2 ?? globalThis.FormApplication;
  if (BaseMenu) {
    class ChoomAIManagerMenuLauncher extends BaseMenu {
      render() {
        openGMConsole();
        return this;
      }
    }
    game.settings.registerMenu(ID, "gmConsoleMenu", {
      name: "Choom AI Manager // GM Console",
      label: "Open GM Console",
      hint: "Manage AI profiles, local/cloud providers, compendiums, and the GM Review Queue. Private settings are stored in a GM-only Vault Journal.",
      icon: "fas fa-microchip",
      type: ChoomAIManagerMenuLauncher,
      restricted: true
    });
  }
});

Hooks.once("ready", async () => {
  if (isActiveGM()) {
    try { await migrateLegacyWorldSettingsToVault(); }
    catch (err) { console.warn(`${ID} | Legacy Vault migration warning`, err); }
  }

  game.choomAiManager = Object.freeze({
    version: VERSION,
    open: openGMConsole,
    openPlayer: openPlayerDrawer,
    isPaused: isGlobalPaused,
    setPaused: setGlobalPaused,
    listProfiles: () => (game.user.isGM ? getProfiles() : profilesForUser(game.user)).map((p) => ({
      id: p.id, name: p.name, handle: p.handle, category: p.category, enabled: p.enabled
    })),
    send: async ({ profileId = "", handle = "", text = "", isPublic = false } = {}) => {
      const profile = profileId ? getProfileById(profileId) : getProfileByHandle(handle);
      if (!profile) throw new Error("AI profile not found.");
      return sendPlayerDirectMessage(profile.id, text, isPublic);
    }
  });

  Hooks.on("createChatMessage", (message) => routeChatMessage(message));
  Hooks.on("updateWorldTime", () => { void checkAllDueReminders(); });
  Hooks.on("simple-calendar-date-time-change", () => { void checkAllDueReminders(); });
  registerCustomInboundHook();

  if (!reminderPollHandle) {
    reminderPollHandle = setInterval(() => { void checkAllDueReminders(); }, 2000);
  }
  void checkAllDueReminders();

  if (isActiveGM()) {
    try { await ensureDefaultMacros(); }
    catch (err) { console.warn(`${ID} | Default macro creation skipped`, err); }
  }
  console.log(`${ID} | Ready v${VERSION}. GM: game.choomAiManager.open() | Player: game.choomAiManager.openPlayer()`);
});

async function ensureDefaultMacros() {
  if (!isActiveGM()) return;
  const gmMacro = game.macros.find((m) => m.getFlag?.(ID, "macroType") === "gm-console");
  if (!gmMacro) {
    await Macro.create({
      name: "Choom AI — GM Console",
      type: "script",
      scope: "global",
      img: MACRO_ICON,
      command: "game.choomAiManager.open();",
      ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
      flags: { [ID]: { macroType: "gm-console" } }
    });
  } else if (gmMacro.img === "icons/svg/cogs.svg") {
    await gmMacro.update({ img: MACRO_ICON });
  }
  const playerMacro = game.macros.find((m) => m.getFlag?.(ID, "macroType") === "player-link");
  if (!playerMacro) {
    await Macro.create({
      name: "Choom AI — Direct Link",
      type: "script",
      scope: "global",
      img: MACRO_ICON,
      command: "game.choomAiManager.openPlayer();",
      ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER },
      flags: { [ID]: { macroType: "player-link" } }
    });
  } else if (playerMacro.img === "icons/svg/sound.svg") {
    await playerMacro.update({ img: MACRO_ICON });
  }
}
