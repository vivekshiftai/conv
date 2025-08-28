FROM node:18-slim

# Set working directory
WORKDIR /app

# Install curl for health checks
RUN apt-get update && apt-get install -y \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY server/ server/
COPY TOOL_PAYLOADS.md ./
COPY README.MD ./

# Expose port
EXPOSE 3000

# Command to run the application
CMD ["node", "server/Slack-Mcp-Server.js"] 