# Transcription Client

A generic modular client that listens to transcription devices and triggers actions when voice patterns match.

## Supported Devices

| Device | Adapter | Status |
|--------|---------|--------|
| Mentra Glasses | mentra | ✅ |
| OMI Necklace | omi | 🔲 (contribute!) |
| AirPods | - | 🔲 |
| Whisper API | - | 🔲 |

## Quick Start

```bash
# Run with default (Mentra)
node index.js

# List available adapters
node index.js --list
```

## Architecture

```
Device → Adapter → Filter (triggers.txt) → Actions → Output
```

- **Adapters**: Device-specific transcription sources
- **Filter**: Pattern matching from triggers.txt
- **Actions**: LLM calls, display, notifications

## Configuration

| Env Variable | Default | Description |
|--------------|---------|-------------|
| ADAPTER | mentra | Transcription source |
| MCP_URL | https://mentra-mcp.onrender.com/mcp | MCP server |
| MCP_TOKEN | env | Auth token |
| TRIGGERS_FILE | ./triggers.txt | Trigger patterns |
| POLL_INTERVAL | 2000 | Poll ms |
| OPENROUTER_API_KEY | - | For LLM |

## Adding New Device

Create adapter in `adapters/`:

```javascript
class MyDeviceAdapter {
  name = 'my-device';
  
  async start(onTranscription) {
    // Listen and call onTranscription(text, metadata)
  }
  
  async stop() {}
}
```

Register in `index.js` → done!

## Files

```
transcription-client/
├── index.js           # Main (modular)
├── triggers.txt       # Trigger patterns
├── SKILL.md          # This file
└── adapters/         # Device adapters (add new here)
```

## Run

```bash
npm install  # No deps needed
node index.js
```
