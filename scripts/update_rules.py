#!/usr/bin/env python3
"""
ZeroShield AdBlock — Full Rule Compiler (v2)
Compiles:
  1-6: Domain DNR rulesets (malw.link, local hosts + V3nilla, RU AdList, Global Ads, EasyPrivacy, HaGeZi)
  7:   URL-pattern DNR ruleset (url_patterns.json — blocks same-domain ad paths like /i/promo/, /offers/, /preroll)
  8:   Annoyances & Cookie-Consent DNR ruleset (annoyances.json)
  9:   Cosmetic CSS + :style() + { css } + TLD + wildcard + :has-text() rules (cosmetic_rules.json)
  10:  Cookie Banners & Annoyances cosmetic rules (cookie_annoyances_cosmetic.json)
  11:  Anti-Adblock & Anti-Preroll JS snippets (snippets.json)
"""

import json
import re
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RULES_DIR = ROOT / "rules"
RULES_DIR.mkdir(parents=True, exist_ok=True)

LOCAL_HOSTS_PATH = Path(r"C:\Windows\System32\drivers\etc\hosts")

SOURCES = {
    "v3nilla": [
        "https://raw.githubusercontent.com/V3nilla/IPSets-For-Bypass-in-Russia/main/"
        "%D0%A0%D0%B0%D0%B7%D0%B1%D0%BB%D0%BE%D0%BA%D0%B8%D1%80%D0%BE%D0%B2%D0%BA%D0%B0"
        "%20%D0%BC%D0%BD%D0%BE%D0%B6%D0%B5%D1%81%D1%82%D0%B2%D0%B0"
        "%20%D1%81%D0%B5%D1%80%D0%B2%D0%B8%D1%81%D0%BE%D0%B2"
        "(%D0%BF%D1%80%D0%B8%D0%BC%D0%B5%D1%80%20-%20ChatGPT)/hosts"
    ],
    "malw_ru": [
        "https://raw.githubusercontent.com/ImMALWARE/dns.malw.link/refs/heads/master/hosts"
    ],
    "ru_adlist": [
        "https://raw.githubusercontent.com/Dimisa-RUAdList/RUAdListCDN/refs/heads/main/lists/ruadlist.ubo.min.txt",
        "https://raw.githubusercontent.com/easylist/ruadlist/master/advblock/adservers.txt",
    ],
    "peter_lowe": [
        "https://pgl.yoyo.org/adservers/serverlist.php?hostformat=hosts&showintro=0&mimetype=plaintext"
    ],
    "adguard_dns": [
        "https://adguardteam.github.io/AdGuardSDNSFilter/Filters/filter.txt"
    ],
    "easylist": [
        "https://easylist.to/easylist/easylist.txt"
    ],
    "easyprivacy": [
        "https://easylist.to/easylist/easyprivacy.txt"
    ],
    "oisd_popups": [
        "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/popupads-onlydomains.txt",
        "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/light-onlydomains.txt",
    ],
    "cookie_general": [
        "https://raw.githubusercontent.com/easylist/easylist/master/easylist_cookie/easylist_cookie_general_hide.txt"
    ],
    "cookie_specific": [
        "https://raw.githubusercontent.com/easylist/easylist/master/easylist_cookie/easylist_cookie_specific_hide.txt"
    ],
    "cookie_network": [
        "https://secure.fanboy.co.nz/fanboy-cookiemonster.txt"
    ],
    "annoyances_hide": [
        "https://raw.githubusercontent.com/easylist/easylist/master/fanboy-addon/fanboy_annoyance_general_hide.txt"
    ],
    "annoyances_full": [
        "https://secure.fanboy.co.nz/fanboy-annoyance.txt"
    ],
}

DOMAIN_RE = re.compile(
    r"^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$"
)
TLD_ONLY_RE = re.compile(r"^[a-z]{2,12}$")
IPV4_RE = re.compile(r"^\d{1,3}(?:\.\d{1,3}){3}$")
ABP_DOMAIN_RE = re.compile(r"^\|\|([a-zA-Z0-9._-]+)\^(?:\$([^!#]+))?$")
STYLE_SUFFIX_RE = re.compile(r"^(.+?):style\((.+)\)$")
INLINE_CSS_RE = re.compile(r"^(.+?)\s*\{([^}]+)\}$")
HAS_TEXT_RE = re.compile(r"^(.+?):has-text\((.+)\)$")
WILDCARD_DOMAIN_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9-]+)*\.\*$")
SNIPPET_RE = re.compile(r"^\+js\((.+)\)$")

