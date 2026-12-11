"""Log to console/file and optionally send Telegram messages."""
import logging

import requests

log = logging.getLogger("bot")


class Notifier:
    def __init__(self, telegram_token=None, chat_id=None):
        self.token, self.chat_id = telegram_token, chat_id

    def send(self, text, level=logging.INFO):
        log.log(level, text)
        if self.token and self.chat_id:
            try:
                requests.post(f"https://api.telegram.org/bot{self.token}/sendMessage",
                              data={"chat_id": self.chat_id, "text": text}, timeout=10)
            except requests.RequestException as exc:
                log.warning("Telegram mesajı gönderilemedi: %s", exc)


class MemoryNotifier:
    """Used in tests."""
    def __init__(self):
        self.messages = []

    def send(self, text, level=logging.INFO):
        self.messages.append(text)
