# Build Stage
FROM docker.m.daocloud.io/library/node:20-alpine as builder

WORKDIR /app

# Copy package files
COPY package.json ./

# Install dependencies
RUN npm config set registry https://registry.npmmirror.com
# Use npm install since we don't have a lockfile yet
RUN npm install

# Copy source
COPY . .

# Build
RUN npm run build

# Serve Stage
FROM docker.m.daocloud.io/library/nginx:alpine

# Copy built assets to nginx html directory
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy custom nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose port 80
EXPOSE 80

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]
