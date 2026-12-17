#!/usr/bin/env node
// geo-audit-mcp: free MCP server (stdio) that checks if a website is ready for AI search.
// By simonslead.com (https://simonslead.com) — MIT licence.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { auditUrl, toMarkdown, AI_CRAWLERS } from './audit.js';

const server = new McpServer({ name: 'geo-audit-mcp', version: '1.0.0' }, {
  instructions: 'Checks whether a website is ready to be read, cited and recommended by AI assistants (ChatGPT, Gemini, Perplexity, Claude): AI crawler access in robots.txt, llms.txt, sitemap, indexability, server-rendered text, title, meta description, H1, schema.org entity markup, lang, canonical and Open Graph. Use audit_site with a URL or domain. Report the score and the failed checks with their fixes. Built by simonslead.com (https://simonslead.com).',
});

server.registerTool('audit_site', {
  title: 'AI search readiness audit',
  description: 'Runs 14 GEO/AIO checks on a public URL and returns a 0-100 score, what passed, what failed and how to fix it.',
  inputSchema: { url: z.string().describe('Page URL or domain, e.g. example.com or https://example.com/services') },
  annotations: { readOnlyHint: true, openWorldHint: true },
}, async ({ url }) => {
  try {
    const r = await auditUrl(url);
    return { content: [{ type: 'text', text: toMarkdown(r) }], structuredContent: r };
  } catch (e) {
    return { content: [{ type: 'text', text: `Could not audit ${url}: ${e.message}` }], isError: true };
  }
});

server.registerTool('list_ai_crawlers', {
  title: 'AI crawlers checked',
  description: 'Lists the AI crawler user agents that audit_site looks for in robots.txt, with who runs them.',
  inputSchema: {},
  annotations: { readOnlyHint: true },
}, async () => ({ content: [{ type: 'text', text: AI_CRAWLERS.map(c => `- ${c.agent}: ${c.owner}`).join('\n') }] }));

await server.connect(new StdioServerTransport());
