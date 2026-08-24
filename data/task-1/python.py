import re
import resource
import sys
import time
from collections import Counter
from pathlib import Path

WORD_RE = re.compile(r"[0-9A-Za-zА-Яа-яЁё]+")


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


def top_words(text, limit=20):
    words = WORD_RE.findall(text.lower())
    counter = Counter(words)
    return counter.most_common(limit)


if __name__ == "__main__":
    text = Path(__file__).with_name("big-text.txt").read_text(encoding="utf-8")
    print(bench("task-1 top words python", lambda: top_words(text)))
