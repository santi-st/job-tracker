FROM node:24-alpine

WORKDIR /app
# The official image ships an unprivileged `node` user; use it instead of root.
RUN chown node:node /app
USER node
# compose mounts an anonymous volume on .next; a volume copies the ownership of the
# folder it lands on, so the folder has to exist (owned by `node`) or Next can't write.
RUN mkdir .next

# Manifests first: the `npm ci` layer stays cached as long as dependencies don't change.
# devDependencies included, because this image also runs tests, linters and Prettier.
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

COPY --chown=node:node . .

# Next.js doesn't send usage data from this container.
ENV NEXT_TELEMETRY_DISABLED=1

EXPOSE 3000
# Development server (compose). A production image would run `next build` + `next start`.
CMD ["node_modules/.bin/next", "dev", "--hostname", "0.0.0.0"]
