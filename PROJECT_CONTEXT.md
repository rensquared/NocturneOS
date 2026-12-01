# Project Context: NOCTURNE — The Clandestine Accelerator (`$NOCT`)

> **Purpose**: Complete handoff record from the UI/Branding conversation to the **Smart Contracts & On-Chain Integration** conversation.

---

## 1. Project Overview & Identity

- **Project Name**: **NOCTURNE** (`N O C T U R N E`)
- **Positioning**: **The Clandestine Accelerator** *(Note: Do NOT market as "Base accelerator" in copy; keep the mystique as "The Clandestine Accelerator" while deploying on Base under the hood.)*
- **Flagship Ticker**: **`$NOCT`** (Cohort 01 / Genesis Key)
- **3D Gatekeeper**: **Noctis** (`index.html`)
- **CRT OS**: **NOCT/OS v1.0** (`/desk/`)
- **Mottoes**:
  - *"Not a launchpad. A closed door."*
  - *"Built after midnight. Settled on-chain."*
  - *"No VCs. No deck. Just the terminal."*

### Ecosystem Inspiration (Non-UI)
Modeled after the two-layer Base ecosystem of **Club Siren** (`clubsiren.io`, `$SIREN`) and **Mega Yacht Cult / MYC Network** (`mycult.io`, `$MYC`, `@MYC_NETWORK`):
1. **Layer 1 (Culture & Gatekeeping)**: World 1 (`Noctis`) + X memos create insider mystique and funnel operators into the terminal.
2. **Layer 2 (Conviction & Flywheel)**: World 2 (`NOCT/OS`) + `$NOCT` serve as the access key, dossier hub, and automated on-chain burn/LP flywheel.

---

## 2. Visual System & Assets

### Color Palette
- **World 1 (`assets/styles/main.css`)**:
  - Background: `#07080E` (Nocturnal Obsidian)
  - Text: `#ECEAF4` (Moonlit Ivory)
  - Accent / Hover: `#6D28D9` (Electric Violet)
- **World 2 (`desk/js/geom.js`)**:
  - Panel Background (`C.bg`): `#12131E`
  - Elevated Surface (`C.bgAlt`): `#1A1B2B`
  - Paper / Modal (`C.paper`): `#171928`
  - Primary Text (`C.ink`): `#ECEAF6`
  - Secondary Text (`C.inkSoft`): `#B4B0CC`
  - Primary Accent (`C.accent`): `#6D28D9` / `#7C3AED`
  - Links / Highlights (`C.link`): `#22D3EE` (Bioluminescent Cyan)
  - Error (`C.error`): `#FB7185`

### Assets & Branding
- `logo-avatar.png` (`512x512` padded for X avatar), `favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`, and `desk/boot/splash-white.png` — exported from the finalized **Blackbox Keyhole** sigil (`(6, 9, 16)` seamless dark padding).
- `index.html` — Instant redirect straight into `/desk/` (`NOCT/OS` BIOS boot sequence & desktop).
- `desk/wallpapers/` — anime-flavour dark wallpapers (`anime-night.png`, `anime-cyber.png`, `anime-lavender.png`, `anime-noir.jpg`) set as defaults alongside `nocturne-abyss`.

---

## 3. Architecture & Customized Files

- `index.html` — Rebranded title, meta tags, `data-juno-translations`, and `Noctis` intake dialogue in `data-juno-content`.
- `assets/styles/main.css` — Nocturnal obsidian + electric violet overrides.
- `desk/index.html` — `NOCT/OS` page metadata.
- `desk/js/boot.js` — `NOCT/OS 1.0` BIOS/boot strings.
- `desk/js/wallet.js` & `desk/js/apps/connect.js` — Switched from Solana/SOL/Phantom to **EVM / ETH** (`window.ethereum`, MetaMask, Coinbase Wallet, Rabby).
- `desk/js/geom.js` — Dark obsidian-violet `C` palette and button/close-X styling.
- `desk/js/desktop.js` — Dark desktop icon tiles (`C.bgAlt`) and anime-flavour default wallpapers.
- `desk/js/apps/notepad.js`, `desk/js/mod/kit.js` — Converted cream titlebars/tabs/chips to dark-mode tokens.
- `desk/js/mod/menu.js` — Renamed menu apps: `Flagship ($NOCT)`, `Alpha Drops`, `NFT Vault`, `Partner Desk`, `Dossier`, `Files`, `Notepad`.
- `desk/js/mod/launch.js` — Rebuilt as **Flagship (`$NOCT`)** with 3 categorized holder tiers (`Initiate`, `Operator`, `Inner Circle`), ETH wallet status, and automated Base/ETH flywheel (no public token-creation form).
- `desk/js/mod/explore.js` — Rebuilt as **Alpha Drops** (team & partner launches only).
- `desk/js/mod/market.js` — Rebuilt as **NFT Vault** (holder-tiered ERC-721s, passes, and Cohort allocations; zero Collector Crypt / Pokémon / SOL).
- `desk/js/mod/studio.js` — Rebuilt as **Partner Desk** (team/partner intake criteria; no self-serve deployer).
- `desk/js/content.js`, `desk/js/mod/commands.js`, `desk/js/mod/site.js`, `desk/data/docs.json`, `desk/js/mod/docs-files.js` — Nocturne lore, CLI commands (`manifesto`, `cohort`, `apply`, `ca`), X/CA links, and Dossier.

---

## 4. Handoff Spec for Smart Contracts Conversation

When designing and building the custom smart contracts on **Base** in the next conversation:

1. **Flagship Token (`$NOCT` — ERC-20 on Base)**:
   - Tokenomics (total supply, optional tax/burn/LP mechanics, or pure fixed-supply utility) are **open to design** in the smart-contracts conversation.
   - UI intentionally avoids hardcoding tax/burn percentages or exact token thresholds so contract parameters remain flexible.
2. **Tiered Holder Access & NFTs (Base / EVM)**:
   - **3 Holder Tiers**: `Tier I · Initiate`, `Tier II · Operator`, `Tier III · Inner Circle` (checked via `$NOCT` balance and/or **Nocturne Genesis Sigil** ERC-721).
   - **NFT Vault**: `Nocturne Genesis Sigil (ERC-721)`, `Midnight Terminal Pass`, `Cohort 02 Priority Seat`, and redeemable physical/merch drops.
   - **Team & Partner Alpha Drops**: Curated launches deployed only by the core team/partners (no public self-serve token deployer).
3. **Frontend Integration Hooks**:
   - Update `desk/js/mod/site.js` (or serve `GET /desk/api/site`) returning `{ "ca": "<DEPLOYED_NOCT_CA>", "x": "<FINAL_X_HANDLE>" }`.
   - Connect `desk/js/wallet.js` + `launch.js` / `explore.js` / `market.js` to on-chain `balanceOf` tier checks once `$NOCT` is deployed.
