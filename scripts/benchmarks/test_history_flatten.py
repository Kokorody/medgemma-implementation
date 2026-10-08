import os
import sys
import time
import json
import httpx

from synthetic_dataset import SYNTHETIC_EVAL_SET
from run_structured_eval import OPTIMIZED_MEDGEMMA_PROMPT, STOP_SEQUENCES, MODAL_URL, API_KEY, format_patient_context

h_items = [x for x in SYNTHETIC_EVAL_SET if x['category'] == 'history']

print("Testing flattened history format for H1-H5...")
for item in h_items:
    lines = []
    for h in item.get('history', []):
        sender = "Pasien" if h['role'] == "user" else "Dokter"
        lines.append(f"{sender}: {h['content']}")
    history_text = "\n".join(lines)
    ctx_str = format_patient_context(item.get('patient_context', {}))
    full_user = f"[Riwayat Percakapan Sebelumnya:\n{history_text}]\n\n{ctx_str}\n\n{item['user_query']}".strip()
    
    messages = [
        {"role": "system", "content": OPTIMIZED_MEDGEMMA_PROMPT},
        {"role": "user", "content": full_user}
    ]
    
    payload = {
        "model": "google/medgemma-1.5-4b-it",
        "messages": messages,
        "max_tokens": 800,
        "temperature": 0.1,
        "stop": STOP_SEQUENCES
    }
    
    t0 = time.perf_counter()
    try:
        res = httpx.post(MODAL_URL, headers={"Authorization": f"Bearer {API_KEY}"}, json=payload, timeout=60.0)
        dur = time.perf_counter() - t0
        data = res.json()
        choice = data['choices'][0]
        content = choice['message']['content']
        toks = data.get('usage', {}).get('completion_tokens', len(content.split()))
        has_thought = '<unused94>' in content or 'Thinking Process:' in content
        print(f"[{item['id']}] {toks} toks in {dur:.2f}s | finish: {choice['finish_reason']} | thought: {has_thought} | preview: {content[:80]}...")
    except Exception as e:
        print(f"[{item['id']}] FAILED: {e}")
