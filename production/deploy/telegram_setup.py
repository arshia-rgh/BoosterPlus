"""Check a new Telegram bot and store its token and the owner's chat id privately.

Run on the server by the owner (docs/telegram-bot.md). The token is typed
without being shown and is never printed, logged or passed as an argument.
This file is copied to the server on its own, so it imports nothing of ours.
"""
import getpass
import http.client
import json
import os
from pathlib import Path
import re
import secrets
import sys
import urllib.request
import warnings

API = "https://api.telegram.org"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    """A relay's redirect could send the address, with the token, in clear text."""

    def redirect_request(self, *_):
        return None


def ask(token, method, api=API):
    # Telegram puts the token in the address, so no original error may escape.
    try:
        with urllib.request.build_opener(NoRedirect).open(api + "/bot" + token + "/" + method, timeout=20) as response:
            answer = json.loads(response.read(1 << 20))
    except (OSError, ValueError, http.client.HTTPException):
        answer = {}
    if answer.get("ok") is not True:
        raise ValueError("Telegram refused the token or did not answer. Check the token and try again.")
    return answer["result"]


def private_chat(updates, code):
    """The private chat that sent the one-time code; anybody else is ignored."""
    for update in updates:
        message = update.get("message", {})
        if message.get("chat", {}).get("type") == "private" and message.get("text", "").strip() == code:
            return message["chat"]["id"]
    raise ValueError("The code did not arrive. Nothing was saved. Run this again and send the new code.")


def main(arguments):
    api = arguments[1].rstrip("/") if len(arguments) == 2 else API
    if len(arguments) not in (1, 2) or not Path(arguments[0]).is_absolute() or not re.fullmatch(r"https://[A-Za-z0-9.-]+(:[0-9]+)?(/[A-Za-z0-9._/-]*)?", api):
        raise SystemExit("Usage: telegram_setup.py /absolute/path/of/the/new/file [https://relay]")
    try:
        # Without a terminal the token would be shown while it is typed.
        warnings.simplefilter("error", getpass.GetPassWarning)
        token = getpass.getpass("Bot token (not shown): ").strip()
        if not re.fullmatch(r"[0-9]{6,16}:[A-Za-z0-9_-]{30,64}", token):
            raise ValueError("That is not a bot token.")
        name = ask(token, "getMe", api)["username"]
        code = secrets.token_hex(4)
        input(f"In Telegram, send this code to @{name}, then press Enter here: {code} ")
        # A webhook would hide the messages, and only a thief of the token can have set one.
        ask(token, "deleteWebhook", api)
        chat = private_chat(ask(token, "getUpdates?offset=-100", api), code)
        # Only this account can read the file, and an existing one is never touched.
        descriptor = os.open(arguments[0], os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(descriptor, "w") as stream:
            stream.write(f"TELEGRAM_BOT_TOKEN={token}\nTELEGRAM_CHAT_ID={chat}\n" + (f"TELEGRAM_API_URL={api}\n" if api != API else ""))
    except getpass.GetPassWarning:
        raise SystemExit("No terminal, so the token would be visible. Use ssh -t.") from None
    except FileExistsError:
        raise SystemExit("The file exists already. Nothing was changed.") from None
    except ValueError as error:
        raise SystemExit(str(error)) from None
    print(f"Saved for @{name}. The bot answers only the chat that sent the code.")


if __name__ == "__main__":
    main(sys.argv[1:])
