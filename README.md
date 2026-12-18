# GEO Audit MCP: is your website ready for AI search?

A free [Model Context Protocol](https://modelcontextprotocol.io) server that checks whether a website can be read, cited and recommended by AI assistants such as ChatGPT, Gemini, Perplexity and Claude.

Built and maintained by **Nacho López, CEO of [simonslead.com](https://simonslead.com/)**, an SEO, GEO and AIO consultancy.

## What it checks

`audit_site` runs 14 quick technical checks on any public URL and returns a 0 to 100 score, with a fix for every failed check:

| Check | What it looks for |
|---|---|
| Reachable | The page answers with HTTP 200 |
| HTTPS | The final URL is served over HTTPS |
| AI crawlers | robots.txt lets GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, PerplexityBot, Google-Extended, Applebot-Extended and CCBot in |
| llms.txt | `/llms.txt` exists |
| Sitemap | A sitemap is declared or found at `/sitemap.xml` |
| Indexable | No `noindex` in the meta robots tag |
| Server-rendered text | At least 150 words in the HTML, without running JavaScript |
| Title | 10 to 70 characters |
| Meta description | 50 to 170 characters |
| H1 | Exactly one H1 |
| Entity schema | schema.org Organization, LocalBusiness, Person, Product or similar in JSON-LD |
| Language | `<html lang>` is set |
| Canonical | A canonical URL is declared |
| Open Graph | `og:title` and `og:description` are set |

`list_ai_crawlers` lists the AI user agents it checks and who runs each one.

## Install

### Docker

Image on Docker Hub: [nnnnnachooooo/geo-audit-mcp](https://hub.docker.com/r/nnnnnachooooo/geo-audit-mcp) (also `ghcr.io/nacholopezcuadrado/geo-audit-mcp`).

```json
{
  "mcpServers": {
    "geo-audit": {
      "command": "docker",
      "args": ["run", "-i", "--rm", "nnnnnachooooo/geo-audit-mcp:latest"]
    }
  }
}
```

### From source (Node 18+)

```bash
git clone https://github.com/NachoLopezCuadrado/geo-audit-mcp.git
cd geo-audit-mcp && npm install
```

```json
{
  "mcpServers": {
    "geo-audit": { "command": "node", "args": ["/path/to/geo-audit-mcp/src/index.js"] }
  }
}
```

Then ask your assistant: *"Audit example.com for AI search readiness."*

## Try it on Glama

[![NachoLopezCuadrado/geo-audit-mcp MCP server](https://glama.ai/mcp/servers/NachoLopezCuadrado/geo-audit-mcp/badges/score.svg)](https://glama.ai/mcp/servers/NachoLopezCuadrado/geo-audit-mcp)

GEO Audit MCP is listed on [Glama](https://glama.ai/mcp/servers/NachoLopezCuadrado/geo-audit-mcp). Browse its tools, check its quality score and test it online with the [MCP Inspector](https://glama.ai/mcp/inspector) before installing.

## Privacy

The server only fetches the public URL you give it, plus its `robots.txt`, `llms.txt` and `sitemap.xml`. It refuses private and local addresses and sends nothing anywhere else.

## Want the full audit?

These checks cover the technical basics. Being cited by AI assistants also depends on mentions in media and on sites the models trust. For a complete SEO, GEO and AIO audit, visit **[simonslead.com](https://simonslead.com/)**.

## License

MIT © Nacho López, [simonslead.com](https://simonslead.com/)


---

⭐ **Found it useful?** Star this repo and [follow @NachoLopezCuadrado](https://github.com/NachoLopezCuadrado) on GitHub to get new releases and tools in your feed.
