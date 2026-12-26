import contextlib
import getpass
import http.client
import http.server
import io
from pathlib import Path
import stat
import tempfile
import threading
import unittest
from unittest import mock
import urllib.error
import warnings

import telegram_setup

TOKEN = "100000001:" + "Synthetic-" * 4


CODE = "c0de1234"


def wrote(chat, kind="private", text=CODE, person=700000001, person_name="Owner", **more):
    return {"update_id": 1, "message": {"chat": {"id": chat, "type": kind, "title": "Alerts"}, "from": {"id": person, "first_name": person_name}, "text": text, **more}}


class TelegramSetupTest(unittest.TestCase):
    def run_setup(self, updates, token=TOKEN, path=None, relay=(), confirm="yes"):
        answers = {"getMe": {"username": "playora_test_bot"}, "deleteWebhook": True, "getUpdates?offset=-100": updates}
        output = io.StringIO()
        with mock.patch("getpass.getpass", return_value=token), mock.patch("builtins.input", side_effect=["", confirm]) as self.asked, \
                mock.patch("secrets.token_hex", return_value=CODE), \
                mock.patch.object(telegram_setup, "ask", side_effect=lambda _, method, api: answers[method]), \
                contextlib.redirect_stdout(output):
            try:
                telegram_setup.main([str(path), *relay])
                return output.getvalue()
            except SystemExit as stopped:
                return "refused: " + str(stopped)

    def test_stores_both_values_privately_and_shows_neither(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory).resolve() / "telegram.env"
            shown = self.run_setup([*[wrote(5, text="/start")] * 99, wrote(-5, "group", "/start@playora_test_bot other"), {"update_id": 2, "edited_message": {}}, wrote(700000001)], path=path)
            self.assertEqual(path.read_text(), f"TELEGRAM_BOT_TOKEN={TOKEN}\nTELEGRAM_CHAT_ID=700000001\n")
            self.assertEqual(stat.S_IMODE(path.stat().st_mode), 0o600)
            self.assertNotIn(TOKEN, shown)
            self.assertNotIn("700000001", shown)
            self.assertIn("exists already", self.run_setup([wrote(8)], path=path))

    def test_refuses_nobody_a_stranger_and_a_wrong_token(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory).resolve() / "telegram.env"
            for updates, token in (([], TOKEN), ([wrote(5, text="/start")], TOKEN), ([wrote(-5, "group", "/start@playora_test_bot")], TOKEN), ([{"update_id": 1, "channel_post": wrote(-5, "channel")["message"]}], TOKEN), ([wrote(1)], "wrong")):
                self.assertTrue(self.run_setup(updates, token, path).startswith("refused: "))
                self.assertFalse(path.exists())

    def test_a_group_is_stored_with_the_person_who_sent_the_code(self):
        command = "/start@playora_test_bot " + CODE
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory).resolve() / "telegram.env"
            hidden = self.run_setup([wrote(-5, "supergroup", command, 1087968824, sender_chat={"id": -5})], path=path)
            self.assertIn("anonymous administrator", hidden)
            self.assertFalse(path.exists())
            # Everybody in the group can read and repeat the code; only the first counts.
            shown = self.run_setup([wrote(-5, "group", command), wrote(-5, "group", command, 8), wrote(8, person=8)], path=path)
            self.assertEqual(path.read_text(), f"TELEGRAM_BOT_TOKEN={TOKEN}\nTELEGRAM_CHAT_ID=-5\nTELEGRAM_OWNER_ID=700000001\n")
            self.assertIn(command, shown)
            path.unlink()
            # Whoever sent it is named before anything is saved, without what a name could do to a terminal.
            thief = wrote(-5, "group", command, 8, person_name="Mallory\x1b[2K")
            for answer in ("", "no"):
                self.assertIn("Nothing was saved", self.run_setup([thief], path=path, confirm=answer))
                self.assertFalse(path.exists())
            question = self.asked.call_args.args[0]
            self.assertIn("without a user name who is called 'Mallory\\x1b[2K' in the group 'Alerts'", question)
            self.assertNotIn("700000001", shown)

    def test_a_relay_must_be_https_without_credentials(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory).resolve() / "telegram.env"
            for relay in ("http://relay.example", "https://user:secret@relay.example", "https://relay.example?x=1"):
                self.assertTrue(self.run_setup([wrote(1)], path=path, relay=(relay,)).startswith("refused: "))
                self.assertFalse(path.exists())
            self.run_setup([wrote(1)], path=path, relay=("https://relay.example/",))
            self.assertTrue(path.read_text().endswith("\nTELEGRAM_API_URL=https://relay.example\n"))

    def test_errors_never_carry_the_address(self):
        for failure in (urllib.error.HTTPError(f"https://api.telegram.org/bot{TOKEN}/getMe", 401, TOKEN, None, None),
                        http.client.BadStatusLine(TOKEN)):
            with mock.patch("urllib.request.OpenerDirector.open", side_effect=failure):
                with self.assertRaises(ValueError) as caught:
                    telegram_setup.ask(TOKEN, "getMe")
            self.assertNotIn(TOKEN, str(caught.exception))

    def test_a_redirect_is_refused_before_the_token_travels_on(self):
        asked = []

        class Relay(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                asked.append(self.path)
                self.send_response(302)
                self.send_header("Location", "/elsewhere" + self.path)
                self.end_headers()

            def log_message(self, *_):
                pass

        with http.server.HTTPServer(("127.0.0.1", 0), Relay) as relay:
            threading.Thread(target=relay.serve_forever, daemon=True).start()
            with self.assertRaises(ValueError):
                telegram_setup.ask(TOKEN, "getMe", f"http://127.0.0.1:{relay.server_port}")
            relay.shutdown()
        self.assertEqual(asked, [f"/bot{TOKEN}/getMe"])

    def test_never_reads_the_token_where_it_would_be_shown(self):
        with mock.patch("getpass.getpass", side_effect=lambda _: warnings.warn("echo", getpass.GetPassWarning)):
            with warnings.catch_warnings(), self.assertRaises(SystemExit) as stopped:
                telegram_setup.main(["/nowhere/telegram.env"])
        self.assertIn("ssh -t", str(stopped.exception))


if __name__ == "__main__":
    unittest.main()
