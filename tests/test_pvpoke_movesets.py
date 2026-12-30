"""Tests for the PvPoke movesets.   python -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
import pvpoke_movesets as pm  # noqa: E402


class Build(unittest.TestCase):
    def test_matches_names_marks_legacy_moves_and_drops_empty_slots(self):
        snap = {"per_pokemon": [{"slug": "3-Mega", "name": "Mega Venusaur", "dex": 3}, {"slug": "999", "name": "Unknownmon", "dex": 999}]}
        game = [{"dex": 3, "speciesName": "Venusaur (Mega)", "speciesId": "venusaur_mega", "eliteMoves": ["FRENZY_PLANT"]}]
        moves = [{"moveId": m, "name": m.title(), "type": "grass"} for m in ("VINE_WHIP", "FRENZY_PLANT", "UNUSED")]
        feeds = {"Great League": [{"speciesId": "venusaur_mega", "moveset": ["VINE_WHIP", "FRENZY_PLANT", "none"]}]}
        self.assertEqual(pm.build(snap, game, moves, feeds), {
            "moves": {"FRENZY_PLANT": ["Frenzy_Plant", "grass"], "VINE_WHIP": ["Vine_Whip", "grass"]},
            "leagues": {"Great League": {"3-Mega": ["VINE_WHIP", "FRENZY_PLANT*"]}},
        })


if __name__ == "__main__":
    unittest.main()
