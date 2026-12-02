"""Tests for the PvPoke league tiers.   python -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
import pvpoke_tiers as pv  # noqa: E402


class TierBands(unittest.TestCase):
    def counts(self, total):
        out = {}
        for i in range(total):
            t = pv.tier_for(i, total)
            out[t] = out.get(t, 0) + 1
        return out

    def test_great_league_sized_list(self):
        self.assertEqual(self.counts(1157), {"S": 6, "A+": 17, "A": 46, "B": 116, "C": 232, "D": 347, "F": 393})

    def test_best_first_and_every_tier_in_order(self):
        tiers = [pv.tier_for(i, 410) for i in range(410)]
        self.assertEqual(tiers[0], "S")
        self.assertEqual(tiers[-1], "F")
        order = ["S", "A+", "A", "B", "C", "D", "F"]
        self.assertEqual(tiers, sorted(tiers, key=order.index))


class Words(unittest.TestCase):
    def test_go_hub_and_pvpoke_names_agree(self):
        self.assertEqual(pv.words("Shadow Alolan Ninetales"), pv.words("Ninetales (Alolan) (Shadow)"))
        self.assertEqual(pv.words("Mega Charizard X"), pv.words("Charizard (Mega X)"))
        self.assertEqual(pv.words("Wormadam (Plant Cloak)"), pv.words("Wormadam (Plant)"))
        self.assertEqual(pv.words("Nidoran\u2640"), pv.words("Nidoran Female"))


class Apply(unittest.TestCase):
    def test_replaces_league_rows_and_keeps_the_rest(self):
        snap = {"per_pokemon": [
            {"slug": "1", "name": "Bulbasaur", "group": "normal", "dex": 1, "url": "", "unranked_modes": [],
             "rankings": [{"mode": "Great League", "tier": "F", "rank": 900}, {"mode": "Raid Attacker", "tier": "B", "rank": 5}]},
            {"slug": "999", "name": "Unknownmon", "group": "normal", "dex": 999, "url": "", "unranked_modes": [],
             "rankings": [{"mode": "Great League", "tier": "A", "rank": 3}]},
        ]}
        ids = ["x%d" % i for i in range(199)] + ["bulbasaur"]
        counts, unmatched = pv.apply(snap, {"Great League": ids}, {(1, pv.words("Bulbasaur")): "bulbasaur"})
        a, b = snap["per_pokemon"]
        self.assertEqual(a["rankings"], [{"mode": "Raid Attacker", "tier": "B", "rank": 5},
                                         {"mode": "Great League", "tier": "F", "rank": 200}])
        self.assertEqual(b["rankings"], [])
        self.assertEqual(counts, {"Great League": 1})
        self.assertEqual(unmatched, ["Unknownmon"])


if __name__ == "__main__":
    unittest.main()
