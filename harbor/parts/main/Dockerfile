FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY hear say /usr/local/bin/
RUN chmod +x /usr/local/bin/hear /usr/local/bin/say
WORKDIR /app
