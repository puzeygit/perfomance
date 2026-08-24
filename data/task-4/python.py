import resource
import sys
import time
from pathlib import Path

from PIL import Image, ImageOps


def bench(name, fn, warmup=1, runs=10):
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


def resize_one(file, size=320):
    src = Path(file)
    task_dir = Path(__file__).parent
    dst = task_dir / "thumbs" / src.name

    with Image.open(src) as image:
        thumb = ImageOps.contain(image, (size, size))
        thumb.save(dst, "JPEG", quality=82)

        return {
            "file": src.name,
            "width": thumb.width,
            "height": thumb.height,
            "bytes": dst.stat().st_size,
        }


def resize_batch(files, size=320):
    rows = []

    for file in files:
        rows.append(resize_one(file, size))

    return rows


if __name__ == "__main__":
    task_dir = Path(__file__).parent
    (task_dir / "thumbs").mkdir(parents=True, exist_ok=True)
    files = sorted(str(path) for path in task_dir.glob("image-*.jpeg"))
    print(bench("task-4 resize images python", lambda: resize_batch(files)))
