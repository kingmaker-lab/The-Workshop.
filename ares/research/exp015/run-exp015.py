#!/usr/bin/env python3
"""ARES EXP-015: planned dispatcher change at one batch boundary, loopback only."""
import argparse
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import platform
import random
import statistics
import subprocess
import sys
import tempfile
import time

BASE = "81fa1987d88f778eed4efedd1bf1d156c3c506c2"
BLOBS = {
    "ares/research/exp013/exp009.c": "25aa800f63b858ace0885ff61cdeb922d4c56e83",
    "ares/research/exp013/parser.inc": "fbe25f0e52ecb757777d0b53be2c25f97e019b77",
    "ares/research/exp013/aegis_guard.inc": "e3e6d0b540c9636a94b0a64092fa265d1a16becd",
    "ares/research/exp013/strategos_sched.inc": "7d260fdeb3b987b20405469c6438e3b2f22d0238",
    "ares/research/exp013/metis_control.inc": "ddbe3322e5a552c7a16a0cb08aa695dec58dc666",
    "ares/research/exp009/matrix.sh": "fb940d0aeb4463fdfdd814b89b0a49ae5ab4d69e"
}
SEEDS = (2305, 2309)
BEFORE, AFTER = 8, 16
ARMS = {"stay-epoll": (4, 4), "switch-pool": (4, 2), "stay-pool": (2, 2)}

def sensors():
    valid = {"x86_pkg_temp", "cpu-thermal", "cpu_thermal"}
    out = []
    for p in Path("/sys/class/thermal").glob("thermal_zone*/type"):
        if p.read_text().strip() in valid:
            out.append(p.with_name("temp"))
    return out

def cpu_model():
    return next(x.split(":", 1)[1].strip() for x in
                Path("/proc/cpuinfo").read_text().splitlines() if x.startswith("model name"))

class Guard:
    def __init__(self, profile):
        self.profile = profile
        self.deadline = time.monotonic() + 55
        self.sensors = sensors()
        self.peak = None
        self.minimum_ram = None
        if profile == "n4020" and ("N4020" not in cpu_model() or not self.sensors):
            raise RuntimeError("perfil N4020 exige CPU correspondente e sensor térmico")
        self.check(initial=True)

    def check(self, initial=False):
        if time.monotonic() >= self.deadline:
            raise RuntimeError("orçamento total de 55 s atingido")
        if self.sensors:
            t = max(int(p.read_text()) / 1000 for p in self.sensors)
            self.peak = t if self.peak is None else max(self.peak, t)
            if t >= (74 if initial else 82):
                raise RuntimeError(f"proteção térmica: {t:.1f} °C")
        fields = {line.split()[0]: line.split()[1] for line in
                  Path("/proc/meminfo").read_text().splitlines() if line.split()}
        available = int(fields["MemAvailable:"])
        self.minimum_ram = available if self.minimum_ram is None else min(self.minimum_ram, available)
        if available < 420000:
            raise RuntimeError("proteção: menos de 420.000 KiB de RAM disponível")

    def run(self, argv, seconds=10):
        self.check()
        end = time.monotonic() + seconds
        with subprocess.Popen(argv, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                              text=True) as process:
            try:
                while True:
                    try:
                        stdout, stderr = process.communicate(timeout=.12)
                        break
                    except subprocess.TimeoutExpired:
                        self.check()
                        if time.monotonic() >= end:
                            raise RuntimeError("prazo do subprocesso atingido")
            except BaseException:
                process.kill()
                process.communicate()
                raise
        self.check()
        if process.returncode:
            raise RuntimeError(f"subprocesso falhou ({process.returncode}): {stderr.strip()}")
        return stdout

def copy_inputs(source, dest):
    for rel, expected in BLOBS.items():
        data = (source / rel).read_bytes()
        header = b"blob " + str(len(data)).encode() + b"\x00"
        if hashlib.sha1(header + data).hexdigest() != expected:
            raise RuntimeError(f"blob de entrada não confere: {rel}")
        path = dest / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)

def measure(guard, engine, model, scenario, w):
    # Wall time includes launch, execution, reaping and health checks. No double-counting.
    start = time.monotonic_ns()
    output = guard.run([str(engine), str(model), "1", str(scenario)])
    elapsed = time.monotonic_ns() - start
    vals = output.strip().split(",")
    if len(w) != len(vals):
        raise RuntimeError("schema do motor divergente")
    data = dict(zip(w, vals))
    expected = 128 if scenario == 1 else 12
    model_name = {4: "epoll", 2: "pool"}[model]
    opened, closed = int(data["fd_open"]), int(data["fd_close"])
    if (int(data["req_ok"]) != expected or opened != closed or
            data["scenario"] != ("pipeline" if scenario == 1 else "burst") or
            data["model"] != model_name):
        raise RuntimeError("integridade da resposta, modelo, cenário ou descritores inviável")
    return elapsed, expected, opened, closed, float(data["p99_us"])

