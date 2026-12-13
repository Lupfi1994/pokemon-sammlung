"""
Täglicher Preis-Job (GitHub Actions):
  1. Cardmarket Price Guide + Produktlisten laden
  2. public/data/prices.json + sealed.json schreiben (werden mit der App ausgeliefert)
  3. Preisarchiv (archive/Monat/sNN.json.gz, 64 Shards) um den neuen Tag ergänzen
Aufruf: python daily.py <Datenordner>  (Standard: public/) – im Workflow der Branch "daten"
"""
import gzip
import json
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "public"
OUT = DIR / "data"
CM = "https://downloads.s3.cardmarket.com/productCatalog"
SHARDS = 64


def get(url, headers=None, retries=3):
    req = urllib.request.Request(url, headers={"User-Agent": "Sammel-App/1.0 (privat)", **(headers or {})})
    for n in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (400, 404):
                return None
            if n == retries - 1:
                raise
        except Exception:  # noqa: BLE001
            if n == retries - 1:
                raise
        time.sleep(5 * (n + 1))


def cents(v):
    return None if v is None else round(v * 100)


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def update_archive(guide):
    day = guide["createdAt"][:10]
    month = day[:7]
    by_shard = [dict() for _ in range(SHARDS)]
    for p in guide["priceGuides"]:
        by_shard[p["idProduct"] % SHARDS][str(p["idProduct"])] = (cents(p.get("low")), cents(p.get("trend")))

    def one(n):
        path = DIR / "archive" / month / f"s{n:02d}.json.gz"
        shard = json.loads(gzip.decompress(path.read_bytes())) if path.exists() else {"d": [], "p": {}}
        if day in shard["d"]:
            return False
        shard["d"].append(day)
        k = len(shard["d"])
        for pid, ser in shard["p"].items():
            v = by_shard[n].pop(pid, (None, None))
            ser[0].append(v[0])
            ser[1].append(v[1])
        for pid, v in by_shard[n].items():
            shard["p"][pid] = [[None] * (k - 1) + [v[0]], [None] * (k - 1) + [v[1]]]
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(gzip.compress(json.dumps(shard, separators=(",", ":")).encode(), mtime=0))
        return True

    with ThreadPoolExecutor(8) as ex:
        changed = sum(ex.map(one, range(SHARDS)))
    print(f"Archiv {day}: {changed} Shards aktualisiert")


def main():
    guide = json.loads(get(f"{CM}/priceGuide/price_guide_6.json"))
    nonsingles = json.loads(get(f"{CM}/productList/products_nonsingles_6.json"))["products"]
    exps = json.loads((ROOT / "scripts" / "expansions.json").read_text(encoding="utf-8"))
    latest = {p["idProduct"]: [cents(p.get("low")), cents(p.get("trend")), cents(p.get("avg30")),
                               cents(p.get("low-holo")), cents(p.get("trend-holo"))] for p in guide["priceGuides"]}
    write(OUT / "prices.json", {"stand": guide["createdAt"], "p": latest})
    sealed = [[p["idProduct"], p["name"], p.get("categoryName", "").replace("�", "é").replace("Pokémon ", ""),
               exps.get(str(p["idExpansion"]), "")] for p in nonsingles]
    write(OUT / "sealed.json", sealed)
    print(f"Preise: {len(latest)} (Stand {guide['createdAt']}), Sealed: {len(sealed)}")
    update_archive(guide)


if __name__ == "__main__":
    main()
