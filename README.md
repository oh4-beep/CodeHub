# CodeHub

Full-screen macOS desktop app: an AI development team that works on your real project files via the NVIDIA AI API.

## Features

- Full-screen light UI (white background, black text)
- Two-step onboarding with freeform name/role text inputs
- Icon sidebar: Messages, AI Agents, Files, Settings, Profile
- Direct messages and group chats with AI teammates
- Add custom AI agents with human names, roles, models, and personality notes
- Live project file tree with agent activity indicators
- Real NVIDIA API calls — no mock data

## Requirements

- macOS
- Node.js 18+
- [NVIDIA API key](https://build.nvidia.com)

## Setup

```bash
npm install
npm run dev
```

## API key

1. Open **Settings** (⚙️ in the sidebar)
2. Paste your NVIDIA API key
3. Click **Save**

Stored encrypted via Electron `safeStorage`.

Or:

```bash
export NVIDIA_API_KEY="nvapi-..."
npm run dev
```

## Usage

1. **Create a project** or **Open a project** (folder picker)
2. Enter your **name** and **role** (plain text)
3. Click **Start Collaborating**
4. Add AI teammates from **AI Agents → Add agent +**
5. Chat via DMs or create group chats from **Messages**

## Build & install

```bash
npm run build
```

Outputs in `release/`:

- **`CodeHub.app`** — `release/mac-arm64/CodeHub.app`
- **`CodeHub-2.0.0-arm64.dmg`** — drag to Applications to install
- **`CodeHub-2.0.0-arm64-mac.zip`**

Open the app:

```bash
open release/mac-arm64/CodeHub.app
```

Or mount the DMG and drag **CodeHub** to Applications.

## Stack

- Electron + React + TypeScript
- Tailwind CSS
- Zustand
- electron-store (session persistence)
- NVIDIA AI API (`https://integrate.api.nvidia.com/v1`)

## License

MIT
