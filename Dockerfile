FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm i

COPY server.js ./
COPY src ./src

# Don't run as root inside the container
USER node
EXPOSE 5000

CMD ["node", "server.js"]
