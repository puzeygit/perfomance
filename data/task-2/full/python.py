import json
import resource
import sys
import time
from collections import defaultdict
from pathlib import Path


def bench(name, fn, warmup=3, runs=20):
    for _ in range(warmup):
        fn()

    samples = []

    for _ in range(runs):
        t0 = time.perf_counter()
        fn()
        samples.append((time.perf_counter() - t0) * 1000)

    samples.sort()
    usage = resource.getrusage(resource.RUSAGE_SELF)
    rss_mb = usage.ru_maxrss / 1024 / 1024 if sys.platform == "darwin" else usage.ru_maxrss / 1024

    return {
        "name": name,
        "runs": runs,
        "min_ms": samples[0],
        "median_ms": samples[len(samples) // 2],
        "max_ms": samples[-1],
        "max_rss_mb": round(rss_mb),
        "samples": samples,
    }


def revenue_by_region(orders):
    totals = defaultdict(float)

    for order in orders:
        if order["status"] != "paid" or order["cancelled"]:
            continue
        totals[order["region"]] += order["total"]

    return sorted(totals.items(), key=lambda item: item[1], reverse=True)


def run_end_to_end(input_path):
    orders = json.loads(input_path.read_text(encoding="utf-8"))
    return revenue_by_region(orders)


if __name__ == "__main__":
    input_path = Path(__file__).with_name("orders.json")
    print(bench("task-2-full revenue by region python", lambda: run_end_to_end(input_path)))
