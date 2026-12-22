"""Tests for the tier-ranking parser and the refresh safeguard.   python -m unittest discover tests"""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from bs4 import BeautifulSoup

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
import pogo_tiers as pt  # noqa: E402


def parse(html):
    return pt.parse_rankings(BeautifulSoup(html, "html.parser"))


class ParseRankings(unittest.TestCase):
    def test_split_tier_hash_number(self):
        # 2026 markup: the tier, "#" and the number are separate pieces of text
        html = ('<h3>Corsola\'s Tier Ranking</h3><div class="PokemonPageRenderers_tierRankingsContainer_x">'
                '<div><span>Raid Attacker</span><small>Not ranked<br/></small></div>'
                '<div><span>Water-type</span><div>F</div><div>#</div><div><!-- -->218</div></div>'
                '<div><span>Great League</span><div>A+</div><div>#</div><div>8</div></div></div>')
        self.assertEqual(parse(html), ([{"mode": "Water-type", "tier": "F", "rank": 218},
                                        {"mode": "Great League", "tier": "A+", "rank": 8}], ["Raid Attacker"]))

    def test_rank_before_tier(self):
        # December 2026 markup: "#", the number, then the tier. The number used to be saved as the mode name
        html = ('<h3>X\'s Tier Ranking</h3><div class="g96BoW_tierRankingsContainer">'
                '<a><span>Gym Defender</span><span>#<!-- -->219</span><span>F Tier</span></a>'
                '<a><span>Raid Attacker</span><span>Not ranked</span></a>'
                '<a><span>Fire-type</span><span>#40</span><span>SS Tier</span></a></div>')
        self.assertEqual(parse(html), ([{"mode": "Gym Defender", "tier": "F", "rank": 219},
                                        {"mode": "Fire-type", "tier": "SS", "rank": 40}], ["Raid Attacker"]))

    def test_tiles_after_a_meta_analysis_blurb(self):
        # the tiles are in their own container, past headings inside the blurb's dialog
        html = ('<h3 id="tier-ranking">X\'s Tier Ranking &amp; Meta Analysis</h3><section><dialog><h2>PvE Analysis</h2>'
                '</dialog></section><div class="PokemonPageRenderers_tierRankingsContainer_y">'
                '<div><span>Great League</span><div>S</div><div>#</div><div>3</div></div></div>')
        self.assertEqual(parse(html)[0], [{"mode": "Great League", "tier": "S", "rank": 3}])

    def test_older_formats_still_work(self):
        html = ('<h3>X Tier Ranking</h3><div>Great League</div><div>A Tier</div><div>#259</div>'
                '<div>Fire-type</div><div>B+ Tier #12</div><div>Raid Attacker</div><div>Not ranked</div>')
        self.assertEqual(parse(html), ([{"mode": "Great League", "tier": "A", "rank": 259},
                                        {"mode": "Fire-type", "tier": "B+", "rank": 12}], ["Raid Attacker"]))

    def test_two_letter_ss_tier(self):
        # GO Hub added an SS tier above S; it used to be mistaken for a mode name and the ranking was lost
        html = ('<h3>X Tier Ranking</h3><div class="PokemonPageRenderers_tierRankingsContainer_x">'
                '<div><span>Raid Attacker</span><div>SS</div><div>#</div><div>2</div></div>'
                '<div><span>Psychic-type</span><div>SS</div><div>#</div><div>1</div></div>'
                '<div><span>Fire-type</span><div>S+</div><div>#</div><div>5</div></div></div>')
        self.assertEqual(parse(html)[0], [{"mode": "Raid Attacker", "tier": "SS", "rank": 2},
                                          {"mode": "Psychic-type", "tier": "SS", "rank": 1},
                                          {"mode": "Fire-type", "tier": "S+", "rank": 5}])

    def test_ss_sorts_above_s(self):
        self.assertLess(pt.TIER_INDEX["SS"], pt.TIER_INDEX["S+"])

    def test_tier_without_a_rank(self):
        html = '<h3>X Tier Ranking</h3><div>Fire-type</div><div>C</div><div>Ice-type</div><div>D</div>'
        self.assertEqual(parse(html)[0], [{"mode": "Fire-type", "tier": "C", "rank": None},
                                          {"mode": "Ice-type", "tier": "D", "rank": None}])

    def test_no_section(self):
        self.assertEqual(parse("<h3>Something else</h3>"), (None, None))


