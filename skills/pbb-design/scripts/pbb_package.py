"""Serialize and check PBB-Contract: 2 working packages. No orchestration."""
import argparse
import json
import os
from pathlib import Path
import re
import tempfile
from urllib.parse import unquote

SECTIONS = {
    "Product": "Intent|In scope|Boundaries|Sources",
    "PR": "Basis",
    "EX": "Problems|Basis",
    "PE": "Current activity|Desired activity|Problems|Expectations|Basis",
    "FN": "Personas|Problems|Expectations|Benefit|Basis",
    "PBI": "Functionality|Persona|Problem|Expectation|Outcome|Benefit|Journey step|Delivery rank|"
           "Priority status|Priority reason|Basis|Decision refs|Refinement state|Next action",
    "Traceability": "",
    "A": "Statement|Basis|Affects|Validation",
    "Q": "Suggested answer|Rationale|Resolved answer|Answered by|Status|Affects|Impact",
}
NAMES = ("Product", "Problems", "Expectations", "Personas", "Functionalities",
         "Product Backlog", "Traceability", "Assumptions", "Open Questions")
HEADINGS = [f"## {i}. {name}" for i, name in enumerate(NAMES, 1)]
TRACE = ("PBI", "Functionality", "Persona", "Problem", "Expectation", "Decisions")
PLACEHOLDER = "<!-- ORIGINAL_SCOPE -->"
ID = re.compile(r"([A-Z]+)(\d{2,})")
VCS_NAMES = {".git", ".hg", ".svn", ".bzr", "cvs", "_darcs"}
ALLOWED_ASSET_SUFFIXES = {
    ".md", ".html", ".htm", ".css", ".svg",
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".avif",
    ".woff", ".woff2", ".ttf", ".otf",
    ".js", ".mjs", ".cjs", ".json", ".txt", ".csv", ".pdf", ".mmd",
}
SENSITIVE_DATA_STEMS = re.compile(
    r"^(?:credentials|secrets?|service[-_]?account|auth|tokens?|apikeys?|api[-_]?keys?|env|dotenv)(?:[-_.].*)?$",
    re.I,
)
SECRET_CONTENT = re.compile(
    rb"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----"
    rb"|AKIA[0-9A-Z]{16}"
    rb"|gh[pousr]_[A-Za-z0-9]{36}"
    rb"|sk_live_[A-Za-z0-9]{20,}"
    rb"|xox[baprs]-[A-Za-z0-9-]{10,}"
)
TEXT_SCAN_SUFFIXES = {".md", ".html", ".htm", ".css", ".svg", ".js", ".mjs", ".cjs", ".json", ".txt", ".csv", ".mmd"}
MULTI = {"Problems": ("PR",), "Expectations": ("EX",), "Personas": ("PE",),
         "Additional problems": ("PR",), "Additional expectations": ("EX",),
         "Basis": ("S", "Q", "A"), "Decision refs": ("Q", "A"), "Supersedes": ("Q",),
         "Affects": ("PR", "EX", "PE", "FN", "PBI", "Q", "A")}
QUESTION_TEXT = {"Suggested answer", "Rationale", "Resolved answer", "Human statement"}
RAW_DICT_LITERAL = re.compile(r"^\{'[^']+'\s*:")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def unique(pairs):
    result = dict(pairs)
    require(len(result) == len(pairs), "Duplicate projection field")
    return result


def prefix(key):
    match = ID.fullmatch(key)
    require(match and int(match[2]), f"Invalid ID {key}")
    return match[1]


def line(value):
    require(isinstance(value, str) and value.strip() and len(value.splitlines()) == 1
            and value == value.strip(), f"Expected a nonempty line: {value!r}")
    return value


def scalar(key, value):
    if isinstance(value, list):
        return "[" + ", ".join(map(line, value)) + "]"
    if value is None:
        return "null"
    if type(value) is int:
        return str(value)
    if key in QUESTION_TEXT and isinstance(value, str) and (
            value != value.strip() or len(value.splitlines()) != 1 or value.startswith('json:"')):
        return "json:" + json.dumps(value, ensure_ascii=False)
    return line(value)


