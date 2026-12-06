# Dockerfile para desenvolvimento
FROM node:26-alpine

# Instalar dependências necessárias
RUN apk add --no-cache python3 make g++ \
  && corepack enable \
  && corepack prepare yarn@1.22.22 --activate

WORKDIR /app

# Copiar arquivos de dependências
COPY package.json yarn.lock ./

# Instalar todas as dependências (incluindo devDependencies)
RUN yarn install --frozen-lockfile

# Copiar código fonte
COPY . .

# Definir variáveis de ambiente para desenvolvimento
ENV NODE_ENV=development
ENV PORT=3000

# Expor porta
EXPOSE 3000

# Comando para desenvolvimento com hot reload
CMD ["yarn", "start:dev"] 