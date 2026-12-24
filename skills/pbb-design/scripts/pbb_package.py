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
MULTI = {"Problems": ("PR",), "Expectations": ("EX",), "Personas": ("PE",),
         "Additional problems": ("PR",), "Additional expectations": ("EX",),
         "Basis": ("S", "Q", "A"), "Decision refs": ("Q", "A"), "Supersedes": ("Q",),
         "Affects": ("PR", "EX", "PE", "FN", "PBI", "Q", "A")}
QUESTION_TEXT = {"Suggested answer", "Rationale", "Resolved answer", "Human statement"}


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
        values[label] = value.removeprefix("**").strip()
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


def safe(root, path):
    parts = path.split("/")
    require(all(part not in ("", ".", "..") and "\\" not in part and ":" not in part
                and part == part.rstrip(". ") and not Path(part).is_reserved() for part in parts),
            f"Invalid relative path: {path}")
    return root.joinpath(*parts)


def files(root):
    require(not root.is_symlink() and root.is_dir(), f"Invalid root {root}")
    for child in sorted(root.iterdir()):
        require(not child.is_symlink() and child.resolve().is_relative_to(root.resolve()),
                f"Unsafe file: {child}")
        if child.is_dir():
            yield from files(child)
        else:
            require(child.is_file(), f"Not a regular file: {child}")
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


def main():
    parser = argparse.ArgumentParser()
    modes = parser.add_subparsers(required=True, dest="operation")
    writer = modes.add_parser("write")
    writer.add_argument("projection", type=Path)
    writer.add_argument("--assets", type=Path)
    for command in (writer, modes.add_parser("check")):
        command.add_argument("directory", type=Path)
        command.add_argument("--sdk", action="store_true")
    args = parser.parse_args()
    try:
        if args.operation == "write":
            data = json.loads(args.projection.read_text(encoding="utf-8-sig"), object_pairs_hook=unique)
            entry = write(projection(data), args.directory, args.assets, args.sdk)
        else:
            entry = check(args.directory, args.sdk)
        print(json.dumps(dict(status="COMPLETED", entry=str(entry), gaps=[])))
        return 0
    except (ValueError, KeyError, AttributeError, TypeError, OSError) as exc:
        print(json.dumps(dict(status="BLOCKED", entry=None, gaps=[str(exc)])))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
