# ===================================================================
# Multi-stage build — TELE SKOR Yonetim Paneli (Next.js 16, standalone).
# NEXT_PUBLIC_* build arg'i YOK; ayarlar calisma aninda env ile gelir:
#   - TELESKOR_BACKEND_URL  (api-1; sunucuda compose.prod.yaml verir)
#   - PANEL_GATE_KEY / PANEL_GATE_TOKEN (istege bagli anahtar kapisi)
# Sonuc: ~120MB imaj.
# ===================================================================

# ---- Stage 1: deps ----
FROM node:20-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json* ./
RUN npm ci

# ---- Stage 2: builder ----
FROM node:20-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# `.next/cache` aynı adımda silinir: son imaja girmiyor, ama derleme katmanında
# kalıp her dağıtımda sunucunun çöp toplamasına iş bırakıyordu (7 Aralık 2026,
# teleskor-backend guncelle.sh "ÇÖP TOPLAMA").
RUN npm run build && rm -rf .next/cache

# ---- Stage 3: runner ----
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# root degil — security best practice
RUN addgroup -g 1001 -S nodejs && \
    adduser -S -u 1001 -G nodejs nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3200

# Next standalone server.js PORT/HOSTNAME env okur.
ENV PORT=3200 \
    HOSTNAME=0.0.0.0

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD wget -q --spider http://127.0.0.1:3200/login || exit 1

CMD ["node", "server.js"]
