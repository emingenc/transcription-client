# Transcription Client

A generic modular client that listens to transcription devices and triggers actions when voice patterns match. Designed for OpenClaw but works standalone.

## Supported Devices

| Device | Adapter | Status |
|--------|---------|--------|
| Mentra Glasses | mentra | ✅ |
| OMI Necklace | omi | 🔲 (contribute!) |
| AirPods | - | 🔲 |

## Quick Start

### Standalone

```bash
# Clone
git clone https://github.com/emingenc/transcription-client.git
cd transcription-client

# Run with Mentra
node index.js --adapter=mentra

# With API keys
MCP_TOKEN=xxx OPENROUTER_API_KEY=yyy node index.js
```

### With OpenClaw

```bash
# The skill is available at ~/.openclaw/skills/transcription-client
# Run manually:
cd ~/.openclaw/skills/transcription-client
node index.js --adapter=mentra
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

1. Create adapter in `adapters/my-device.js`:

```javascript
class MyAdapter {
  name = 'my-device';
  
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

2. Register in `index.js`:

```javascript
const ADAPTERS = {
  mentra: require('./adapters/mentra'),
  my-device: require('./adapters/my-device'),
};
```

3. Use: `node index.js --adapter=my-device`

## Mentra Glasses Setup

### Get Credentials

1. Go to https://mentra-mcp.onrender.com/webview
2. Login with your Mentra account
3. Copy the Access Token

### Set Environment

```bash
export MCP_TOKEN="your-token-here"
export OPENROUTER_API_KEY="your-key-for-llm"
```

### Test

```bash
# Check status
curl -sS -X POST https://mentra-mcp.onrender.com/mcp \
  -H "Authorization: Bearer $MCP_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"glasses_status"}}'

# Send test message
curl -sS -X POST https://mentra-mcp.onrender.com/mcp \
  -H "Authorization: Bearer $MCP_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"glasses_display_text","arguments":{"text":"Hello!","durationMs":5000}}}'
```

## OpenClaw Integration

### As a Service (systemd)

Create `/etc/systemd/system/transcription-client.service`:

```ini
[Unit]
Description=Transcription Client
After=network.target

[Service]
Type=simple
User=piclaw
WorkingDirectory=/home/piclaw/.openclaw/skills/transcription-client
Environment=MCP_TOKEN=your-token
Environment=OPENROUTER_API_KEY=your-key
ExecStart=/usr/bin/node index.js --adapter=mentra
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable transcription-client
sudo systemctl start transcription-client
```

### As Cron Job

```bash
# Run every 5 minutes
*/5 * * * * cd /home/piclaw/.openclaw/skills/transcription-client && /usr/bin/node index.js --adapter=mentra >> /var/log/transcription-client.log 2>&1
```

## Files

```
transcription-client/
├── index.js           # Main entry
├── adapters/          # Device adapters
│   └── mentra.js     # Mentra glasses adapter
├── triggers.txt       # Trigger patterns
├── README.md          # This file
└── SKILL.md          # OpenClaw skill format
```

## License

MIT