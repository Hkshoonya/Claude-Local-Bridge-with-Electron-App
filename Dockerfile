# Claude Personal API - Cloud deployment
# Uses Messages API (ANTHROPIC_API_KEY). Claude CLI not available in containers.
FROM node:20-slim

WORKDIR /app

COPY server/package.json ./
RUN npm install --omit=dev

COPY server/api-server.js ./

ENV NODE_ENV=production
ENV PORT=7331
ENV HOST=0.0.0.0

EXPOSE 7331

CMD ["node", "api-server.js"]
