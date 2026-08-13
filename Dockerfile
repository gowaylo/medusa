FROM node:20-alpine AS base

WORKDIR /server

RUN corepack enable && apk add --no-cache libc6-compat

COPY package.json yarn.lock .yarnrc.yml _tsconfig.base.json turbo.json ./
COPY .yarn ./.yarn
COPY packages ./packages
COPY integration-tests ./integration-tests
COPY www ./www
COPY scripts ./scripts
COPY medusa-config.ts ./

RUN yarn install --immutable
RUN TURBO_TELEMETRY_DISABLED=1 TURBO_NO_UPDATE_NOTIFIER=1 yarn turbo run build --filter=@medusajs/medusa... --filter=@medusajs/cli... --no-daemon

ENV NODE_ENV=production
ENV PORT=9000

RUN chmod +x scripts/fly-start.sh

EXPOSE 9000

CMD ["./scripts/fly-start.sh"]
