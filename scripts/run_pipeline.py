"""
Convenience runner to execute the full Deloitte Intelligence pipeline:
1. Automated Scraping (`01_scrape_deloitte.py`) - optional --skip-scrape for offline rebuilds
2. AI Processing, Cleaning & Validation (`02_ai_process_and_clean.py`)
3. SQLite Database & Dashboard Export (`03_build_database.py`)
"""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent


def run_step(script_name: str) -> None:
    path = SCRIPTS_DIR / script_name
    print(f"\n=== Running {script_name} ===")
    subprocess.run([sys.executable, str(path)], check=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Deloitte Company Intelligence Pipeline")
    parser.add_argument("--skip-scrape", action="store_true", help="Skip live web scraping and rebuild from existing data/raw/")
    args = parser.parse_args()

    if not args.skip_scrape:
        run_step("01_scrape_deloitte.py")
    run_step("02_ai_process_and_clean.py")
    run_step("03_build_database.py")
    print("\nPipeline finished successfully! Serve the website with: python -m http.server 8000 --directory web")


if __name__ == "__main__":
    main()
