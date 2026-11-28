# Billar Control - servidor privado de licencias (Google Cloud Run)
FROM node:24-slim

WORKDIR /app

COPY package.json ./
COPY src ./src
COPY public ./public

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080

EXPOSE 8080

CMD ["node", "src/server.mjs"]