def ids(value):
    require(value.startswith("[") and value.endswith("]"), f"Expected ID list: {value}")
    return [v.strip() for v in value[1:-1].split(",")] if value != "[]" else []


def trace(key, fields):
    cells = [key, fields["Functionality"], fields["Persona"]]
    for name in ("Problem", "Expectation"):
        extra = ids(fields.get("Additional " + name.lower() + "s", "[]"))
        cells.append(", ".join([fields[name], *extra]))
    cells.append(", ".join(ids(fields["Decision refs"])) or "[]")
    return cells


def projection(data):
    if "change_id" not in data:
        return data
    require(data["status"] == "COMPLETED", "Unavailable initiative")
    items = []
    for record in data["records"]:
        content = record["content"]
        if content.get("retired") is True:
            continue
        item = content.get("pbb")
        if record.get("kind") == "pbi":
            require(isinstance(item, dict) and prefix(item.get("id", "")) == "PBI",
                    f"Missing PBI mapping for {record['id']}")
        if item is not None:
            items.append(item)
    meta = [v for v in items if "product" in v]
    require(len(meta) == 1 and "records" not in meta[0], "Expected one PBB product projection")
    return {**meta[0], "records": [v for v in items if "product" not in v]}


def render(doc, sdk):
    product = doc["product"]
    output = ["# " + line(doc["title"])]
    if sdk:
        output.append(PLACEHOLDER)
    buckets = {section: [] for section in SECTIONS}
    for item in doc["records"]:
        kind = prefix(item["id"])
        require(kind in buckets, f"Unexpected record {kind}")
        buckets[kind].append(item)
    rows = []
    for section, heading in zip(SECTIONS, HEADINGS):
        output.extend(["", heading])
        if section == "Product":
            output.append("PBB-Contract: 2")
            for field in ("Intent", "In scope", "Boundaries"):
                output.append(f"{field}: {scalar(field, product[field])}")
            sources = product["Sources"]
            output.append("Sources:" if sources else "Sources: []")
            for key, source in sources.items():
                require(prefix(key) == "S", "Invalid source ID")
                output.append(f"- {key} — {line(source)}")
            output.append("\n**Complexity assessment (supplemental, not a typed field):** " + line(doc["complexity"]))
            if doc.get("detail"):
                output.append(doc["detail"])
            if doc.get("companions"):
                output.extend(["", "**Reading guide**", "Follow the index for supporting evidence.", "", "**Index**"])
            for path, info in sorted(doc.get("companions", {}).items()):
                output.append(f"- [{path}]({path}) — {line(info['description'])}")
        elif section == "Traceability":
            output.extend(["| " + " | ".join(TRACE) + " |", "|---|---|---|---|---|---|", *rows])
        elif not buckets[section]:
            output.append("No open questions." if section == "Q" else "[]")
        for item in buckets[section]:
            key = item["id"]
            output.append(f"### {key} — {line(item['title'])}")
            fields = {line(k): scalar(k, v) for k, v in item["fields"].items()}
            output.extend(f"{name}: {value}" for name, value in fields.items())
            if item.get("detail"):
                output.append(item["detail"])
            if section == "PBI":
                rows.append("| " + " | ".join(trace(key, fields)) + " |")
    return "\n".join(output) + "\n"


