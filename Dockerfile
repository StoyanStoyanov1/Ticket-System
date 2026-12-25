FROM node:24-slim AS base
WORKDIR /app
COPY package.json package-lock.json ./

FROM base AS dependencies
RUN npm ci --omit=dev

FROM base AS build
ARG SERVICE
RUN npm ci
COPY . .
RUN npx nest build "$SERVICE"

FROM node:24-slim
ARG SERVICE
ENV NODE_ENV=production
ENV LOG_FORMAT=json
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY --chmod=644 package.json ./
COPY --from=build /app/dist/apps/${SERVICE} ./
USER node
CMD ["node", "main.js"]
