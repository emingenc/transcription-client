/**
 * Mentra Adapter
 * 
 * Transcription adapter for Mentra smart glasses
 * Polls MCP server for transcriptions
 */

const https = require('https');
const http = require('http');

class MentraAdapter {
  name = 'mentra';
  
  constructor(config = {}) {
    this.mcpUrl = config.MCP_URL || process.env.MCP_URL || 'https://mentra-mcp.onrender.com/mcp';
    this.mcpToken = config.MCP_TOKEN || process.env.MCP_TOKEN || process.env.MENTRA_MCP_TOKEN;
    this.pollInterval = config.POLL_INTERVAL || parseInt(process.env.POLL_INTERVAL || '2000', 10);
  }

  mcpRequest(toolName, args = {}) {
    return new Promise((resolve, reject) => {
      const url = new URL(this.mcpUrl);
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
          'Authorization': `Bearer ${this.mcpToken}`,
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
    this.running = true;
    
    this.interval = setInterval(async () => {
      if (!this.running) return;
      
      try {
        const result = await this.mcpRequest('glasses_get_transcriptions');
        const transcriptions = result.result?.[0]?.text || [];
        
        if (transcriptions && transcriptions.length > 0) {
          // Get most recent final transcription
          const latest = transcriptions
            .filter(t => t.isFinal)
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
          
          if (latest && latest.text) {
            onTranscription(latest.text, { 
              device: 'mentra', 
              timestamp: latest.timestamp 
            });
          }
        }
      } catch (e) {
        console.error('[Adapter:Mentra] Error:', e.message);
      }
    }, this.pollInterval);
  }

  async stop() {
    this.running = false;
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    console.log('[Adapter:Mentra] Stopped');
  }

  async display(text) {
    const duration = Math.max(3000, text.length * 100);
    await this.mcpRequest('glasses_display_text', { text, durationMs: duration });
  }
}

module.exports = MentraAdapter;