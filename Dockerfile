FROM node:22-alpine
LABEL io.modelcontextprotocol.server.name="io.github.NachoLopezCuadrado/geo-audit-mcp"
LABEL org.opencontainers.image.source="https://github.com/NachoLopezCuadrado/geo-audit-mcp"
LABEL org.opencontainers.image.url="https://simonslead.com/"
LABEL org.opencontainers.image.description="Free MCP server that checks if a website is ready for AI search. By simonslead.com"
LABEL org.opencontainers.image.licenses="MIT"
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
USER node
ENTRYPOINT ["node", "src/index.js"]
