FROM node:22-alpine

WORKDIR /app

# Instala dependências primeiro para aproveitar cache de camada.
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund

COPY . .

EXPOSE 3000

CMD ["npm", "run", "start"]
