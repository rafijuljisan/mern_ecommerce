FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json ./

# ---- development (bind-mounted source, auto-restart via node --watch) ----
FROM base AS dev
RUN npm install
COPY . .
EXPOSE 5000
CMD ["npm", "run", "dev"]

# ---- production ----
FROM base AS prod
ENV NODE_ENV=production
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi
COPY . .
USER node
EXPOSE 5000
CMD ["node", "src/server.js"]
