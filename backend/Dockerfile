FROM alpine:3.19

# Install build dependencies and libraries
RUN apk add --no-cache build-base libmicrohttpd-dev cjson-dev git

WORKDIR /app

# Copy backend source code structure
COPY backend /app/backend

# Create data directory
RUN mkdir -p /app/backend/data

# Compile the C application
# Link against libmicrohttpd and cjson
RUN gcc -std=c11 -Wall -Wno-unused-function \
    -I /app/backend/include \
    /app/backend/src/main.c \
    /app/backend/src/utils.c \
    /app/backend/src/http_server.c \
    /app/backend/src/data_manager.c \
    /app/backend/src/business_logic.c \
    -o /app/backend/smartcommune \
    -lmicrohttpd -lcjson

# Run the application
CMD ["/app/backend/smartcommune"]
