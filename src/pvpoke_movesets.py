#!/usr/bin/env python3
"""
Save PvPoke's recommended moveset for every Pokémon in the Great, Ultra and Master League.

    python src/pvpoke_movesets.py       # writes data/pvp_movesets.json, for the Pokémon in data/all_rankings.json

The ranks and tiers themselves are in all_rankings.json (see pvpoke_tiers.py). This file only adds what the PvP
rankings page shows next to them:

    {"moves": {moveId: [name, type]}, "leagues": {mode: {slug: [moveId, ...]}}}

A moveset is the fast move, then the charged moves (Megas can have a third). "*" after an id marks a legacy move.
The old file is kept if the new data looks incomplete.
"""
import json
import os
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pvpoke_tiers as pv  # noqa: E402

MOVES = "https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/gamemaster/moves.json"
OUT = Path(__file__).resolve().parent.parent / "data" / "pvp_movesets.json"
MODES = ["Great League: Mega Edition", "Ultra League: Mega Edition", "Master League: Mega Edition"]


def build(snap, game, moves, feeds):
    """feeds: {mode: PvPoke's ranking rows}. Pokémon are matched to PvPoke's the same way as for the tiers."""
    by_name = {}
    for g in game:
        by_name.setdefault((g["dex"], pv.words(g["speciesName"])), g["speciesId"])
    elite = {g["speciesId"]: set(g.get("eliteMoves", [])) for g in game}
    known = {m["moveId"]: [m["name"], m["type"]] for m in moves}
    ids = {p["slug"]: pv.SLUG_OVERRIDES.get(p["slug"]) or by_name.get((p["dex"], pv.words(p["name"]))) for p in snap["per_pokemon"]}
    used, leagues = set(), {}
    for mode, rows in feeds.items():
        table = {r["speciesId"]: r for r in rows}
        leagues[mode] = {}
        for slug, sid in ids.items():
            if sid not in table:
                continue
            moveset = [m for m in table[sid]["moveset"] if m in known]      # an empty slot is "none"
            used.update(moveset)
            leagues[mode][slug] = [m + ("*" if m in elite.get(sid, ()) else "") for m in moveset]
    return {"moves": {m: known[m] for m in sorted(used)}, "leagues": leagues}


def main():
    snap = json.loads(pv.DEFAULT_SNAPSHOT.read_text(encoding="utf-8"))
    feeds = {}
    for mode in MODES:
        cup, cp = pv.FEEDS[mode]
        feeds[mode] = pv.get_json(pv.RANKINGS.format(cup=cup, cp=cp))
    data = build(snap, pv.get_json(pv.GAMEMASTER), pv.get_json(MOVES), feeds)
    old = json.loads(OUT.read_text(encoding="utf-8"))["leagues"] if OUT.exists() else {}
    for mode, rows in data["leagues"].items():
        if len(rows) < max(100, 0.9 * len(old.get(mode, {}))):
            sys.exit(f"Not updated: only {len(rows)} Pokémon in {mode}")
        if sum(len(m) < 2 for m in rows.values()) > 0.02 * len(rows):
            sys.exit(f"Not updated: too many incomplete movesets in {mode}; PvPoke's format may have changed")
    tmp = OUT.with_name(OUT.name + ".tmp")
    tmp.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, OUT)
    print("Done: " + ", ".join(f"{len(rows)} in {mode.split(':')[0]}" for mode, rows in data["leagues"].items()))


if __name__ == "__main__":
    try:
        main()
    except (requests.RequestException, KeyError, ValueError) as e:
        sys.exit(f"Not updated: couldn't read PvPoke's data ({e!r})")
