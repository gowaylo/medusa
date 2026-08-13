# syntax=docker/dockerfile:1.7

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

RUN --mount=type=cache,target=/root/.yarn \
    YARN_ENABLE_GLOBAL_CACHE=true yarn install --immutable
RUN --mount=type=cache,target=/server/.turbo \
    TURBO_TELEMETRY_DISABLED=1 TURBO_NO_UPDATE_NOTIFIER=1 TURBO_CACHE_DIR=/server/.turbo yarn turbo run build --filter=@medusajs/medusa... --filter=@medusajs/cli... --concurrency=2 --no-daemon
RUN yarn workspace @medusajs/draft-order build:plugin
RUN mkdir -p runtime && \
    cp medusa-config.ts runtime/medusa-config.ts && \
    printf '{\n  "name": "waylo-medusa-runtime",\n  "private": true,\n  "dependencies": {\n    "@medusajs/cli": "workspace:^",\n    "@medusajs/framework": "workspace:^",\n    "@medusajs/medusa": "workspace:^"\n  }\n}\n' > runtime/package.json && \
    printf '{\n  "compilerOptions": {\n    "target": "ES2021",\n    "module": "Node16",\n    "moduleResolution": "Node16",\n    "esModuleInterop": true,\n    "skipLibCheck": true,\n    "strict": false\n  }\n}\n' > runtime/tsconfig.json && \
    ln -s ../node_modules runtime/node_modules
RUN cd runtime && \
    NODE_ENV=production \
    DATABASE_URL=postgres://postgres:postgres@localhost:5432/medusa \
    DATABASE_SSL=false \
    JWT_SECRET=build-only-jwt-secret \
    COOKIE_SECRET=build-only-cookie-secret \
    node /server/packages/cli/medusa-cli/cli.js build && \
    mkdir -p public && \
    cp -R .medusa/server/public/admin public/admin && \
    rm -rf .medusa

ENV NODE_ENV=production
ENV PORT=9000

RUN chmod +x scripts/fly-start.sh

EXPOSE 9000

CMD ["./scripts/fly-start.sh"]
