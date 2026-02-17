/**
 * Transcription Client - Modular Architecture
 * 
 * Supports multiple transcription sources via adapters
 * 
 * Usage:
 *   node index.js --adapter=mentra
 *   node index.js --list
 */

const fs = require('fs');
const path = require('path');

// Config
const CONFIG = {
  MCP_URL: process.env.MCP_URL || 'https://mentra-mcp.onrender.com/mcp',
  MCP_TOKEN: process.env.MCP_TOKEN || process.env.MENTRA_MCP_TOKEN,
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
      console.log(`[Transcription] Loaded ${triggerPatterns.length} triggers:`, triggerPatterns.join(', '));
    } else {
      console.log('[Transcription] No triggers.txt, using defaults');
      triggerPatterns = ['simbot', 'hey simbot', 'what time', 'weather', '?'];
    }
  } catch (e) {
    console.error('[Transcription] Error loading triggers:', e.message);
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

const ADAPTERS = {
  mentra: require('./adapters/mentra'),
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
    try {
      await currentAdapter.display(text);
      console.log('[Action:Display] Sent to device');
    } catch (e) {
      console.error('[Action:Display] Error:', e.message);
    }
  }
}

/**
 * LLM Action - call qwen
 */
async function llmAction(prompt) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    console.log('[Action:LLM] No OPENROUTER_API_KEY - skipping');
    return 'Configure OPENROUTER_API_KEY for AI responses';
  }
  
  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'qwen/qwen-2.5-7b-instruct',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 100,
      }),
    });
    const data = await response.json();
    return data.choices?.[0]?.message?.content || 'No response';
  } catch (e) {
    console.error('[Action:LLM] Error:', e.message);
    return 'Error getting response';
  }
}

// ==========================================
// MAIN
// ==========================================

/**
 * Handle incoming transcription
 */
let lastProcessedText = '';

async function handleTranscription(text, metadata) {
  // Skip duplicates
  if (text === lastProcessedText) return;
  lastProcessedText = text;
  
  console.log(`[Transcription] From ${metadata.device}: "${text}"`);
  
  if (matchesTrigger(text)) {
    console.log('[Transcription] Trigger matched!');
    
    // Call LLM
    const response = await llmAction(text);
    console.log('[Transcription] Response:', response.substring(0, 80));
    
    // Display on device
    await displayAction(response);
  }
}

/**
 * Start the client
 */
async function start() {
  loadTriggers();
  
  // Get adapter
  const AdapterClass = ADAPTERS[CONFIG.ADAPTER];
  if (!AdapterClass) {
    console.error(`[Transcription] Unknown adapter: ${CONFIG.ADAPTER}`);
    console.log('[Transcription] Available:', Object.keys(ADAPTERS).join(', '));
    process.exit(1);
  }
  
  // Create adapter instance with config
  currentAdapter = new AdapterClass({
    MCP_URL: CONFIG.MCP_URL,
    MCP_TOKEN: CONFIG.MCP_TOKEN,
    POLL_INTERVAL: CONFIG.POLL_INTERVAL,
  });
  
  console.log('[Transcription] Starting Transcription Client');
  console.log('[Transcription] Adapter:', CONFIG.ADAPTER);
  console.log('[Transcription] Poll interval:', CONFIG.POLL_INTERVAL, 'ms');
  console.log('[Transcription] Press Ctrl+C to stop');
  
  await currentAdapter.start(handleTranscription);
}

// Parse CLI args
const args = process.argv.slice(2);
args.forEach(arg => {
  if (arg.startsWith('--adapter=')) CONFIG.ADAPTER = arg.split('=')[1];
  if (arg.startsWith('--poll=')) CONFIG.POLL_INTERVAL = parseInt(arg.split('=')[1], 10);
  if (arg === '--list') {
    console.log('Available adapters:', Object.keys(ADAPTERS).join(', '));
    process.exit(0);
  }
  if (arg === '--help' || arg === '-h') {
    console.log('Usage: node index.js [options]');
    console.log('Options:');
    console.log('  --adapter=<name>  Transcription source (default: mentra)');
    console.log('  --poll=<ms>       Poll interval (default: 2000)');
    console.log('  --list            List available adapters');
    process.exit(0);
  }
});

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n[Transcription] Shutting down...');
  if (currentAdapter) await currentAdapter.stop();
  process.exit(0);
});

start();