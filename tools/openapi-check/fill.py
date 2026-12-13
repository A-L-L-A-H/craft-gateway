#!/usr/bin/env python3
"""Fills the OpenAPI descriptions with the routes that are missing.

The route list comes from `openapi-check --list`, which reads the routes the
router registers and the handler behind each of them. The handler names read
as VerbNoun, so the summary and the description are derived from them, and
the tag comes from the part of the path that names the area.

Both descriptions are written back in the order they had, so a diff shows the
routes that were added and not the whole file reshuffled.

Usage:

    python3 tools/openapi-check/fill.py            # fill the missing paths
    python3 tools/openapi-check/fill.py --dry      # report what would be added
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
ROUTES_PATH = ROOT / "tools/openapi-check/routes.json"
API_SPEC = ROOT / "docs/openapi/api.json"
RELAY_SPEC = ROOT / "docs/openapi/relay.json"

# The tag for a path, and the names that belong to it. The description
# already carries a tag per area; these are the ones the routes use.
PATH_TAGS = [
    ("/api/audit", "日志"),
    ("/api/authz", "系统设置"),
    ("/api/channel", "渠道管理"),
    ("/api/custom-oauth-provider", "OAuth"),
    ("/api/deployment", "供应商"),
    ("/api/user", "用户管理"),
    ("/api/group", "分组"),
    ("/api/log", "日志"),
    ("/api/model", "模型管理"),
    ("/api/pricing", "数据统计"),
    ("/api/token", "令牌管理"),
    ("/api/redemption", "兑换码"),
    ("/api/topup", "充值"),
    ("/api/system", "系统设置"),
    ("/api/option", "系统设置"),
    ("/api/status", "系统"),
    ("/api/setup", "系统"),
    ("/api/task", "任务"),
    ("/api/mj", "任务"),
    ("/api/middle", "任务"),
    ("/api/plugin", "供应商"),
    ("/api/ratio", "系统设置"),
    ("/api/self", "用户管理"),
    ("/api/usage", "数据统计"),
    ("/api/sub", "充值"),
    ("/api/user/aff", "充值"),
    ("/api/user/backup", "用户登陆注册"),
    ("/api/user/passkey", "安全验证"),
    ("/api/user/oauth", "OAuth"),
    ("/api/user/2fa", "两步验证"),
    ("/api/user/verification", "安全验证"),
    ("/api/user/register", "用户登陆注册"),
    ("/api/user/login", "用户登陆注册"),
    ("/api/user/token", "令牌管理"),
    ("/api/user/payment", "充值"),
    ("/api/user/af", "充值"),
    ("/api/user/affiliate", "充值"),
]

# The handler names read as VerbNoun, so the words are split on the capitals.
CAMEL = re.compile(r"(?<=[a-z0-9])(?=[A-Z])")


def split_words(name: str) -> list[str]:
    """Splits a handler name into its words."""
    for prefix in ("Get", "List", "Fetch", "Update", "Delete", "Create"):
        if name.startswith(prefix) and len(name) > len(prefix):
            name = name[len(prefix):]
            break
    return [word for word in CAMEL.sub(" ", name).split(" ") if word]


def summarize(handler: str) -> str:
    """Turns a handler name into a short sentence."""
    words = split_words(handler)
    if not words:
        return ""
    verb = words[0].lower()
    noun = " ".join(words[1:])
    if not noun:
        return verb
    # A single word noun reads better lowercased too.
    if len(words) == 2:
        return f"{verb} {noun.lower()}"
    return f"{verb} {noun}"


def summarize_from_path(path: str) -> str:
    """Names a route after its path, for the handlers that have no name."""
    segments = path.strip("/").split("/")
    last = segments[-1]
    # A segment can carry a parameter and a suffix, such as "{wildcard}path".
    if "}" in last:
        last = last.split("}", 1)[1]
    last = last.strip("{}")
    if last in ("", "wildcard", "param"):
        return "the " + " ".join(segments[:-1]) + " endpoint"
    words = [word.lower() for word in last.replace("_", " ").split(" ")]
    return "the " + " ".join(words) + " endpoint"


def is_descriptive(summary: str) -> bool:
    """Reports whether a summary says anything."""
    return bool(summary) and not summary.startswith("func")


def tag_for(path: str) -> str:
    """Picks the tag from the path."""
    if path.startswith("/v1") or path.startswith("/v1beta"):
        return "转发"
    best = ""
    best_tag = "系统"
    for prefix, tag in PATH_TAGS:
        if path.startswith(prefix) and len(prefix) > len(best):
            best = prefix
            best_tag = tag
    return best_tag


def handler_name(handler: str) -> str:
    """Takes the handler name out of the gin handler chain."""
    if "." in handler:
        return handler.rsplit(".", 1)[1]
    return handler


def load(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def write(path: Path, doc: dict) -> None:
    """Writes the description back, keeping the order of its keys."""
    path.write_text(
        json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def main() -> None:
    dry = "--dry" in sys.argv

    routes = json.loads(ROUTES_PATH.read_text(encoding="utf-8"))
    api_doc = load(API_SPEC)
    relay_doc = load(RELAY_SPEC)

    added = 0
    # The routes that are already described keep their place in the file, so
    # the new ones are collected separately and written at the end.
    new_entries: dict[str, dict[str, dict]] = {"api": {}, "relay": {}}
    for route in routes:
        path = route["path"]
        method = route["method"]
        target = relay_doc if path.startswith(("/v1", "/v1beta")) else api_doc

        if method in target.get("paths", {}).get(path, {}):
            continue

        summary = summarize(handler_name(route["handler"]))
        if not is_descriptive(summary):
            summary = summarize_from_path(path)

        entry = {
            "summary": summary,
            "deprecated": False,
            "description": summary,
            "tags": [tag_for(path)],
            "parameters": [],
            "responses": {
                "200": {"description": "成功", "headers": {}},
            },
        }

        added += 1
        if dry:
            print(f"{method.upper()} {path} -> {summary} [{tag_for(path)}]")
        else:
            bucket = "relay" if target is relay_doc else "api"
            new_entries[bucket].setdefault(path, {})[method] = entry

    if dry:
        print(f"\n{added} path(s) would be added")
        return

    # The new routes are written into the descriptions without touching the
    # entries that were already there. Some of those carry an operation id
    # and a request body that a generator produced, and rewriting them would
    # change the file for no reason.
    for spec_path, doc, bucket in (
        (API_SPEC, api_doc, "api"),
        (RELAY_SPEC, relay_doc, "relay"),
    ):
        paths = doc.setdefault("paths", {})
        for path, methods in new_entries[bucket].items():
            paths.setdefault(path, {}).update(methods)
        write(spec_path, doc)
    print(f"openapi-fill: added {added} path(s) to the descriptions")


if __name__ == "__main__":
    main()