NEVER_BLOCK = {
    "localhost",
    "localhost.localdomain",
    "local",
    "broadcasthost",
    "ip6-localhost",
    "ip6-loopback",
    "google.com",
    "www.google.com",
    "github.com",
    "raw.githubusercontent.com",
    "youtube.com",
    "www.youtube.com",
    "yandex.ru",
    "ya.ru",
    "vk.com",
    "mail.ru",
    "ozon.ru",
    "wildberries.ru",
    "chatgpt.com",
    "openai.com",
}

AD_RESOURCE_TYPES = [
    "sub_frame",
    "stylesheet",
    "script",
    "image",
    "font",
    "object",
    "xmlhttprequest",
    "ping",
    "media",
    "websocket",
    "other",
]

ABP_TYPE_MAP = {
    "image": "image",
    "script": "script",
    "stylesheet": "stylesheet",
    "subdocument": "sub_frame",
    "xmlhttprequest": "xmlhttprequest",
    "media": "media",
    "font": "font",
    "object": "object",
    "ping": "ping",
    "websocket": "websocket",
    "other": "other",
}

SAFE_SNIPPETS = {
    "set-constant",
    "abort-current-inline-script",
    "abort-on-property-read",
    "noeval-if",
    "json-prune",
}

CHUNK_SIZE = 500
MAX_URL_PATTERN_RULES = 6000


def normalize_cosmetic_domain(raw: str) -> str | None:
    d = raw.strip().lower().rstrip(".")
    if d.startswith("www."):
        d = d[4:]
    if not d or len(d) > 253:
        return None
    if IPV4_RE.match(d):
        return None
    try:
        d = d.encode("idna").decode("ascii")
    except Exception:
        return None
    if not DOMAIN_RE.match(d):
        return None
    return d


def normalize_domain(raw: str) -> str | None:
    d = raw.strip().lower().rstrip(".")
    if not d or len(d) > 253 or d in NEVER_BLOCK:
        return None
    if IPV4_RE.match(d):
        return None
    try:
        d = d.encode("idna").decode("ascii")
    except Exception:
        return None
    if not DOMAIN_RE.match(d) or d in NEVER_BLOCK:
        return None
    return d


def fetch_text(name: str, urls: list[str] | str, timeout: int = 25, merge_all: bool = False) -> str:
    url_list = [urls] if isinstance(urls, str) else urls
    chunks: list[str] = []
    for url in url_list:
        print(f"[fetch] {name} <- {url}")
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "ZeroShield-AdBlock-Builder/2.0"},
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                text = resp.read().decode("utf-8", errors="ignore")
                if text:
                    chunks.append(text)
                    if not merge_all:
                        break
        except Exception as exc:
            print(f"  [warn] Failed to fetch {name} ({url}): {exc}")
    return "\n".join(chunks)


def parse_hosts_zero(text: str) -> set[str]:
    domains: set[str] = set()
    for line in text.splitlines():
        clean = line.split("#", 1)[0].strip()
        if not clean:
            continue
        parts = clean.split()
        if len(parts) < 2 or parts[0] not in ("0.0.0.0", "127.0.0.1"):
            continue
        for token in parts[1:]:
            d = normalize_domain(token)
            if d:
                domains.add(d)
    return domains


def parse_abp_domains(text: str) -> tuple[set[str], set[str]]:
    blocked: set[str] = set()
    exceptions: set[str] = set()
    for line in text.splitlines():
        s = line.strip()
        if not s or s.startswith(("!", "[", "#")):
            continue
        if s.startswith("@@||"):
            m = ABP_DOMAIN_RE.match(s[2:])
            if m:
                d = normalize_domain(m.group(1))
                if d:
                    exceptions.add(d)
            continue
        if s.startswith("||"):
            m = ABP_DOMAIN_RE.match(s)
            if not m:
                continue
            opts = (m.group(2) or "").lower()
            if any(
                bad in opts
                for bad in (
                    "domain=",
                    "csp=",
                    "redirect",
                    "removeparam",
                    "important",
                    "badfilter",
                    "document",
                    "elemhide",
                    "generichide",
                    "popup",
                )
            ):
                continue
            d = normalize_domain(m.group(1))
            if d:
                blocked.add(d)
    return blocked - exceptions, exceptions


