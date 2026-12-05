"""
MedGemma-1.5-4b-it Inference Server on Modal.com
Deploys Google MedGemma (Gemma 3, 4B) using vLLM on NVIDIA L4 (24GB VRAM).
OpenAI-compatible /v1/chat/completions endpoint authenticated via API key.
Scale-to-zero when idle, fast eager execution, cached weights in Modal Volume.
"""

import os
import subprocess
import modal

# -----------------------------------------------------------------------------
# Configuration Constants
# -----------------------------------------------------------------------------
MODEL_ID = "google/medgemma-1.5-4b-it"
HF_CACHE_DIR = "/cache/huggingface"
PORT = 8000

# -----------------------------------------------------------------------------
# Modal App & Resources Definition
# -----------------------------------------------------------------------------
app = modal.App("medgemma-inference")

# Dedicated Volume to cache Hugging Face weights across restarts and replicas
hf_volume = modal.Volume.from_name("medgemma-cache", create_if_missing=True)

# Container image optimized with CUDA, vLLM, and hf-transfer for high-speed download
vllm_image = (
    modal.Image.debian_slim(python_version="3.11")
    .pip_install(
        "vllm>=0.7.0",
        "huggingface_hub",
        "hf-transfer",
        "torch",
        "pillow",
    )
    .env({
        "HF_HUB_ENABLE_HF_TRANSFER": "1",
        "HF_HOME": HF_CACHE_DIR,
        "VLLM_NO_USAGE_STATS": "1",
        "VLLM_CACHE_DIR": f"{HF_CACHE_DIR}/vllm",
        "TORCHINDUCTOR_CACHE_DIR": f"{HF_CACHE_DIR}/torchinductor",
    })
)

# -----------------------------------------------------------------------------
# Pre-caching Function: Downloads model weights directly into the persistent Volume
# -----------------------------------------------------------------------------
@app.function(
    image=vllm_image,
    volumes={HF_CACHE_DIR: hf_volume},
    secrets=[modal.Secret.from_name("hf-secret")],
    timeout=1200,
)
def download_weights():
    """Pre-downloads MedGemma weights into the shared Modal Volume to eliminate runtime latency."""
    from huggingface_hub import snapshot_download
    token = os.environ.get("HF_TOKEN")
    print(f"Downloading model {MODEL_ID} to {HF_CACHE_DIR}...")
    snapshot_download(
        repo_id=MODEL_ID,
        cache_dir=HF_CACHE_DIR,
        token=token,
    )
    hf_volume.commit()
    print("Model weights successfully downloaded and volume committed.")


# -----------------------------------------------------------------------------
# Inference Web Server (OpenAI-compatible /v1/chat/completions)
# -----------------------------------------------------------------------------
@app.function(
    image=vllm_image,
    gpu="L4",
    volumes={HF_CACHE_DIR: hf_volume},
    secrets=[
        modal.Secret.from_name("hf-secret"),
        modal.Secret.from_name("medgemma-api-key"),
    ],
    timeout=600,
    min_containers=0,            # Scale-to-zero when idle (Budget $0 idle cost)
    max_containers=2,            # Hard cap to prevent runaway billing
    scaledown_window=300,        # Keep warm for 5 minutes after last request
)
@modal.web_server(port=PORT, startup_timeout=360.0)
def serve():
    """Starts vLLM OpenAI-compatible server in background on port 8000."""
    api_key = os.environ.get("API_KEY", "")
    cmd = [
        "vllm", "serve", MODEL_ID,
        "--host", "0.0.0.0",
        "--port", str(PORT),
        "--api-key", api_key,
        "--gpu-memory-utilization", "0.90",
        "--max-model-len", "4096",
        "--max-num-seqs", "8",
        "--limit-mm-per-prompt", '{"image": 1}',
        "--enable-prefix-caching",
        "--enforce-eager",
        "--trust-remote-code",
    ]
    print(f"Starting vLLM server (max_model_len=4096, limit-mm=1, prefix-caching, eager) on port {PORT}...")
    subprocess.Popen(cmd)
