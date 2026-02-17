/**
 * Transcription Client - Modular Architecture
 * 
 * Polls transcription devices, triggers Simbot when patterns match.
 * NO LLM here - Simbot handles AI responses!
 * 
 * Usage:
 *   node index.js --adapter=mentra
 *   node index.js --list
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

// Config
const CONFIG = {
  MCP_URL: process.env.MCP_URL || 'https://mentra-mcp.onrender.com/mcp',
  MCP_TOKEN: process.env.MCP_TOKEN || process.env.MENTRA_MCP_TOKEN,
  TRIGGERS_FILE: process.env.TRIGGERS_FILE || path.join(__dirname, 'triggers.txt'),
  POLL_INTERVAL: parseInt(process.env.POLL_INTERVAL || '2000', 10),
  ADAPTER: process.env.ADAPTER || 'mentra',
};

// State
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
      triggerPatterns = ['simbot', 'hey simbot', '?', 'what', 'how'];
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
// SIMBOT TRIGGER (the key part!)
// ==========================================

/**
 * Trigger Simbot - send transcription to main agent
 * 
 * This is where WE (Simbot) get triggered!
 * Options:
 * 1. Write to a file that Simbot monitors
 * 2. Call Simbot via sessions_send if available
 * 3. Send to a webhook that Simbot listens to
 */
async function triggerSimbot(text, metadata) {
  console.log('[Trigger] Activating Simbot:', text.substring(0, 50));
  
  // For now: write to a trigger file
  // Simbot can monitor this file
  const triggerFile = path.join(__dirname, '.trigger');
  
  const payload = JSON.stringify({
    text,
    device: metadata.device,
    timestamp: new Date().toISOString(),
  });
  
  fs.writeFileSync(triggerFile, payload);
  console.log('[Trigger] Written to:', triggerFile);
  
  // Alternative: Could use cron wake, or sessions_send
  // This is the "last mile" - however you want to signal Simbot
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
    console.log('[Transcription] Trigger matched! Activating Simbot...');
    await triggerSimbot(text, metadata);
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