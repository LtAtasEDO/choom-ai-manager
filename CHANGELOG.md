# Changelog

All notable changes to **Choom AI Manager** will be documented in this file.

## 0.1.7-alpha - Strict ChatMessage Target-Binding & Socket-Only Hook Removal

- **Strict Target-Binding (`resolveVerifiedInboundFromMessage()`):** Unified `routeChatMessage()` and `registerCustomInboundHook()` behind one shared resolver so the `ChatMessage` itself must prove which AI profile was addressed (via Direct Link flag, Holophone recipient, Custom Flag Namespace `profileId`/`handle`, or native `@handle` / `/ai handle` prefix). A custom hook can no longer hijack unrelated table chat or cross-route between a player's multiple AI profiles (e.g., Agent, Smartgun, Terminal).
- **Removed Socket-Only Custom Hook Backdoor:** Removed the `customHookAllowSocketOnly` option entirely. Every AI request now requires a Foundry-authenticated `ChatMessage` from a verified non-GM `OWNER`; socket-only third-party modules should call `game.choomAiManager.send({ handle, text, isPublic })` from the player client.
- **Bundled Macro Icon Rename:** Renamed `assets/ai-svgrepo-com.svg` to `assets/cam.svg` for cleaner asset naming. Updated the module's macro icon reference accordingly.

## 0.1.6 - GM-Private Vault Storage & Unified Inbound ChatMessage Validation

- **GM-Private Vault Journal (Zero Sensitive World-Setting Sync):** Split storage so `scope: "world"` only holds `globalPaused`, `themeMode`, and a stripped `publicProfiles` roster (`id`, `name`, `handle`, `category`, `enabled`, `ownerActorUuid`, `avatar`). All sensitive GM data—persona prompts, GM session notes, Journal UUIDs, provider endpoints/LAN IPs/Cloudflare tunnel URLs, compendium allowlists, and custom hook settings—are automatically stored in a GM-only Vault Journal (`ownership: { default: NONE }`) that Foundry's server never transmits to player clients.
- **Automatic One-Time Migration & Scrubbing:** On `ready`, existing `v0.1.0–v0.1.5` worlds automatically migrate their profiles and provider settings into the GM Vault Journal and scrub the legacy `scope: "world"` settings back to defaults.
- **Unified `verifyInboundChatMessage()` Validator:** Every `ChatMessage`-backed inbound adapter (Player Direct Link, Holophone, Custom Flag Namespace, Native Chat `@handle`, and strict Custom Inbound Hook) now runs through a single authorization and visibility check:
  - Derives real visibility strictly from Foundry's `msg.whisper` (rejecting blind messages, whispers involving third-party players, or adapter flags whose `isPublic`/`whisperMode` contradicts `msg.whisper`).
  - Strict Custom Inbound Hooks (`messageId`) now ignore hook-supplied `userId`, `isPublic`, and `text`, reading message text strictly from the `ChatMessage` itself (or its documented, validated message flag).
- **Right-Sidebar Settings Menu Button:** Added a `restricted: true` **Open GM Console** menu button inside Foundry's **Configure Settings** tab alongside the auto-generated launcher macros.

## 0.1.5 - Hardened Custom Inbound Hook & Mandatory Socket-Only GM Review

- **Strict `ChatMessage` Verification by Default:** Custom inbound hook payloads must now include a valid Foundry `messageId`. Author identity (`playerId`) and channel visibility (`isPublic`) are derived directly from `game.messages` rather than trusting payload fields.
- **Opt-In Socket-Only Hook Mode (`customHookAllowSocketOnly`):** For socket-only third-party messengers that do not create a `ChatMessage`, GMs can explicitly opt in from **3B. Third-Party Messenger Hook Integration**. Socket-only payloads never fall back to the active GM's user ID, require an active non-GM `OWNER` user, disable automatic scheduling/auto-sending, display a persistent GM warning, and force every response into the **GM Review Queue**.
- **Clean Hook Lifecycle & Namespace Validation:** `registerCustomInboundHook()` now unregisters the previous hook via `Hooks.off()` whenever the event name is changed or cleared, and requires a namespaced hook name (e.g., `myMessenger.messageSent`) so core Foundry lifecycle hooks cannot be accidentally targeted.

## 0.1.4 - Unsloth Remote (Cloudflare Tunnel) Provider

- **Added `Unsloth Remote (Cloudflare Tunnel)` provider (`unsloth_remote`):** Dedicated HTTPS provider option for Unsloth Desktop's built-in Cloudflare quick tunnel (`https://<subdomain>.trycloudflare.com/v1/chat/completions`), keeping local `unsloth` strictly pinned to localhost/RFC-1918 LAN IPs while requiring a session-only API key (recommended: Unsloth **Inference only** token) for remote tunnel connections.

## 0.1.3 - Unsloth Native CORS & Keyless Support + Generic Footer Labels

- **Unsloth Desktop Native CORS & Optional Key:** Updated `unsloth` (`Unsloth Desktop (Local / LAN)`) to make the API key optional for local keyless setups and added inline setup instructions for Unsloth's **Remote & LAN -> Browser access (CORS)**.
- **System-Agnostic Chat Card Footers:** Replaced setting-specific footer strings with generic theme labels (`2045 LINK`, `CITINET LINK`, `2077 LINK`).

