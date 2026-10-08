import httpx, time
from synthetic_dataset import SYNTHETIC_EVAL_SET
from run_structured_eval import OPTIMIZED_MEDGEMMA_PROMPT, STOP_SEQUENCES, MODAL_URL, API_KEY, format_patient_context

it = SYNTHETIC_EVAL_SET[0]
ctx = format_patient_context(it.get('patient_context', {}))
u = f"{ctx}\n\n{it['user_query']}".strip()
payload = {
    'model': 'google/medgemma-1.5-4b-it',
    'messages': [
        {'role': 'system', 'content': OPTIMIZED_MEDGEMMA_PROMPT},
        {'role': 'user', 'content': u}
    ],
    'max_tokens': 800,
    'temperature': 0.1,
    'stop': STOP_SEQUENCES
}
t0 = time.perf_counter()
res = httpx.post(MODAL_URL, headers={'Authorization': f'Bearer {API_KEY}'}, json=payload, timeout=60.0)
dur = time.perf_counter() - t0
d = res.json()
c = d['choices'][0]
print(f"S1: {d['usage']['completion_tokens']} toks in {dur:.2f}s | finish: {c['finish_reason']}")
print(c['message']['content'])
