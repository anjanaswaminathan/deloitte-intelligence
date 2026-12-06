# Task 7 – Submission & Deployment Guide (Deloitte)

Use the sections below directly when submitting your Stage-X Space assessment.

---

## 1. How to Push to GitHub & Deploy Live (5 Minutes)

### Step A: Push to GitHub
```powershell
cd C:\Users\anju\.gemini\antigravity\scratch\deloitte-intelligence
git init
git add .
git commit -m "Build Deloitte Company Intelligence Platform"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/deloitte-intelligence.git
git push -u origin main
```

### Step B: Deploy Live Website URL (Choose One)
- **Option 1 — Vercel (Recommended, `vercel.json` is already included):**
  1. Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
  2. Vercel automatically reads `vercel.json` (`"outputDirectory": "web"`) and deploys your live site.
- **Option 2 — Netlify Drop (Fastest, zero CLI):**
  1. Go to [app.netlify.com/drop](https://app.netlify.com/drop).
  2. Drag and drop the `web/` folder to get an instant live HTTPS URL.
- **Option 3 — GitHub Pages:**
  1. In GitHub repo Settings → Pages → Source: GitHub Actions (or copy `web/` to `docs/` and select `/docs`).

---

## 2. Short Explanation of the Scraping & Automation Process (Submit Ready)
> To automate data collection without manual entry, `scripts/01_scrape_deloitte.py` queries three complementary public sources:
> 1. **Wikipedia REST & HTML API**: Extracts the corporate summary, structured infobox facts (revenue, headcount, founders, key people), and 44 article sections into `data/raw/wikipedia_deloitte.json`.
> 2. **Wikidata Entity API (`Q491748`)**: Collects machine-readable identifiers, inception year, official websites, and social media handles into `data/raw/wikidata_deloitte.json`.
> 3. **Official Deloitte Global Web Pages (`deloitte.com`)**: Uses `requests` + `BeautifulSoup` across 8 live pages (`about.html`, `governance.html`, `global-impact-report.html`, `services.html`, `alliances.html`, `industries.html`, and executive profile pages) to extract leadership blocks, verified LinkedIn links, service offerings, and alliance details into `data/raw/deloitte_public_pages.json`.

---

## 3. AI Tools & Technologies Used (Submit Ready)
- **Programming & Scraping**: Python 3.12, `requests`, `BeautifulSoup4`, `lxml`
- **AI & Data Processing**: Extractive NLP & rule-based entity extraction (`scripts/02_ai_process_and_clean.py`) with optional live LLM enrichment via **Google Gemini API (`gemini-2.0-flash`)** or **OpenAI API (`gpt-4o-mini`)**, plus `pandas` for normalization, alias deduplication, and validation. Antigravity AI coding assistant was used for end-to-end engineering, verification, and UI architecture.
- **Database & Export**: **SQLite** (`data/deloitte_intelligence.db`) with normalized tables (`leadership`, `services`, `locations`, `company_network`, `financials`, `company_metadata`) plus CSV and JSON exports.
- **Visualization & Website**: HTML5, CSS3, Vanilla JavaScript, **Chart.js 4**, and custom interactive SVG network visualization.

---

## 4. Challenges Faced & How They Were Solved (Submit Ready)
1. **Evolving Deloitte.com URL Paths (HTTP 404s)**: Legacy governance URLs returned 404 during initial scraping. **Solution**: Added fast non-retry handling for 403/404 responses, discovered active profile and governance links directly from `about.html` (`profiles.jucuzoglu+63c9c110.html`, `profiles.anna-marks+62e05061.html`), and achieved 8/8 successful HTTP 200 scrapes.
2. **DTTL Member-Firm Structure & Undisclosed Global CFO/COO**: Deloitte Touche Tohmatsu Limited is a UK private company limited by guarantee whose member firms maintain independent local CFO/COO officers rather than one consolidated public Global CFO/COO. **Solution**: Preserved factual accuracy by avoiding fabricated titles, surfacing publicly disclosed technology & governance leaders (`Bill Briggs`, `John Gray`, `Joe Ucuzoglu`, `Anna Marks`), and explicitly documenting the gap in `data/processed/data_quality_report.json` and the UI's Audit section.
3. **Cross-Source Duplicate Records & Name Variations**: Wikipedia listed `"Joseph B. Ucuzoglu"` / `"Joe Ucuzoglu"` differently from `deloitte.com` promo blocks. **Solution**: Built an alias-normalization and record-merging step in `02_ai_process_and_clean.py` that reduced 26 raw records to 22 clean unique profiles while preserving verified LinkedIn URLs across sources.

---

## 5. How to Capture Dashboard Screenshots for Submission
1. Start the local server:
   ```powershell
   python -m http.server 8000 --directory web
   ```
2. Open `http://localhost:8000` in Chrome/Edge and take screenshots of:
   - Hero Overview & KPI Cards
   - Analytics Section (4 interactive Chart.js charts)
   - Leadership Section (with an Executive Dossier Modal open)
   - Company Network SVG Graph & Alliances
   - Pipeline & AI Audit Section
