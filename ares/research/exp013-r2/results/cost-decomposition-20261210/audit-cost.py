#!/usr/bin/env python3
"""Decompose existing ARES R2 ablation.csv rows without invoking the benchmark."""
import argparse
import csv
import json
import math
from pathlib import Path

ARMS = ("epoll", "poll", "pool", "steal")

def summarize(rows, case, policy, reference=None):
    selected = [r for r in rows if r["case"] == case and r["policy"] == policy]
    if not selected:
        raise ValueError(f"no {case}/{policy} rows")
    if len({r["seed"] for r in selected}) != len(selected):
        raise ValueError("duplicate seed for case/policy")
    def total(key):
        vals = [float(r[key]) for r in selected]
        if any(not math.isfinite(v) or v < 0 for v in vals):
            raise ValueError(f"invalid values in {key}")
        return math.fsum(vals)
    if reference is None:
        reference = min(ARMS, key=total)
        retrospective = True
    else:
        retrospective = False
    fixed = total(reference)
    if fixed <= 0:
        raise ValueError("reference cost must be positive")
    net = total("adaptive") - fixed
    controller = total("control_ns") / 1e9
    load = total("prior_load_ns") / 1e9
    prior_history = total("prior_full_cost")
    return dict(case=case, policy=policy, reference=reference,
                reference_selected_posthoc=retrospective, seeds=len(selected),
                windows=int(total("steps")), switches=int(total("switches")),
                execution_delta_ms=1000*(net-controller-load),
                controller_ms=1000*controller, load_priors_ms=1000*load,
                net_ms=1000*net, net_ratio_of_sums_pct=100*net/fixed,
                net_with_historical_calibration_ms=1000*(net+prior_history))

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("ablation", type=Path)
    p.add_argument("--case", required=True, choices=("C1", "C2", "C3", "C4"))
    p.add_argument("--policy", default="full", choices=("cold", "warm", "no_transfer", "full"))
    p.add_argument("--reference", choices=ARMS)
    args = p.parse_args()
    with args.ablation.open(newline="") as handle:
        print(json.dumps(summarize(csv.DictReader(handle), args.case, args.policy,
                                   args.reference), indent=2, allow_nan=False))

if __name__ == "__main__":
    main()
