import base64
import hashlib
import hmac
import os
import sys
from decimal import Decimal

import pytest
import yaml

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from bot import strategy  # noqa: E402
from bot.notify import MemoryNotifier  # noqa: E402
from bot.okx import OKXClient, sign  # noqa: E402
from bot.precision import floor_step, fmt  # noqa: E402
from bot.state import State  # noqa: E402
from bot.trader import Trader  # noqa: E402
from fake_exchange import FakeExchange  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


@pytest.fixture
def cfg():
    with open(os.path.join(ROOT, "config.yaml"), encoding="utf-8") as f:
        c = yaml.safe_load(f)
    c["state_file"] = None
    return c


class Clock:
    def __init__(self):
        self.t = 1_700_000_000.0

    def __call__(self):
        return self.t


def make_trader(cfg, prices, balance="1000"):
    ex = FakeExchange(prices, balance)
    clock = Clock()
    t = Trader(ex, cfg, State(None), MemoryNotifier(), now=clock, sleep=lambda s: None)
    return t, ex, clock


def candles(closes, vols=None):
    vols = vols or [1_000_000] * len(closes)
    return [{"ts": i, "close": c, "quote_volume": v} for i, (c, v) in enumerate(zip(closes, vols))]


# ---------------------------------------------------------------- strategy
def test_percentile_ranks_handles_ties():
    assert strategy.percentile_ranks([3, 1, 2]) == [1.0, 0.0, 0.5]
    assert strategy.percentile_ranks([5, 5]) == [0.5, 0.5]


def test_market_filter(cfg):
    up = [100 + i for i in range(60)]
    down = [200 - i for i in range(60)]
    assert strategy.market_ok(up, cfg) is True
    assert strategy.market_ok(down, cfg) is False


def test_evaluate_filters_and_ranks(cfg):
    btc = [100.0] * 60
    strong = [100 * 1.01 ** i for i in range(60)]
    weak = [100 * 1.001 ** i for i in range(60)]
    falling = [100 * 0.99 ** i for i in range(60)]
    vols = [1e6] * 57 + [3e6] * 3
    m1, _ = strategy.evaluate("A-USDT", strong, vols, strong[-1], strong[-1], btc, cfg)
    m2, _ = strategy.evaluate("B-USDT", weak, [1e6] * 60, weak[-1], weak[-1], btc, cfg)
    m3, why = strategy.evaluate("C-USDT", falling, vols, falling[-1], falling[-1], btc, cfg)
    assert m3 is None and "ortalama" in why
    ranked = strategy.rank([m2, m1], cfg)
    assert ranked[0].inst_id == "A-USDT"


def test_evaluate_rejects_overextended_and_new(cfg):
    btc = [100.0] * 60
    flat = [100.0] * 60
    m, why = strategy.evaluate("X-USDT", flat, [1e6] * 60, 130.0, 100.0, btc, cfg)
    assert m is None and "24 saatte" in why
    m, why = strategy.evaluate("N-USDT", flat[:10], [1e6] * 10, 100.0, 100.0, btc, cfg)
    assert m is None and "yeni" in why


def test_leveraged_and_stable_excluded(cfg):
    assert not strategy.tradable_base("BTC3L", cfg)
    assert not strategy.tradable_base("USDC", cfg)
    assert strategy.tradable_base("SOL", cfg)


# ---------------------------------------------------------------- precision / signing
def test_precision():
    assert floor_step("1.23456", "0.001") == Decimal("1.234")
    assert fmt(Decimal("10.500")) == "10.5"
    assert fmt(Decimal("1E+1")) == "10"


def test_signature_matches_okx_scheme():
    expected = base64.b64encode(hmac.new(b"s", b"2020-01-01T00:00:00.000ZGET/api/v5/account/balance",
                                         hashlib.sha256).digest()).decode()
    assert sign("s", "2020-01-01T00:00:00.000Z", "get", "/api/v5/account/balance", "") == expected


def test_client_signs_query_and_sets_demo_header():
    captured = {}

    class Resp:
        def json(self):
            return {"code": "0", "data": [{"details": [{"ccy": "USDT", "availBal": "12.5"}]}]}

    class Session:
        def request(self, method, url, headers, data, timeout):
            captured.update(method=method, url=url, headers=headers, data=data)
            return Resp()

    c = OKXClient("https://example.test", "k", "s", "p", demo=True, session=Session())
    assert c.balances() == {"USDT": Decimal("12.5")}
    h = captured["headers"]
    assert h["x-simulated-trading"] == "1"
    assert h["OK-ACCESS-SIGN"] == sign("s", h["OK-ACCESS-TIMESTAMP"], "GET", "/api/v5/account/balance", "")


# ---------------------------------------------------------------- engine
def test_open_places_split_protection(cfg):
    t, ex, _ = make_trader(cfg, {"SOL-USDT": 100})
    pos = t.open_position("SOL-USDT", Decimal("200"))
    assert pos["mode"] == "split"
    oco = ex.algos[pos["algos"]["oco"]]
    sl = ex.algos[pos["algos"]["sl"]]
    assert oco["ordType"] == "oco" and Decimal(oco["tpTriggerPx"]) == Decimal("112")
    assert Decimal(oco["slTriggerPx"]) == Decimal("90") and Decimal(sl["slTriggerPx"]) == Decimal("90")
    # the two protective orders together cover the whole holding, and never more
    total = Decimal(oco["sz"]) + Decimal(sl["sz"])
    assert total == Decimal(pos["qty"]) <= ex.bal["SOL"]
    assert Decimal(oco["sz"]) == floor_step(total * Decimal("0.25"), "0.0001")


