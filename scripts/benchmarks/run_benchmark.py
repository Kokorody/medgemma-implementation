"""
Comprehensive Benchmark Runner for MedGemma Inference on Modal.
Runs the 20 synthetic prompts from synthetic_dataset.py with exact production formatting.
Records: TTFT, total latency, completion tokens, tok/s decode, prefill time, finish_reason, truncation rate.
Queries vLLM /metrics for GPU cache and memory usage before and after.
"""

import os
import sys
import time
import json
import statistics
import httpx
from typing import List, Dict, Any

from synthetic_dataset import SYNTHETIC_EVAL_SET

MODAL_URL = os.environ.get(
    "MODAL_LLM_URL",
    "https://kmsmuhammadrafi-staging--medgemma-inference-serve.modal.run/v1/chat/completions"
)
API_KEY = os.environ.get(
    "MODAL_API_KEY",
    "7os6BPX6AozlC6Q5vs7Si2dQBowcNvob_5N-QdLbaG0"
)

# Current Production System Prompt from backend/main.py:441-454
MEDGEMMA_SYSTEM_PROMPT = """ROLE: OB/GYN Clinical Analyst.

TASK: Extract clinical medical facts, potential causes, and give education and tips to patient from patient complaints or ultrasound (USG) report.

CONSTRAINTS:
- FORBIDDEN: Do not include small talk, pleasantries, or greetings.
- Use efficient, standard medical terminology
- List potential causes objectively (mild differential diagnosis).
- Emergency/Red Flags: If present, MUST prepend the response with "REKOMENDASI IGD"  on top
- Ultrasound (USG) data: If NO ultrasound/medical image is attached, DO NOT mention USG, create a USG section, or include any bracketed placeholder text.
- ABSOLUTE PROHIBITION: DO NOT output any internal monologue, step-by-step reasoning, scratchpad, or "thought" section.
- Output ONLY the final structured clinical response starting immediately with the first bullet point.

FORMAT: Compact bullet points only; slightly reduce lengthy explanations."""

def format_patient_context(ctx: Dict[str, Any]) -> str:
    if not ctx:
        return ""
    parts = []
    if "gestationalAgeWeeks" in ctx:
        parts.append(f"Usia Kehamilan: {ctx['gestationalAgeWeeks']} minggu")
    if "gravida" in ctx:
        parts.append(f"G{ctx.get('gravida', 1)}P{ctx.get('para', 0)}A{ctx.get('abortus', 0)}")
    if "postpartumDays" in ctx:
        parts.append(f"Pasca Salin Hari ke-{ctx['postpartumDays']} ({ctx.get('parity', 'P1A0')})")
    if "bloodPressure" in ctx:
        parts.append(f"TD: {ctx['bloodPressure']}")
    if "symptoms" in ctx:
        parts.append(f"Gejala: {ctx['symptoms']}")
    if "labResults" in ctx:
        parts.append(f"Lab: {ctx['labResults']}")
    if "ogtt" in ctx:
        parts.append(f"TTGO: {ctx['ogtt']}")
    if "ultrasound" in ctx:
        parts.append(f"USG: {ctx['ultrasound']}")
    if ctx.get("previousCesarean"):
        parts.append("Riwayat SC: Ya")
    return f"[Konteks Pasien: {', '.join(parts)}]"

def build_messages(item: Dict[str, Any], system_prompt: str = MEDGEMMA_SYSTEM_PROMPT) -> List[Dict[str, str]]:
    messages = []
    # Add history
    for h in item.get("history", []):
        messages.append({"role": h["role"], "content": h["content"]})
    
    # Context + Query
    ctx_str = format_patient_context(item.get("patient_context", {}))
    user_content = f"{ctx_str}\n\n{item['user_query']}".strip() if ctx_str else item["user_query"]
    
    messages.append({"role": "user", "content": user_content})
    messages.insert(0, {"role": "system", "content": system_prompt})
    return messages

def get_vllm_metrics():
    try:
        metrics_url = MODAL_URL.replace("/v1/chat/completions", "/metrics")
        headers = {"Authorization": f"Bearer {API_KEY}"}
        resp = httpx.get(metrics_url, headers=headers, timeout=5.0)
        if resp.status_code == 200:
            lines = resp.text.splitlines()
            parsed = {}
            for line in lines:
                if line.startswith("#") or not line.strip():
                    continue
                parts = line.split()
                if len(parts) >= 2:
                    k, v = parts[0], parts[1]
                    try:
                        parsed[k] = float(v)
                    except ValueError:
                        pass
            return parsed
    except Exception as e:
        print(f"[!] Warning: failed to fetch metrics: {e}")
    return {}

