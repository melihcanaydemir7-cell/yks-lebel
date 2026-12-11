"""The trading engine: scan -> pick -> buy -> protective orders -> watch -> repeat."""
import logging
import time
import uuid
from decimal import Decimal

from . import strategy
from .okx import OKXError
from .precision import D, floor_step, fmt

log = logging.getLogger("bot")

DONE = {"effective"}
DEAD = {"canceled", "order_failed", "partially_failed"}
DAY = 86400


def _cid(prefix):
    return (prefix + uuid.uuid4().hex)[:32]


class Trader:
    def __init__(self, client, cfg, state, notifier, now=time.time, sleep=time.sleep):
        self.client, self.cfg, self.state, self.notify = client, cfg, state, notifier
        self.now, self.sleep = now, sleep
        self._instruments = None
        self.quote = cfg["quote"]

    # ------------------------------------------------------------------ helpers
    def instruments(self):
        if self._instruments is None:
            self._instruments = {i["instId"]: i for i in self.client.instruments()}
        return self._instruments

    def _remaining(self, pos):
        return D(pos["qty_rest"]) if pos["phase"] == "trailing" and pos["mode"] == "split" else D(pos["qty"])

    def _last(self, inst_id):
        return D(self.client.ticker(inst_id)["last"])

    # ------------------------------------------------------------------ scanning
    def scan(self):
        """Returns (market_ok, ranked candidates, rejected {inst_id: reason})."""
        cfg, uni = self.cfg, self.cfg["universe"]
        btc_id = cfg["market_filter"]["inst_id"]
        btc = [c["close"] for c in self.client.daily_candles(btc_id, limit=100)]
        ok = strategy.market_ok(btc, cfg)

        held = {p["inst_id"] for p in self.state.positions}
        cutoff = self.now() - uni["cooldown_days"] * DAY
        cooling = {b for b, ts in self.state.data["cooldown"].items() if ts > cutoff}
        insts = self.instruments()
        pool = []
        for t in self.client.tickers():
            inst = insts.get(t["instId"])
            if not inst or inst.get("quoteCcy") != self.quote or inst.get("state") != "live":
                continue
            base = inst["baseCcy"]
            if not strategy.tradable_base(base, cfg) or t["instId"] in held or base in cooling:
                continue
            vol = float(t.get("volCcy24h") or 0)
            if vol >= uni["min_quote_volume_24h"]:
                pool.append((vol, t))
        pool.sort(key=lambda x: x[0], reverse=True)

        metrics, rejected = [], {}
        for _, t in pool[: uni["prefilter_top_by_volume"]]:
            try:
                candles = self.client.daily_candles(t["instId"], limit=60)
            except OKXError as exc:
                rejected[t["instId"]] = f"veri alınamadı ({exc.code})"
                continue
            m, why = strategy.evaluate(
                t["instId"], [c["close"] for c in candles], [c["quote_volume"] for c in candles],
                float(t["last"]), float(t.get("open24h") or 0), btc, cfg)
            if m:
                metrics.append(m)
            else:
                rejected[t["instId"]] = why
            self.sleep(0.07)  # stay well under the candles rate limit
        return ok, strategy.rank(metrics, cfg), rejected

    # ------------------------------------------------------------------ main loop step
    def cycle(self):
        self.sync_positions()
        if self.state.data["halted"]:
            return
        self.enforce_time_stop()
        free = self.cfg["slots"] - len(self.state.positions)
        due = self.now() - self.state.data.get("last_scan", 0) >= self.cfg["loop"]["rescan_minutes"] * 60
        if free <= 0 or not due:
            return
        self.state.data["last_scan"] = self.now()
        self.state.save()
        ok, ranked, _ = self.scan()
        if not ok:
            log.info("Piyasa filtresi: BTC ortalamanın altında, yeni alım yok.")
            return
        for m in ranked[:free]:
            amount = self.slot_amount()
            if amount < D(self.cfg["min_order_quote"]):
                log.info("Boş %s yok (%s), alım atlandı.", self.quote, fmt(amount))
                break
            self.open_position(m.inst_id, amount, m.score)

    def slot_amount(self):
        bal = self.client.balances()
        free_quote = bal.get(self.quote, Decimal(0))
        invested = Decimal(0)
        for p in self.state.positions:
            invested += self._remaining(p) * D(p["entry"])
        per_slot = (free_quote + invested) / self.cfg["slots"]
        return floor_step(min(per_slot, free_quote * Decimal("0.99")), "0.01")

    # ------------------------------------------------------------------ opening
    def open_position(self, inst_id, quote_amount, score=None):
        inst = self.instruments()[inst_id]
        base, lot, tick, min_sz = inst["baseCcy"], D(inst["lotSz"]), D(inst["tickSz"]), D(inst["minSz"])
        cid = _cid("b")
        ord_id = self.client.market_buy_quote(inst_id, fmt(quote_amount), cid)
        order = self._wait_filled(inst_id, ord_id)
        if order is None:
            self.notify.send(f"⚠️ {inst_id} alım emri dolmadı, atlandı.", logging.WARNING)
            return None
        entry = D(order["avgPx"])
        filled = D(order["accFillSz"])
        if order.get("feeCcy") == base:
            filled += D(order.get("fee") or 0)  # fee is negative
        avail = self.client.balances().get(base, filled)
        qty = floor_step(min(filled, avail), lot)
        if qty < min_sz:
            self.notify.send(f"⚠️ {inst_id} alınan miktar çok küçük ({fmt(qty)}), koruma emri konamadı.",
                             logging.WARNING)
            return None

        px = strategy.exit_prices(entry, self.cfg)
        stop = fmt(floor_step(px["stop"], tick))
        tp1 = fmt(floor_step(px["tp1"], tick))
        qty_tp1 = floor_step(qty * D(self.cfg["exits"]["take_profit_1_fraction"]), lot)
        qty_rest = qty - qty_tp1
        pos = {"id": cid, "inst_id": inst_id, "base": base, "entry": fmt(entry), "qty": fmt(qty),
               "qty_tp1": fmt(qty_tp1), "qty_rest": fmt(qty_rest), "stop": stop, "tp1": tp1,
               "opened_at": self.now(), "phase": "open", "algos": {}, "realized": "0",
               "cost": fmt(entry * qty)}
        try:
            if qty_tp1 >= min_sz and qty_rest >= min_sz:
                pos["mode"] = "split"
                pos["algos"]["oco"] = self.client.place_algo({
                    "instId": inst_id, "ordType": "oco", "sz": fmt(qty_tp1),
                    "tpTriggerPx": tp1, "tpOrdPx": "-1", "slTriggerPx": stop, "slOrdPx": "-1",
                    "algoClOrdId": _cid("o")})
                pos["algos"]["sl"] = self.client.place_algo({
                    "instId": inst_id, "ordType": "conditional", "sz": fmt(qty_rest),
                    "slTriggerPx": stop, "slOrdPx": "-1", "algoClOrdId": _cid("s")})
            else:
                pos["mode"] = "single"  # too small to split: one stop, bot upgrades to trailing at tp1
                pos["algos"]["sl"] = self.client.place_algo({
                    "instId": inst_id, "ordType": "conditional", "sz": fmt(qty),
                    "slTriggerPx": stop, "slOrdPx": "-1", "algoClOrdId": _cid("s")})
        except OKXError as exc:
            self.notify.send(f"🚨 {inst_id} koruma emri konamadı ({exc}). Pozisyon hemen satılıyor.",
                             logging.ERROR)
            self.state.positions.append(pos)
            self.close_position(pos, "koruma emri hatası")
            return None

        self.state.positions.append(pos)
        self.state.save()
        score_txt = f", puan {score:.2f}" if score is not None else ""
        self.notify.send(f"🟢 ALIM {inst_id}: {fmt(qty)} adet @ {fmt(entry)} ({fmt(quote_amount)} {self.quote}"
                         f"{score_txt})\n   Zarar kes {stop} · Kâr al {tp1}")
        return pos

    def _wait_filled(self, inst_id, ord_id, tries=10):
        for _ in range(tries):
            o = self.client.get_order(inst_id, ord_id)
            if o["state"] == "filled":
                return o
            if o["state"] == "canceled":
                return o if D(o.get("accFillSz") or 0) > 0 else None
            self.sleep(1)
        return None

    # ------------------------------------------------------------------ watching
    def sync_positions(self):
        for pos in list(self.state.positions):
            try:
                self._sync(pos)
            except OKXError as exc:
                log.warning("%s kontrol edilemedi: %s", pos["inst_id"], exc)
        self.state.save()

    def _sync(self, pos):
        inst_id, algos = pos["inst_id"], pos["algos"]
        if pos["phase"] == "trailing":
            st = self.client.get_algo(algos["trail"])["state"]
            if st in DONE:
                self._finish(pos, "iz süren stop", self._last(inst_id) * self._remaining(pos))
            elif st in DEAD:
                self.close_position(pos, "iz süren stop emri düştü")
            return

        if pos["mode"] == "single":
            sl = self.client.get_algo(algos["sl"])["state"]
            if sl in DONE:
                self._finish(pos, "zarar kes", D(pos["stop"]) * D(pos["qty"]))
            elif sl in DEAD:
                self.close_position(pos, "zarar kes emri düştü")
            elif self._last(inst_id) >= D(pos["tp1"]):
                self._start_trailing(pos, D(pos["qty"]), [algos["sl"]])
            return

        oco = self.client.get_algo(algos["oco"])
        sl = self.client.get_algo(algos["sl"])["state"]
        if oco["state"] in DONE:
            side = oco.get("actualSide") or ("tp" if self._last(inst_id) >= D(pos["entry"]) else "sl")
            if side == "tp":
                pos["realized"] = fmt(D(pos["realized"]) + D(pos["tp1"]) * D(pos["qty_tp1"]))
                self.notify.send(f"💰 KÂR AL {inst_id}: {pos['qty_tp1']} adet @ ~{pos['tp1']} satıldı. "
                                 f"Kalan için iz süren stop kuruluyor.")
                if sl in DONE:  # stop also fired in the meantime
                    self._finish(pos, "zarar kes (kâr al sonrası)", D(pos["stop"]) * D(pos["qty_rest"]))
                else:
                    self._start_trailing(pos, D(pos["qty_rest"]), [algos["sl"]])
                return
            if sl in DONE:
                self._finish(pos, "zarar kes", D(pos["stop"]) * D(pos["qty"]))
            return  # oco stop fired, rest stop will fire too; check next cycle
        if oco["state"] in DEAD or sl in DEAD:
            self.close_position(pos, "koruma emri düştü")

    def _start_trailing(self, pos, qty, cancel_ids):
        try:
            self.client.cancel_algos([(pos["inst_id"], a) for a in cancel_ids])
        except OKXError as exc:
            log.warning("İptal hatası %s: %s", pos["inst_id"], exc)
        for a in cancel_ids:  # make sure the stop did not fire just before the cancel
            if self.client.get_algo(a)["state"] in DONE:
                self._finish(pos, "zarar kes", D(pos["stop"]) * qty)
                return
        try:
            pos["algos"]["trail"] = self.client.place_algo({
                "instId": pos["inst_id"], "ordType": "move_order_stop", "sz": fmt(qty),
                "callbackRatio": fmt(D(self.cfg["exits"]["trailing"])), "algoClOrdId": _cid("t")})
        except OKXError as exc:
            self.notify.send(f"🚨 {pos['inst_id']} iz süren stop konamadı ({exc}). Kalan satılıyor.",
                             logging.ERROR)
            pos["phase"] = "trailing"
            self.close_position(pos, "iz süren stop hatası")
            return
        pos["phase"] = "trailing"
        self.state.save()

    def enforce_time_stop(self):
        limit = self.cfg["exits"]["max_hold_days"] * DAY
        for pos in list(self.state.positions):
            if self.now() - pos["opened_at"] >= limit:
                self.close_position(pos, f"{self.cfg['exits']['max_hold_days']} gün doldu")

    # ------------------------------------------------------------------ closing
    def close_position(self, pos, reason):
        """Cancel protective orders and market-sell what is left."""
        live = [a for a in pos["algos"].values() if a]
        try:
            self.client.cancel_algos([(pos["inst_id"], a) for a in live])
        except OKXError as exc:
            log.warning("İptal hatası %s: %s", pos["inst_id"], exc)
        self.sleep(1)
        inst = self.instruments()[pos["inst_id"]]
        avail = self.client.balances().get(pos["base"], Decimal(0))
        qty = floor_step(min(avail, self._remaining(pos)), D(inst["lotSz"]))
        proceeds = Decimal(0)
        if qty >= D(inst["minSz"]):
            ord_id = self.client.market_sell(pos["inst_id"], fmt(qty), _cid("x"))
            order = self._wait_filled(pos["inst_id"], ord_id) or {}
            px = D(order.get("avgPx") or 0) or self._last(pos["inst_id"])
            proceeds = px * qty
        self._finish(pos, reason, proceeds)

    def _finish(self, pos, reason, proceeds):
        total = D(pos["realized"]) + D(proceeds)
        cost = D(pos["cost"])
        pnl = total - cost
        pct = (pnl / cost * 100) if cost else Decimal(0)
        if pos in self.state.positions:
            self.state.positions.remove(pos)
        self.state.data["cooldown"][pos["base"]] = self.now()
        self.state.data["history"].append({"inst_id": pos["inst_id"], "opened_at": pos["opened_at"],
                                           "closed_at": self.now(), "reason": reason,
                                           "pnl_quote": fmt(round(pnl, 2)), "pnl_pct": fmt(round(pct, 2))})
        self.state.save()
        icon = "✅" if pnl >= 0 else "🔻"
        self.notify.send(f"{icon} KAPANDI {pos['inst_id']} ({reason}): yaklaşık {fmt(round(pnl, 2))} "
                         f"{self.quote} ({fmt(round(pct, 2))}%)")

    def panic(self):
        self.state.data["halted"] = True
        self.state.save()
        for pos in list(self.state.positions):
            self.close_position(pos, "acil durdurma")
        self.notify.send("⛔ ACİL DURDURMA: tüm pozisyonlar satıldı, bot alım yapmayacak.", logging.WARNING)
