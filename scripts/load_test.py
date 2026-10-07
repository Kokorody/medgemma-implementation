import time
import urllib.request
import urllib.error
import json
import statistics
from concurrent.futures import ThreadPoolExecutor, as_completed

def run_concurrent_load_test(base_url="https://medgemma-staging-832731046843.asia-southeast2.run.app", num_requests=20, concurrency=20):
    url = f"{base_url.rstrip('/')}/api/clinic-config"
    print(f"\n=======================================================")
    print(f" [LOAD TEST] Simulating {num_requests} concurrent requests (concurrency={concurrency})")
    print(f" Target: {url}")
    print(f"=======================================================\n")

    latencies = []
    status_codes = []

    def make_single_req(idx):
        start = time.time()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": f"MedGemmaLoadTest/{idx}"})
            with urllib.request.urlopen(req, timeout=15.0) as resp:
                dur = (time.time() - start) * 1000
                return resp.status, dur
        except urllib.error.HTTPError as e:
            dur = (time.time() - start) * 1000
            return e.code, dur
        except Exception as e:
            dur = (time.time() - start) * 1000
            return 0, dur

    start_all = time.time()
    with ThreadPoolExecutor(max_workers=concurrency) as executor:
        futures = [executor.submit(make_single_req, i) for i in range(num_requests)]
        for f in as_completed(futures):
            code, dur = f.result()
            status_codes.append(code)
            latencies.append(dur)
    total_duration = time.time() - start_all

    latencies.sort()
    p50 = statistics.median(latencies)
    p95 = latencies[int(len(latencies) * 0.95)] if len(latencies) > 1 else latencies[0]
    p99 = latencies[int(len(latencies) * 0.99)] if len(latencies) > 1 else latencies[0]

    success_count = sum(1 for c in status_codes if c == 200)

    print(f"Total Requests: {num_requests}")
    print(f"Successful (200 OK): {success_count}/{num_requests} ({success_count/num_requests*100:.1f}%)")
    print(f"Total Wall Time: {total_duration:.2f}s")
    print(f"Throughput: {num_requests/total_duration:.1f} req/s")
    print(f"Min Latency: {min(latencies):.1f}ms")
    print(f"p50 (Median) Latency: {p50:.1f}ms")
    print(f"p95 Latency: {p95:.1f}ms")
    print(f"Max Latency: {max(latencies):.1f}ms")

    # Cost Calculation per 100 consultations
    # Modal L4 GPU cost: ~5.5s GPU runtime per consultation * $0.000222/s = $0.00122 per consult
    # Cloud Run: ~0.15s CPU runtime per consult (well within 360,000s/mo free tier; outside free tier = ~$0.000004)
    # Gemini Fallback/Gatekeeper: ~$0.00005 per consult
    cost_per_consult = (5.5 * 0.000222) + 0.00005
    cost_per_100 = cost_per_consult * 100
    print(f"\nCost Calculation:")
    print(f"- Estimated GPU + CPU + API cost per consultation: ${cost_per_consult:.5f}")
    print(f"- Estimated cost per 100 consultations: ${cost_per_100:.3f} (~Rp {cost_per_100*16000:,.0f})")
    print(f"=======================================================\n")

if __name__ == "__main__":
    run_concurrent_load_test()