def validate_records(records, table):
    def ref(key, kinds):
        require(key in records and prefix(key) in kinds, f"Broken or mistyped reference {key}")

    expected = []
    for key, fields in records.items():
        kind = prefix(key)
        for name, types in MULTI.items():
            if name in fields:
                for value in ids(fields[name]):
                    ref(value, types)
        if kind == "Q":
            status = {"Human validated": "human", "Provisional model assumption": "model",
                      "Deferred": "unresolved", "Unknown": "unresolved"}
            require(status.get(fields["Status"]) == fields["Answered by"], f"{key}: decision provenance")
            require((fields["Answered by"] == "unresolved") == (fields["Resolved answer"] == "Unresolved"),
                    f"{key}: inconsistent resolution")
        if kind != "PBI":
            continue
        for name, target in zip(TRACE[1:5], ("FN", "PE", "PR", "EX")):
            if target in ("PR", "EX") and fields[name] == "null":
                continue
            ref(fields[name], (target,))
        parent, persona = fields["Functionality"], fields["Persona"]
        require(persona in ids(records[parent]["Personas"]),
                f"{key}: {persona} absent from {parent} Personas")
        benefit = fields["Benefit"]
        if re.fullmatch(r"FN\d+", benefit):
            require(benefit == parent, f"{key}: Benefit {benefit} must reference {parent}")
        for name in ("Delivery rank", "Journey step"):
            require(re.fullmatch(r"null|[1-9]\d*", fields[name]), f"{key}: invalid {name}")
        require(fields["Priority status"] in ("confirmed", "proposed", "pending")
                and (fields["Priority status"] == "pending") == (fields["Delivery rank"] == "null"),
                f"{key}: rank and status disagree")
        require(fields["Refinement state"] in ("ready_for_refinement", "needs_clarification"),
                f"{key}: invalid readiness")
        decisions = set(ids(fields["Decision refs"]))
        for decision, values in records.items():
            if prefix(decision) in ("Q", "A"):
                applies = set(ids(values["Affects"]))
                require((decision in decisions) == bool(applies.intersection([key, fields["Functionality"]])),
                        f"{key}: inconsistent decision {decision}")
        expected.append(trace(key, fields))
    require(table and tuple(table[0]) == TRACE and len(table) >= 2 and len(table[1]) == len(TRACE)
            and all(re.fullmatch(r":?-{3,}:?", cell) for cell in table[1]), "Invalid traceability header")
    require(sorted(table[2:]) == sorted(expected), "Traceability does not match PBI fields")


def read_fields(body, kind):
    required = SECTIONS[kind].split("|")
    values = {}
    for raw in body.splitlines():
        label, sep, value = raw.replace("**:", ":", 1).partition(":") if raw.startswith("**") else raw.partition(":")
        label = label.removeprefix("**")
        if not sep or label not in required and label not in MULTI:
            continue
        require(label not in values, f"{kind}: duplicate {label}")
        cleaned = value.removeprefix("**").strip()
        require(not RAW_DICT_LITERAL.match(cleaned), f"{kind}: unformatted dict literal in {label}")
        values[label] = cleaned
    missing = [k for k in required if k not in values or (k != "Sources" and not values[k])]
    require(not missing, f"{kind}: missing {missing}")
    return values


def without_fences(text):
    return re.sub(r"(?ms)^\x60\x60\x60[^\n]*\n.*?^\x60\x60\x60\s*$", "", text)


def check_entry(text, sdk):
    if sdk:
        require(text.count(PLACEHOLDER) == 1 and re.match(r"^# .+\n<!-- ORIGINAL_SCOPE -->\n", text),
                "Expected SDK placeholder below H1")
    plain = without_fences(text)
    chunks = re.split(r"(?m)^(## [^\n]+)$", plain)
    require([h.rstrip() for h in chunks[1::2]] == HEADINGS, "Expected nine ordered PBB headings")
    records = {}
    for kind, chunk in zip(SECTIONS, chunks[2::2]):
        body = chunk.strip()
        if kind == "Product":
            require(re.search(r"(?m)^PBB-Contract: 2\s*$", body), "Missing PBB-Contract: 2")
            require(re.search(r"(?i)\*\*Complexity.*\b(Low|Medium|High)\b", body), "Missing complexity")
            sources = read_fields(body, kind)["Sources"]
            for source in re.findall(r"(?m)^- (S\d+) — \S.*$", body):
                require(prefix(source) == "S" and source not in records, f"Invalid source {source}")
                records[source] = {}
            require(sources == ("" if records else "[]"), "Invalid Sources")
        elif kind == "Traceability":
            table = [[re.sub(r",\s*", ", ", v.strip()) for v in row.strip("| ").split("|")]
                     for row in body.split("\n\n", 1)[0].splitlines()]
        elif body != ("No open questions." if kind == "Q" else "[]"):
            parts = re.split(r"(?m)^### (\S+) — \S.*$", body)
            require(len(parts) > 1, f"Missing {kind} records or empty marker")
            for key, block in zip(parts[1::2], parts[2::2]):
                require(prefix(key) == kind and key not in records, f"Invalid or duplicate ID {key}")
                records[key] = read_fields(block, kind)
    validate_records(records, table)
    return records


