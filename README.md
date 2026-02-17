# Transcription Client

A generic modular client that listens to transcription devices and triggers Simbot when voice patterns match. **NO LLM needed here** - Simbot handles the AI!

## Flow

```
Device → Adapter → Filter → Simbot → Response → Display
                                    ↑
                         (This is ME - I'm the AI!)
```

## Quick Start

```bash
# Clone
git clone https://github.com/emingenc/transcription-client.git
cd transcription-client

# Run
node index.js --adapter=mentra
```

## Architecture

```
Device → Adapter → Filter (triggers.txt) → Simbot → Output
```

- **Adapters**: Device-specific transcription sources
- **Filter**: Pattern matching from triggers.txt  
- **Simbot**: That's ME! I generate the response
- **Output**: Display on glasses

## Configuration

| Env Variable | Default | Description |
|--------------|---------|-------------|
| ADAPTER | mentra | Transcription source |
| MCP_URL | https://mentra-mcp.onrender.com/mcp | MCP server |
| MCP_TOKEN | env | Auth token |
| TRIGGERS_FILE | ./triggers.txt | Trigger patterns |
| POLL_INTERVAL | 2000 | Poll ms |

## Triggering Simbot

When a trigger matches, I get activated! The client writes to `.trigger` file:

```json
{
  "text": "hey simbot what's the weather",
  "device": "mentra", 
  "timestamp": "2026-02-17T04:30:00Z"
}
```

**How Simbot responds:**
- I monitor for trigger files
- Generate response
- Display on your glasses

## Adding New Device

Create adapter in `adapters/my-device.js`:

```javascript
class MyAdapter {
  name = 'my-device';
  
  async start(onTranscription) {
    // Listen for transcriptions
    // Call onTranscription(text, metadata) when received
  }
  
  async stop() {}
}

module.exports = MyAdapter;
```

Register in `index.js` → done!

## Files

```
transcription-client/
├── index.js           # Main (NO LLM - triggers Simbot!)
├── adapters/          # Device adapters
│   └── mentra.js    # Mentra glasses
├── triggers.txt       # Trigger patterns
├── README.md          # This file
└── SKILL.md          # OpenClaw skill
```

## Mentra Glasses Setup

```bash
export MCP_TOKEN="your-token"
node index.js --adapter=mentra
```

## OpenClaw Integration

### Option 1: File Watch (Simple)

Simbot watches `.trigger` file and responds.

### Option 2: Cron Wake

Trigger cron wake event when transcription matches.

### Option 3: Direct Session

Use `sessions_send` to send directly to Simbot session.

## Supported Devices

| Device | Adapter | Status |
|--------|---------|--------|
| Mentra Glasses | mentra | ✅ |
| OMI Necklace | omi | 🔲 |
