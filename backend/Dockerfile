FROM oven/bun:1.2.17-slim

WORKDIR /app

RUN sed -i 's/deb.debian.org/mirrors.aliyun.com/g' /etc/apt/sources.list.d/debian.sources \
  && apt-get update && apt-get install -y --no-install-recommends openssl git \
  && rm -rf /var/lib/apt/lists/*

COPY package.json bun.lock tsconfig.json ./
RUN bun install --frozen-lockfile

COPY drizzle.config.ts ./
COPY src/ ./src/
COPY scripts/ ./scripts/
COPY db/ ./db/
COPY admin-frontend/ ./admin-frontend/

WORKDIR /app/admin-frontend
RUN bun install --frozen-lockfile
RUN bun run build

WORKDIR /app
ENV DATABASE_URL="postgresql://esplink:esplink@postgres:5432/esplink"
RUN bunx drizzle-kit generate

EXPOSE 8088

CMD ["bun", "run", "src/app.ts"]
