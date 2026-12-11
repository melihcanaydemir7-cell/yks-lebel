"""Bot state kept in a JSON file, written atomically."""
import json
import os


DEFAULT = {"halted": False, "positions": [], "cooldown": {}, "history": [], "last_scan": 0}


class State:
    def __init__(self, path):
        self.path = path
        self.data = json.loads(json.dumps(DEFAULT))
        if path and os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                self.data.update(json.load(f))

    def save(self):
        if not self.path:
            return
        tmp = self.path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(self.data, f, ensure_ascii=False, indent=2)
        os.replace(tmp, self.path)

    @property
    def positions(self):
        return self.data["positions"]
