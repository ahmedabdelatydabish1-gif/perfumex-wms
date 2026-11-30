"""Generates docs/API.md from the controllers (tasks20 T206): every route, verb and permission, read from the attributes.
Usage: python docs/tools/gen_api_doc.py (from the repo root). Regenerate after changing an endpoint."""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[2]
CONTROLLERS = ROOT / "Backend" / "src" / "PerfumexWms.Api" / "Controllers"
CONSTS = {}
for f in (ROOT / "Backend" / "src" / "PerfumexWms.Application" / "Ai").glob("AiPermissions.cs"):
    for name, value in re.findall(r'const string (\w+) = "([^"]+)"', f.read_text(encoding="utf-8")):
        CONSTS[f"AiPermissions.{name}"] = value

rows = []
for f in sorted(CONTROLLERS.glob("*.cs")):
    text = f.read_text(encoding="utf-8")
    for cls in re.finditer(r"((?:\[[^\]]*\]\s*)+)public (?:sealed )?class (\w+)", text):
        attrs, name = cls.group(1), cls.group(2)
        route = re.search(r'Route\("([^"]+)"\)', attrs)
        base = route.group(1).replace("v{version:apiVersion}", "v1") if route else ""
        class_perm = re.search(r'HasPermission\(([^)]+)\)', attrs)
        body_start = cls.end()
        next_cls = re.search(r"public (?:sealed )?class \w+", text[body_start:])
        body = text[body_start: body_start + next_cls.start()] if next_cls else text[body_start:]
        for m in re.finditer(r"((?:\[[^\]]*\]\s*)+)public [^(]+?(\w+)\(", body):
            a = m.group(1)
            verb = re.search(r"Http(Get|Post|Put|Delete|Patch)(?:\(\"([^\"]*)\"\))?", a)
            if not verb:
                continue
            perm = re.search(r"HasPermission\(([^)]+)\)", a) or class_perm
            p = perm.group(1).strip('"') if perm else "(login only or public)"
            p = CONSTS.get(p, p)
            path = "/" + "/".join(x for x in [base.strip("/"), (verb.group(2) or "").strip("/")] if x)
            rows.append((path, verb.group(1).upper(), p, name.replace("Controller", "")))

rows.sort()
out = ["# API endpoints", "",
       "Generated from the controllers by `docs/tools/gen_api_doc.py` (tasks20 T206). Route, verb and the permission the endpoint requires.",
       "Swagger (`/swagger` in Development) has the request and response shapes. Do not edit by hand.", "",
       "| Path | Verb | Permission | Controller |", "|---|---|---|---|"]
out += [f"| `{p}` | {v} | `{perm}` | {c} |" for p, v, perm, c in rows]
(ROOT / "docs" / "API.md").write_text("\n".join(out) + "\n", encoding="utf-8")
print(f"{len(rows)} endpoints")
