# Deloitte Company Intelligence Platform

**Stage-X Space — Practical Technical Assessment (Data Analyst)**  
Target Company: **Deloitte Touche Tohmatsu Limited (DTTL / Deloitte Global)**

An end-to-end automated company intelligence pipeline and interactive web platform that collects public data from official Deloitte pages, Wikipedia, and Wikidata; cleans, deduplicates, categorizes, and enriches records with AI/NLP; stores structured datasets in SQLite, CSV, and JSON; and presents executive analytics through a responsive web dashboard.

---

## Project Architecture

```text
deloitte-intelligence/
├── data/
│   ├── raw/                          # Raw scraped JSON from Wikipedia, Wikidata & deloitte.com
│   ├── processed/                    # Clean CSV/JSON datasets & data_quality_report.json
│   └── deloitte_intelligence.db      # Normalized SQLite relational database
├── scripts/
│   ├── 01_scrape_deloitte.py         # Task 2: Automated multi-source scraper & API collector
│   ├── 02_ai_process_and_clean.py    # Task 3: AI/NLP extraction, role categorization, dedup & audit
│   ├── 03_build_database.py          # Task 4: SQLite schema builder, SQL aggregations & JSON export
│   └── run_pipeline.py               # Single-command pipeline runner
├── web/                              # Tasks 5 & 6: Interactive Website & Dashboard
│   ├── index.html
│   ├── css/styles.css
│   ├── js/app.js
│   └── data/dashboard_data.json      # Exported directly from SQLite
├── vercel.json                       # One-click Vercel deployment config (outputDirectory: web)
├── requirements.txt
└── SUBMISSION_GUIDE.md               # Task 7 ready-to-submit explanations & deployment steps
```

---

## Quick Start (Local)

1. **Install dependencies** (optional if already installed):
   ```powershell
   pip install -r requirements.txt
   ```
2. **Run the full pipeline** (scrape → AI clean → SQLite → web JSON):
   ```powershell
   python scripts/run_pipeline.py
   ```
   *(Use `--skip-scrape` to rebuild offline from `data/raw/`.)*
3. **Launch the website & dashboard locally**:
   ```powershell
   python -m http.server 8000 --directory web
   ```
   Then open `http://localhost:8000` in your browser.

---

## Key Features Implemented

- **Company Overview & Heritage**: Corporate snapshot (London HQ, US Executive Office, FY2025 US$70.5B revenue, 470,000 workforce, 150+ countries), social links, and 1845–2025 milestone timeline.
- **Interactive Analytics (Chart.js)**:
  - FY2021–FY2025 Revenue & Employee dual-axis growth chart
  - SQL-aggregated Leadership Distribution by Role Category
  - FY2025 Service Line Growth Rates (%)
  - Global Operating Hub Distribution by Region
- **Executive Intelligence & Search**: Live search, role-category & region filters, and clickable executive cards opening verified dossiers with official profile & LinkedIn links.
- **Company Network & Alliances**: Interactive SVG relationship graph + filterable cards across Subsidiaries (`Monitor Deloitte`, `Deloitte Digital`), Member Firms (`Deloitte US`, `Deloitte USI`, `Deloitte Tohmatsu Group`), and Strategic Alliances (`AWS`, `Google Cloud`, `NVIDIA`, `SAP`, `Salesforce`, `ServiceNow`, `Oracle`, `Workday`).
- **Pipeline & AI Audit**: Transparent missing-information report and validation checks (deduplication count, zero nulls, HTTPS verification).