def validate_asset(path, data=None):
    parts = Path(path).parts
    for part in parts:
        require(part.lower() not in VCS_NAMES, f"VCS metadata not allowed: {path}")
        require(not part.startswith("."), f"Hidden path not allowed: {path}")
    suffix = Path(path).suffix.lower()
    require(suffix in ALLOWED_ASSET_SUFFIXES, f"Disallowed file type: {path}")
    if suffix in {".json", ".txt", ".csv"}:
        require(not SENSITIVE_DATA_STEMS.fullmatch(Path(path).stem), f"Sensitive file name not allowed: {path}")
    if data is not None and suffix in TEXT_SCAN_SUFFIXES:
        require(not SECRET_CONTENT.search(data), f"Potential credential or private key in {path}")


def safe(root, path):
    parts = path.split("/")
    require(all(part not in ("", ".", "..") and "\\" not in part and ":" not in part
                and part.lower() not in VCS_NAMES and not part.startswith(".")
                and part == part.rstrip(". ") and not Path(part).is_reserved() for part in parts),
            f"Invalid relative path: {path}")
    return root.joinpath(*parts)


def files(root):
    require(not root.is_symlink() and root.is_dir(), f"Invalid root {root}")
    for child in sorted(root.iterdir()):
        require(child.name.lower() not in VCS_NAMES, f"VCS metadata not allowed: {child}")
        require(not child.name.startswith("."), f"Hidden path not allowed: {child}")
        require(not child.is_symlink() and child.resolve().is_relative_to(root.resolve()),
                f"Unsafe file: {child}")
        if child.is_dir():
            yield from files(child)
        else:
            require(child.is_file(), f"Not a regular file: {child}")
            validate_asset(child.name, child.read_bytes())
            yield child


def anchors(file):
    data = file.read_text(encoding="utf8")
    values = set(re.findall(r"""<(?:[^>]*\s)?(?:id|name)=["']([^"']+)["']""", data))
    for heading in re.findall(r"(?m)^#{1,6} +(.+)$", data):
        values.add(re.sub(r"[^\w -]", "", heading.strip().lower()).replace(" ", "-"))
    return values


def links(root, file, text=None, *, navigation=False):
    if text is None:
        text = file.read_text(encoding="utf8")
    if file.suffix == ".md":
        text = without_fences(text)
    pattern = r"""(?:\]\(|\b(?:src|href)=["']|url\(["']?)([^"'\s)]+)"""
    if navigation:
        pattern = r"""(?:(?<!!)\[[^\]\n]+\]\(|<a\s+[^>]*?href=["'])([^"'\s)]+)"""
    for tgt in re.findall(pattern, text, re.I):
        if tgt.startswith(("//", "https:", "http:", "mailto:", "data:", "tel:")):
            continue
        path = unquote(re.split("[?#]", tgt, 1)[0])
        resolved = (file.parent / path).resolve() if path else file.resolve()
        require(resolved.is_relative_to(root.resolve()) and resolved.exists(), f"{file.name}: broken link {tgt}")
        anchor = unquote(tgt.partition("#")[2])
        if anchor and resolved.suffix.lower() == ".md":
            require(anchor in anchors(resolved), f"{file.name}: missing anchor {tgt}")
        if path:
            yield resolved


