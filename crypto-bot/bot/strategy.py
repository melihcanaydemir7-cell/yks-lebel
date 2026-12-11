"""Coin selection and exit levels. Pure functions: no network, easy to test."""
import re
from dataclasses import dataclass, field

LEVERAGED = re.compile(r"\d+[LS]$|(UP|DOWN|BULL|BEAR)$")


def sma(values, n):
    if len(values) < n:
        return None
    return sum(values[-n:]) / n


def change(closes, days):
    if len(closes) <= days or closes[-1 - days] <= 0:
        return None
    return closes[-1] / closes[-1 - days] - 1


def percentile_ranks(values):
    """Rank of each value in [0, 1]; ties share the average rank."""
    n = len(values)
    if n == 1:
        return [1.0]
    order = sorted(range(n), key=lambda i: values[i])
    ranks = [0.0] * n
    i = 0
    while i < n:
        j = i
        while j + 1 < n and values[order[j + 1]] == values[order[i]]:
            j += 1
        r = (i + j) / 2 / (n - 1)
        for k in range(i, j + 1):
            ranks[order[k]] = r
        i = j + 1
    return ranks


def market_ok(btc_closes, cfg):
    """True when new buys are allowed: BTC above its N-day average."""
    mf = cfg["market_filter"]
    if not mf.get("enabled", True):
        return True
    avg = sma(btc_closes, mf["sma_days"])
    return avg is not None and btc_closes[-1] > avg


def tradable_base(base, cfg):
    return base not in set(cfg["universe"]["exclude"]) and not LEVERAGED.search(base)


@dataclass
class Metrics:
    inst_id: str
    last: float
    chg24h: float
    rel7: float
    rel30: float
    vol_surge: float
    score: float = 0.0
    reasons: list = field(default_factory=list)


def evaluate(inst_id, closes, quote_volumes, last, open24h, btc_closes, cfg):
    """Returns (Metrics, None) if the coin passes the filters, else (None, reason)."""
    sc = cfg["scoring"]
    if len(closes) < 32 or len(quote_volumes) < 33 or len(btc_closes) < 32:
        return None, "yetersiz geçmiş (yeni coin)"
    closes = closes + [last]  # completed days + current price
    btc = btc_closes
    c7, c30 = change(closes, 7), change(closes, 30)
    b7, b30 = change(btc, 7), change(btc, 30)
    if None in (c7, c30, b7, b30):
        return None, "yetersiz geçmiş"
    chg24h = last / open24h - 1 if open24h > 0 else 0.0
    if chg24h > sc["max_change_24h"]:
        return None, f"24 saatte +%{chg24h * 100:.0f} (aşırı şişmiş)"
    if c7 > sc["max_change_7d"]:
        return None, f"7 günde +%{c7 * 100:.0f} (aşırı şişmiş)"
    if sc.get("require_above_sma20", True):
        avg20 = sma(closes, 20)
        if last <= avg20:
            return None, "20 günlük ortalamanın altında"
    recent = sum(quote_volumes[-3:]) / 3
    base = sum(quote_volumes[-33:-3]) / 30
    surge = recent / base if base > 0 else 0.0
    return Metrics(inst_id, last, chg24h, c7 - b7, c30 - b30, surge), None


def rank(metrics, cfg):
    """Scores with percentile ranks so that the three signals are comparable."""
    if not metrics:
        return []
    sc = cfg["scoring"]
    r7 = percentile_ranks([m.rel7 for m in metrics])
    r30 = percentile_ranks([m.rel30 for m in metrics])
    rv = percentile_ranks([m.vol_surge for m in metrics])
    for m, a, b, c in zip(metrics, r7, r30, rv):
        m.score = sc["w_rel7"] * a + sc["w_rel30"] * b + sc["w_volume_surge"] * c
    return sorted(metrics, key=lambda m: m.score, reverse=True)


def exit_prices(entry, cfg):
    """Entry is a Decimal; returns Decimal trigger prices."""
    from decimal import Decimal
    ex = cfg["exits"]
    return {
        "stop": entry * (1 - Decimal(str(ex["stop_loss"]))),
        "tp1": entry * (1 + Decimal(str(ex["take_profit_1"]))),
    }
