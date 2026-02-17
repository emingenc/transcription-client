/**
 * Mentra Voice Client - Modular Architecture
 * 
 * Supports multiple transcription sources via adapters
 */

const fs = require('fs');
const path = require('path');

// Config
const CONFIG = {
  MCP_URL: process.env.MCP_URL || 'https://mentra-mcp.onrender.com/mcp',
  MCP_TOKEN: process.env.MCP_TOKEN || process.env.MENTRA_MCP_TOKEN || 'hard-mountain-create-290111',
  TRIGGERS_FILE: process.env.TRIGGERS_FILE || path.join(__dirname, 'triggers.txt'),
  POLL_INTERVAL: parseInt(process.env.POLL_INTERVAL || '2000', 10),
  ADAPTER: process.env.ADAPTER || 'mentra',
};

// State
let lastSeenTimestamp = null;
let triggerPatterns = [];
let currentAdapter = null;

/**
 * Load trigger patterns from file
 */
function loadTriggers() {
  try {
    if (fs.existsSync(CONFIG.TRIGGERS_FILE)) {
      const content = fs.readFileSync(CONFIG.TRIGGERS_FILE, 'utf-8');
      triggerPatterns = content
        .split('\n')
        .map(line => line.trim())
        .filter(line => line && !line.startsWith('#'));
      console.log(`[Voice] Loaded ${triggerPatterns.length} triggers:`, triggerPatterns);
    } else {
      console.log('[Voice] No triggers.txt found, using defaults');
      triggerPatterns = ['simbot', 'hey simbot', 'what time', 'weather', '?'];
    }
  } catch (e) {
    console.error('[Voice] Error loading triggers:', e.message);
    triggerPatterns = ['simbot'];
  }
}

/**
 * Check if text matches any trigger
 */
function matchesTrigger(text) {
  if (!text) return false;
  const lower = text.toLowerCase();
  return triggerPatterns.some(pattern => lower.includes(pattern.toLowerCase()));
}

// ==========================================
// ADAPTERS
// ==========================================

/**
 * Mentra MCP Adapter
 * Polls MCP server for transcriptions
 */
class MentraAdapter {
  name = 'mentra';
  
  async mcpRequest(toolName, args = {}) {
    return new Promise((resolve, reject) => {
      const url = new URL(CONFIG.MCP_URL);
      const isHttps = url.protocol === 'https:';
      const client = require(isHttps ? 'https' : 'http');

      const postData = JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: toolName, Arguments: args }
      });

      const options = {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: url.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${CONFIG.MCP_TOKEN}`,
          'Content-Length': Buffer.byteLength(postData)
        }
      };

      const req = client.request(options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            resolve(json);
          } catch (e) {
            reject(e);
          }
        });
      });

      req.on('error', reject);
      req.write(postData);
      req.end();
    });
  }

  async start(onTranscription) {
    console.log('[Adapter:Mentra] Starting...');
    this.interval = setInterval(async () => {
      try {
        const result = await this.mcpRequest('glasses_get_transcriptions');
        const transcriptions = result.result?.[0]?.text || [];
        
        if (transcriptions && transcriptions.length > 0) {
          const latest = transcriptions
            .filter(t => t.isFinal)
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
          
          if (latest && latest.text && latest.timestamp !== lastSeenTimestamp) {
            lastSeenTimestamp = latest.timestamp;
            onTranscription(latest.text, { source: 'mentra', timestamp: latest.timestamp });
          }
        }
      } catch (e) {
        console.error('[Adapter:Mentra] Error:', e.message);
      }
    }, CONFIG.POLL_INTERVAL);
  }

  async stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  async display(text) {
    const duration = Math.max(3000, text.length * 100);
    await this.mcpRequest('glasses_display_text', { text, durationMs: duration });
  }
}

// Adapter registry
const ADAPTERS = {
  mentra: MentraAdapter,
  // Add more adapters here
};

// ==========================================
// ACTIONS
// ==========================================

/**
 * Display Action - show on glasses
 */
async function displayAction(text) {
  if (currentAdapter && currentAdapter.display) {
    await currentAdapter.display(text);
  }
}

/**
 * LLM Action - call qwen
 */
async function llmAction(prompt) {
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
      },
      body: JSON.stringify({
        model: "qwen/qwen-2.5-7b-instruct",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 100,
      }),
    });
    const data = await response.json();
    return data.choices?.[0]?.message?.content || "No response";
  } catch (e) {
    console.error('[Action:LLM] Error:', e.message);
    return "Error getting response";
  }
}

// ==========================================
// MAIN
// ==========================================

/**
 * Handle incoming transcription
 */
async function handleTranscription(text, metadata) {
  console.log('[Voice] Received:', text);
  
  if (matchesTrigger(text)) {
    console.log('[Voice] Trigger matched!');
    
    // Call LLM
    const response = await llmAction(text);
    console.log('[Voice] Response:', response.substring(0, 50));
    
    // Display on glasses
    await displayAction(response);
  }
}

/**
 * Start the voice client
 */
async function start() {
  loadTriggers();
  
  // Get adapter
  const AdapterClass = ADAPTERS[CONFIG.ADAPTER];
  if (!AdapterClass) {
    console.error(`[Voice] Unknown adapter: ${CONFIG.ADAPTER}`);
    console.log('[Voice] Available adapters:', Object.keys(ADAPTERS).join(', '));
    process.exit(1);
  }
  
  currentAdapter = new AdapterClass();
  
  console.log('[Voice] Starting Mentra Voice Client');
  console.log('[Voice] Adapter:', CONFIG.ADAPTER);
  console.log('[Voice] Poll interval:', CONFIG.POLL_INTERVAL, 'ms');
  
  await currentAdapter.start(handleTranscription);
}

// Parse args
const args = process.argv.slice(2);
args.forEach(arg => {
  if (arg.startsWith('--adapter=')) CONFIG.ADAPTER = arg.split('=')[1];
  if (arg.startsWith('--poll=')) CONFIG.POLL_INTERVAL = parseInt(arg.split('=')[1], 10);
  if (arg === '--list') {
    console.log('Available adapters:', Object.keys(ADAPTERS).join(', '));
    process.exit(0);
  }
});

start();
