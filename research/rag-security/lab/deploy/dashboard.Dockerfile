FROM node:26-bookworm-slim AS build
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /repo
RUN npm install --global pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/rag-research-dashboard/package.json apps/rag-research-dashboard/
RUN pnpm --filter @unbounds/rag-research-dashboard... install --frozen-lockfile
COPY apps/rag-research-dashboard apps/rag-research-dashboard
RUN pnpm --filter @unbounds/rag-research-dashboard build

FROM node:26-bookworm-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /repo/apps/rag-research-dashboard
COPY --from=build --chown=node:node /repo/node_modules /repo/node_modules
COPY --from=build --chown=node:node /repo/apps/rag-research-dashboard ./
USER node
CMD ["node","node_modules/next/dist/bin/next","start","--hostname","0.0.0.0","--port","3004"]
