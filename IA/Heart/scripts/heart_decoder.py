"""Deterministic HEART_006 demo and opt-in synthetic CPU/heap baseline."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import platform
import random
import statistics
import time
import tracemalloc
from pathlib import Path

from heart.neural import CausalDecoder, TokenEmbeddings


def evidence(seed: int) -> dict:
    rng = random.Random(seed)
    embedding = TokenEmbeddings(300, dimension=16, seed=seed + 1)
    engine = CausalDecoder(16, layers=2, ff_dimension=32, seed=seed + 2)
    ids = [rng.randrange(0, 256) for _ in range(9)]
    base = engine.forward(ids[:4], embedding, capture_attention=True)
    future_changed = engine.forward(ids[:4] + [280, 281, 282, 283, 284], embedding,
                                    capture_attention=True)
    if base.hidden != future_changed.hidden[:4]:
        raise AssertionError("future tokens changed prefix hidden states")
    if base.attention != tuple(tuple(row[:4] for row in layer[:4])
                               for layer in future_changed.attention):
        raise AssertionError("future tokens changed prefix attention")
    payload = json.dumps([base.token_ids, base.hidden, base.attention],
                         allow_nan=False, separators=(",", ":"))
    return {
        "experiment": "HEART_006", "seed": seed, "causal_prefix_unchanged": True,
        "layers": 2, "heads_per_layer": 1, "width": 16, "ff_width": 32,
        "trained": False, "generates_text": False,
        "prefix_evidence_sha256": hashlib.sha256(payload.encode("ascii")).hexdigest(),
    }


def _platform_metadata() -> dict:
    cpu = platform.processor() or platform.machine()
    try:
        for line in Path("/proc/cpuinfo").read_text().splitlines():
            label, _, value = line.partition(":")
            if label.strip() == "model name":
                cpu = value.strip()
                break
    except OSError:
        pass
    return {"cpu": cpu, "arch": platform.machine(), "os": platform.system(),
            "kernel": platform.release(), "python": platform.python_version(),
            "logical_cpus_visible": os.cpu_count()}


def benchmark(seed: int, lengths: tuple[int, ...], repeats: int) -> dict:
    rng = random.Random(seed)
    tokens = [rng.randrange(0, 256) for _ in range(max(lengths))]
    embedding = TokenEmbeddings(300, dimension=16, seed=seed + 1)
    engine = CausalDecoder(16, layers=2, ff_dimension=32, seed=seed + 2)
    rows = []
    for n in lengths:
        ids = tokens[:n]
        for _ in range(3):
            engine.forward(ids, embedding)
        times_wall, times_cpu = [], []
        for _ in range(repeats):
            wall_start, cpu_start = time.perf_counter_ns(), time.process_time_ns()
            engine.forward(ids, embedding)
            times_cpu.append((time.process_time_ns() - cpu_start) / 1e6)
            times_wall.append((time.perf_counter_ns() - wall_start) / 1e6)
        p95_index = math.ceil(0.95 * repeats) - 1
        # Profile separately: tracemalloc substantially changes elapsed time.
        tracemalloc.start()
        try:
            profiled = engine.forward(ids, embedding)
            _, peak = tracemalloc.get_traced_memory()
            if len(profiled.hidden) != n:
                raise AssertionError("unexpected output shape")
        finally:
            tracemalloc.stop()
        rows.append({"tokens": n, "wall_median_ms": round(statistics.median(times_wall), 4),
                     "wall_p95_ms": round(sorted(times_wall)[p95_index], 4),
                     "process_cpu_median_ms": round(statistics.median(times_cpu), 4),
                     "python_peak_forward_bytes": peak})
    return {"environment": _platform_metadata(), "settings": {
        "trace_attention": False, "warmup_per_length": 3, "repeats_per_length": repeats,
        "python_peak_excludes_preconstructed_model": True,
    }, "measurements": rows}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=2301)
    parser.add_argument("--bench", action="store_true")
    parser.add_argument("--repeats", type=int, default=21)
    parser.add_argument("--lengths", type=int, nargs="+", default=[8, 16, 32, 64])
    args = parser.parse_args()
    if not 3 <= args.repeats <= 100 or not 1 <= len(args.lengths) <= 8 or any(
        not 1 <= n <= 64 for n in args.lengths
    ):
        parser.error("require 3–100 repeats and 1–8 lengths in [1, 64]")
    result = evidence(args.seed)
    if args.bench:
        result["benchmark"] = benchmark(args.seed, tuple(args.lengths), args.repeats)
    print(json.dumps(result, allow_nan=False, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
