# Dockerfile para desenvolvimento
FROM node:26-alpine

RUN apk add --no-cache python3 make g++ \
  && npm install -g pnpm@12.26.0

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

RUN pnpm install --frozen-lockfile

COPY . .

ENV NODE_ENV=development
ENV PORT=3000

EXPOSE 3000

CMD ["pnpm", "start:dev"]
