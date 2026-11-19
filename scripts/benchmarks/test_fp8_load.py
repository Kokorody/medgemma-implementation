"""
Modal One-Off Test: Test whether vLLM supports FP8 quantization for MedGemma on L4.
"""
import os
import modal

app = modal.App("test-fp8-medgemma")
hf_volume = modal.Volume.from_name("medgemma-cache")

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
        "HF_HOME": "/cache/huggingface",
    })
)

@app.function(
    image=vllm_image,
    gpu="L4",
    volumes={"/cache/huggingface": hf_volume},
    secrets=[modal.Secret.from_name("hf-secret")],
    timeout=300,
)
def test_fp8():
    import subprocess
    cmd = [
        "vllm", "serve", "google/medgemma-1.5-4b-it",
        "--quantization", "fp8",
        "--enforce-eager",
        "--max-model-len", "2048",
        "--help"
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    print("Return code:", res.returncode)
    print("STDOUT:", res.stdout[:500])
    print("STDERR:", res.stderr[:500])
    
    # Try importing LLM with fp8
    try:
        # pyrefly: ignore [missing-import]
        from vllm import LLM, SamplingParams
        print("Initializing LLM with quantization='fp8'...")
        llm = LLM(
            model="google/medgemma-1.5-4b-it",
            quantization="fp8",
            enforce_eager=True,
            max_model_len=2048,
            gpu_memory_utilization=0.85,
            trust_remote_code=True,
        )
        print("LLM initialized successfully with fp8!")
        output = llm.generate(["Halo dokter, apa kabar?"], SamplingParams(max_tokens=20))
        print("Output:", output[0].outputs[0].text)
        return True
    except Exception as e:
        print("FP8 failed with error:", type(e), e)
        import traceback
        traceback.print_exc()
        return False