def run_single_prompt(item: Dict[str, Any], max_tokens: int = 800, temperature: float = 0.4, system_prompt: str = MEDGEMMA_SYSTEM_PROMPT) -> Dict[str, Any]:
    messages = build_messages(item, system_prompt=system_prompt)
    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": "google/medgemma-1.5-4b-it",
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": temperature,
        "stream": True,
        "stream_options": {"include_usage": True}
    }
    
    t_start = time.perf_counter()
    ttft = None
    chunks_count = 0
    full_text = ""
    finish_reason = None
    usage = {}
    
    try:
        with httpx.Client(timeout=120.0) as client:
            with client.stream("POST", MODAL_URL, headers=headers, json=payload) as response:
                if response.status_code != 200:
                    err_body = response.read().decode('utf-8', errors='replace')
                    return {
                        "id": item["id"],
                        "category": item["category"],
                        "error": f"HTTP {response.status_code}: {err_body}",
                        "total_latency_ms": (time.perf_counter() - t_start) * 1000
                    }
                
                for line in response.iter_lines():
                    if not line:
                        continue
                    if line.startswith("data: "):
                        data_str = line[6:].strip()
                        if data_str == "[DONE]":
                            break
                        try:
                            chunk = json.loads(data_str)
                            if ttft is None:
                                ttft = time.perf_counter() - t_start
                            if "usage" in chunk and chunk["usage"]:
                                usage = chunk["usage"]
                            choices = chunk.get("choices", [])
                            if choices:
                                delta = choices[0].get("delta", {})
                                content = delta.get("content", "")
                                if content:
                                    full_text += content
                                    chunks_count += 1
                                if choices[0].get("finish_reason"):
                                    finish_reason = choices[0].get("finish_reason")
                        except Exception:
                            pass
        
        t_end = time.perf_counter()
        total_latency_s = t_end - t_start
        ttft_s = ttft if ttft is not None else total_latency_s
        decode_time_s = max(0.001, total_latency_s - ttft_s)
        
        completion_tokens = usage.get("completion_tokens", chunks_count)
        prompt_tokens = usage.get("prompt_tokens", 0)
        
        # Decode tok/s is generation tokens per decode second
        decode_tok_s = (completion_tokens - 1) / decode_time_s if completion_tokens > 1 else 0.0
        
        has_thought = "<unused94>" in full_text or "<think>" in full_text
        thought_len = 0
        if "<unused94>" in full_text:
            thought_part = full_text.split("<unused94>")[1].split("<unused95>")[0] if "<unused95>" in full_text else full_text.split("<unused94>")[1]
            thought_len = len(thought_part)
        
        return {
            "id": item["id"],
            "category": item["category"],
            "user_query": item["user_query"][:60] + "...",
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
            "ttft_ms": round(ttft_s * 1000, 1),
            "decode_time_ms": round(decode_time_s * 1000, 1),
            "total_latency_ms": round(total_latency_s * 1000, 1),
            "decode_tokens_per_sec": round(decode_tok_s, 2),
            "finish_reason": finish_reason or "unknown",
            "is_truncated": (finish_reason == "length"),
            "has_thought_tokens": has_thought,
            "thought_char_len": thought_len,
            "raw_text_length": len(full_text),
            "raw_text": full_text
        }
    except Exception as e:
        return {
            "id": item["id"],
            "category": item["category"],
            "error": str(e),
            "total_latency_ms": round((time.perf_counter() - t_start) * 1000, 1)
        }

