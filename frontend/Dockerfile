# Build stage — sans BACKEND_URL, le bundle garde le fallback Render (api.js).
# Ex. : docker build --build-arg BACKEND_URL=http://192.168.1.194:30007 -t ...
FROM node:18 AS build

WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
ARG BACKEND_URL=
ENV BACKEND_URL=${BACKEND_URL}
RUN npm run build


# Production avec nginx (try_files pour React Router — évite 404 au refresh)
FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
