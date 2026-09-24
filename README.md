# 🤖 Discord Maintenance Bot

Put your Discord server into maintenance mode: wipes channels, categories and roles, creates a maintenance channel visible to everyone and sends automatic notices using Discord's **Components v2**.

## ✨ Features

- `/maintenance` — deletes **all** channels, categories and roles from the server and creates the `#maintenance` channel (visible to everyone; only the bot can send).
- 4 ready-made notices: each maintenance reason sends a different notice, configurable in `config.json`.
- Notice mentions `@everyone` and is **automatically resent every 1 hour**.
- **Automatic backup** of the structure before wiping, plus commands to save/restore.
- Notices built with **Components v2** (Container, Text Display, Section, Separator, Button) — Discord's new component system.
- 3 **custom statuses** in Streaming mode: `Support Servers`, `<count> Servers` and `Dev By wx4y`.
- Commands restricted to **administrators**.

## 🧰 Commands

| Command | Description |
| --- | --- |
| `/maintenance <reason>` | Deletes channels/categories/roles and creates the maintenance channel. `reason` is required: `Inactivity / Occupied Staff`, `Internal maintenance`, `Security issues` or `General restructuring`. |
| `/backup` | Saves the current structure (channels, categories, roles and permissions) to a file in `backups/`. |
| `/restore [file]` | Rebuilds the structure from the latest backup (or from a specific file). |

The commands use **Components v2** (flag `IS_COMPONENTS_V2`) — that's why notices are built with `Container`, `TextDisplay` and `Section` instead of traditional embeds (embeds are disabled in the new system).

## 📝 Configuration

Edit `config.json`:

```json
{
  "token": "YOUR_BOT_TOKEN_HERE",
  "clientId": "YOUR_CLIENT_ID",
  "guildId": "OPTIONAL_FOR_INSTANT_TESTING",
  "twitchUrl": "https://www.twitch.tv/wx4y",
  "supportServerUrl": "https://discord.gg/YOUR_INVITE",
  "maintenanceNotices": {
    "inactivity": { "title": "...", "message": "..." },
    "internal": { "title": "...", "message": "..." },
    "security": { "title": "...", "message": "..." },
    "restructuring": { "title": "...", "message": "..." }
  }
}
```

### Fields

| Field | Required | Description |
| --- | --- | --- |
| `token` | ✅ | Bot token (Discord Developer Portal). |
| `clientId` | ⚠️ | Application ID (used by registration tools). |
| `guildId` | ❌ | If set, commands are registered **instantly** on that server (great for testing). If empty, registers globally (can take up to ~1h). |
| `twitchUrl` | ❌ | URL used in the Streaming statuses. |
| `supportServerUrl` | ❌ | URL used in the "Support Servers" status. |
| `maintenanceNotices` | ❌ | Title and text of each notice per reason. |

## 🚀 Installation

Requires **Node.js 18+** (tested on Node 24).

```bash
npm install
npm start
```

### Creating the bot on Discord

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications).
2. Create an application and a **Bot** (*Bot* tab).
3. Enable the needed intents and copy the **token**.
4. Invite the bot with `Administrator` permission.
5. Paste the token into `config.json` and run `npm start`.

## ⚠️ Security notes

- `/maintenance` is **destructive**: it deletes the server's channels, categories and roles. Use it carefully.
- Never share the bot token. If it leaks, **regenerate** it in the Developer Portal.
- Do not commit `config.json` (it contains secrets).

## 📦 Backup structure

Backups are JSON files with roles (name, color, permissions, position) and channels/categories (type, parent, overwrites, topic, `nsfw`, bitrate/user-limit), stored in `backups/`. `/restore` rebuilds the structure by mapping old IDs to new ones.

## 📄 License

MIT — built by [wx4y](https://github.com/).