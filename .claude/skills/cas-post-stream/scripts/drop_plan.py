"""Dates for Cas's post-stream flow, weekday-checked.

  air <stream date>          long-form air date: stream + 2 days, a weekend rolls to Monday
  before <date>              the weekday before a date (approval due dates)
  slots --start D --count N  Short drop dates from D on, weekdays only,
        [--per-day 2]        at most this many Cas Shorts a day
        [--taken d:n,...]    Shorts already on the calendar per day
        [--skip d,...]       days to leave empty
  check <date> [...]         print each date's weekday, flag weekends

Dates are YYYY-MM-DD. Prints one "YYYY-MM-DD Ddd" per line; --json for JSON.
"""

import argparse
import json
import sys
from datetime import date, timedelta


def parse(d):
    try:
        return date.fromisoformat(d)
    except ValueError:
        sys.exit(f"not a YYYY-MM-DD date: {d}")


def fmt(d):
    return f"{d.isoformat()} {d.strftime('%a')}"


def is_weekend(d):
    return d.weekday() >= 5


def next_weekday(d):
    while is_weekend(d):
        d += timedelta(days=1)
    return d


def air_date(stream):
    return next_weekday(stream + timedelta(days=2))


def weekday_before(d):
    d -= timedelta(days=1)
    while is_weekend(d):
        d -= timedelta(days=1)
    return d


def slots(start, count, per_day, taken, skip):
    out = []
    d = start
    while len(out) < count:
        if not is_weekend(d) and d not in skip:
            free = per_day - taken.get(d, 0)
            for _ in range(max(free, 0)):
                if len(out) == count:
                    break
                out.append(d)
        d += timedelta(days=1)
    return out


def parse_taken(s):
    taken = {}
    for part in filter(None, (s or "").split(",")):
        day, _, n = part.partition(":")
        taken[parse(day.strip())] = int(n or 1)
    return taken


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--json", action="store_true")
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("air")
    a.add_argument("stream")
    b = sub.add_parser("before")
    b.add_argument("date")
    s = sub.add_parser("slots")
    s.add_argument("--start", required=True)
    s.add_argument("--count", type=int, required=True)
    s.add_argument("--per-day", type=int, default=2)
    s.add_argument("--taken", default="")
    s.add_argument("--skip", default="")
    c = sub.add_parser("check")
    c.add_argument("dates", nargs="+")
    args = ap.parse_args()

    if args.cmd == "air":
        days = [air_date(parse(args.stream))]
    elif args.cmd == "before":
        days = [weekday_before(parse(args.date))]
    elif args.cmd == "slots":
        start = parse(args.start)
        if is_weekend(start):
            print(f"note: start {fmt(start)} is a weekend, first slot is the next weekday", file=sys.stderr)
        skip = {parse(x.strip()) for x in args.skip.split(",") if x.strip()}
        days = slots(start, args.count, args.per_day, parse_taken(args.taken), skip)
    else:
        days = [parse(x) for x in args.dates]
        for d in days:
            if is_weekend(d):
                print(f"WEEKEND: {fmt(d)}", file=sys.stderr)

    if args.json:
        print(json.dumps([{"date": d.isoformat(), "weekday": d.strftime("%a")} for d in days]))
    else:
        for i, d in enumerate(days, 1):
            print(f"{i}  {fmt(d)}" if args.cmd == "slots" else fmt(d))


if __name__ == "__main__":
    main()