def parse_abp_url_patterns(text: str, limit: int = MAX_URL_PATTERN_RULES) -> list[dict]:
    """
    Extract path-based URL blocking rules (`://sta*rezka.*/i/promo/`, `||site.ru/ads/`, `/banner/adv/`)
    into valid Chrome MV3 declarativeNetRequest urlFilter rules.
    """
    rules: list[dict] = []
    seen_keys: set[str] = set()

    for line in text.splitlines():
        if len(rules) >= limit:
            break
        s = line.strip()
        if not s or s.startswith(("!", "[", "@@", "#")):
            continue
        if "##" in s or "#@#" in s or "#?#" in s or "#$#" in s:
            continue
        # Skip pure regex rules /.../
        if s.startswith("/"):
            if s.endswith("/") or "/$" in s:
                continue

        pattern = s
        opts_str = ""
        if "$" in s:
            pattern, opts_str = s.split("$", 1)

        pattern = pattern.strip()
        # Skip pure domain rules (already handled by domain rulesets)
        if ABP_DOMAIN_RE.match(pattern):
            continue
        # Must be a meaningful URL path/prefix filter
        if len(pattern) < 7 or len(pattern) > 180:
            continue
        if not pattern.isascii() or " " in pattern or "\t" in pattern:
            continue
        # Must contain a path separator or scheme marker so it's not an overly broad word
        if "/" not in pattern and "://" not in pattern:
            continue
        if pattern.startswith("|") and not pattern.startswith("||"):
            continue
        if pattern.endswith("|"):
            continue

        # Parse modifiers safely
        res_types: list[str] = []
        domain_type: str | None = None
        initiator_domains: list[str] = []
        excluded_initiator_domains: list[str] = []
        skip = False

        if opts_str:
            for raw_opt in opts_str.split(","):
                opt = raw_opt.strip().lower()
                if not opt:
                    continue
                if opt in ("third-party", "3p"):
                    domain_type = "thirdParty"
                elif opt in ("~third-party", "first-party", "1p"):
                    domain_type = "firstParty"
                elif opt in ABP_TYPE_MAP:
                    res_types.append(ABP_TYPE_MAP[opt])
                elif opt.startswith("domain="):
                    dom_spec = opt[7:]
                    for part in dom_spec.split("|"):
                        part = part.strip()
                        if not part:
                            continue
                        if part.startswith("~"):
                            nd = normalize_domain(part[1:])
                            if nd:
                                excluded_initiator_domains.append(nd)
                        else:
                            nd = normalize_domain(part)
                            if nd:
                                initiator_domains.append(nd)
                    if not initiator_domains and not excluded_initiator_domains:
                        skip = True
                        break
                elif opt in ("important", "match-case"):
                    continue
                else:
                    # Skip complex/unsupported modifiers (csp, redirect, removeparam, popup, badfilter, ~script, etc.)
                    skip = True
                    break

        if skip:
            continue

        # Ensure urlFilter has no consecutive wildcards or invalid trailing escapes
        clean_filter = re.sub(r"\*{2,}", "*", pattern)
        if not clean_filter or clean_filter in ("/*", "://", "http://", "https://"):
            continue

        cond: dict = {
            "urlFilter": clean_filter,
            "resourceTypes": sorted(set(res_types)) if res_types else AD_RESOURCE_TYPES,
        }
        if domain_type:
            cond["domainType"] = domain_type
        if initiator_domains:
            cond["initiatorDomains"] = sorted(set(initiator_domains))[:50]
        if excluded_initiator_domains:
            cond["excludedInitiatorDomains"] = sorted(set(excluded_initiator_domains))[:50]

        dedup_key = json.dumps(cond, sort_keys=True)
        if dedup_key in seen_keys:
            continue
        seen_keys.add(dedup_key)

        rules.append(
            {
                "id": len(rules) + 1,
                "priority": 2,
                "action": {"type": "block"},
                "condition": cond,
            }
        )

    return rules


