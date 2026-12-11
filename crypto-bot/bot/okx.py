"""Thin client for the OKX v5 REST API (spot only)."""
import base64
import hashlib
import hmac
import json
import time
from datetime import datetime, timezone
from decimal import Decimal
from urllib.parse import urlencode

import requests

RETRYABLE_CODES = {"50011", "50013", "50026", "50001", "50004"}  # rate limit / busy / timeout


class OKXError(Exception):
    def __init__(self, code, msg, data=None):
        super().__init__(f"OKX hata {code}: {msg}")
        self.code = code
        self.msg = msg
        self.data = data


def sign(secret: str, timestamp: str, method: str, request_path: str, body: str) -> str:
    message = f"{timestamp}{method.upper()}{request_path}{body}"
    digest = hmac.new(secret.encode(), message.encode(), hashlib.sha256).digest()
    return base64.b64encode(digest).decode()


def _timestamp() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


class OKXClient:
    def __init__(self, base_url, api_key=None, secret=None, passphrase=None, demo=False,
                 session=None, timeout=15, max_retries=4, sleep=time.sleep):
        self.base_url = base_url.rstrip("/")
        self.api_key, self.secret, self.passphrase = api_key, secret, passphrase
        self.demo = demo
        self.session = session or requests.Session()
        self.timeout = timeout
        self.max_retries = max_retries
        self.sleep = sleep

    # ---------- transport ----------
    def _request(self, method, path, params=None, body=None, private=False):
        request_path = path
        if params:
            request_path += "?" + urlencode(params)
        body_str = json.dumps(body, separators=(",", ":")) if body is not None else ""
        last_error = None
        for attempt in range(self.max_retries):
            headers = {"Content-Type": "application/json"}
            if self.demo:
                headers["x-simulated-trading"] = "1"
            if private:
                if not (self.api_key and self.secret and self.passphrase):
                    raise OKXError("auth", "API anahtarı eksik (.env dosyasını doldur)")
                ts = _timestamp()
                headers.update({
                    "OK-ACCESS-KEY": self.api_key,
                    "OK-ACCESS-SIGN": sign(self.secret, ts, method, request_path, body_str),
                    "OK-ACCESS-TIMESTAMP": ts,
                    "OK-ACCESS-PASSPHRASE": self.passphrase,
                })
            try:
                resp = self.session.request(method, self.base_url + request_path, headers=headers,
                                            data=body_str or None, timeout=self.timeout)
                payload = resp.json()
            except (requests.RequestException, ValueError) as exc:
                last_error = OKXError("network", str(exc))
                self.sleep(2 ** attempt)
                continue
            code = str(payload.get("code"))
            if code == "0":
                return payload.get("data", [])
            if code in RETRYABLE_CODES:
                last_error = OKXError(code, payload.get("msg"), payload.get("data"))
                self.sleep(2 ** attempt)
                continue
            # Order endpoints put the real reason in data[0].sMsg
            data = payload.get("data") or []
            if data and isinstance(data[0], dict) and data[0].get("sCode") not in (None, "0"):
                raise OKXError(data[0].get("sCode"), data[0].get("sMsg"), data)
            raise OKXError(code, payload.get("msg"), data)
        raise last_error

    # ---------- public market data ----------
    def instruments(self):
        return self._request("GET", "/api/v5/public/instruments", {"instType": "SPOT"})

    def tickers(self):
        return self._request("GET", "/api/v5/market/tickers", {"instType": "SPOT"})

    def ticker(self, inst_id):
        return self._request("GET", "/api/v5/market/ticker", {"instId": inst_id})[0]

    def daily_candles(self, inst_id, limit=60):
        """Returns oldest-first list of dicts. Only confirmed (closed) daily candles."""
        rows = self._request("GET", "/api/v5/market/candles",
                             {"instId": inst_id, "bar": "1Dutc", "limit": str(limit)})
        out = []
        for r in reversed(rows):  # OKX returns newest first
            if len(r) > 8 and r[8] == "0":
                continue  # current, unfinished day
            out.append({"ts": int(r[0]), "close": float(r[4]),
                        "quote_volume": float(r[7] if len(r) > 7 else r[6])})
        return out

    # ---------- account ----------
    def balances(self):
        """Available balance per currency, as Decimal."""
        data = self._request("GET", "/api/v5/account/balance", private=True)
        out = {}
        for acct in data:
            for d in acct.get("details", []):
                out[d["ccy"]] = Decimal(d.get("availBal") or "0")
        return out

    # ---------- orders ----------
    def market_buy_quote(self, inst_id, quote_amount: str, cl_ord_id: str):
        body = {"instId": inst_id, "tdMode": "cash", "side": "buy", "ordType": "market",
                "sz": quote_amount, "tgtCcy": "quote_ccy", "clOrdId": cl_ord_id}
        return self._request("POST", "/api/v5/trade/order", body=body, private=True)[0]["ordId"]

    def market_sell(self, inst_id, size: str, cl_ord_id: str):
        body = {"instId": inst_id, "tdMode": "cash", "side": "sell", "ordType": "market",
                "sz": size, "tgtCcy": "base_ccy", "clOrdId": cl_ord_id}
        return self._request("POST", "/api/v5/trade/order", body=body, private=True)[0]["ordId"]

    def get_order(self, inst_id, ord_id):
        return self._request("GET", "/api/v5/trade/order",
                             {"instId": inst_id, "ordId": ord_id}, private=True)[0]

    def place_algo(self, params: dict):
        body = {"tdMode": "cash", "side": "sell", **params}
        return self._request("POST", "/api/v5/trade/order-algo", body=body, private=True)[0]["algoId"]

    def get_algo(self, algo_id):
        return self._request("GET", "/api/v5/trade/order-algo", {"algoId": algo_id}, private=True)[0]

    def cancel_algos(self, items):
        """items: list of (inst_id, algo_id)."""
        if not items:
            return []
        body = [{"instId": i, "algoId": a} for i, a in items]
        return self._request("POST", "/api/v5/trade/cancel-algos", body=body, private=True)