class PageName(unittest.TestCase):
    def name(self, html):
        return pt.parse_page(html)["name"]

    def test_skips_the_site_wide_heading(self):
        # GO Hub put an <h1>Pokémon</h1> in front of every page's own heading
        self.assertEqual(self.name("<h1>Pokémon</h1><h1>Fuecoco</h1><h1>List of Fuecoco costumes</h1>"), "Fuecoco")

    def test_plain_heading(self):
        self.assertEqual(self.name("<h1>Crocalor</h1>"), "Crocalor")

    def test_falls_back_to_the_title(self):
        self.assertEqual(self.name("<title>Rowlet: Best Moveset, Counters &amp; Max CP | Pokémon GO</title><h1>Pokémon</h1>"), "Rowlet")

    def test_no_name(self):
        self.assertIsNone(self.name("<p>nothing</p>"))


class RefreshSafeguard(unittest.TestCase):
    def snapshot(self, rankings_per_page, pages=100):
        return {"pages_scraped": pages, "pages_failed": {}, "per_pokemon": [
            {"slug": str(i), "name": f"Mon{i}", "rankings": [{"mode": "m", "tier": "A", "rank": 1}] * rankings_per_page}
            for i in range(pages)]}

    def refresh(self, old, new, lists_failed=None, pvpoke_error=None):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "all_rankings.json"
            path.write_text(json.dumps(old))
            with mock.patch.object(pt, "build_all", return_value=new), \
                    mock.patch.object(pt, "add_list_rankings", return_value=(0, lists_failed or [])), \
                    mock.patch.object(pt.pvpoke_tiers, "fetch_feeds", side_effect=pvpoke_error, return_value=({}, {})), \
                    mock.patch.object(pt.pvpoke_tiers, "apply", return_value=({}, [])):
                ok, msg = pt.refresh_snapshot(path, d)
            return ok, msg, json.loads(path.read_text())

    def test_keeps_old_data_when_no_rankings_were_found(self):
        old = self.snapshot(3)
        ok, msg, saved = self.refresh(old, self.snapshot(0))   # right page count, nothing parsed
        self.assertFalse(ok)
        self.assertIn("rankings", msg)
        self.assertEqual(saved, old)

    def test_keeps_old_data_when_pvpoke_cannot_be_read(self):
        old = self.snapshot(3)
        ok, msg, saved = self.refresh(old, self.snapshot(3), pvpoke_error=RuntimeError("boom"))
        self.assertFalse(ok)
        self.assertIn("PvPoke", msg)
        self.assertEqual(saved, old)

    def test_keeps_old_data_when_a_type_list_cannot_be_read(self):
        old = self.snapshot(3)
        ok, msg, saved = self.refresh(old, self.snapshot(3), lists_failed=["ghost"])
        self.assertFalse(ok)
        self.assertIn("ghost", msg)
        self.assertEqual(saved, old)

    def test_keeps_old_data_when_a_mode_is_a_number(self):
        old, new = self.snapshot(3), self.snapshot(3)
        new["per_pokemon"][0]["rankings"] = [{"mode": "1279", "tier": "F", "rank": None}] * 3
        ok, msg, saved = self.refresh(old, new)
        self.assertFalse(ok)
        self.assertIn("1279", msg)
        self.assertEqual(saved, old)

    def test_keeps_old_data_when_names_are_missing(self):
        # the scrape that saved 541 Pokémon as "Pokémon"
        old, new = self.snapshot(3), self.snapshot(3)
        for p in new["per_pokemon"][:30]:
            p["name"] = "Pokémon"
        ok, msg, saved = self.refresh(old, new)
        self.assertFalse(ok)
        self.assertIn("no name", msg)
        self.assertEqual(saved, old)

    def test_a_few_unnamed_pokemon_are_tolerated(self):
        new = self.snapshot(3)
        new["per_pokemon"][0]["name"] = new["per_pokemon"][0]["slug"]    # 1 of 100
        ok, _, _ = self.refresh(self.snapshot(3), new)
        self.assertTrue(ok)

    def test_saves_a_good_scrape(self):
        new = self.snapshot(3)
        ok, _, saved = self.refresh(self.snapshot(3), new)
        self.assertTrue(ok)
        self.assertEqual(saved, new)


if __name__ == "__main__":
    unittest.main()