def run_full_eval(max_tokens: int = 800, output_file: str = "baseline_results.json", system_prompt: str = MEDGEMMA_SYSTEM_PROMPT):
    print(f"===============================================================")
    print(f" STARTING BENCHMARK EVALUATION ({len(SYNTHETIC_EVAL_SET)} PROMPTS)")
    print(f" Target: {MODAL_URL}")
    print(f" Max Tokens: {max_tokens} | Temperature: 0.4")
    print(f"===============================================================\n")
    
    metrics_before = get_vllm_metrics()
    results = []
    
    t_suite_start = time.perf_counter()
    
    for i, item in enumerate(SYNTHETIC_EVAL_SET, 1):
        print(f"[{i}/{len(SYNTHETIC_EVAL_SET)}] Running {item['id']} ({item['category']})... ", end="", flush=True)
        res = run_single_prompt(item, max_tokens=max_tokens, system_prompt=system_prompt)
        results.append(res)
        if "error" in res:
            print(f"FAILED ({res['error']}) in {res['total_latency_ms']}ms")
        else:
            print(f"DONE in {res['total_latency_ms']/1000:.2f}s | TTFT: {res['ttft_ms']}ms | Tok/s: {res['decode_tokens_per_sec']} | Finish: {res['finish_reason']} | Tokens: {res['completion_tokens']}")
    
    t_suite_end = time.perf_counter()
    total_suite_sec = t_suite_end - t_suite_start
    metrics_after = get_vllm_metrics()
    
    # Calculate statistics
    successful = [r for r in results if "error" not in r]
    if successful:
        ttfts = [r["ttft_ms"] for r in successful]
        latencies = [r["total_latency_ms"] for r in successful]
        tok_speeds = [r["decode_tokens_per_sec"] for r in successful if r["decode_tokens_per_sec"] > 0]
        comp_tokens = [r["completion_tokens"] for r in successful]
        truncations = [1 for r in successful if r["is_truncated"]]
        
        summary = {
            "total_prompts": len(SYNTHETIC_EVAL_SET),
            "successful_prompts": len(successful),
            "suite_wall_time_sec": round(total_suite_sec, 2),
            "estimated_gpu_cost_usd": round(total_suite_sec * 0.000222, 5),
            "truncation_count": len(truncations),
            "truncation_rate_pct": round(len(truncations) / len(successful) * 100, 1),
            "ttft_ms_p50": round(statistics.median(ttfts), 1),
            "ttft_ms_p95": round(statistics.quantiles(ttfts, n=20)[18] if len(ttfts) >= 20 else max(ttfts), 1),
            "ttft_ms_mean": round(statistics.mean(ttfts), 1),
            "total_latency_ms_p50": round(statistics.median(latencies), 1),
            "total_latency_ms_p95": round(statistics.quantiles(latencies, n=20)[18] if len(latencies) >= 20 else max(latencies), 1),
            "total_latency_ms_mean": round(statistics.mean(latencies), 1),
            "decode_tok_s_p50": round(statistics.median(tok_speeds), 2) if tok_speeds else 0,
            "decode_tok_s_p95": round(statistics.quantiles(tok_speeds, n=20)[18] if len(tok_speeds) >= 20 else max(tok_speeds), 2) if tok_speeds else 0,
            "decode_tok_s_mean": round(statistics.mean(tok_speeds), 2) if tok_speeds else 0,
            "avg_completion_tokens": round(statistics.mean(comp_tokens), 1),
            "max_completion_tokens": max(comp_tokens),
            "min_completion_tokens": min(comp_tokens),
        }
    else:
        summary = {"error": "All prompts failed"}
    
    full_output = {
        "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
        "config": {
            "endpoint": MODAL_URL,
            "max_tokens": max_tokens,
            "system_prompt_sample": system_prompt[:120] + "..."
        },
        "summary": summary,
        "results": results,
        "vllm_metrics_before": metrics_before,
        "vllm_metrics_after": metrics_after
    }
    
    with open(output_file, "w", encoding="utf-8") as f:
        json.dump(full_output, f, indent=2, ensure_ascii=False)
    
    print(f"\n===============================================================")
    print(f" BENCHMARK RUN COMPLETED -> Saved to {output_file}")
    print(f" Total Wall Time: {total_suite_sec:.2f}s (~${total_suite_sec*0.000222:.4f} GPU compute)")
    print(f" TTFT p50: {summary.get('ttft_ms_p50')} ms | p95: {summary.get('ttft_ms_p95')} ms")
    print(f" Total Latency p50: {summary.get('total_latency_ms_p50')/1000:.2f} s | p95: {summary.get('total_latency_ms_p95')/1000:.2f} s")
    print(f" Decode Tok/s p50: {summary.get('decode_tok_s_p50')} | Mean: {summary.get('decode_tok_s_mean')}")
    print(f" Truncation Rate (finish_reason=length at {max_tokens} cap): {summary.get('truncation_rate_pct')}% ({summary.get('truncation_count')}/{summary.get('successful_prompts')})")
    print(f"===============================================================\n")
    return full_output

if __name__ == "__main__":
    max_tok = int(sys.argv[1]) if len(sys.argv) > 1 else 800
    fname = sys.argv[2] if len(sys.argv) > 2 else "baseline_results.json"
    run_full_eval(max_tokens=max_tok, output_file=fname)
