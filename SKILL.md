---
name: mentra-voice-client
description: Modular voice client for smart glasses - polls MCP for transcriptions and triggers conversations. Supports multiple transcription sources via adapters.
license: MIT
---

# Mentra Voice Client

A modular local client that polls transcription sources and triggers conversations with Simbot when voice patterns match.

## Architecture

```
Sources → Adapters → Filter → Actions → Output
```

- **Adapters**: Different transcription sources (Mentra, Websocket, etc.)
- **Filter**: Pattern matching (triggers.txt)
- **Actions**: LLM calls, display, notifications

## Quick Start

```bash
# Run with default (Mentra)
node index.js

# List available adapters
node index.js --list
```

## Configuration

| Env Variable | Default | Description |
|--------------|---------|-------------|
| ADAPTER | mentra | Transcription source |
| MCP_URL | https://mentra-mcp.onrender.com/mcp | MCP server URL |
| MCP_TOKEN | (from env) | MCP auth token |
| TRIGGERS_FILE | ./triggers.txt | Trigger patterns |
| POLL_INTERVAL | 2000 | Poll ms |
| OPENROUTER_API_KEY | - | For LLM action |

## Adapters

### Mentra (default)
Polls MCP server for glasses transcriptions.

```bash
node index.js --adapter=mentra
```

### Adding New Adapters

Create `adapters/my-source.js`:

```javascript
class MyAdapter {
  name = 'my-source';
  
  async start(onTranscription) {
    // Listen for transcriptions
    // Call onTranscription(text, metadata) when received
  }
  
  async stop() {
    // Cleanup
  }
  
  async display(text) {
    // Optional: display on device
  }
}

module.exports = MyAdapter;
```

Then register in `index.js`:
```javascript
const ADAPTERS = {
  mentra: MentraAdapter,
  my-source: require('./adapters/my-source'),
};
```

## Trigger Patterns

Edit `triggers.txt` - one pattern per line:

```
simbot
hey simbot
what time
weather
?
```

## Actions

Currently implemented:
- **LLM**: Calls qwen-2.5-7b-instruct via OpenRouter
- **Display**: Shows response on glasses

## Files

```
mentra-voice-client/
├── index.js           # Main entry (modular)
├── triggers.txt       # Trigger patterns
├── SKILL.md           # This file
└── README.md          # Detailed docs
```

## Run

```bash
# Install deps (none required - uses Node.js built-ins)
npm install

# Run
node index.js

# Or with custom config
MCP_TOKEN=xxx OPENROUTER_API_KEY=yyy node index.js
```