def check_variant(root, readme):
    body = without_fences(readme.read_text(encoding="utf8"))
    refs = links(root, readme, body, navigation=True)
    folder = readme.parent.resolve()
    require(any(path.parent == folder and path.suffix.lower() in (".html", ".htm")
                and path.is_file() and path.stat().st_size for path in refs),
            f"{folder.name}: missing prototype entry link")
    spec = re.search(r"(?ms)^## Structural Specification[ \t]*\n(.*?)(?=^#{1,2} |\Z)", body)
    require(spec and spec[1].strip(), f"{folder.name}: missing structural specification")


def check(root, sdk):
    entry = root / "PBB.md"
    package = list(files(root))
    require(entry in package, "Missing PBB.md")
    text = entry.read_text(encoding="utf8")
    check_entry(text, sdk)
    list(links(root, entry))
    product = text.split("## 1. Product", 1)[1].split("## 2. Problems", 1)[0]
    targets = list(links(root, entry, product))
    for file in package:
        if file == entry:
            continue
        parts = file.relative_to(root).parts
        prototype = parts[0] == "ui-prototype"
        if prototype:
            require(len(parts) >= 3 and (root / parts[0] / parts[1] / "README.md").is_file(),
                    "Missing variant README")
        if file.suffix.lower() in (".md", ".html", ".htm", ".css", ".svg"):
            refs = list(links(root, file))
            if prototype and parts[2:] == ("README.md",):
                check_variant(root, file)
            if file.suffix == ".md" and (not prototype or parts[2:] == ("README.md",)):
                require(file.stat().st_size and targets.count(file.resolve()) == 1,
                        f"Expected one Product index link to {file}")
                require(entry.resolve() in refs, f"Missing PBB backlink {file}")
    return entry


def write(doc, dest, assets, sdk):
    require(not os.path.lexists(dest), f"Destination exists: {dest}")
    content = render(doc, sdk)
    check_entry(content, sdk)
    if assets:
        require(not dest.resolve().is_relative_to(assets.resolve()), "Keep assets outside output")
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        stage = Path(temp) / "package"
        stage.mkdir()
        if assets:
            for src in files(assets):
                target = safe(stage, src.relative_to(assets).as_posix())
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(src.read_bytes())
        for name, info in doc.get("companions", {}).items():
            target = safe(stage, name)
            if "content" in info:
                require(not target.exists(), f"Duplicate companion {name}")
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(info["content"].encode("utf8"))
            require(target.is_file(), f"Missing companion {name}")
        entry = stage / "PBB.md"
        require(not entry.exists(), "Cannot supply PBB.md as an asset")
        entry.write_bytes(content.encode("utf8"))
        check(stage, sdk)
        require(not os.path.lexists(dest), "Destination changed during write")
        stage.rename(dest)
    return dest / "PBB.md"


def _one_line(value, fallback="-"):
    if isinstance(value, dict):
        parts = []
        for k, v in value.items():
            rendered = _one_line(v, "")
            if rendered:
                label = str(k).replace("_", " ").strip()
                parts.append(f"{label}: {rendered}" if label else rendered)
        value = "; ".join(parts)
    elif isinstance(value, list):
        parts = [_one_line(v, "") for v in value]
        value = "; ".join(p for p in parts if p)
    text = re.sub(r"\s+", " ", str(value if value is not None else "")).strip()
    return text or fallback


