# ==============================================================================
# Multi-stage Production Dockerfile for MedGemma OB/GYN Consultation
# Stage 1: Build the React Frontend SPA
# Stage 2: Production Python Backend with CUDA acceleration & Non-Root user
# ==============================================================================

# --- Stage 1: Build the React Frontend ---
FROM node:22-bookworm-slim AS frontend-builder
WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci || npm install

COPY frontend/ ./
RUN npm run build

# --- Stage 2: Production ASGI Service with CUDA Support ---
FROM nvidia/cuda:12.2.2-devel-ubuntu22.04 AS runtime

# Install system dependencies and minimal build tools for python packages
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3.10 \
    python3.10-dev \
    python3-pip \
    build-essential \
    curl \
    git \
    ninja-build \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Set python3 as default python
RUN ln -sf /usr/bin/python3.10 /usr/bin/python

# Create unprivileged application user
RUN groupadd -g 10001 appgroup && \
    useradd -u 10001 -g appgroup -m -s /bin/bash appuser

WORKDIR /app

# Install Python requirements
COPY backend/requirements.txt ./backend/
RUN pip3 install --no-cache-dir --upgrade pip setuptools wheel && \
    CMAKE_ARGS="-DGGML_CUDA=on" FORCE_CMAKE=1 pip3 install --no-cache-dir --no-binary llama-cpp-python -r ./backend/requirements.txt

# Copy built frontend assets from Stage 1
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

# Copy FastAPI backend code
COPY backend/main.py ./backend/

# Optional: Download model file during build if explicitly requested
ARG DOWNLOAD_MODEL=true
ARG MODEL_URL="https://storage.googleapis.com/obgyn-ai-consultant-medgemma-kmsmr/medgemma-1.5-4b-it-Q4_K_S.gguf"
RUN if [ "$DOWNLOAD_MODEL" = "true" ]; then \
        echo "Downloading model from ${MODEL_URL}..." && \
        curl -L -o ./backend/model.gguf "${MODEL_URL}"; \
    else \
        echo "Skipping model download during build. Model will be mounted or fallback to Cloud Gemini."; \
    fi

# Set directory permissions for non-root user
RUN chown -R appuser:appgroup /app

# Switch to unprivileged user
USER appuser

# Production environment configurations
ENV PORT=8080 \
    PYTHONUNBUFFERED=1 \
    MODEL_PATH="./backend/model.gguf" \
    CONTEXT_SIZE=2048 \
    LLAMA_THREADS=4 \
    MAX_CONCURRENT_INFERENCES=2 \
    LOG_LEVEL=INFO

EXPOSE 8080

# Health check configuration for Docker / Orchestration
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:${PORT:-8080}/healthz || exit 1

# Production server entrypoint
CMD uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8080} --timeout-keep-alive 65 --timeout-graceful-shutdown 30
