#!/usr/bin/env node

/**
 * Mentra Voice Client
 * 
 * Polls MCP server for transcriptions and triggers Simbot when patterns match.
 * 
 * Usage:
 *   node index.js [--poll-interval=2000]
 * 
 * Environment:
 *   MCP_URL - MCP server URL (default: https://mentra-mcp.onrender.com/mcp)
 *   MCP_TOKEN - MCP authentication token
 *   TRIGGERS_FILE - path to triggers.txt (default: ./triggers.txt)
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

// Config
const MCP_URL = process.env.MCP_URL || 'https://mentra-mcp.onrender.com/mcp';
const MCP_TOKEN = process.env.MCP_TOKEN || process.env.MENTRA_MCP_TOKEN || 'hard-mountain-create-290111';
const TRIGGERS_FILE = process.env.TRIGGERS_FILE || path.join(__dirname, 'triggers.txt');
const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL || '2000', 10);

// State
let lastSeenTimestamp = null;
let triggerPatterns = [];

/**
 * Load trigger patterns from file
 */
function loadTriggers() {
  try {
    if (fs.existsSync(TRIGGERS_FILE)) {
      const content = fs.readFileSync(TRIGGERS_FILE, 'utf-8');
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

/**
 * Call MCP tool via JSON-RPC
 */
function mcpRequest(toolName, args = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(MCP_URL);
    const isHttps = url.protocol === 'https:';
    const client = isHttps ? https : http;

    const postData = JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: toolName, arguments: args }
    });

    const options = {
      hostname: url.hostname,
      port: url.port || (isHttps ? 443 : 80),
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${MCP_TOKEN}`,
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

/**
 * Get transcriptions from MCP
 */
async function getTranscriptions() {
  try {
    const result = await mcpRequest('glasses_get_transcriptions');
    return result.result?.[0]?.text || [];
  } catch (e) {
    console.error('[Voice] Error getting transcriptions:', e.message);
    return [];
  }
}

/**
 * Display text on glasses
 */
async function displayOnGlasses(text) {
  try {
    const duration = Math.max(3000, text.length * 100);
    await mcpRequest('glasses_display_text', { text, durationMs: duration });
    console.log('[Voice] Displayed:', text.substring(0, 50));
  } catch (e) {
    console.error('[Voice] Error displaying:', e.message);
  }
}

/**
 * Send message to Simbot (via OpenClaw message)
 * This triggers the main agent session
 */
async function triggerSimbot(text) {
  console.log('[Voice] Triggered:', text);
  
  // The actual implementation depends on how we want to contact Simbot
  // Option 1: Use sessions_send if we have a session key
  // Option 2: Emit an event that Simbot listens to
  // Option 3: Write to a file that Simbot reads
  
  // For now, just log and display acknowledgment
  await displayOnGlasses(`Heard: ${text.substring(0, 30)}...`);
  
  // TODO: Actually trigger Simbot - need to figure out how
  // Could use: subagents, cron wake, or message to session
}

/**
 * Main poll loop
 */
async function poll() {
  const transcriptions = await getTranscriptions();
  
  if (transcriptions && transcriptions.length > 0) {
    // Get most recent final transcription
    const latest = transcriptions
      .filter(t => t.isFinal)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
    
    if (latest && latest.text) {
      // Check if new
      if (latest.timestamp !== lastSeenTimestamp) {
        lastSeenTimestamp = latest.timestamp;
        console.log('[Voice] New:', latest.text);
        
        // Check trigger
        if (matchesTrigger(latest.text)) {
          await triggerSimbot(latest.text);
        }
      }
    }
  }
}

/**
 * Start the voice client
 */
function start() {
  loadTriggers();
  console.log('[Voice] Starting Mentra Voice Client');
  console.log('[Voice] MCP URL:', MCP_URL);
  console.log('[Voice] Poll interval:', POLL_INTERVAL, 'ms');
  
  setInterval(poll, POLL_INTERVAL);
}

start();
