# BigQuery Release Monitor & Sharer

A modern, high-performance web dashboard built with Python Flask and plain vanilla HTML, CSS, and JavaScript. The application fetches, parses, and monitors the official [Google Cloud BigQuery Release Notes](https://docs.cloud.google.com/feeds/bigquery-release-notes.xml) feed, providing a curated dark theme reader interface and a smart Twitter (X) composer to share updates with single-click actions.

## Key Features

- **GCP-Inspired Design**: Features a premium dark mode layout with custom animated background glows, modern typography (Outfit and Inter), and glowing layout elements.
- **Structured Feed Parsing**: Uses `BeautifulSoup` on the Flask backend to slice release entries into logical blocks (Features, Changes, Issues, Announcements, Breaking Updates) with category pills.
- **Dynamic Stats Bar**: Real-time counter detailing the total number of updates, new features, modifications, and bug fixes/issues.
- **Unified Filter & Search**: Instantly filter release updates by category tags or keywords.
- **Animated Sync Button**: A manual sync control with circular loaders that queries the backend, bypasses cache, and gets the latest notes.
- **Smart Twitter (X) Composer**:
  - Automatically loads selected updates into an interactive X post preview.
  - Implements Twitter's URL-wrapping calculations (treating URLs as exactly 23 characters).
  - Dynamically truncates long updates at word boundaries to fit within the 280-character limit.
  - Includes custom hashtags (`#BigQuery #GoogleCloud #DataEngineering`) and category emojis.
  - Interactive SVG progress ring tracking remaining characters.
  - Integrated copy-to-clipboard functionality and direct intent links to launch the composer on X.

---

## Project Structure

```text
├── app.py                  # Python Flask server, feed caching, and BeautifulSoup parsing
├── templates/
│   └── index.html          # Frontend dashboard structure
├── static/
│   ├── css/
│   │   └── style.css       # Layout variables, animations, dark mode tokens, and responsiveness
│   └── js/
│       └── main.js         # State handling, search matching, and Tweet calculations
├── .gitignore              # Ignores byte-caches, environments (.venv), and configurations
└── README.md               # Project documentation
```

---

## Installation & Setup

### Prerequisites

- Python 3.11 or later
- Git (optional, for version control)

### Step 1: Clone the Repository (or navigate to directory)
```bash
git clone https://github.com/himarashmi/agy-cli-project1.git
cd agy-cli-project1
```

### Step 2: Set up a Virtual Environment
Create and activate a python virtual environment:

**On Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**On macOS/Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
```

### Step 3: Install Dependencies
Install Flask, requests, and beautifulsoup4:
```bash
pip install flask requests beautifulsoup4
```

### Step 4: Run the Application
Launch the Flask development server:
```bash
python app.py
```
By default, the server runs on port `5000` (http://127.0.0.1:5000). You can configure a custom port by setting the `PORT` environment variable:

**On Windows (PowerShell):**
```powershell
$env:PORT="8080"
python app.py
```

**On macOS/Linux:**
```bash
PORT=8080 python app.py
```

---

## How the Tweet Formatting Works

The JavaScript handles length constraints dynamically:
1. Budgets for fixed blocks: emoji category header (e.g., `🚀 BigQuery Feature (July 01, 2026):`) and trailing hashtags (`#BigQuery #GoogleCloud #DataEngineering`).
2. Deducts **23 characters** for the documentation link (the standard length computed by X for any web URL).
3. Slices the remaining text budget safely, appending `...` at the end of the update text if it exceeds the limit.
