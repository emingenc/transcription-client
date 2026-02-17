---
name: mentra-voice-client
description: Local voice client for Mentra glasses - polls MCP for transcriptions and triggers conversations. Enables voice control of Simbot via smart glasses.
license: MIT
---

# Mentra Voice Client Skill

A local client that polls your Mentra MCP server for transcriptions and triggers conversations with Simbot when voice patterns match.

## What It Does

1. Polls `glasses_get_transcriptions` from MCP every 2 seconds
2. Checks if transcription matches trigger patterns
3. Triggers Simbot when match found

## Quick Start

```bash
# Install dependencies (none needed - uses Node.js built-ins)
npm install

# Run the client
node index.js

# Or with custom settings
MCP_TOKEN=your_token node index.js
```

## Configuration

| Env Variable | Default | Description |
|--------------|---------|-------------|
| MCP_URL | https://mentra-mcp.onrender.com/mcp | MCP server URL |
| MCP_TOKEN | hard-mountain-create-290111 | MCP auth token |
| TRIGGERS_FILE | ./triggers.txt | Path to triggers |
| POLL_INTERVAL | 2000 | Milliseconds between polls |

## Trigger Patterns

Edit `triggers.txt` to add/remove triggers:

```
simbot          # Any message with "simbot"
hey simbot      # Direct address
what time       # Quick queries
weather         # Weather check
?               # Any question
```

## Architecture

```
Glasses → MCP Server → mentra-voice-client → Simbot
                (Render)      (local Pi)
```

## Integration with Simbot

Currently this client logs matches and displays on glasses. To fully integrate with Simbot:

1. Use `sessions_send` to send message to Simbot session
2. Or write to a file that Simbot monitors
3. Or trigger via cron wake event

## Files

- `index.js` - Main client (no dependencies)
- `triggers.txt` - Trigger patterns
- `SKILL.md` - This file

## Requirements

- Node.js 18+
- Access to MCP server (local or remote)
- MCP token for authentication
