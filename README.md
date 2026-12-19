# Choom AI Manager

A free open-source, multi-profile AI companion manager for **Cyberpunk RED** on **Foundry VTT (v12-v14)**

Built for GMs and players who want in-world Agents, smart weapons, workshop terminals, or NPC contacts powered by local or cloud LLMs, with GM-controlled inference, Foundry permission checks, per-profile data separation, and no required third-party modules. Ships as a blank slate.

## Features
- **One-Click Global Pause (Kill-Switch):** Instantly mute all AI profiles, abort in-flight requests, and hold scheduled reminders mid-session.
- **Up to 32 Multi-Profile Setup:** A single player can own multiple active AI profiles at once (e.g., an **Agent**, a **Smart Weapon**, and a **Custom Item/Terminal**). Each profile has its own:
  - Blank, user-configurable Persona Prompt & GM Session Notes
  - Custom Avatar Image path for holophone or third party messenger integrations
  - Capability toggles (Reminders, Read-Only Catalog Lookup, Private Memory Ledger, Chat Archive)
  - Isolated conversation history and GM-private append-only Foundry Journal ledger
  - Independent GM Review / Automatic mode and optional Model ID override
- **2077 (Choom Trade) & 2045 RED (Bodega) & CitiNet (Neutral) Themes:** Switch between **2077 (Choom Trade)**, **2045 RED (Bodega)**, **Neutral (CitiNet)**, or **Match Holophone** right from the GM Console header (Based from Bodega/Diner/Vendit Persistent Shop and CitiNET-Terminal Theme Repositories)
- **Direct Browser Multi-Provider Support:**
  - **Local / Private LAN:** LM Studio, `llama-server`, KoboldCpp, Ollama, Unsloth Desktop (opt-in RFC-1918 LAN IP/CORS support including Cloudflare Tunnel Support)
  - **Cloud HTTPS:** OpenRouter, Google Gemini, OpenAI, Anthropic / Claude
  - **Context Window & Thinking Headroom Selectors:** Scale from 4K (Low) up to 32K (Multi-GPU / cloud) and reserve dedicated thinking tokens (`Off` to `+4,096`). **Hardware note:** Context tiers assume a ~9B local model at Q8_0 quantization (e.g., Qwen3.5-9B-Q8_0) as a baseline. Smaller quants (Q4_K_M), smaller models, or cloud APIs can comfortably run higher context tiers.
- **Zero Hard Dependencies + Messenger Hooks:**
  - Works standalone via the built-in **Player Direct Link Drawer** (`game.choomAiManager.openPlayer()`) or native Foundry chat (`@handle message` or `/ai handle message`). 
  - Auto-integrates with **Holophone** (recommended) and **Simple Calendar / Simple Calendar Reborn** when installed.
  - Supports third-party messenger modules via configurable chat flag namespaces, custom inbound hooks, and the public API.

## Security & Access Controls
Choom AI Manager uses a GM-controlled architecture designed to limit access to AI configuration, player requests, and in-world data. These controls are implemented in the module but have not yet undergone a complete independent security audit.

- **GM-Controlled Inference:** Only the active GM's browser initiates model API requests. Player clients do not receive API credentials or provider configuration through the module's normal interfaces.
- **Private GM Configuration Vault:** Persona prompts, GM session notes, provider endpoints, approved Journal references, and integration settings are stored in a Foundry Journal with default player access disabled, rather than synchronized world settings. Confidentiality depends on Foundry document permissions and correct ownership configuration.
- **Session-Only Credentials:** API keys remain in active GM browser memory and are not intentionally persisted to Foundry settings or Journals. Reloading the GM client clears the session key.
- **Ownership-Based Authorization:** Incoming messages are checked against Foundry's Actor OWNER permissions, message authorship, and public/whisper visibility before being routed to an AI profile.
- **Profile-Based Data Separation:** Profiles maintain separate conversation context and private memory Journals. Shared Actor ownership and cross-profile access remain areas for additional testing.
- **Restricted Model Operations:** LLM requests do not expose Foundry macros, executable tools, MCP functions, or unrestricted world-data access. Reminder operations are interpreted through structured model output and executed by JavaScript validation rather than direct model commands.
- **GM Review and Global Pause:** Profiles default to GM-reviewed responses. Global Pause blocks new processing, aborts active model requests, and suspends reminder delivery.

**Alpha security status:** The module has undergone source review and initial multi-client testing. Its permission boundaries, adversarial-input handling, and data isolation have not yet been fully validated. Use a backed-up test world for evaluation.

## Public API & Third-Party Messenger Hooks

### JavaScript API (`game.choomAiManager`)
- **Open GM Console:** `game.choomAiManager.open()`
- **Open Player Direct Link Drawer:** `game.choomAiManager.openPlayer()`
- **Check / Toggle Global Pause (GM):** `game.choomAiManager.isPaused()` / `game.choomAiManager.setPaused(true | false)`
- **List Accessible Profiles:** `game.choomAiManager.listProfiles()` *(returns all profiles for GMs, or only enabled owned profiles for players)*
- **Send Message (Player):** `game.choomAiManager.send({ handle: "agent1", text: "Hello", isPublic: false })` *(also accepts `profileId` instead of `handle`)*

### Outgoing Reply Hook
- **Listen for Published AI Replies:**
  ```js
  Hooks.on("choom-ai-manager.reply", ({ profileId, profileName, ownerActorUuid, text, isPublic, messageId }) => { ... });
  ```

### Optional Third-Party Messenger Hooks
- **Send Message (Player):** `customHookEventName` *(strictly requires a `messageId` )*
- **Socket-only modules:** `game.choomAiManager.send()` *(Recommended)*