## 0.1.2 - Bundled Macro Icon & Third-Party Attributions

- **Bundled Macro Icon (`assets/ai-svgrepo-com.svg`):** Wired the remixed MIT-licensed AI circuit/brain SVG icon into both auto-generated launcher macros (`Choom AI — GM Console` and `Choom AI — Direct Link`), resolving the Foundry v13 `icons/svg/cogs.svg` 404.
- **Automatic Icon Migration (`ensureDefaultMacros`):** Existing world macros created in `v0.1.1` automatically update their icon path on load without duplicating macros or resetting permissions.
- **Third-Party Licensing (`THIRD_PARTY_ATTRIBUTIONS.md`):** Added explicit attribution and MIT License notice for the remixed SVGRepo icon (`#445500`).

## 0.1.1 - Multi-Theme UI Overhaul, Auto-Generated Macros & v13 Polish

- **Three Styled Themes + Holophone Sync (`styles/choom-ai-manager.css`):**
  - **2077 (Choom Trade):** Clipped `#f7e625` yellow header banner, subtle dark grid, cyan and yellow accents.
  - **2045 RED (Bodega):** Clipped `#e64539` red header banner, charcoal grid, high-contrast red/white controls.
  - **CitiNet (Neutral):** Clean obsidian `#0b0e12` palette with gold accent rule for neutral or non-cyberpunk tables.
  - **Match Holophone:** Automatically mirrors Holophone's active era theme when installed.
- **Typography Lock:** Enforced clean geometric sans-serif headings across the GM Console, Player Direct Link drawer, and outgoing chat cards so Foundry/system serif fonts do not bleed in.
- **Auto-Generated Launcher Macros:** On `ready`, the active GM client automatically creates two global macros if missing:
  - `Choom AI — GM Console` (`ownership: NONE` / GM-only)
  - `Choom AI — Direct Link` (`ownership: OBSERVER` / Player-usable)
- **Hardware-Agnostic Context Tiers:** Updated Context Window labels (`4K — Low`, `8K — Balanced`, `16K — High`, `32K — Multi-GPU / Cloud`) with an inline baseline note referencing a ~9B local model at `Q8_0` quantization (e.g., `Qwen3.5-9B-Q8_0`).
- **Bug & Deprecation Fixes:**
  - Excluded the active `requestId` in `profileChatHistory()` so the player's latest message is never duplicated in the prompt payload.
  - Replaced `bringToFront?.() ?? bringToTop?.()` with an explicit function check to eliminate Foundry v13 `ApplicationV2#bringToTop` deprecation warnings.

## 0.1.0 - Initial Release

- **Multi-Profile AI Companion Engine:** Create up to 32 independent AI profiles (**Personal Agent**, **Smart Weapon**, **Custom Item / Terminal**, or **NPC Contact**). A single player can own and talk to multiple active profiles simultaneously with zero cross-bleed.
- **Blank User-Configurable Prompts:** Ships zero copyrighted rulebook text, item descriptions, or pre-written setting lore. Every profile starts with blank persona and GM session-note fields plus `Custom`, `Context Only`, and `Prompts OFF` modes.
- **One-Click Global Pause (Kill-Switch):** Instantly mute all AI routing, abort in-flight HTTP requests, and pause scheduled reminders from the GM Console header or `game.choomAiManager.setPaused(true)`.
- **Direct Multi-Provider Support (GM Browser Only):** Built-in adapters for **OpenRouter**, **Google Gemini**, **OpenAI**, **Anthropic / Claude**, **KoboldCpp**, **LM Studio**, **`llama-server`**, **Ollama**, and **Unsloth Desktop**, with opt-in RFC-1918 private LAN IPv4 gating, Context Window (`4K`–`32K`) and Thinking Token Headroom (`Off`–`+4,096`) selectors, and session-only API keys stored strictly in GM browser memory.
- **Isolated Security & Storage:**
  - Enforces Foundry `OWNER` actor permissions and per-player rate limiting (6 req/min).
  - Creates isolated, GM-private (`ownership: NONE`) append-only Foundry Journals per profile for memory, chat archives, and reminders.
  - Zero model-side tool execution; natural-language reminders use a sandboxed JSON-only intent classifier validated by Foundry JS and synced with **Simple Calendar** / **Simple Calendar Reborn**.
  - Public messages automatically strip private lore, private memory, and private telemetry.
- **Zero Hard Dependencies + Messenger Hooks:** Works standalone via the built-in **Player Direct Link** drawer (`game.choomAiManager.openPlayer()`) and native chat (`@handle` / `/ai handle`), auto-integrates with **Holophone** when active, and exposes custom chat flag namespace / inbound hook settings plus `game.choomAiManager.send()` and the `choom-ai-manager.reply` hook.
- **Foundry v12–v14 Compatibility:** Built on `ApplicationV2` and `DialogV2` with AppV1 fallbacks.
