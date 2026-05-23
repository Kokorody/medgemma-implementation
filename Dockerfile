# --- Stage 1: Build the React Frontend ---
FROM node:22-bookworm-slim AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# --- Stage 2: Build the Python Backend & Serve ---
# Use NVIDIA CUDA base image for GPU support on Cloud Run
FROM nvidia/cuda:12.2.2-devel-ubuntu22.04
WORKDIR /app

# Install Python 3.10 and system tools needed for building llama-cpp-python and fetching model
RUN apt-get update && apt-get install -y \
    python3.10 \
    python3.10-dev \
    python3-pip \
    build-essential \
    curl \
    git \
    ninja-build \
    && rm -rf /var/lib/apt/lists/*

# Set python3 as default
RUN ln -sf /usr/bin/python3.10 /usr/bin/python

# Install python requirements
COPY backend/requirements.txt ./backend/
# Compile llama-cpp-python with CUDA support (forcing source build with --no-binary)
RUN CMAKE_ARGS="-DGGML_CUDA=on" FORCE_CMAKE=1 pip3 install --no-cache-dir --no-binary llama-cpp-python -r ./backend/requirements.txt

# Copy built frontend assets from Stage 1
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

# Copy FastAPI backend code
COPY backend/main.py ./backend/

# Download the model GGUF file
ARG MODEL_URL="https://storage.googleapis.com/obgyn-ai-consultant-medgemma-kmsmr/medgemma-1.5-4b-it-Q4_K_S.gguf"
RUN echo "Downloading model from ${MODEL_URL}..." && \
    curl -L -o backend/model.gguf "${MODEL_URL}"

# Configure environment variables
ENV PORT=8080
ENV MODEL_PATH="./backend/model.gguf"
ENV CONTEXT_SIZE=2048

EXPOSE 8080

CMD sh -c "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8080}"
