# Utilise l'image Node.js officielle
FROM node:20-alpine

WORKDIR /usr/src/app

COPY package.json package-lock.json* ./
COPY . ./

RUN npm install --production

EXPOSE 3000

CMD ["npm", "start"]