"""
Moveset data from a GO Hub Pokémon page.

Each page embeds, for its Pokémon: the types and base stats, every move it can
learn (power, energy, duration, legacy flag, same-type flag) and GO Hub's own
default ranking of every fast x charged combination (DPS, TDO, eDPS). This
module pulls that block out of the page's Next.js payload. The calculator that
re-ranks movesets for other effectiveness multipliers is in moveset_model.py.
"""
import json
import re

_FLIGHT_RE = re.compile(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)</script>', re.S)
_REF_RE = re.compile(r"^\$[0-9a-f]+:0:props:initialResults:(\d+):(qm|cm)$")


def _payload(html):
    """The page's React Server Components payload as one string."""
    out = []
    for chunk in _FLIGHT_RE.findall(html):
        try:
            out.append(json.loads('"' + chunk + '"'))     # the chunks are JSON string literals
        except ValueError:
            pass
    return "".join(out)


def parse_moveset_props(html):
    """-> {"pokemon": {...}, "moves": [...], "results": [...]} or None if the page has no table.

    results are GO Hub's default rankings (level 40, averaged over a pool of raid bosses): one entry per
    fast/charged pair with qm / cm (move id, name, type, isLegacy), dps, tdo and score (eDPS).
    """
    blob = _payload(html)
    # the calculator's "moves" holds every move; the page's Fast Attacks table comes before it
    start = blob.find('"moves":[{"id":')
    if start < 0:
        return None
    start += len('"moves":')
    dec = json.JSONDecoder()
    try:
        moves, end = dec.raw_decode(blob[start:])
        rest = blob[start + end:]
        pk_at = rest.index('"pokemon":') + len('"pokemon":')
        pokemon, _ = dec.raw_decode(rest[pk_at:])
        res_at = rest.index('"initialResults":') + len('"initialResults":')
        results, _ = dec.raw_decode(rest[res_at:])
    except (ValueError, json.JSONDecodeError):
        return None

    # the payload de-duplicates repeated move objects: "$ee:0:props:initialResults:0:cm"
    def resolve(value):
        for _ in range(5):
            m = _REF_RE.match(value) if isinstance(value, str) else None
            if not m:
                break
            value = results[int(m.group(1))][m.group(2)]
        return value

    for r in results:
        r["qm"], r["cm"] = resolve(r["qm"]), resolve(r["cm"])
    # the pages no longer say which moves get the same-type bonus, so work it out from the Pokémon's types
    types = {pokemon["type1"], pokemon.get("type2")}
    for m in moves:
        m["hasStab"] = m["type"] in types and m["name"] != "Hidden Power"
    return {"pokemon": pokemon, "moves": moves, "results": results}


def parse_type_list(html):
    """The rows of a /pokemon-list/best-per-type/<type> page: [{"rank", "tier", "slug", "name", "types"}].

    The whole list (every page of it) is embedded in the HTML. A row's attacker has the Pokédex number
    ("id") and a form like "Mega Y" or "Alola Shadow", which map to page slugs like "150-Mega_Y".
    "types" are the attacker's own types. Returns None if the page has no list.
    """
    blob = _payload(html)
    try:
        start = blob.index('"attackers":[') + len('"attackers":')
        rows, _ = json.JSONDecoder().raw_decode(blob[start:])
    except (ValueError, json.JSONDecodeError):
        return None
    out = []
    for r in rows:
        a = r["attacker"]
        out.append({"rank": int(r["order"]), "tier": r["tier"], "slug": _slug(a), "name": a["name"],
                    "types": [t for t in (a.get("type1"), a.get("type2")) if t]})
    return out


def parse_best_list(html):
    """The rows of /best/raid-attackers or /best/gym-defenders: [{"rank", "tier", "slug"}].

    Embedded in the HTML like the per-type lists. Returns None if the page has no list.
    """
    blob = _payload(html)
    try:
        start = blob.index('"data":[{"ranking"') + len('"data":')
        rows, _ = json.JSONDecoder().raw_decode(blob[start:])
    except (ValueError, json.JSONDecodeError):
        return None
    return [{"rank": int(r["ranking"]), "tier": r["tier"], "slug": _slug(r["pokemon"])} for r in rows]


def _slug(mon):
    """{"id": 150, "form": "Mega Y"} -> the page slug "150-Mega_Y"."""
    return f'{mon["id"]}-{mon["form"].replace(" ", "_")}' if mon.get("form") else str(mon["id"])
