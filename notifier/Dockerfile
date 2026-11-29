FROM node:24-alpine

WORKDIR /app
# The official image ships an unprivileged `node` user; use it instead of root.
RUN chown node:node /app
USER node

# Manifests first: the `npm ci` layer stays cached as long as dependencies
# don't change. `npm ci` installs exactly what's in the lockfile (including
# devDependencies, because this image also runs tests and linters).
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

COPY --chown=node:node . .

EXPOSE 3000
# No build step: Node 24 runs TypeScript directly (type stripping).
CMD ["node", "src/index.ts"]
