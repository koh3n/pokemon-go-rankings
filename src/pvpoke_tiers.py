#!/usr/bin/env python3
"""
Replace GO Hub's PvP league tiers in data/all_rankings.json with PvPoke's.

    python src/pvpoke_tiers.py          # re-apply to the saved snapshot (refresh_data.py does this itself)

Modes handled (the three regular leagues are currently hidden, see HIDDEN): Great / Ultra / Master League, their ": Mega Edition" versions, and Little Cup.
PvPoke gives each Pokémon a score and a rank, not a letter, so the letter comes from the rank's
percentile within that league's list (see TIER_BANDS). Pokémon PvPoke doesn't rank in a league lose
their GO Hub row for it, so one league never mixes two sources.
"""
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

import requests

RANKINGS = "https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/rankings/{cup}/overall/rankings-{cp}.json"
GAMEMASTER = "https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/gamemaster/pokemon.json"
USER_AGENT = "pogo-tier-script/1.0 (personal use, low volume)"
DEFAULT_SNAPSHOT = Path(__file__).resolve().parent.parent / "data" / "all_rankings.json"

# mode name in the snapshot -> (PvPoke cup folder, CP cap)
FEEDS = {
    "Great League": ("all", 1500),
    "Ultra League": ("all", 2500),
    "Master League": ("all", 10000),
    "Great League: Mega Edition": ("mega", 1500),
    "Ultra League: Mega Edition": ("mega", 2500),
    "Master League: Mega Edition": ("mega", 10000),
    "Little Cup": ("little", 500),
}

# Modes left out of the app for now: their rows (GO Hub's too) are removed. Empty this set to bring them back.
HIDDEN = {"Great League", "Ultra League", "Master League"}

# (tier, share of the list). Best Pokémon first: S is the top 0.5%, A+ the next 1.5%, and so on; F is the rest.
TIER_BANDS = [("S", 0.005), ("A+", 0.015), ("A", 0.04), ("B", 0.10), ("C", 0.20), ("D", 0.30)]
LAST_TIER = "F"

# GO Hub pages whose name doesn't line up with PvPoke's: slug -> PvPoke speciesId
SLUG_OVERRIDES = {
    "128-Paldean_Aqua_Breed": "tauros_aqua", "128-Paldean_Blaze_Breed": "tauros_blaze",
    "128-Paldean_Combat_Breed": "tauros_combat", "421-Sunny": "cherrim_sunny",
    "422-East_Sea": "shellos", "422-West_Sea": "shellos", "423-East_Sea": "gastrodon", "423-West_Sea": "gastrodon",
    "555-Galarian_Standard": "darmanitan_galarian_standard", "649-Burn": "genesect_burn",
    "649-Chill": "genesect_chill", "649-Douse": "genesect_douse", "649-Shock": "genesect_shock",
    "720-Confined": "hoopa", "888-Hero": "zacian_hero", "889-Hero": "zamazenta_hero",
}

NOISE = {"forme", "form", "cloak", "mode", "size", "breed", "style", "the", "of"}


def tier_for(index, total):
    """Tier of the Pokémon at 0-based `index` in a list of `total` sorted best-first."""
    cut = 0.0
    for tier, share in TIER_BANDS:
        cut += share
        if index < round(total * cut):
            return tier
    return LAST_TIER


def words(name):
    """'Shadow Alolan Ninetales' and 'Ninetales (Alolan) (Shadow)' -> the same set of words."""
    n = name.replace("♀", " female").replace("♂", " male")
    n = unicodedata.normalize("NFKD", n).encode("ascii", "ignore").decode().lower()
    n = re.sub(r"['’.%]", "", n)
    return frozenset(w for w in re.split(r"[^a-z0-9]+", n) if w and w not in NOISE)


def get_json(url):
    r = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=60)
    r.raise_for_status()
    return r.json()


def fetch_feeds():
    """-> ({mode: [speciesId, ... best first]}, {(dex, words): speciesId}). Raises if anything looks wrong."""
    game = get_json(GAMEMASTER)
    by_name = {}
    for g in game:
        by_name.setdefault((g["dex"], words(g["speciesName"])), g["speciesId"])
    known = {g["speciesId"] for g in game}
    lists = {}
    for mode, (cup, cp) in FEEDS.items():
        if mode in HIDDEN:
            continue
        rows = get_json(RANKINGS.format(cup=cup, cp=cp))
        ids = [x["speciesId"] for x in sorted(rows, key=lambda x: -x["score"])]
        if len(ids) < 100 or not set(ids) <= known:
            raise RuntimeError(f"PvPoke's {mode} list looks wrong ({len(ids)} entries); the data format may have changed")
        lists[mode] = ids
    return lists, by_name


def apply(snap, lists, by_name):
    """Swap the league rows of every Pokémon in `snap` for PvPoke's. Returns {mode: rows written}."""
    info = {}
    for mode, ids in lists.items():
        total = len(ids)
        info[mode] = {sid: (tier_for(i, total), i + 1) for i, sid in enumerate(ids)}
    counts = dict.fromkeys(lists, 0)
    unmatched = []
    for p in snap["per_pokemon"]:
        p["rankings"] = [r for r in p["rankings"] if r["mode"] not in FEEDS]  # FEEDS includes the HIDDEN modes, so those rows go too
        sid = SLUG_OVERRIDES.get(p["slug"]) or by_name.get((p["dex"], words(p["name"])))
        if sid is None:
            unmatched.append(p["name"])
            continue
        for mode, table in info.items():
            if sid in table:
                tier, rank = table[sid]
                p["rankings"].append({"mode": mode, "tier": tier, "rank": rank})
                counts[mode] += 1
    # the per-form-group lists in the snapshot are rebuilt from per_pokemon
    import pogo_tiers
    snap["rankings"] = pogo_tiers.group_rankings(snap["per_pokemon"])
    return counts, unmatched


def refresh(path=DEFAULT_SNAPSHOT):
    path = Path(path)
    snap = json.loads(path.read_text(encoding="utf-8"))
    lists, by_name = fetch_feeds()
    counts, unmatched = apply(snap, lists, by_name)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps(snap, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)
    return counts, unmatched


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    counts, unmatched = refresh(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_SNAPSHOT)
    for mode, n in counts.items():
        print(f"{mode}: {n} ranked")
    print(f"{len(unmatched)} GO Hub pages had no PvPoke match: {', '.join(unmatched[:12])}{'...' if len(unmatched) > 12 else ''}")
