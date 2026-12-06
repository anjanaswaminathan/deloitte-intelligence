"""
Task 2: Automated Web Scraping & Public API Data Collection for Deloitte
----------------------------------------------------------------------
Collects publicly accessible company, leadership, governance, financial,
service line, and network data for Deloitte Touche Tohmatsu Limited (DTTL)
using:
1. Wikipedia REST & MediaWiki API (summary, sections, infobox, structured facts)
2. Wikidata Entity API (Q491748 - Deloitte official identifiers, HQ, founders, CEO)
3. Official Deloitte Global Web Pages (deloitte.com) via Requests + BeautifulSoup
   (with structured browser-header handling and graceful fallback logging)

Outputs raw JSON files into `data/raw/` for Task 3 AI processing & validation.
"""

from __future__ import annotations

import json
import logging
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests
from bs4 import BeautifulSoup

BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BASE_DIR / "data" / "raw"
RAW_DIR.mkdir(parents=True, exist_ok=True)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("deloitte_scraper")

HEADERS = {
    "User-Agent": (
        "DeloitteIntelligenceAssessment/1.0 "
        "(DataAnalystPracticalProject; educational-research)"
    ),
    "Accept": "application/json,text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}

WIKIPEDIA_SUMMARY_URL = "https://en.wikipedia.org/api/rest_v1/page/summary/Deloitte"
WIKIPEDIA_HTML_URL = "https://en.wikipedia.org/wiki/Deloitte"
WIKIPEDIA_LEADERS_API = "https://en.wikipedia.org/w/api.php"
WIKIDATA_ENTITY_URL = "https://www.wikidata.org/wiki/Special:EntityData/Q491748.json"

DELOITTE_PAGES = {
    "about_global": "https://www.deloitte.com/global/en/about.html",
    "governance_hub": "https://www.deloitte.com/global/en/about/governance.html",
    "global_impact": "https://www.deloitte.com/global/en/about/governance/global-impact-report.html",
    "services": "https://www.deloitte.com/global/en/services.html",
    "alliances": "https://www.deloitte.com/global/en/alliances.html",
    "industries": "https://www.deloitte.com/global/en/industries.html",
    "profile_ceo": "https://www.deloitte.com/global/en/about/people/profiles.jucuzoglu%2B63c9c110.html",
    "profile_chair": "https://www.deloitte.com/global/en/about/people/profiles.anna-marks%2B62e05061.html",
}


def safe_get(url: str, params: dict[str, Any] | None = None, timeout: int = 20) -> requests.Response | None:
    """Perform an HTTP GET with retries and polite backoff (skip retries on 404/403)."""
    for attempt in range(1, 4):
        try:
            resp = requests.get(url, headers=HEADERS, params=params, timeout=timeout)
            if resp.status_code == 200:
                return resp
            if resp.status_code in (403, 404):
                logger.warning("GET %s returned permanent status %s", url, resp.status_code)
                return None
            logger.warning("GET %s returned status %s (attempt %d)", url, resp.status_code, attempt)
        except requests.RequestException as exc:
            logger.warning("GET %s failed (%s) (attempt %d)", url, exc, attempt)
        time.sleep(1.0 * attempt)
    return None


def scrape_wikipedia() -> dict[str, Any]:
    """Extract summary, infobox key-value pairs, and article sections from Wikipedia."""
    result: dict[str, Any] = {
        "source": "Wikipedia",
        "scraped_at": datetime.now(timezone.utc).isoformat(),
        "summary": {},
        "infobox": {},
        "sections": [],
        "external_links": [],
        "status": "partial",
    }

    summary_resp = safe_get(WIKIPEDIA_SUMMARY_URL)
    if summary_resp:
        data = summary_resp.json()
        result["summary"] = {
            "title": data.get("title"),
            "description": data.get("description"),
            "extract": data.get("extract"),
            "canonical_url": data.get("content_urls", {}).get("desktop", {}).get("page"),
        }

    html_resp = safe_get(WIKIPEDIA_HTML_URL)
    if html_resp:
        soup = BeautifulSoup(html_resp.text, "lxml")

        # Parse Wikipedia Infobox
        infobox = soup.select_one("table.infobox.vcard")
        if infobox:
            for row in infobox.select("tr"):
                th = row.find("th")
                td = row.find("td")
                if th and td:
                    key = re.sub(r"\s+", " ", th.get_text(" ", strip=True))
                    # Clean citation markers like [1], [2]
                    val = re.sub(r"\[[^\]]*\]", "", td.get_text(" | ", strip=True))
                    val = re.sub(r"\s+", " ", val).strip()
                    if key and val:
                        result["infobox"][key] = val

        # Parse main article sections for unstructured NLP extraction in Task 3
        content = soup.select_one("div.mw-parser-output")
        if content:
            current_heading = "Overview"
            buffer: list[str] = []
            for elem in content.find_all(["h2", "h3", "p", "ul"], recursive=True):
                if elem.name in ("h2", "h3"):
                    if buffer:
                        result["sections"].append({
                            "heading": current_heading,
                            "text": "\n".join(buffer),
                        })
                        buffer = []
                    heading_text = elem.get_text(" ", strip=True).replace("[edit]", "").strip()
                    if heading_text:
                        current_heading = heading_text
                elif elem.name == "p":
                    txt = re.sub(r"\[[^\]]*\]", "", elem.get_text(" ", strip=True))
                    if len(txt) > 30:
                        buffer.append(txt)
            if buffer:
                result["sections"].append({
                    "heading": current_heading,
                    "text": "\n".join(buffer),
                })

        # Extract official / social / authority links
        for a in soup.select("a.external"):
            href = a.get("href", "")
            text = a.get_text(" ", strip=True)
            if any(dom in href.lower() for dom in ["deloitte.com", "linkedin.com", "twitter.com", "x.com", "youtube.com", "instagram.com"]):
                result["external_links"].append({"label": text, "url": href})

        result["status"] = "success"
    return result


def scrape_wikidata() -> dict[str, Any]:
    """Query Wikidata entity Q491748 (Deloitte) for structured identifiers and claims."""
    result: dict[str, Any] = {
        "source": "Wikidata (Q491748)",
        "scraped_at": datetime.now(timezone.utc).isoformat(),
        "labels": {},
        "descriptions": {},
        "claims_summary": {},
        "sitelinks_count": 0,
        "status": "failed",
    }
    resp = safe_get(WIKIDATA_ENTITY_URL)
    if not resp:
        return result

    payload = resp.json()
    entity = payload.get("entities", {}).get("Q491748", {})
    result["labels"] = entity.get("labels", {}).get("en", {})
    result["descriptions"] = entity.get("descriptions", {}).get("en", {})
    result["sitelinks_count"] = len(entity.get("sitelinks", {}))

    claims = entity.get("claims", {})
    property_map = {
        "P571": "inception",
        "P856": "official_website",
        "P159": "headquarters_location",
        "P112": "founded_by",
        "P169": "chief_executive_officer",
        "P1128": "employees",
        "P2139": "total_revenue",
        "P452": "industry",
        "P355": "subsidiaries",
        "P2002": "x_username",
        "P4264": "linkedin_company_id",
        "P2003": "instagram_username",
        "P2397": "youtube_channel_id",
    }
    for prop_id, label in property_map.items():
        if prop_id in claims:
            extracted_vals = []
            for stmt in claims[prop_id]:
                mainsnak = stmt.get("mainsnak", {})
                datavalue = mainsnak.get("datavalue", {})
                val = datavalue.get("value")
                if isinstance(val, dict):
                    if "amount" in val:
                        extracted_vals.append(val["amount"])
                    elif "time" in val:
                        extracted_vals.append(val["time"])
                    elif "id" in val:
                        extracted_vals.append(val["id"])
                    else:
                        extracted_vals.append(str(val))
                elif val is not None:
                    extracted_vals.append(str(val))
            result["claims_summary"][label] = extracted_vals

    result["status"] = "success"
    return result


def scrape_deloitte_pages() -> dict[str, Any]:
    """Scrape public Deloitte Global pages using BeautifulSoup."""
    pages_output: dict[str, Any] = {
        "source": "deloitte.com",
        "scraped_at": datetime.now(timezone.utc).isoformat(),
        "pages": {},
    }

    for page_key, url in DELOITTE_PAGES.items():
        logger.info("Fetching Deloitte page: %s", url)
        resp = safe_get(url, timeout=20)
        if not resp:
            pages_output["pages"][page_key] = {
                "url": url,
                "status": "blocked_or_unreachable",
                "title": None,
                "meta_description": None,
                "headings": [],
                "paragraphs": [],
                "candidate_people_blocks": [],
                "links": [],
            }
            continue

        soup = BeautifulSoup(resp.text, "lxml")
        title = soup.title.get_text(strip=True) if soup.title else ""
        meta_desc_tag = soup.find("meta", attrs={"name": "description"})
        meta_desc = meta_desc_tag.get("content", "").strip() if meta_desc_tag else ""

        headings = [
            re.sub(r"\s+", " ", h.get_text(" ", strip=True))
            for h in soup.select("h1, h2, h3")
            if h.get_text(strip=True)
        ]

        paragraphs = [
            re.sub(r"\s+", " ", p.get_text(" ", strip=True))
            for p in soup.select("p")
            if len(p.get_text(strip=True)) > 40
        ][:40]

        # Extract leadership/card blocks commonly structured in Deloitte AEM components
        candidate_blocks = []
        for card in soup.select("[class*='promo'], [class*='card'], [class*='profile'], [class*='leader'], li, article"):
            text = re.sub(r"\s+", " ", card.get_text(" | ", strip=True))
            if 10 < len(text) < 260 and any(
                kw in text.lower()
                for kw in ["chair", "ceo", "chief", "director", "officer", "leader", "deputy", "deloitte"]
            ):
                link_tag = card.find("a", href=True)
                candidate_blocks.append({
                    "text": text,
                    "href": link_tag["href"] if link_tag else None,
                })

        # Deduplicate candidate blocks preserving order
        seen_texts = set()
        unique_blocks = []
        for blk in candidate_blocks:
            if blk["text"] not in seen_texts:
                seen_texts.add(blk["text"])
                unique_blocks.append(blk)

        social_links = []
        for a in soup.select("a[href]"):
            href = a["href"]
            if any(s in href.lower() for s in ["linkedin.com", "twitter.com", "x.com", "youtube.com", "instagram.com", "facebook.com"]):
                social_links.append(href)

        pages_output["pages"][page_key] = {
            "url": url,
            "status": "success",
            "http_status": resp.status_code,
            "title": title,
            "meta_description": meta_desc,
            "headings": headings[:35],
            "paragraphs": paragraphs,
            "candidate_people_blocks": unique_blocks[:60],
            "social_links": sorted(set(social_links)),
        }
        time.sleep(0.8)

    return pages_output


def main() -> None:
    logger.info("Starting Task 2 automated scraping pipeline for Deloitte...")

    wiki_data = scrape_wikipedia()
    (RAW_DIR / "wikipedia_deloitte.json").write_text(
        json.dumps(wiki_data, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    logger.info("Saved wikipedia_deloitte.json (status=%s, sections=%d)", wiki_data["status"], len(wiki_data["sections"]))

    wikidata = scrape_wikidata()
    (RAW_DIR / "wikidata_deloitte.json").write_text(
        json.dumps(wikidata, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    logger.info("Saved wikidata_deloitte.json (status=%s)", wikidata["status"])

    deloitte_pages = scrape_deloitte_pages()
    (RAW_DIR / "deloitte_public_pages.json").write_text(
        json.dumps(deloitte_pages, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    ok_count = sum(1 for p in deloitte_pages["pages"].values() if p.get("status") == "success")
    logger.info("Saved deloitte_public_pages.json (%d/%d pages scraped)", ok_count, len(DELOITTE_PAGES))

    manifest = {
        "company": "Deloitte",
        "executed_at": datetime.now(timezone.utc).isoformat(),
        "sources": {
            "wikipedia": wiki_data["status"],
            "wikidata": wikidata["status"],
            "deloitte_pages_success": ok_count,
            "deloitte_pages_total": len(DELOITTE_PAGES),
        },
    }
    (RAW_DIR / "scrape_manifest.json").write_text(
        json.dumps(manifest, indent=2), encoding="utf-8"
    )
    logger.info("Scraping pipeline complete.")


if __name__ == "__main__":
    main()