def verdict(d):
    if not d or not any(x > 0 for x in d):
        return ("not_repaid", None)
    for i, delta in enumerate(d):
        if delta > 0 and all(x > 0 for x in d[i:]):
            return ("positive_to_end", i + 1)
    return ("no_sustained_crossing", None)

def analyze(rows):
    out = []
    for seed in SEEDS:
        fixed = [r for r in rows if r["seed"] == seed and r["arm"] == "stay-epoll" and r["batch"] > BEFORE]
        switched = [r for r in rows if r["seed"] == seed and r["arm"] == "switch-pool" and r["batch"] > BEFORE]
        if len(fixed) != AFTER or len(switched) != AFTER:
            raise RuntimeError("matriz incompleta: sem resultado de desempenho")
        cum, curve = 0, []
        for left, right in zip(fixed, switched, strict=True):
            if (left["batch"], left["verified_http"]) != (right["batch"], right["verified_http"]):
                raise RuntimeError("braços com lotes ou trabalho não pareados")
            cum += left["wall_ns"] - right["wall_ns"]
            curve.append(cum)
        status, crossover = verdict(curve)
        med = lambda data: statistics.median(r["batch_p99_us"] for r in data)
        out.append(dict(seed=seed, first_batch_net_ms=curve[0] / 1e6,
                        final_net_ms=curve[-1] / 1e6, status=status,
                        first_sustained_batch=crossover,
                        per_batch_p99_median_us={"stay_epoll": med(fixed), "switch_pool": med(switched)}))
    return out

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source-root", type=Path, required=True)
    p.add_argument("--profile", choices=("n4020", "cloud-smoke"), default="n4020")
    p.add_argument("--csv", type=Path, required=True, help="novo arquivo; nunca sobrescreve")
    args = p.parse_args()
    if args.csv.exists():
        p.error("CSV já existe")
    guard = Guard(args.profile)
    rows = []
    with tempfile.TemporaryDirectory(prefix="ares-exp015-") as t:
        d = Path(t)
        copy_inputs(args.source_root, d)
        matrix = (d / "ares/research/exp009/matrix.sh").read_text()
        header = matrix.split("printf '", 1)[1].split("\\n'", 1)[0].split(",")[:-1]
        compiler = guard.run(["gcc", "--version"]).splitlines()[0]
        for seed in SEEDS:
            engine = d / f"engine-{seed}"
            guard.run(["gcc", "-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror",
                       "-pthread", "-O2", f"-DSEED={seed}u",
                       str(d / "ares/research/exp013/exp009.c"), "-o", str(engine)])
            order = list(ARMS)
            random.Random(seed + 15000).shuffle(order)
            for i, arm in enumerate(order, 1):
                initial, later = ARMS[arm]
                for batch in range(1, BEFORE + AFTER + 1):
                    mode = initial if batch <= BEFORE else later
                    phase = "pipeline" if batch <= BEFORE else "burst"
                    wall, requests, opened, closed, p99 = measure(
                        guard, engine, mode, 1 if phase == "pipeline" else 2, header)
                    rows.append(dict(seed=seed, order=i, arm=arm, batch=batch, phase=phase,
                                     dispatcher={4:"epoll", 2:"pool"}[mode],
                                     planned_switch=int(batch == BEFORE + 1 and initial != later),
                                     wall_ns=wall, verified_http=requests, fd_open=opened, fd_close=closed,
                                     batch_p99_us=p99))
    analysis = analyze(rows)
    with args.csv.open("x", newline="") as handle:
        w = csv.DictWriter(handle, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(json.dumps(dict(profile=args.profile, cpu=cpu_model(), kernel=platform.release(),
                          compiler=compiler, source_base=BASE, thermal_reading=bool(guard.sensors),
                          peak_c=guard.peak, minimum_ram_kib=guard.minimum_ram,
                          batches=len(rows), requests=sum(r["verified_http"] for r in rows),
                          fd_open=sum(r["fd_open"] for r in rows),
                          fd_close=sum(r["fd_close"] for r in rows),
                          switch_overhead_isolated=False, analysis=analysis), indent=2))

if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, ValueError) as e:
        sys.exit(f"EXP-015 interrompido: {e}")
