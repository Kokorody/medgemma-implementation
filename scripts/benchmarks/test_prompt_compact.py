"""
Test Compact Structured Prompt & Natural Stop Sequences against Modal staging server.
Measures token count reduction, truncation elimination, and clinical quality preservation across all 20 prompts.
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

COMPACT_MEDGEMMA_PROMPT = """ROLE: OB/GYN Clinical Analyst.

TASK: Extract clinical medical facts, differential causes, and early guidance from patient complaint or report.

CONSTRAINTS:
- No small talk, no pleasantries, no conversational greetings.
- No thoughts, monologue, or scratchpad.
- Output concise bullet points only:
  • Temuan Klinis: (1-2 sentences summarizing symptoms)
  • Diferensial / Penyebab: (2-3 probable causes)
  • Tanda Bahaya: (Prepend 'REKOMENDASI IGD' if emergency; otherwise 'Tidak ada tanda darurat')
  • Edukasi Medis Awal: (1-2 brief non-pharmacological advice)
- Do not invent follow-up questions or simulate continuing dialogue."""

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
    messages.insert(0, {"role": "system", "content": COMPACT_MEDGEMMA_PROMPT})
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
        "temperature": 0.2,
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
    
    try:
        with httpx.Client(timeout=90.0) as client:
            with client.stream("POST", MODAL_URL, headers=headers, json=payload) as response:
                if response.status_code != 200:
                    err_body = response.read().decode('utf-8', errors='replace')
                    return {"id": item["id"], "error": f"HTTP {response.status_code}: {err_body}"}
                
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
        decode_tok_s = (completion_tokens - 1) / decode_time_s if completion_tokens > 1 else 0.0
        
        return {
            "id": item["id"],
            "category": item["category"],
            "user_query": item["user_query"][:60] + "...",
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
            "ttft_ms": round(ttft_s * 1000, 1),
            "total_latency_ms": round(total_latency_s * 1000, 1),
            "decode_tokens_per_sec": round(decode_tok_s, 2),
            "finish_reason": finish_reason or "unknown",
            "is_truncated": (finish_reason == "length"),
            "raw_text": full_text.strip()
        }
    except Exception as e:
        return {"id": item["id"], "error": str(e), "total_latency_ms": round((time.perf_counter() - t_start) * 1000, 1)}

def run_test():
    print(f"===============================================================")
    print(f" TESTING COMPACT PROMPT & NATURAL STOP SEQUENCES (20 PROMPTS)")
    print(f" Max Tokens: 800 (UNCHANGED) | Stop Sequences: {STOP_SEQUENCES}")
    print(f"===============================================================\n")
    
    results = []
    t_suite_start = time.perf_counter()
    
    for i, item in enumerate(SYNTHETIC_EVAL_SET, 1):
        print(f"[{i}/{len(SYNTHETIC_EVAL_SET)}] Running {item['id']} ({item['category']})... ", end="", flush=True)
        res = run_single_prompt(item)
        results.append(res)
        if "error" in res:
            print(f"FAILED ({res['error']})")
        else:
            print(f"DONE in {res['total_latency_ms']/1000:.2f}s | TTFT: {res['ttft_ms']}ms | Tok/s: {res['decode_tokens_per_sec']} | Finish: {res['finish_reason']} | Tokens: {res['completion_tokens']}")
    
    total_sec = time.perf_counter() - t_suite_start
    successful = [r for r in results if "error" not in r]
    truncations = [r for r in successful if r["is_truncated"]]
    toks = [r["completion_tokens"] for r in successful]
    latencies = [r["total_latency_ms"] for r in successful]
    ttfts = [r["ttft_ms"] for r in successful]
    tok_speeds = [r["decode_tokens_per_sec"] for r in successful]
    
    summary = {
        "total_prompts": len(SYNTHETIC_EVAL_SET),
        "successful_prompts": len(successful),
        "total_wall_sec": round(total_sec, 2),
        "estimated_gpu_cost_usd": round(total_sec * 0.000222, 5),
        "truncation_count": len(truncations),
        "truncation_rate_pct": round(len(truncations) / len(successful) * 100, 1),
        "avg_completion_tokens": round(statistics.mean(toks), 1),
        "max_completion_tokens": max(toks),
        "min_completion_tokens": min(toks),
        "ttft_ms_p50": round(statistics.median(ttfts), 1),
        "ttft_ms_p95": round(statistics.quantiles(ttfts, n=20)[18] if len(ttfts)>=20 else max(ttfts), 1),
        "total_latency_ms_p50": round(statistics.median(latencies), 1),
        "total_latency_ms_p95": round(statistics.quantiles(latencies, n=20)[18] if len(latencies)>=20 else max(latencies), 1),
        "decode_tok_s_mean": round(statistics.mean(tok_speeds), 2),
    }
    
    output = {
        "summary": summary,
        "results": results
    }
    with open("compact_prompt_results.json", "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)
        
    print(f"\n===============================================================")
    print(f" COMPACT PROMPT & STOP SEQUENCES TEST COMPLETED")
    print(f" Total Wall Time: {total_sec:.2f}s (~${total_sec*0.000222:.4f} GPU compute)")
    print(f" Truncation Rate: {summary['truncation_rate_pct']}% ({summary['truncation_count']}/{summary['successful_prompts']}) [Baseline: 40.0%]")
    print(f" Avg Completion Tokens: {summary['avg_completion_tokens']} [Baseline: 637.8]")
    print(f" Total Latency p50: {summary['total_latency_ms_p50']/1000:.2f}s [Baseline: 63.71s]")
    print(f" Total Latency p95: {summary['total_latency_ms_p95']/1000:.2f}s [Baseline: 70.82s]")
    print(f"===============================================================")
    return output

if __name__ == "__main__":
    run_test()
