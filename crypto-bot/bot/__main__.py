"""Komut satırı:  python -m bot scan | run | status | panic | resume"""
import argparse
import logging
import os
import sys
import time
from datetime import datetime

from .config import load_config, load_env
from .notify import Notifier
from .okx import OKXClient, OKXError
from .state import State
from .trader import Trader


def build(cfg):
    ex = cfg["exchange"]
    client = OKXClient(ex["base_url"], os.getenv("OKX_API_KEY"), os.getenv("OKX_API_SECRET"),
                       os.getenv("OKX_PASSPHRASE"), demo=ex.get("demo", True))
    notifier = Notifier(os.getenv("TELEGRAM_BOT_TOKEN"), os.getenv("TELEGRAM_CHAT_ID"))
    return Trader(client, cfg, State(cfg["state_file"]), notifier)


def cmd_scan(trader, args):
    ok, ranked, rejected = trader.scan()
    print(f"Piyasa filtresi: {'AÇIK - alım yapılabilir' if ok else 'KAPALI - BTC ortalamanın altında, alım yok'}")
    print(f"\n{'#':>2}  {'Coin':<14}{'Puan':>6}{'7g BTC farkı':>14}{'30g BTC farkı':>15}{'Hacim artışı':>14}{'24s':>8}")
    for i, m in enumerate(ranked[: args.top], 1):
        print(f"{i:>2}  {m.inst_id:<14}{m.score:>6.2f}{m.rel7 * 100:>13.1f}%{m.rel30 * 100:>14.1f}%"
              f"{m.vol_surge:>13.2f}x{m.chg24h * 100:>7.1f}%")
    if args.verbose:
        print("\nElenenler:")
        for inst, why in rejected.items():
            print(f"   {inst:<14}{why}")
    print(f"\n{len(ranked)} coin filtreleri geçti, {len(rejected)} coin elendi.")


def cmd_status(trader, args):
    bal = trader.client.balances()
    q = trader.quote
    print(f"Boş {q}: {bal.get(q, 0)}")
    print(f"Durum: {'DURDURULDU (alım yok)' if trader.state.data['halted'] else 'çalışıyor'}")
    for p in trader.state.positions:
        last = trader._last(p["inst_id"])
        chg = (float(last) / float(p["entry"]) - 1) * 100
        opened = datetime.fromtimestamp(p["opened_at"]).strftime("%d.%m %H:%M")
        print(f"  {p['inst_id']:<14} giriş {p['entry']:<12} şimdi {last:<12} {chg:+.1f}%  "
              f"aşama: {'iz süren stop' if p['phase'] == 'trailing' else 'açık'}  ({opened})")
    hist = trader.state.data["history"][-10:]
    if hist:
        print("\nSon kapanan işlemler:")
        for h in hist:
            print(f"  {h['inst_id']:<14} {h['pnl_pct']:>7}%  {h['pnl_quote']:>10} {q}  ({h['reason']})")


def cmd_run(trader, args):
    cfg = trader.cfg
    mode = "DEMO (sahte para)" if cfg["exchange"].get("demo", True) else "GERÇEK PARA"
    trader.notify.send(f"▶️ Bot başladı - {mode}, {cfg['slots']} slot.")
    while True:
        try:
            trader.cycle()
        except OKXError as exc:
            trader.notify.send(f"⚠️ Döngü hatası: {exc}", logging.WARNING)
        except Exception as exc:  # keep running; protective orders live on the exchange
            logging.getLogger("bot").exception("Beklenmeyen hata")
            trader.notify.send(f"⚠️ Beklenmeyen hata: {exc}", logging.ERROR)
        time.sleep(cfg["loop"]["interval_minutes"] * 60)


def cmd_panic(trader, args):
    if not args.yes:
        answer = input("Tüm pozisyonlar piyasa fiyatından satılacak ve bot durdurulacak. Onay için EVET yaz: ")
        if answer.strip() != "EVET":
            print("İptal edildi.")
            return
    trader.panic()


def cmd_resume(trader, args):
    trader.state.data["halted"] = False
    trader.state.save()
    print("Bot yeniden alım yapabilir.")


def main(argv=None):
    p = argparse.ArgumentParser(prog="python -m bot", description="OKX coin seçici ve emir botu")
    p.add_argument("--config", default="config.yaml")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("scan", help="Coinleri tara ve puanla (alım yapmaz, API anahtarı gerekmez)")
    s.add_argument("--top", type=int, default=10)
    s.add_argument("-v", "--verbose", action="store_true", help="Elenen coinleri ve nedenlerini göster")
    sub.add_parser("run", help="Botu sürekli çalıştır")
    sub.add_parser("status", help="Bakiye, açık pozisyonlar, son işlemler")
    pp = sub.add_parser("panic", help="Her şeyi sat ve alımı durdur")
    pp.add_argument("--yes", action="store_true")
    sub.add_parser("resume", help="Acil durdurmadan sonra alımı tekrar aç")
    args = p.parse_args(argv)

    load_env()
    cfg = load_config(args.config)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s",
                        handlers=[logging.StreamHandler(sys.stdout),
                                  logging.FileHandler(cfg["log_file"], encoding="utf-8")])
    trader = build(cfg)
    try:
        {"scan": cmd_scan, "run": cmd_run, "status": cmd_status,
         "panic": cmd_panic, "resume": cmd_resume}[args.cmd](trader, args)
    except OKXError as exc:
        print(f"OKX'e bağlanılamadı veya istek reddedildi: {exc}")
        print("İnternet bağlantını, config.yaml'daki base_url'i ve .env'deki API anahtarlarını kontrol et.")
        sys.exit(1)
    except KeyboardInterrupt:
        print("Durduruldu.")


if __name__ == "__main__":
    main()