def parse_abp_cosmetic(text: str) -> dict:
    """
    Extract:
      - global CSS selectors
      - domain / wildcard / TLD CSS selectors
      - :style(...) and inline { css } rules for domains / wildcards / TLDs
      - :has-text(...) rules
      - safe +js(...) anti-adblock snippets
    """
    global_selectors: set[str] = set()
    domain_selectors: dict[str, set[str]] = {}
    wildcard_selectors: dict[str, set[str]] = {}
    tld_selectors: dict[str, set[str]] = {}

    domain_styles: dict[str, set[str]] = {}
    wildcard_styles: dict[str, set[str]] = {}
    tld_styles: dict[str, set[str]] = {}

    has_text_rules: list[dict] = []
    seen_has_text: set[str] = set()

    snippet_domains: dict[str, list[dict]] = {}
    snippet_wildcards: dict[str, list[dict]] = {}
    seen_snippets: set[str] = set()

    global_exceptions: set[str] = set()
    domain_exceptions: dict[str, set[str]] = {}

    bad_tokens = (
        ":-abp-",
        ":matches-css(",
        ":xpath(",
        ":remove(",
        ":upward(",
        ":watch-attr(",
        ":others(",
        ":min-text-length(",
    )

    def classify_targets(dom_part: str) -> tuple[list[str], list[str], list[str], list[str]]:
        doms: list[str] = []
        wcs: list[str] = []
        tlds: list[str] = []
        neg_doms: list[str] = []
        raw_doms = [d.strip() for d in dom_part.split(",") if d.strip()]
        for raw_d in raw_doms:
            if raw_d.startswith("~"):
                nd = normalize_cosmetic_domain(raw_d[1:])
                if nd:
                    neg_doms.append(nd)
                continue
            if WILDCARD_DOMAIN_RE.match(raw_d):
                wcs.append(raw_d[:-2])
            elif TLD_ONLY_RE.match(raw_d):
                tlds.append(raw_d)
            else:
                nd = normalize_cosmetic_domain(raw_d)
                if nd:
                    doms.append(nd)
        return doms, wcs, tlds, neg_doms

    for line in text.splitlines():
        s = line.strip()
        if not s or s.startswith(("!", "[")):
            continue
        if "#@#" in s:
            dom_part, sel = s.split("#@#", 1)
            dom_part = dom_part.strip().lower()
            sel = sel.strip()
            if not sel:
                continue
            if not dom_part:
                global_exceptions.add(sel)
            else:
                exc_doms, _, _, _ = classify_targets(dom_part)
                for d in exc_doms:
                    domain_exceptions.setdefault(d, set()).add(sel)
            continue
        if "#?#" in s or "#$#" in s or "#@?#" in s or "##" not in s:
            continue

        dom_part, sel = s.split("##", 1)
        dom_part = dom_part.strip().lower()
        sel = sel.strip()
        if not sel or len(sel) > 280:
            continue

        # 1. Anti-adblock +js(...) snippets
        if sel.startswith("+js("):
            sm = SNIPPET_RE.match(sel)
            if sm and dom_part:
                args = [a.strip() for a in sm.group(1).split(",")]
                name = args[0] if args else ""
                if name in SAFE_SNIPPETS and len(args) >= 2:
                    snip_obj = {"name": name, "args": args[1:]}
                    doms, wcs, _, _ = classify_targets(dom_part)
                    for d in doms:
                        k = f"d:{d}:{sel}"
                        if k not in seen_snippets:
                            seen_snippets.add(k)
                            snippet_domains.setdefault(d, []).append(snip_obj)
                    for w in wcs:
                        k = f"w:{w}:{sel}"
                        if k not in seen_snippets:
                            seen_snippets.add(k)
                            snippet_wildcards.setdefault(w, []).append(snip_obj)
            continue

        if any(tok in sel for tok in bad_tokens):
            continue

        # 2. :has-text(...) rules
        ht_match = HAS_TEXT_RE.match(sel)
        if ht_match and ":style(" not in sel and "{" not in sel:
            base_sel = ht_match.group(1).strip()
            raw_txt = ht_match.group(2).strip()
            if base_sel and raw_txt and ":has-text(" not in base_sel and len(has_text_rules) < 800:
                is_regex = raw_txt.startswith("/") and raw_txt.endswith("/") and len(raw_txt) > 2
                txt_val = raw_txt[1:-1] if is_regex else raw_txt.strip("'\"")
                if txt_val and len(txt_val) >= 2:
                    doms, wcs, _, _ = classify_targets(dom_part) if dom_part else ([""], [], [], [])
                    for d in doms:
                        k = f"{d}|{base_sel}|{txt_val}"
                        if k not in seen_has_text:
                            seen_has_text.add(k)
                            has_text_rules.append(
                                {"domain": d, "selector": base_sel, "text": txt_val, "regex": is_regex}
                            )
                    for w in wcs:
                        k = f"{w}.*|{base_sel}|{txt_val}"
                        if k not in seen_has_text:
                            seen_has_text.add(k)
                            has_text_rules.append(
                                {"domain": f"{w}.*", "selector": base_sel, "text": txt_val, "regex": is_regex}
                            )
            continue
        if ":has-text(" in sel:
            continue

        # 3. :style(...) or inline CSS { ... } rules
        is_style_rule = False
        css_rule = ""
        style_match = STYLE_SUFFIX_RE.match(sel)
        inline_css_match = INLINE_CSS_RE.match(sel) if not style_match else None

        if style_match:
            css_sel = style_match.group(1).strip()
            css_body = style_match.group(2).strip()
            if not css_sel or not css_body or ":style(" in css_sel or "{" in css_sel:
                continue
            is_style_rule = True
            css_rule = f"{css_sel} {{ {css_body} }}"
        elif inline_css_match:
            css_sel = inline_css_match.group(1).strip()
            css_body = inline_css_match.group(2).strip()
            if not css_sel or not css_body or "{" in css_sel:
                continue
            is_style_rule = True
            css_rule = f"{css_sel} {{ {css_body} }}"
        elif "{" in sel or "}" in sel or ":style(" in sel:
            continue

        if not dom_part:
            if not is_style_rule:
                global_selectors.add(sel)
        else:
            doms, wcs, tlds, neg_doms = classify_targets(dom_part)
            if not doms and not wcs and not tlds and neg_doms:
                if not is_style_rule:
                    global_selectors.add(sel)
                    for nd in neg_doms:
                        domain_exceptions.setdefault(nd, set()).add(sel)
            else:
                for d in doms:
                    (domain_styles if is_style_rule else domain_selectors).setdefault(d, set()).add(
                        css_rule if is_style_rule else sel
                    )
                for w in wcs:
                    (wildcard_styles if is_style_rule else wildcard_selectors).setdefault(w, set()).add(
                        css_rule if is_style_rule else sel
                    )
                for t in tlds:
                    (tld_styles if is_style_rule else tld_selectors).setdefault(t, set()).add(
                        css_rule if is_style_rule else sel
                    )
                if not is_style_rule:
                    for nd in neg_doms:
                        domain_exceptions.setdefault(nd, set()).add(sel)

    global_selectors -= global_exceptions
    return {
        "global": global_selectors,
        "domains": domain_selectors,
        "wildcards": wildcard_selectors,
        "tlds": tld_selectors,
        "styles": domain_styles,
        "wildcardStyles": wildcard_styles,
        "tldStyles": tld_styles,
        "hasText": has_text_rules,
        "snippetDomains": snippet_domains,
        "snippetWildcards": snippet_wildcards,
        "exceptions": global_exceptions,
        "domainExceptions": domain_exceptions,
    }


