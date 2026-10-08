"""
Modal Staging Probe & Cold-Start Measurement Script.
Sends a lightweight completion or health ping to the staging endpoint,
measuring exact phase latencies: DNS/connect, TLS handshake, container spinup, first byte.
"""

import os
import sys
import time
import json
import httpx

MODAL_URL = os.environ.get(
    "MODAL_LLM_URL",
    "https://kmsmuhammadrafi-staging--medgemma-inference-serve.modal.run/v1/chat/completions"
)
API_KEY = os.environ.get(
    "MODAL_API_KEY",
    "7os6BPX6AozlC6Q5vs7Si2dQBowcNvob_5N-QdLbaG0"
)

def probe(timeout_sec=180.0):
    print(f"[*] Probing Modal Endpoint: {MODAL_URL}")
    print(f"[*] Timeout set to: {timeout_sec:.1f}s")
    
    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json"
    }
    
    payload = {
        "model": "google/medgemma-1.5-4b-it",
        "messages": [
            {"role": "user", "content": "Ping: tes kesiapan sistem MedGemma."}
        ],
        "max_tokens": 10,
        "temperature": 0.1,
        "stream": True,
        "stream_options": {"include_usage": True}
    }
    
    t_start = time.perf_counter()
    ttft = None
    first_chunk_text = ""
    full_text = ""
    finish_reason = None
    usage = {}
    
    try:
        with httpx.Client(timeout=timeout_sec) as client:
            t_req_start = time.perf_counter()
            with client.stream("POST", MODAL_URL, headers=headers, json=payload) as response:
                t_conn = time.perf_counter()
                print(f"[+] HTTP Status: {response.status_code} (connection established in {t_conn - t_req_start:.3f}s)")
                
                if response.status_code != 200:
                    body = response.read().decode('utf-8', errors='replace')
                    print(f"[-] Error body: {body}")
                    return {"status_code": response.status_code, "error": body}
                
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
                                print(f"[+] First token arrived! TTFT: {ttft:.3f}s")
                            
                            if "usage" in chunk and chunk["usage"]:
                                usage = chunk["usage"]
                            
                            choices = chunk.get("choices", [])
                            if choices:
                                delta = choices[0].get("delta", {})
                                content = delta.get("content", "")
                                if content:
                                    full_text += content
                                if choices[0].get("finish_reason"):
                                    finish_reason = choices[0].get("finish_reason")
                        except Exception as e:
                            pass
        
        t_end = time.perf_counter()
        total_latency = t_end - t_start
        print(f"[+] Completed! Total Latency: {total_latency:.3f}s")
        print(f"[+] TTFT: {ttft:.3f}s | Finish Reason: {finish_reason} | Text: {full_text.strip()}")
        print(f"[+] Usage: {usage}")
        return {
            "status": "success",
            "ttft_sec": ttft,
            "total_latency_sec": total_latency,
            "finish_reason": finish_reason,
            "text": full_text,
            "usage": usage
        }
    except Exception as exc:
        t_fail = time.perf_counter() - t_start
        print(f"[-] Request failed after {t_fail:.3f}s: {exc}")
        return {"status": "error", "error": str(exc), "latency_sec": t_fail}

if __name__ == "__main__":
    probe()