def scaffold(data, dest):
    require(not os.path.lexists(dest), f"Destination exists: {dest}")
    require(isinstance(data, dict) and data.get("status") == "COMPLETED", "Expected COMPLETED initiative retrieve JSON")
    active = [r for r in data.get("records", []) if not (r.get("content") or {}).get("retired")]
    products = [r for r in active if r.get("kind") == "product"]
    require(products, "Missing active product record")
    prod = products[-1]["content"]

    sources = {}
    locator_to_sid = {}
    record_basis = {}
    for row in data.get("history", []):
        delta = row.get("delta") or {}
        if delta.get("status") != "COMPLETED":
            continue
        for item in delta.get("evidence", []):
            loc = _one_line(item.get("locator"), "")
            if not loc:
                continue
            sid = locator_to_sid.get(loc)
            if sid is None:
                sid = f"S{len(sources) + 1:02d}"
                locator_to_sid[loc] = sid
                sources[sid] = loc
            for affected in item.get("affected_ids") or ():
                if isinstance(affected, str) and affected.strip():
                    bucket = record_basis.setdefault(affected.strip(), [])
                    if sid not in bucket:
                        bucket.append(sid)
    if not sources:
        sources["S01"] = _one_line(f"{data.get('change_id', 'initiative')} semantic revision {data.get('revision', 0)}")
    default_basis = ["S01"]

    def basis_for(rec):
        return list(record_basis.get(rec.get("id")) or default_basis)

    by_kind = {}
    for r in active:
        by_kind.setdefault(r.get("kind"), []).append(r)

    id_map = {}
    records = []

    def alloc(kind_key, prefix_str):
        out = []
        for idx, rec in enumerate(by_kind.get(kind_key, []), 1):
            pid = f"{prefix_str}{idx:02d}"
            id_map[rec["id"]] = pid
            out.append((pid, rec))
        return out

    pr_list = alloc("problem", "PR")
    ex_list = alloc("expectation", "EX")
    pe_list = alloc("persona", "PE")
    fn_list = alloc("functionality", "FN")
    pbi_list = alloc("pbi", "PBI")
    priorities = {r["id"]: r["content"] for r in by_kind.get("priority", [])}
    priority_by_ref = {}
    for r in by_kind.get("priority", []):
        for ref in r.get("refs") or ():
            priority_by_ref.setdefault(ref, r["content"])
    decisions = [
        r for r in by_kind.get("decision", [])
        if "accepted_phase" not in (r.get("content") or {})
        and "waived_phase" not in (r.get("content") or {})
        and not re.fullmatch(r"decision:waive-phase-\d{2}", str(r.get("id", "")), re.I)
    ]

    if pbi_list and not pe_list:
        pe_list = [("PE01", {"id": "persona:default", "refs": [], "content": {
            "role": "Primary actor",
            "current_activity": _one_line(prod.get("as_is"), "Current workflow."),
            "desired_activity": _one_line(prod.get("to_be"), "Desired workflow."),
        }})]
        id_map["persona:default"] = "PE01"
    if pbi_list and not fn_list:
        fn_list = [("FN01", {"id": "functionality:default", "refs": [pe_list[0][1]["id"]], "content": {
            "action": _one_line(prod.get("scope"), "Core capability"),
            "benefits": _one_line(prod.get("intent"), "Deliver product intent."),
        }})]
        id_map["functionality:default"] = "FN01"

    pr_ids = [pid for pid, _ in pr_list]
    ex_ids = [pid for pid, _ in ex_list]
    pe_ids = [pid for pid, _ in pe_list]
    fn_ids = [pid for pid, _ in fn_list]
    pbi_ids = [pid for pid, _ in pbi_list]

    def resolve_refs(refs, allowed):
        found = [id_map[ref] for ref in refs or () if id_map.get(ref) in allowed]
        return list(dict.fromkeys(found))

    for pid, rec in pr_list:
        c = rec["content"]
        records.append({"id": pid, "title": _one_line(c.get("difficulty"), rec["id"]), "fields": {"Basis": basis_for(rec)}})

    for pid, rec in ex_list:
        c = rec["content"]
        prs = resolve_refs(rec.get("refs"), pr_ids)
        records.append({"id": pid, "title": _one_line(c.get("outcome"), rec["id"]),
                        "fields": {"Problems": prs, "Basis": basis_for(rec)}})

    for pid, rec in pe_list:
        c = rec["content"]
        records.append({
            "id": pid,
            "title": _one_line(c.get("role"), rec["id"]),
            "fields": {
                "Current activity": _one_line(c.get("current_activity"), _one_line(prod.get("as_is"), "Current state.")),
                "Desired activity": _one_line(c.get("desired_activity"), _one_line(prod.get("to_be"), "Desired state.")),
                "Problems": resolve_refs(rec.get("refs"), pr_ids),
                "Expectations": resolve_refs(rec.get("refs"), ex_ids),
                "Basis": basis_for(rec),
            },
        })

    fn_personas = {}
    for pid, rec in fn_list:
        c = rec["content"]
        linked_pe = resolve_refs(rec.get("refs"), pe_ids) or list(pe_ids)
        fn_personas[pid] = linked_pe
        records.append({
            "id": pid,
            "title": _one_line(c.get("action"), rec["id"]),
            "fields": {
                "Personas": linked_pe,
                "Problems": resolve_refs(rec.get("refs"), pr_ids),
                "Expectations": resolve_refs(rec.get("refs"), ex_ids),
                "Benefit": _one_line(c.get("benefits"), _one_line(prod.get("intent"), "Deliver value.")),
                "Basis": basis_for(rec),
            },
        })

    # Map decisions -> Qxx first so PBI Decision refs stay bidirectionally consistent.
    reverse_decision_targets = {}
    for pid, rec in [*fn_list, *pbi_list]:
        for ref in rec.get("refs") or ():
            reverse_decision_targets.setdefault(ref, []).append(pid)

    q_records = []
    q_affects = {}
    human_auth = {"user", "human", "human-validated decision"}
    delegated_auth = {"delegated-human"}
    model_auth = {"model", "hypothesis", "proposal", "provisional"}
    for idx, rec in enumerate(decisions, 1):
        qid = f"Q{idx:02d}"
        c = rec.get("content") or {}
        auth = str(rec.get("authority", "")).strip().lower()
        rationale = f"Recorded in {rec['id']}."
        if auth in human_auth:
            answered_by, status_label = "human", "Human validated"
            resolved = _one_line(c.get("answer"), "Confirmed")
        elif auth in delegated_auth:
            answered_by, status_label = "human", "Human validated"
            resolved = _one_line(c.get("answer"), "Confirmed")
            delegated_by = _one_line(c.get("delegated_by"), "operator delegation")
            rationale = f"Recorded in {rec['id']} (delegated by {delegated_by}; no direct human artifact review)."
        elif auth in model_auth:
            answered_by, status_label = "model", "Provisional model assumption"
            resolved = _one_line(c.get("answer"), "Provisional")
        else:
            answered_by, status_label = "unresolved", "Unknown"
            resolved = "Unresolved"
        summary = _one_line(c.get("rule") or c.get("scope") or c.get("meaning") or c.get("interpretation") or c.get("answer"), rec["id"])
        targets = resolve_refs(rec.get("refs"), set(pbi_ids) | set(fn_ids) | set(pe_ids) | set(ex_ids) | set(pr_ids))
        for rev_t in reverse_decision_targets.get(rec["id"], []):
            if rev_t not in targets:
                targets.append(rev_t)
        if not targets:
            targets = list(pbi_ids or fn_ids or pe_ids or ex_ids or pr_ids)
        q_affects[qid] = set(targets)
        q_records.append({
            "id": qid,
            "title": _one_line(f"{rec['id']}: {summary}"),
            "fields": {
                "Suggested answer": summary,
                "Rationale": _one_line(rationale),
                "Resolved answer": resolved,
                "Answered by": answered_by,
                "Status": status_label,
                "Affects": targets,
                "Impact": summary,
            },
        })

    for pid, rec in pbi_list:
        c = rec["content"]
        fn_ref = (resolve_refs(rec.get("refs"), fn_ids) or fn_ids)[0]
        pe_ref = (resolve_refs(rec.get("refs"), fn_personas[fn_ref]) or fn_personas[fn_ref])[0]
        pr_ref = (resolve_refs(rec.get("refs"), pr_ids) or [None])[0]
        ex_ref = (resolve_refs(rec.get("refs"), ex_ids) or [None])[0]
        prio = priorities.get(rec["id"]) or priority_by_ref.get(rec["id"]) or {}
        rank = prio.get("rank") if type(prio.get("rank")) is int and prio.get("rank") > 0 else None
        p_status = prio.get("status") if prio.get("status") in ("confirmed", "proposed", "pending") else ("confirmed" if rank else "pending")
        if p_status == "pending":
            rank = None
        elif rank is None:
            p_status = "pending"
        p_reason = _one_line(prio.get("reason"), "Pending sequencing confirmation.")
        j_step = c.get("journey_step") if type(c.get("journey_step")) is int and c.get("journey_step") > 0 else None
        readiness = c.get("readiness") if c.get("readiness") in ("ready_for_refinement", "needs_clarification") else "needs_clarification"
        dec_refs = [qid for qid, targets in q_affects.items() if pid in targets or fn_ref in targets]
        details = []
        if c.get("acceptance"):
            details.append("**Acceptance:** " + _one_line(c.get("acceptance")))
        if c.get("dependencies"):
            details.append("**Dependencies:** " + _one_line(c.get("dependencies")))
        item = {
            "id": pid,
            "title": _one_line(c.get("outcome") or c.get("description"), rec["id"]),
            "fields": {
                "Functionality": fn_ref,
                "Persona": pe_ref,
                "Problem": pr_ref,
                "Expectation": ex_ref,
                "Outcome": _one_line(c.get("outcome") or c.get("description"), rec["id"]),
                "Benefit": fn_ref,
                "Journey step": j_step,
                "Delivery rank": rank,
                "Priority status": p_status,
                "Priority reason": p_reason,
                "Basis": basis_for(rec),
                "Decision refs": dec_refs,
                "Refinement state": readiness,
                "Next action": _one_line(c.get("next_action"), "Review for downstream refinement."),
            },
        }
        if details:
            item["detail"] = "\n\n".join(details)
        records.append(item)

    records.extend(q_records)
    level = "Low" if len(pbi_list) <= 2 else "Medium" if len(pbi_list) <= 6 else "High"
    doc = {
        "title": _one_line(prod.get("name"), "Product Backlog"),
        "product": {
            "Intent": _one_line(prod.get("intent")),
            "In scope": _one_line(prod.get("scope")),
            "Boundaries": _one_line(prod.get("boundaries")),
            "Sources": sources,
        },
        "complexity": _one_line(f"{level} — {prod.get('depth', 'scaffolded from initiative records')}"),
        "records": records,
    }
    check_entry(render(doc, False), False)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    return dest


