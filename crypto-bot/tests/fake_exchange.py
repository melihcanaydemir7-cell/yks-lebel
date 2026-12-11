"""In-memory stand-in for OKXClient, so the engine can be tested without a network."""
from decimal import Decimal

from bot.okx import OKXError


class FakeExchange:
    def __init__(self, prices, quote_balance="1000", fee_rate="0.001"):
        self.prices = {k: Decimal(str(v)) for k, v in prices.items()}
        self.bal = {"USDT": Decimal(quote_balance)}
        self.fee_rate = Decimal(fee_rate)
        self.orders, self.algos = {}, {}
        self.n = 0
        self.fail_algo = False
        self.candles = {}
        self.calls = []

    def _id(self):
        self.n += 1
        return str(self.n)

    # market data
    def instruments(self):
        out = []
        for inst in self.prices:
            base, quote = inst.split("-")
            out.append({"instId": inst, "baseCcy": base, "quoteCcy": quote, "state": "live",
                        "lotSz": "0.0001", "minSz": "0.001", "tickSz": "0.0001"})
        return out

    def tickers(self):
        return [{"instId": i, "last": str(p), "open24h": str(p), "volCcy24h": "50000000"}
                for i, p in self.prices.items()]

    def ticker(self, inst_id):
        return {"instId": inst_id, "last": str(self.prices[inst_id])}

    def daily_candles(self, inst_id, limit=60):
        return self.candles[inst_id][-limit:]

    # account
    def balances(self):
        return dict(self.bal)

    # orders
    def market_buy_quote(self, inst_id, quote_amount, cl_ord_id):
        base = inst_id.split("-")[0]
        amt = Decimal(quote_amount)
        if amt > self.bal["USDT"]:
            raise OKXError("51008", "yetersiz bakiye")
        px = self.prices[inst_id]
        qty = amt / px
        fee = -(qty * self.fee_rate)
        self.bal["USDT"] -= amt
        self.bal[base] = self.bal.get(base, Decimal(0)) + qty + fee
        oid = self._id()
        self.orders[oid] = {"state": "filled", "avgPx": str(px), "accFillSz": str(qty),
                            "fee": str(fee), "feeCcy": base}
        self.calls.append(("buy", inst_id, quote_amount))
        return oid

    def market_sell(self, inst_id, size, cl_ord_id):
        base = inst_id.split("-")[0]
        sz = Decimal(size)
        assert sz <= self.bal.get(base, 0), "satılacak miktar bakiyeden fazla"
        self.bal[base] -= sz
        self.bal["USDT"] += sz * self.prices[inst_id]
        oid = self._id()
        self.orders[oid] = {"state": "filled", "avgPx": str(self.prices[inst_id]), "accFillSz": size}
        self.calls.append(("sell", inst_id, size))
        return oid

    def get_order(self, inst_id, ord_id):
        return self.orders[ord_id]

    def place_algo(self, params):
        if self.fail_algo:
            raise OKXError("51000", "parametre hatası")
        aid = self._id()
        self.algos[aid] = {**params, "state": "live"}
        self.calls.append(("algo", params["ordType"], params["sz"]))
        return aid

    def get_algo(self, algo_id):
        return self.algos[algo_id]

    def cancel_algos(self, items):
        for _, aid in items:
            if self.algos[aid]["state"] == "live":
                self.algos[aid]["state"] = "canceled"
        return []

    # test helpers: move price and fire algos like the exchange would
    def move(self, inst_id, price):
        self.prices[inst_id] = Decimal(str(price))
        base = inst_id.split("-")[0]
        for a in self.algos.values():
            if a["instId"] != inst_id or a["state"] != "live":
                continue
            p = self.prices[inst_id]
            side = None
            if "slTriggerPx" in a and p <= Decimal(a["slTriggerPx"]):
                side = "sl"
            elif "tpTriggerPx" in a and p >= Decimal(a["tpTriggerPx"]):
                side = "tp"
            if side:
                sz = Decimal(a["sz"])
                self.bal[base] -= sz
                self.bal["USDT"] += sz * p
                a["state"], a["actualSide"] = "effective", side
