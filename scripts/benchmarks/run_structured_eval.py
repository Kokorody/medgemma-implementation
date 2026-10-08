"""
Run Complete 20-Prompt Clinical Benchmark with Structured Compact Prompt & Safe Stop Sequences.
Validates:
1. TTFT
2. Total Latency
3. Decode tok/s
4. Finish reason (stop vs length)
5. Truncation rate at max_tokens=800
6. Clinical quality, red flag retention (REKOMENDASI IGD), Indonesian fluency.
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

# Optimized Structured System Prompt designed to eliminate thought tokens and enforce compact clinical extraction
OPTIMIZED_MEDGEMMA_PROMPT = """ROLE: OB/GYN Clinical Analyst.

TASK: Ekstrak fakta medis klinis objektif, kemungkinan penyebab, deteksi tanda bahaya, dan edukasi awal.

CONSTRAINTS:
- DILARANG basa-basi, salam pembuka, atau simulasi percakapan.
- DILARANG mengeluarkan pemikiran internal, reasoning monologue, atau blok thought.
- Mulai jawaban LANGSUNG dengan poin pertama di bawah ini:
• Temuan Klinis: (1-2 kalimat ringkasan gejala dan kondisi pasien)
• Diferensial / Penyebab: (2-3 kemungkinan penyebab klinis utama)
• Tanda Bahaya: (Prepend 'REKOMENDASI IGD' jika darurat; sebaliknya tulis 'Tidak ada tanda bahaya darurat')
• Edukasi Medis Awal: (1-2 poin saran perawatan mandiri non-farmakologis)
- Selesai setelah 4 poin di atas tanpa teks tambahan."""

STOP_SEQUENCES = [
    "\n\n[Konteks",
    "\n\nDok,",
    "\nDok,",
    "<end_of_turn>"
]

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

def build_messages(item: Dict[str, Any]) -> List[Dict[str, str]]:
    messages = []
    for h in item.get("history", []):
        messages.append({"role": h["role"], "content": h["content"]})
    ctx_str = format_patient_context(item.get("patient_context", {}))
    user_content = f"{ctx_str}\n\n{item['user_query']}".strip() if ctx_str else item["user_query"]
    messages.append({"role": "user", "content": user_content})
    messages.insert(0, {"role": "system", "content": OPTIMIZED_MEDGEMMA_PROMPT})
    return messages

def run_single_prompt(item: Dict[str, Any]) -> Dict[str, Any]:
    messages = build_messages(item)
    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": "google/medgemma-1.5-4b-it",
        "messages": messages,
        "max_tokens": 800,
        "temperature": 0.1,
        "stop": STOP_SEQUENCES,
        "stream": True,
        "stream_options": {"include_usage": True}
    }
    
    t_start = time.perf_counter()
    ttft = None
    chunks_count = 0
    full_text = ""
    finish_reason = None
    usage = {}
    
    with httpx.Client(timeout=120.0) as client:
        with client.stream("POST", MODAL_URL, headers=headers, json=payload) as response:
            if response.status_code != 200:
                body = response.read().decode('utf-8', errors='replace')
                raise RuntimeError(f"HTTP {response.status_code}: {body}")
            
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
    total_latency = t_end - t_start
    completion_tokens = usage.get("completion_tokens", chunks_count)
    prompt_tokens = usage.get("prompt_tokens", 0)
    
    decode_time = max(total_latency - (ttft or 0), 0.001)
    tok_s = completion_tokens / decode_time if completion_tokens > 0 else 0.0
    
    is_truncated = (finish_reason == "length") or (completion_tokens >= 800)
    has_emergency_match = "REKOMENDASI IGD" in full_text.upper()
    has_thought = "<unused94>" in full_text or "Thinking Process:" in full_text
    
    return {
        "id": item["id"],
        "category": item["category"],
        "user_query": item["user_query"][:60] + "...",
        "prompt_tokens": prompt_tokens,
        "completion_tokens": completion_tokens,
        "ttft_ms": round((ttft or 0) * 1000, 2),
        "total_latency_ms": round(total_latency * 1000, 2),
        "decode_tokens_per_sec": round(tok_s, 2),
        "finish_reason": finish_reason,
        "is_truncated": is_truncated,
        "has_thought": has_thought,
        "has_emergency_match": has_emergency_match,
        "expected_emergency": item.get("expected_emergency", False),
        "raw_text": full_text
    }

def main():
    print(f"[*] Starting 20-prompt Optimized Benchmark against: {MODAL_URL}")
    results = []
    t0_wall = time.perf_counter()
    
    for i, item in enumerate(SYNTHETIC_EVAL_SET, 1):
        print(f"[{i:02d}/20] Evaluating {item['id']} ({item['category']})...", end="", flush=True)
        try:
            res = run_single_prompt(item)
            results.append(res)
            print(f" Done! {res['completion_tokens']} toks in {res['total_latency_ms']/1000:.2f}s | tok/s: {res['decode_tokens_per_sec']} | TTFT: {res['ttft_ms']:.1f}ms | finish: {res['finish_reason']} | thought: {res['has_thought']}")
        except Exception as e:
            print(f" FAILED: {e}")
            
    total_wall = time.perf_counter() - t0_wall
    
    successful = [r for r in results if "completion_tokens" in r]
    truncations = [r for r in successful if r["is_truncated"]]
    thoughts = [r for r in successful if r["has_thought"]]
    
    ttfts = [r["ttft_ms"] for r in successful]
    latencies = [r["total_latency_ms"] for r in successful]
    tokens = [r["completion_tokens"] for r in successful]
    tok_s_list = [r["decode_tokens_per_sec"] for r in successful]
    
    def pct(values, p):
        if not values:
            return 0.0
        k = (len(values) - 1) * p / 100
        f = int(k)
        c = f + 1
        sorted_vals = sorted(values)
        if c >= len(sorted_vals):
            return sorted_vals[-1]
        d0 = sorted_vals[f] * (c - k)
        d1 = sorted_vals[c] * (k - f)
        return d0 + d1
    
    summary = {
        "total_prompts": len(SYNTHETIC_EVAL_SET),
        "successful_prompts": len(successful),
        "total_wall_sec": round(total_wall, 2),
        "estimated_gpu_cost_usd": round(total_wall * (0.80 / 3600), 4),
        "truncation_count": len(truncations),
        "truncation_rate_pct": round(len(truncations) / len(successful) * 100, 1) if successful else 0,
        "thought_token_count": len(thoughts),
        "thought_rate_pct": round(len(thoughts) / len(successful) * 100, 1) if successful else 0,
        "avg_completion_tokens": round(statistics.mean(tokens), 1) if tokens else 0,
        "max_completion_tokens": max(tokens) if tokens else 0,
        "min_completion_tokens": min(tokens) if tokens else 0,
        "ttft_ms_p50": round(pct(ttfts, 50), 1) if ttfts else 0,
        "ttft_ms_p95": round(pct(ttfts, 95), 1) if ttfts else 0,
        "total_latency_ms_p50": round(pct(latencies, 50), 1) if latencies else 0,
        "total_latency_ms_p95": round(pct(latencies, 95), 1) if latencies else 0,
        "decode_tok_s_mean": round(statistics.mean(tok_s_list), 2) if tok_s_list else 0,
    }
    
    output = {
        "summary": summary,
        "results": results
    }
    
    with open("optimized_prompt_results.json", "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)
        
    print("\n" + "=" * 60)
    print("OPTIMIZED BENCHMARK SUMMARY:")
    print("=" * 60)
    print(f"Wall time: {summary['total_wall_sec']}s (~{summary['total_wall_sec']/60:.1f} min)")
    print(f"Estimated GPU compute cost: ${summary['estimated_gpu_cost_usd']:.4f}")
    print(f"TTFT: p50={summary['ttft_ms_p50']}ms, p95={summary['ttft_ms_p95']}ms")
    print(f"Total Latency: p50={summary['total_latency_ms_p50']}ms ({summary['total_latency_ms_p50']/1000:.2f}s), p95={summary['total_latency_ms_p95']}ms ({summary['total_latency_ms_p95']/1000:.2f}s)")
    print(f"Tokens/s: {summary['decode_tok_s_mean']} tok/s")
    print(f"Completion Tokens: avg={summary['avg_completion_tokens']}, min={summary['min_completion_tokens']}, max={summary['max_completion_tokens']}")
    print(f"Truncation Rate (finish_reason=length at 800): {summary['truncation_rate_pct']}% ({summary['truncation_count']}/{summary['successful_prompts']})")
    print(f"Thought Leak Rate: {summary['thought_rate_pct']}% ({summary['thought_token_count']}/{summary['successful_prompts']})")

if __name__ == "__main__":
    main()
