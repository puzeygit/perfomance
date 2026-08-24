import json
import resource
import sys
import time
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


def analyze_ids(a, b):
    seen = set()
    duplicates = set()

    for item in a:
        if item in seen:
            duplicates.add(item)
        else:
            seen.add(item)

    b_set = set(b)
    intersection = 0

    for item in seen:
        if item in b_set:
            intersection += 1

    return {
        "unique_a": len(seen),
        "duplicates": len(duplicates),
        "intersection": intersection,
    }


if __name__ == "__main__":
    base = Path(__file__).parent
    ids_a = json.loads((base / "ids-a.json").read_text(encoding="utf-8"))
    ids_b = json.loads((base / "ids-b.json").read_text(encoding="utf-8"))
    print(bench("task-3 analyze ids python", lambda: analyze_ids(ids_a, ids_b)))
