# Use the official Bun image
FROM oven/bun:1.0.0

# Set the working directory
WORKDIR /app

# Copy the package.json file
COPY package.json ./

# Install dependencies
RUN bun install

# Copy the rest of the application code
COPY . .

# Build the application
RUN bun run build

# Expose the ports for the API and web servers
EXPOSE 3000 3001

# Start the application
CMD ["./start.sh"]