def main():
    parser = argparse.ArgumentParser()
    modes = parser.add_subparsers(required=True, dest="operation")
    writer = modes.add_parser("write")
    writer.add_argument("projection", type=Path)
    writer.add_argument("--assets", type=Path)
    for command in (writer, modes.add_parser("check")):
        command.add_argument("directory", type=Path)
        command.add_argument("--sdk", action="store_true")
    scaffolder = modes.add_parser("scaffold")
    scaffolder.add_argument("retrieved", type=Path)
    scaffolder.add_argument("output", type=Path)
    args = parser.parse_args()
    try:
        if args.operation == "write":
            data = json.loads(args.projection.read_text(encoding="utf-8-sig"), object_pairs_hook=unique)
            entry = write(projection(data), args.directory, args.assets, args.sdk)
        elif args.operation == "scaffold":
            data = json.loads(args.retrieved.read_text(encoding="utf-8-sig"), object_pairs_hook=unique)
            entry = scaffold(data, args.output)
        else:
            entry = check(args.directory, args.sdk)
        print(json.dumps(dict(status="COMPLETED", entry=str(entry), gaps=[])))
        return 0
    except (ValueError, KeyError, AttributeError, TypeError, OSError) as exc:
        print(json.dumps(dict(status="BLOCKED", entry=None, gaps=[str(exc)])))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
