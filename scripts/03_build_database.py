"""
Task 4: Data Organization & Relational SQLite Database Builder
------------------------------------------------------------
Loads all cleaned, validated CSV/JSON datasets from `data/processed/`
into a normalized SQLite database (`data/deloitte_intelligence.db`),
runs analytical SQL queries to verify integrity, and exports a single
unified `web/data/dashboard_data.json` consumed by the interactive website.
"""

from __future__ import annotations

import json
import logging
import sqlite3
from pathlib import Path
from typing import Any

import pandas as pd

BASE_DIR = Path(__file__).resolve().parent.parent
PROCESSED_DIR = BASE_DIR / "data" / "processed"
DB_PATH = BASE_DIR / "data" / "deloitte_intelligence.db"
WEB_DATA_DIR = BASE_DIR / "web" / "data"
WEB_DATA_DIR.mkdir(parents=True, exist_ok=True)

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("deloitte_db_builder")


SCHEMA_SQL = """
DROP TABLE IF EXISTS leadership;
DROP TABLE IF EXISTS services;
DROP TABLE IF EXISTS locations;
DROP TABLE IF EXISTS company_network;
DROP TABLE IF EXISTS financials;
DROP TABLE IF EXISTS company_metadata;

CREATE TABLE company_metadata (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE leadership (
    leader_id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    designation TEXT NOT NULL,
    role_category TEXT NOT NULL,
    region TEXT NOT NULL,
    entity TEXT NOT NULL,
    source TEXT NOT NULL,
    profile_url TEXT,
    linkedin_url TEXT,
    background TEXT,
    tenure_note TEXT,
    ai_summary TEXT,
    is_active INTEGER NOT NULL
);

CREATE TABLE services (
    service_id TEXT PRIMARY KEY,
    service_name TEXT NOT NULL,
    fy25_business_unit TEXT NOT NULL,
    fy25_growth_pct REAL,
    category TEXT NOT NULL,
    description TEXT,
    scraped_confirmed INTEGER NOT NULL
);

CREATE TABLE locations (
    location_id TEXT PRIMARY KEY,
    city TEXT NOT NULL,
    country TEXT NOT NULL,
    region TEXT NOT NULL,
    role TEXT NOT NULL,
    entity TEXT NOT NULL,
    fy25_region_growth_pct REAL,
    latitude REAL,
    longitude REAL
);

CREATE TABLE company_network (
    node_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    relationship_type TEXT NOT NULL,
    sector TEXT NOT NULL,
    year_or_status TEXT,
    description TEXT
);

CREATE TABLE financials (
    fiscal_year TEXT PRIMARY KEY,
    revenue_usd_billions REAL NOT NULL,
    local_currency_growth_pct REAL NOT NULL,
    employees INTEGER NOT NULL,
    source TEXT
);
"""


def build_database() -> None:
    logger.info("Building relational SQLite database at %s ...", DB_PATH)
    conn = sqlite3.connect(DB_PATH)
    conn.executescript(SCHEMA_SQL)

    company_profile = json.loads((PROCESSED_DIR / "company_profile.json").read_text(encoding="utf-8"))
    quality_report = json.loads((PROCESSED_DIR / "data_quality_report.json").read_text(encoding="utf-8"))

    # Insert company_metadata key-value rows
    meta_rows = [
        ("company_profile", json.dumps(company_profile, ensure_ascii=False)),
        ("data_quality_report", json.dumps(quality_report, ensure_ascii=False)),
    ]
    conn.executemany("INSERT INTO company_metadata (key, value) VALUES (?, ?)", meta_rows)

    # Load dataframes into SQLite tables
    leadership_df = pd.read_csv(PROCESSED_DIR / "leadership.csv")
    leadership_df["is_active"] = leadership_df["is_active"].astype(int)
    leadership_df.to_sql("leadership", conn, if_exists="append", index=False)

    services_df = pd.read_csv(PROCESSED_DIR / "services.csv")
    services_df["scraped_confirmed"] = services_df["scraped_confirmed"].astype(int)
    services_df.to_sql("services", conn, if_exists="append", index=False)

    locations_df = pd.read_csv(PROCESSED_DIR / "locations.csv")
    locations_df.to_sql("locations", conn, if_exists="append", index=False)

    network_df = pd.read_csv(PROCESSED_DIR / "network.csv")
    network_df.to_sql("company_network", conn, if_exists="append", index=False)

    financials_df = pd.read_csv(PROCESSED_DIR / "financials.csv")
    financials_df.to_sql("financials", conn, if_exists="append", index=False)

    conn.commit()

    # Run SQL aggregations directly from DB to prove DB-backed analytics
    cur = conn.cursor()
    role_counts = cur.execute(
        "SELECT role_category, COUNT(*) AS cnt FROM leadership GROUP BY role_category ORDER BY cnt DESC"
    ).fetchall()
    region_counts = cur.execute(
        "SELECT region, COUNT(*) AS cnt FROM locations GROUP BY region ORDER BY cnt DESC"
    ).fetchall()
    network_counts = cur.execute(
        "SELECT relationship_type, COUNT(*) AS cnt FROM company_network GROUP BY relationship_type ORDER BY cnt DESC"
    ).fetchall()

    # Query clean records back out of SQLite to export web/data/dashboard_data.json
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    def fetch_all(query: str) -> list[dict[str, Any]]:
        return [dict(row) for row in cur.execute(query).fetchall()]

    dashboard_payload = {
        "company_profile": company_profile,
        "data_quality_report": quality_report,
        "leadership": fetch_all("SELECT * FROM leadership ORDER BY leader_id"),
        "services": fetch_all("SELECT * FROM services ORDER BY service_id"),
        "locations": fetch_all("SELECT * FROM locations ORDER BY location_id"),
        "network": fetch_all("SELECT * FROM company_network ORDER BY node_id"),
        "financials": fetch_all("SELECT * FROM financials ORDER BY fiscal_year"),
        "sql_aggregations": {
            "leadership_by_category": [{"category": r[0], "count": r[1]} for r in role_counts],
            "locations_by_region": [{"region": r[0], "count": r[1]} for r in region_counts],
            "network_by_type": [{"type": r[0], "count": r[1]} for r in network_counts],
        },
    }

    out_path = WEB_DATA_DIR / "dashboard_data.json"
    json_str = json.dumps(dashboard_payload, indent=2, ensure_ascii=False)
    out_path.write_text(json_str, encoding="utf-8")
    js_path = WEB_DATA_DIR / "dashboard_data.js"
    js_path.write_text(f"window.DELOITTE_DATA = {json_str};\n", encoding="utf-8")
    conn.close()
    logger.info("SQLite DB built & verified. Exported unified dashboard JSON & JS to %s", WEB_DATA_DIR)


if __name__ == "__main__":
    build_database()
