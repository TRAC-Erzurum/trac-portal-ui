FROM node:24-alpine AS builder

WORKDIR /app

COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile

COPY . .

ARG VERSION=
ENV VITE_APP_VERSION=$VERSION
ARG VITE_CARTO_API_KEY=
ENV VITE_CARTO_API_KEY=$VITE_CARTO_API_KEY
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL

RUN yarn build

FROM node:24-alpine

WORKDIR /app

RUN apk add --no-cache nginx gettext

COPY --from=builder /app/dist ./dist
ARG VERSION=
RUN printf '{"version":"%s"}' "$VERSION" > /app/dist/version.json
COPY nginx.conf /etc/nginx/nginx.conf
COPY server_template.conf /etc/nginx/server_template.conf

COPY docker-entrypoint.sh /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh

RUN mkdir -p /etc/nginx/conf.d

CMD ["/docker-entrypoint.sh"]