def parse_plain_domains(text: str) -> set[str]:
    domains: set[str] = set()
    for line in text.splitlines():
        s = line.split("#", 1)[0].strip()
        if not s or s.startswith("!"):
            continue
        if s.startswith("*."):
            s = s[2:]
        d = normalize_domain(s)
        if d:
            domains.add(d)
    return domains


def domains_to_dnr_rules(domains: set[str], resource_types: list[str] | None = None) -> list[dict]:
    sorted_domains = sorted(domains)
    rules: list[dict] = []
    res_types = resource_types or AD_RESOURCE_TYPES
    for idx in range(0, len(sorted_domains), CHUNK_SIZE):
        chunk = sorted_domains[idx : idx + CHUNK_SIZE]
        rules.append(
            {
                "id": len(rules) + 1,
                "priority": 1,
                "action": {"type": "block"},
                "condition": {
                    "requestDomains": chunk,
                    "resourceTypes": res_types,
                },
            }
        )
    return rules


def write_domain_ruleset(filename: str, domains: set[str]) -> dict:
    rules = domains_to_dnr_rules(domains)
    out_path = RULES_DIR / filename
    with out_path.open("w", encoding="utf-8") as f:
        json.dump(rules, f, separators=(",", ":"))
    size_kb = round(out_path.stat().st_size / 1024, 1)
    print(f"[write] {filename}: {len(domains):,} domains -> {len(rules)} DNR rules ({size_kb} KB)")
    return {
        "file": f"rules/{filename}",
        "domains": len(domains),
        "rules": len(rules),
        "size_kb": size_kb,
    }


