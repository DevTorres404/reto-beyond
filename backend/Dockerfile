# Stage 1: Build TypeScript application and generate Prisma Client
FROM node:24-alpine AS builder

WORKDIR /app

# OpenSSL is required by Prisma engines on Alpine Linux
RUN apk add --no-cache openssl

COPY package.json package-lock.json ./
COPY prisma ./prisma

RUN npm install --no-audit --no-fund

COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src

RUN npx prisma generate && npm run build

# Stage 2: Minimal production runtime image
FROM node:24-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

RUN apk add --no-cache openssl

COPY package.json package-lock.json ./
COPY prisma ./prisma

# Install production dependencies plus Prisma CLI for migrate deploy at startup
RUN npm install --omit=dev --no-audit --no-fund \
  && npm install --no-save prisma@6.5.0 \
  && npx prisma generate \
  && npm cache clean --force

COPY --from=builder /app/dist ./dist

RUN chown -R node:node /app

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/main.js"]