def test_take_profit_then_trailing_then_close(cfg):
    t, ex, clock = make_trader(cfg, {"SOL-USDT": 100})
    pos = t.open_position("SOL-USDT", Decimal("200"))
    ex.move("SOL-USDT", 113)
    t.sync_positions()
    assert pos["phase"] == "trailing"
    assert ex.algos[pos["algos"]["sl"]]["state"] == "canceled"
    trail = ex.algos[pos["algos"]["trail"]]
    assert trail["ordType"] == "move_order_stop" and trail["callbackRatio"] == "0.08"
    assert trail["sz"] == pos["qty_rest"]
    # exchange fires the trailing stop at 125
    ex.move("SOL-USDT", 125)
    trail["state"] = "effective"
    t.sync_positions()
    assert t.state.positions == []
    h = t.state.data["history"][-1]
    assert h["reason"] == "iz süren stop" and Decimal(h["pnl_quote"]) > 0
    assert "SOL" in t.state.data["cooldown"]


def test_stop_loss_closes_position(cfg):
    t, ex, _ = make_trader(cfg, {"SOL-USDT": 100})
    t.open_position("SOL-USDT", Decimal("200"))
    ex.move("SOL-USDT", 89)
    t.sync_positions()
    assert t.state.positions == []
    h = t.state.data["history"][-1]
    assert h["reason"] == "zarar kes" and Decimal(h["pnl_pct"]) < 0


def test_failed_protection_sells_immediately(cfg):
    t, ex, _ = make_trader(cfg, {"SOL-USDT": 100})
    ex.fail_algo = True
    assert t.open_position("SOL-USDT", Decimal("200")) is None
    assert t.state.positions == []
    assert ex.calls[-1][0] == "sell"
    assert any("koruma emri" in m for m in t.notify.messages)


def test_time_stop(cfg):
    t, ex, clock = make_trader(cfg, {"SOL-USDT": 100})
    t.open_position("SOL-USDT", Decimal("200"))
    clock.t += 31 * 86400
    t.enforce_time_stop()
    assert t.state.positions == []
    assert all(a["state"] == "canceled" for a in ex.algos.values())
    assert t.state.data["history"][-1]["reason"].startswith("30 gün")


def test_small_position_uses_single_stop_then_trails(cfg):
    t, ex, _ = make_trader(cfg, {"BIG-USDT": 10000})
    pos = t.open_position("BIG-USDT", Decimal("15"))  # 0.0015 units: too small to split
    assert pos["mode"] == "single"
    ex.prices["BIG-USDT"] = Decimal("11300")  # above tp1, stop not touched
    t.sync_positions()
    assert pos["phase"] == "trailing"
    assert ex.algos[pos["algos"]["trail"]]["sz"] == pos["qty"]


def test_cycle_buys_top_candidates_into_free_slots(cfg):
    prices = {"BTC-USDT": 100, "AAA-USDT": 100, "BBB-USDT": 100, "CCC-USDT": 100}
    t, ex, _ = make_trader(cfg, prices)
    ex.candles["BTC-USDT"] = candles([100 + i * 0.1 for i in range(100)])
    for name, g in [("AAA", 1.012), ("BBB", 1.006), ("CCC", 0.99)]:
        series = [100 / g ** 59 * g ** i for i in range(60)]  # ends at 100
        ex.candles[f"{name}-USDT"] = candles(series)
    cfg["slots"] = 2
    t.cycle()
    bought = [c[1] for c in ex.calls if c[0] == "buy"]
    assert bought == ["AAA-USDT", "BBB-USDT"]  # CCC is falling and filtered out
    assert len(t.state.positions) == 2
    # second cycle right away: no free slots, no new buys
    t.cycle()
    assert len([c for c in ex.calls if c[0] == "buy"]) == 2


def test_market_filter_blocks_buys(cfg):
    t, ex, _ = make_trader(cfg, {"BTC-USDT": 100, "AAA-USDT": 100})
    ex.candles["BTC-USDT"] = candles([200 - i for i in range(100)])
    ex.candles["AAA-USDT"] = candles([100 / 1.01 ** 59 * 1.01 ** i for i in range(60)])
    t.cycle()
    assert not any(c[0] == "buy" for c in ex.calls)


def test_panic_sells_everything_and_halts(cfg):
    t, ex, _ = make_trader(cfg, {"SOL-USDT": 100, "ETH-USDT": 50})
    t.open_position("SOL-USDT", Decimal("200"))
    t.open_position("ETH-USDT", Decimal("200"))
    t.panic()
    assert t.state.positions == [] and t.state.data["halted"]
    t.cycle()
    assert len([c for c in ex.calls if c[0] == "buy"]) == 2
