FROM node:24-alpine

WORKDIR /app
# La imagen oficial trae un usuario sin privilegios `node`; se usa en vez de root.
RUN chown node:node /app
USER node

# Primero solo los manifiestos: la capa de `npm ci` queda cacheada mientras no
# cambien las dependencias. `npm ci` instala exactamente lo del lockfile (y las
# devDependencies, porque esta imagen también corre tests y linters).
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

COPY --chown=node:node . .

EXPOSE 3000
# Sin paso de build: Node 24 ejecuta TypeScript directamente (type stripping).
CMD ["node", "src/index.ts"]
