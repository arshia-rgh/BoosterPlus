"""Check a new Telegram bot and store its token and the chat for the alerts privately.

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


def sender(updates, code):
    """The chat in which the one-time code was sent first, for a group who sent it, and both in words. Anybody else is ignored."""
    for update in updates:
        message = update.get("message", {})
        if message.get("text", "").split()[-1:] != [code]:
            continue
        chat, person = message["chat"], message.get("from", {})
        # repr: a name can hold characters that change what a terminal shows.
        who = f"the user name @{person['username']}" if "username" in person else f"somebody without a user name who is called {person.get('first_name', '')!r}"
        if chat["type"] == "private":
            return chat["id"], None, f"{who} in a private chat"
        # Telegram then names a made-up sender.
        if "sender_chat" in message:
            raise ValueError("You are an anonymous administrator of the group, so your own number is hidden. Nothing was saved. Turn that off for yourself and run this again.")
        return chat["id"], person["id"], f"{who} in the group {chat.get('title', '')!r}"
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
        # In a group a bot receives only what is addressed to it, so the code needs a command.
        print(f"For alerts in a private chat, send this to @{name}:\n  {code}")
        print(f"For alerts in a group, add @{name} to it and send this in the group yourself:\n  /start@{name} {code}")
        input("Then press Enter here. ")
        # A webhook would hide the messages, and only a thief of the token can have set one.
        ask(token, "deleteWebhook", api)
        chat, owner, words = sender(ask(token, "getUpdates?offset=-100", api), code)
        # In a group others can read the code and send it first.
        if input(f"The code came from {words}. Is that you, and the right chat? Type yes: ").strip().lower() != "yes":
            raise ValueError("Nothing was saved. Run this again and send the new code.")
        # Only this account can read the file, and an existing one is never touched.
        descriptor = os.open(arguments[0], os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(descriptor, "w") as stream:
            stream.write(f"TELEGRAM_BOT_TOKEN={token}\nTELEGRAM_CHAT_ID={chat}\n" + (f"TELEGRAM_OWNER_ID={owner}\n" if owner else "") + (f"TELEGRAM_API_URL={api}\n" if api != API else ""))
    except getpass.GetPassWarning:
        raise SystemExit("No terminal, so the token would be visible. Use ssh -t.") from None
    except FileExistsError:
        raise SystemExit("The file exists already. Nothing was changed.") from None
    except ValueError as error:
        raise SystemExit(str(error)) from None
    print(f"Saved for @{name}. " + ("Alerts go to the group, and the bot answers only you there." if owner else "The bot answers only the chat that sent the code."))


if __name__ == "__main__":
    main(sys.argv[1:])
