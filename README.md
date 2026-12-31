# GO Tier Lookup

Look up Pokémon GO tier rankings (from [GO Hub](https://db.pokemongohub.net); the Great/Ultra/Master League, Mega Edition and Little Cup tiers come from [PvPoke](https://pvpoke.com)) and PvP IV ranks for a Pokémon, its evolution line, and its forms. Static site (React + TypeScript + Vite in `web/`), with a small Python scraper to keep the data fresh.

## Features

- Tier rankings per group (Normal, Shadow, Regional, Mega, etc.)
- PvP IV rank for Great/Ultra/Master League
- PvE (raid attacker) IV rank
- Evolution tree with forms
- Top raid attackers for each of the 18 types, with their best movesets (`?type=fire`) and filters for Megas and Shadows
- Top Max Battle (Dynamax and Gigantamax) attackers for each type, with their Max Moves (`?max=fire`)
- Top 100 of the Great, Ultra and Master League with PvPoke's movesets (`?league=great`)
- Best PvE movesets vs neutral or type-weak bosses
- All 4096 IV spreads per league and for raids, with your IVs highlighted and an IV finder
- Shareable links (search is kept in the URL)

## Run it

```
pip install -r requirements.txt
python src/refresh_data.py          # ~3 min
cd web
npm install
npm run dev                         # http://localhost:5173
```

`npm run build` outputs to `web/dist`.

## Updating data

```
python src/refresh_data.py        # GO Hub rankings, then swaps the league tiers for PvPoke's
python src/pvpoke_tiers.py        # only re-apply the PvPoke league tiers to the saved rankings
python src/refresh_iv_data.py     # PvPoke base stats
python src/refresh_movesets.py    # movesets
python src/pvpoke_movesets.py     # PvP movesets
```

League tiers (Great, Ultra, Master, their Mega Edition versions and Little Cup) are PvPoke's ranking order turned into letters by percentile: S is the top 0.5% of a league's list, A+ the next 1.5%, A the next 4%, B the next 10%, C the next 20%, D the next 30% and F the rest. See `TIER_BANDS` in `src/pvpoke_tiers.py`.

A weekly GitHub Action does this automatically and commits the result. The site deploys to GitHub Pages from `main`.

## License

Code is MIT (see `LICENSE`). Data comes from [Pokémon GO Hub](https://db.pokemongohub.net) and [PvPoke](https://pvpoke.com) and stays under their own terms. Pokémon and Pokémon GO are trademarks of their respective owners.