def write_raw_ruleset(filename: str, rules: list[dict]) -> dict:
    out_path = RULES_DIR / filename
    with out_path.open("w", encoding="utf-8") as f:
        json.dump(rules, f, separators=(",", ":"))
    size_kb = round(out_path.stat().st_size / 1024, 1)
    print(f"[write] {filename}: {len(rules):,} URL-pattern DNR rules ({size_kb} KB)")
    return {
        "file": f"rules/{filename}",
        "domains": len(rules),
        "rules": len(rules),
        "size_kb": size_kb,
    }


def merge_set_dicts(d1: dict[str, set[str]], d2: dict[str, set[str]], excl: set[str] | None = None) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    for k in sorted(set(d1.keys()) | set(d2.keys())):
        vals = d1.get(k, set()) | d2.get(k, set())
        if excl:
            vals = vals - excl
        if vals:
            out[k] = sorted(vals)
    return out


def main() -> int:
    print("=== ZeroShield AdBlock Rule Compiler v2 ===")

    # 1. Local hosts + V3nilla (0.0.0.0 only)
    local_domains: set[str] = set()
    if LOCAL_HOSTS_PATH.exists():
        print(f"[read] Local hosts: {LOCAL_HOSTS_PATH}")
        local_domains = parse_hosts_zero(LOCAL_HOSTS_PATH.read_text(encoding="utf-8", errors="ignore"))
        print(f"  -> {len(local_domains):,} domains from local hosts")

    v3_domains = parse_hosts_zero(fetch_text("v3nilla", SOURCES["v3nilla"]))
    malw_domains = parse_hosts_zero(fetch_text("malw_ru", SOURCES["malw_ru"]))

    # 2. RU AdList & EasyList
    ru_adlist_text = fetch_text("ru_adlist", SOURCES["ru_adlist"])
    ru_adlist_domains, ru_exc = parse_abp_domains(ru_adlist_text)

    pl_domains = parse_hosts_zero(fetch_text("peter_lowe", SOURCES["peter_lowe"]))
    ag_domains, ag_exc = parse_abp_domains(fetch_text("adguard_dns", SOURCES["adguard_dns"]))
    easylist_text = fetch_text("easylist", SOURCES["easylist"])
    el_domains, el_exc = parse_abp_domains(easylist_text)
    global_ads_raw = (pl_domains | ag_domains | el_domains) - (ag_exc | el_exc | ru_exc)

    ep_domains, ep_exc = parse_abp_domains(fetch_text("easyprivacy", SOURCES["easyprivacy"]))
    oisd_raw = parse_plain_domains(fetch_text("oisd_popups", SOURCES["oisd_popups"], merge_all=True))

    # 3. Cookie banners & Annoyances
    cookie_gen_txt = fetch_text("cookie_general", SOURCES["cookie_general"])
    cookie_spec_txt = fetch_text("cookie_specific", SOURCES["cookie_specific"])
    cookie_net_txt = fetch_text("cookie_network", SOURCES["cookie_network"])
    annoy_hide_txt = fetch_text("annoyances_hide", SOURCES["annoyances_hide"])
    annoy_full_txt = fetch_text("annoyances_full", SOURCES["annoyances_full"])

    cookie_doms, cookie_exc = parse_abp_domains(cookie_net_txt)
    annoy_doms, annoy_exc = parse_abp_domains(annoy_full_txt)

    all_exceptions = ru_exc | ag_exc | el_exc | ep_exc | cookie_exc | annoy_exc | NEVER_BLOCK
    seen: set[str] = set()

    def take_unique(s: set[str]) -> set[str]:
        unique = (s - all_exceptions) - seen
        seen.update(unique)
        return unique

    rs_malw = take_unique(malw_domains)
    rs_hosts = take_unique(local_domains | v3_domains)
    rs_ru = take_unique(ru_adlist_domains)
    rs_global = take_unique(global_ads_raw)
    rs_privacy = take_unique(ep_domains)
    rs_oisd = take_unique(oisd_raw)
    rs_annoyances = take_unique(cookie_doms | annoy_doms)

    # 4. URL-pattern DNR rules (RU AdList + EasyList + built-in ChatGPT ad endpoints)
    url_rules = parse_abp_url_patterns(ru_adlist_text + "\n" + easylist_text, limit=MAX_URL_PATTERN_RULES - 2)
    for extra_filter in (
        "||chatgpt.com/backend-api/bazaar/conversation/*/ads",
        "||chatgpt.com/backend-api/ads/",
    ):
        url_rules.append(
            {
                "id": len(url_rules) + 1,
                "priority": 2,
                "action": {"type": "block"},
                "condition": {
                    "urlFilter": extra_filter,
                    "resourceTypes": ["xmlhttprequest", "other"],
                },
            }
        )

    # 5. Cosmetic CSS + :style() + TLD + wildcard + :has-text() + Snippets
    ru_cos = parse_abp_cosmetic(ru_adlist_text)
    el_cos = parse_abp_cosmetic(easylist_text)
    all_ce = ru_cos["exceptions"] | el_cos["exceptions"]

    cosmetic_data = {
        "global": sorted((ru_cos["global"] | el_cos["global"]) - all_ce),
        "domains": merge_set_dicts(ru_cos["domains"], el_cos["domains"], all_ce),
        "wildcards": merge_set_dicts(ru_cos["wildcards"], el_cos["wildcards"], all_ce),
        "tlds": merge_set_dicts(ru_cos["tlds"], el_cos["tlds"], all_ce),
        "domainExceptions": merge_set_dicts(ru_cos["domainExceptions"], el_cos["domainExceptions"]),
        "styles": merge_set_dicts(ru_cos["styles"], el_cos["styles"]),
        "wildcardStyles": merge_set_dicts(ru_cos["wildcardStyles"], el_cos["wildcardStyles"]),
        "tldStyles": merge_set_dicts(ru_cos["tldStyles"], el_cos["tldStyles"]),
        "hasText": (ru_cos["hasText"] + el_cos["hasText"])[:800],
    }
    cosmetic_path = RULES_DIR / "cosmetic_rules.json"
    with cosmetic_path.open("w", encoding="utf-8") as f:
        json.dump(cosmetic_data, f, ensure_ascii=False, separators=(",", ":"))
    print(
        f"[write] cosmetic_rules.json: {len(cosmetic_data['global']):,} global, "
        f"{len(cosmetic_data['domains']):,} domains, {len(cosmetic_data['wildcards']):,} wildcards, "
        f"{len(cosmetic_data['styles']):,} style-domains, {len(cosmetic_data['hasText']):,} has-text "
        f"({round(cosmetic_path.stat().st_size / 1024, 1)} KB)"
    )

    # 6. Cookie banners & Annoyances cosmetic rules
    cookie_cos = parse_abp_cosmetic(cookie_gen_txt + "\n" + cookie_spec_txt + "\n" + cookie_net_txt)
    annoy_cos = parse_abp_cosmetic(annoy_hide_txt + "\n" + annoy_full_txt)
    ca_data = {
        "cookies": {
            "global": sorted(cookie_cos["global"] - cookie_cos["exceptions"]),
            "domains": {k: sorted(v) for k, v in cookie_cos["domains"].items()},
            "domainExceptions": {k: sorted(v) for k, v in cookie_cos["domainExceptions"].items()},
        },
        "annoyances": {
            "global": sorted(annoy_cos["global"] - annoy_cos["exceptions"]),
            "domains": {k: sorted(v) for k, v in annoy_cos["domains"].items()},
            "domainExceptions": {k: sorted(v) for k, v in annoy_cos["domainExceptions"].items()},
        },
    }
    ca_path = RULES_DIR / "cookie_annoyances_cosmetic.json"
    with ca_path.open("w", encoding="utf-8") as f:
        json.dump(ca_data, f, ensure_ascii=False, separators=(",", ":"))
    print(
        f"[write] cookie_annoyances_cosmetic.json: {len(ca_data['cookies']['global']):,} cookie global, "
        f"{len(ca_data['annoyances']['global']):,} annoyances global "
        f"({round(ca_path.stat().st_size / 1024, 1)} KB)"
    )

    # 7. Anti-Adblock Snippets (RU AdList)
    snippets_data = {
        "domains": ru_cos["snippetDomains"],
        "wildcards": ru_cos["snippetWildcards"],
    }
    snippets_path = RULES_DIR / "snippets.json"
    with snippets_path.open("w", encoding="utf-8") as f:
        json.dump(snippets_data, f, ensure_ascii=False, separators=(",", ":"))
    print(
        f"[write] snippets.json: {len(snippets_data['domains'])} domains, "
        f"{len(snippets_data['wildcards'])} wildcards ({round(snippets_path.stat().st_size / 1024, 1)} KB)"
    )

    meta = {
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "totalDomains": len(seen),
        "urlPatternRules": len(url_rules),
        "cosmeticCount": len(cosmetic_data["global"]) + len(cosmetic_data["hasText"]),
        "cookieSelectors": len(ca_data["cookies"]["global"]),
        "annoyanceSelectors": len(ca_data["annoyances"]["global"]),
        "rulesets": {
            "malw_ru": {
                "name": "dns.malw.link (РФ реклама)",
                "description": "Чистый список 0.0.0.0 для рунета: Яндекс, VK, Mail.ru, Ozon, WB, Xiaomi",
                **write_domain_ruleset("malw_ru.json", rs_malw),
            },
            "hosts_local_v3nilla": {
                "name": "Системный hosts + V3nilla (0.0.0.0)",
                "description": "Все 0.0.0.0 домены из C:\\Windows\\System32\\drivers\\etc\\hosts и репозитория V3nilla",
                **write_domain_ruleset("hosts_local_v3nilla.json", rs_hosts),
            },
            "ru_adlist": {
                "name": "RU AdList",
                "description": "Главный рекламный фильтр для русскоязычных сайтов",
                **write_domain_ruleset("ru_adlist.json", rs_ru),
            },
            "global_ads": {
                "name": "EasyList + AdGuard + Peter Lowe",
                "description": "Глобальные рекламные сети, баннеры и видеореклама",
                **write_domain_ruleset("global_ads.json", rs_global),
            },
            "privacy_trackers": {
                "name": "EasyPrivacy (Трекеры и телеметрия)",
                "description": "Блокировка аналитики, счётчиков, трекеров и телеметрии",
                **write_domain_ruleset("privacy_trackers.json", rs_privacy),
            },
            "oisd_popups": {
                "name": "HaGeZi (Анти-попапы и доп. защита)",
                "description": "База HaGeZi против всплывающей рекламы, трекеров и телеметрии",
                **write_domain_ruleset("oisd_popups.json", rs_oisd),
            },
            "url_patterns": {
                "name": "URL-пути рекламы (RU AdList + EasyList)",
                "description": "Блокирует баннеры и промо со своего же домена сайта (/i/promo/, /offers/, /preroll и др.)",
                **write_raw_ruleset("url_patterns.json", url_rules),
            },
            "annoyances": {
                "name": "Cookie-баннеры и раздражители (Fanboy)",
                "description": "Блокировка скриптов cookie-плашек, навязчивых чатов и всплывающих подписок",
                **write_domain_ruleset("annoyances.json", rs_annoyances),
            },
        },
    }

    total_rules = sum(r["rules"] for r in meta["rulesets"].values())
    meta["totalRules"] = total_rules

    meta_path = RULES_DIR / "meta.json"
    with meta_path.open("w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)

    print(f"\n=== DONE: {len(seen):,} domains + {len(url_rules):,} URL rules = {total_rules:,} total MV3 DNR rules ===")
    return 0


if __name__ == "__main__":
    sys.exit(main())
