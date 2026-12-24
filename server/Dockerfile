ARG GHOST_IMAGE
FROM ${GHOST_IMAGE}
WORKDIR /opt/novels
COPY extras/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY extras/ ./
ENTRYPOINT ["node","service.cjs"]