## Cloud & Remote API Quick Start

All cloud and remote providers connect directly from the **active GM's browser** over HTTPS. Players never make API calls and never see endpoints or keys.

1. Open **Choom AI — GM Console** → **2. Provider, Context & Thinking**.
2. Select your provider from the dropdown and click **Fill Provider Defaults**.
3. Enter your **Model ID** (or keep the default) and click **Save Provider Settings**.
4. Paste your API key into **Session-Only API Key** and click **Use Key** (keys stay in GM browser memory only and are cleared when you close or reload the browser).
5. Click **Test Model Connection** to verify (`Connected: CHOOM AI ONLINE`).

| Provider | Endpoint URL (Pinned HTTPS) | Example Model ID | Notes & Key Tips |
| :--- | :--- | :--- | :--- |
| **OpenRouter** | `https://openrouter.ai/api/v1/chat/completions` | `google/gemini-2.5-flash` | Easiest multi-model option—one key covers Gemini, GPT, Claude, DeepSeek, and Llama with built-in CORS. |
| **Google Gemini** | `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions` | `gemini-2.5-flash` | Uses a Google AI Studio API key via Gemini's OpenAI-compatible endpoint. |
| **OpenAI** | `https://api.openai.com/v1/chat/completions` | `gpt-4o-mini` | Built-in CORS. Automatically switches to `max_completion_tokens` for `o1`/`o3`/`o4`/`gpt-5` models. |
| **Anthropic / Claude** | `https://api.anthropic.com/v1/messages` | `claude-sonnet-4-20250514` | Uses Anthropic's direct browser header (`anthropic-dangerous-direct-browser-access: true`). |
| **Unsloth Remote (Cloudflare Tunnel)** | `https://<subdomain>.trycloudflare.com/v1/chat/completions` | *(Model ID or alias)* | Start **Cloudflare URL** in Unsloth → **Settings → Remote & LAN**, add Foundry's URL under **Browser access (CORS)**, and use an **Inference only** API token (leave **Allow tools** OFF). |

### Practical Cloud Tips
- **Set spending limits:** Before using a paid cloud API, set a monthly credit/spend cap in your provider dashboard and keep **GM Review** mode enabled while testing new profiles.
- **Reasoning / Thinking models:** If you use a thinking model (e.g., Gemini 2.5, o-series, or Qwen thinking builds) and get an empty reply error, raise **Thinking / Reasoning Token Headroom** in the GM Console (default `+1,024`) so hidden reasoning tokens don't exhaust the reply budget.
- **Unsloth Remote URL rotation:** Unsloth's built-in Cloudflare quick tunnel generates a fresh `trycloudflare.com` URL each time it restarts—paste the new URL into the GM Console at the start of each session.

## AI & Privacy Disclosure

- **No Bundled AI Content:** Choom AI Manager ships zero AI-generated art, lore, rules, or pre-written personas. All persona prompts start completely blank for GMs and players to author their own characters.
- **User-Controlled Data Routing:** No data is transmitted to any external service by default. Prompt context (the active profile's persona, recent conversation turns, and any GM-approved Journal/Compendium excerpts) is sent **only** to the local, LAN, or cloud endpoint explicitly configured by the GM.
  - **Local / LAN runners** (LM Studio, `llama-server`, KoboldCpp, Ollama, Unsloth Desktop) keep all data on your own hardware/network.
  - **Cloud / Remote providers** (OpenRouter, Gemini, OpenAI, Anthropic, Unsloth Cloudflare Tunnel) transmit per-turn prompt data over HTTPS subject to that provider's privacy policy. Do not link Journals containing sensitive personal information to cloud profiles.
- **Zero Model-Side Tool Execution:** API requests deliberately omit `tools`, `tool_choice`, web search, and MCP payloads. The module does not provide models with direct macro execution, Actor editing, or unrestricted world-data tools. Only explicitly implemented and authorized operations are processed by the Foundry-side application.
- **Session-Only Credentials:** API keys are held strictly in the active GM's browser memory and are never saved to Foundry world settings or synced to players.
- **Development and Testing Disclosure:** Model developed with AI assistance and reviewed by the author through source inspection and manual Foundry testing. Foundry VTT v13 has been live-tested, including multiple simultaneous player clients and remote model connectivity. v12 and v14 compatibility remain pending verification. No independent security audit or penetration test has been completed.

## Credits and Assets Notice

This project is unofficial fan tooling and is not affiliated with R. Talsorian Games, Foundry Gaming LLC, or CD PROJEKT RED.

### SVG Repo macro artwork

The bundled `assets/cam.svg` artwork is a recolored derivative of SVG Repo's AI Vector SVG Icon (#445500). Lt Atlas adapted the source artwork to match Choom AI Manager's Cyberpunk RED Foundry presentation.

- Source asset: [SVGRepo — AI Vector SVG Icon (#445500)](https://www.svgrepo.com/svg/445500/ai)
- Source catalogue: SVG Repo
- Source license: MIT License

MIT permits copying, modification, and redistribution with the required attribution. This notice is included to preserve the artwork's provenance.

See `THIRD_PARTY_NOTICES.md` for the complete acknowledgement.

## Legal / Homebrew Content Policy

This is unofficial homebrew content for use with Cyberpunk RED.

This project is provided free of charge under the R. Talsorian Games Homebrew Content Policy.

Choom AI Manager for use with Cyberpunk RED is unofficial content provided under the Homebrew Content Policy of R. Talsorian Games and is not approved or endorsed by RTG. This content references materials that are the property of R. Talsorian Games and its licensees.

Cyberpunk RED and related properties are the property of R. Talsorian Games and their respective licensees.
