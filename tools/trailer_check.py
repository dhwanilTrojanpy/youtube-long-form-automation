#!/usr/bin/env python3
"""Trailer line gate (owner, 2026-12-25). Rules: docs/rules/02_STORYTELLING.md, "Trailer lines open a gap".

Usage: .venv/bin/python tools/trailer_check.py <text file, one narrator line per row; rows starting with # are skipped>
Exit code 0 = PASS, 1 = FAIL.
"""
import re, sys
from pathlib import Path

INSTRUCT = [r"\bwe will\b", r"\bwe'll\b", r"\blet us\b", r"\blet's\b", r"\bhere is how\b", r"\bhere's how\b", r"\bin this video\b",
            r"\bstep by step\b", r"\bevery step\b", r"\bgo through\b", r"\bfind out\b", r"\bwatch\b", r"\bstay\b", r"\bsubscribe\b"]
EXPLAIN = [r"\bbecause\b", r"\bwhich means\b", r"\bthat means\b", r"\bin other words\b", r"\bfor .* to be enough\b", r"\bis defined\b",
           r"\bmajority is\b", r"\bunder the law\b", r"\barticle\b", r"\bso that\b", r"\btherefore\b"]
NUM = r"\b(\d[\d,.]*|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion)\b"
WEAK_END = {"it", "that", "this", "them", "there", "so", "too", "also", "then", "though", "of", "to", "was", "is", "did", "had"}


def main():
    lines = [l.strip() for l in Path(sys.argv[1]).read_text().splitlines() if l.strip() and not l.strip().startswith("#")]
    q = [l for l in lines if "?" in l]
    ins = [l for l in lines if any(re.search(p, l.lower()) for p in INSTRUCT)]
    exp = [l for l in lines if any(re.search(p, l.lower()) for p in EXPLAIN)]
    nums = [l for l in lines if re.search(NUM, l.lower())]
    long_ = [l for l in lines if len(l.split()) > 16]
    weak = [l for l in lines if re.sub(r"[^\w\s]", "", l).split()[-1].lower() in WEAK_END]
    # the single hand-over line before the title may hold "because this is"
    exp_real = [l for l in exp if not re.search(r"because (this|it) is", l.lower())]
    fails = []
    if len(q) > 1: fails.append(f"{len(q)} questions (1 at most)")
    if ins: fails.append(f"{len(ins)} instruction or promise-to-explain lines (0 allowed)")
    if exp_real: fails.append(f"{len(exp_real)} explaining lines (0 allowed)")
    if len(nums) > 2: fails.append(f"{len(nums)} lines with numbers (2 at most)")
    if long_: fails.append(f"{len(long_)} lines over 16 words")
    print(f"lines {len(lines)} | questions {len(q)} | instructions {len(ins)} | explaining {len(exp_real)} | lines with numbers {len(nums)} | over 16 words {len(long_)} | weak last word {len(weak)} (judge by ear)")
    for name, group in (("QUESTION", q), ("INSTRUCTION", ins), ("EXPLAINING", exp_real), ("NUMBER", nums), ("LONG", long_), ("WEAK END", weak)):
        for l in group: print(f"  {name}: {l}")
    print("FAIL: " + "; ".join(fails) if fails else "PASS")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
