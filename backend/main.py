import os
import logging
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from llama_cpp import Llama

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("medgemma-backend")

app = FastAPI(title="MedGemma OB/GYN Consultation Gateway")

# Enable CORS for local development testing
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configuration
MODEL_PATH = os.getenv("MODEL_PATH", os.path.join(os.path.dirname(__file__), "model.gguf"))
CONTEXT_SIZE = int(os.getenv("CONTEXT_SIZE", "2048"))

LLAMA_THREADS = int(os.getenv("LLAMA_THREADS", "4"))

# Load GGUF model at startup
llm = None
if os.path.exists(MODEL_PATH):
    logger.info(f"Loading GGUF model from {MODEL_PATH} with context size {CONTEXT_SIZE} and {LLAMA_THREADS} threads...")
    try:
        llm = Llama(
            model_path=MODEL_PATH,
            n_ctx=CONTEXT_SIZE,
            n_threads=LLAMA_THREADS,
            n_gpu_layers=-1, # Offload all layers to GPU
            flash_attn=True, # Enable Flash Attention for speed
        )
        logger.info("Model loaded successfully.")
    except Exception as e:
        logger.error(f"Failed to load model: {e}")
else:
    logger.warning(f"Model file not found at {MODEL_PATH}. Inference calls will fail until a model is placed there.")

@app.post("/api/lmstudio/v1/chat/completions")
async def chat_completions(request: Request):
    if llm is None:
        raise HTTPException(
            status_code=503, 
            detail="Model is not loaded on the server. Please verify model.gguf exists."
        )
    
    try:
        body = await request.json()
        messages = body.get("messages", [])
        temperature = float(body.get("temperature", 0.2))
        max_tokens = int(body.get("max_tokens", 2000))
        
        logger.info(f"Received chat request. Message count: {len(messages)}")
        
        # Preprocess messages to ensure compatibility with llama-cpp-python
        # (vLLM/llama-cpp-python can fail if given multimodal array formats on text-only models)
        processed_messages = []
        for msg in messages:
            role = msg.get("role")
            content = msg.get("content")
            
            if isinstance(content, list):
                # Extract text parts and concatenate them, ignore image urls
                text_parts = []
                for part in content:
                    if isinstance(part, dict) and part.get("type") == "text":
                        text_parts.append(part.get("text", ""))
                processed_content = " ".join(text_parts)
            else:
                processed_content = str(content)
                
            processed_messages.append({
                "role": role,
                "content": processed_content
            })
            
        # Perform inference on GPU (run in threadpool to prevent blocking FastAPI event loop)
        logger.info("Starting model inference...")
        import asyncio
        loop = asyncio.get_running_loop()
        response = await loop.run_in_executor(
            None,
            lambda: llm.create_chat_completion(
                messages=processed_messages,
                temperature=temperature,
                max_tokens=max_tokens
            )
        )
        logger.info("Inference completed successfully.")
        return response
        
    except Exception as e:
        logger.error(f"Inference error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Serve static files built by Vite
DIST_DIR = os.path.join(os.path.dirname(__file__), "..", "frontend", "dist")
if os.path.exists(DIST_DIR):
    logger.info(f"Serving frontend static files from {DIST_DIR}")
    app.mount("/", StaticFiles(directory=DIST_DIR, html=True), name="static")
else:
    logger.warning(f"Frontend build folder 'dist' not found at {DIST_DIR}. Frontend serving disabled.")
    
    @app.get("/")
    def index():
        return {"status": "backend running", "message": "Run 'npm run build' to serve the React frontend."}

@app.exception_handler(404)
async def custom_404_handler(request: Request, exc: HTTPException):
    # Fallback to serving index.html for Single-Page Application (SPA) routing
    index_file = os.path.join(DIST_DIR, "index.html")
    if os.path.exists(index_file):
        return FileResponse(index_file)
    return {"detail": "Not Found"}
