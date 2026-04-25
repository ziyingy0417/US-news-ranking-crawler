# U.S. News Graduate Rankings Crawler (Browser Console Version)

A simple tool that collects U.S. News graduate school ranking data into CSV files. You just paste a script into Chrome's console — no Python, no installs, nothing to set up.

## Target Pages

Run the script once on each of these 5 pages:

| Subject | URL |
|---------|-----|
| Physics | https://www.usnews.com/best-graduate-schools/top-science-schools/physics-rankings |
| Chemistry | https://www.usnews.com/best-graduate-schools/top-science-schools/chemistry-rankings |
| Biology | https://www.usnews.com/best-graduate-schools/top-science-schools/biological-sciences-rankings |
| Economics | https://www.usnews.com/best-graduate-schools/top-humanities-schools/economics-rankings |
| Political Science | https://www.usnews.com/best-graduate-schools/top-humanities-schools/political-science-rankings |

## How to Use (about 2–4 min per subject)

### Step 1: Copy the script

Open `crawler.js` and **select all + copy** (Ctrl+A, then Ctrl+C).

### Step 2: Open a ranking page

Go to one of the URLs above in Chrome. If the site asks you to log in, log in first.

### Step 3: Open the console

Press **F12** to open Developer Tools, then click the **Console** tab at the top.

> The first time you paste, Chrome may show a warning that says "allow pasting." If that happens, type `allow pasting` into the console, press Enter, and then paste the script again.

### Step 4: Paste and run

**Paste** (Ctrl+V) the script into the console and press **Enter**.

### Step 5: Wait

A progress box will appear in the bottom-left corner of the page. The script will:

- automatically click **Load More** / **Show More** when those buttons exist
- scroll through the page to trigger any lazy-loaded ranking cards
- do a final bottom-of-page check before saving

Just wait for it to finish.

- It saves automatically when it confirms there are no more schools loading.
- If it seems stuck or is taking too long, you can press **Stop & Save** to save whatever has already been collected.

### Step 6: Check the download

When it finishes, a CSV file will download automatically. The filename looks like `usnews_physics_120schools.csv`.

### Step 7: Repeat for the next subject

Navigate to the next subject URL and **repeat Steps 3–6**. Once you've done all 5, you're done!

## CSV Columns

| Column | Description |
|--------|-------------|
| subject | Subject name (detected automatically from the URL) |
| rank | Ranking (e.g., #1, #5 (tie)) |
| school_name | School or program name |
| location | City, State (e.g., Cambridge, MA) |
| peer_assessment_score | Peer assessment score |
| tie_flag | Whether the rank is tied (TRUE/FALSE) |

## Troubleshooting

**Chrome shows an "allow pasting" warning**
— Type `allow pasting` in the console and press Enter. Then paste the script again.

**Load More only clicks a few times and stops**
— That can be normal. The script may continue by scrolling through the page and collecting lazy-loaded cards. If it exits too early, make sure you are logged in and the page has fully loaded before starting.

**The script seems to keep scanning the page**
— The current crawler does a full sweep and then a final bottom check before saving. Give it a little extra time after the last schools appear. If it still looks stuck, use **Stop & Save**.

**Alert says "No data found"**
— Make sure the page loaded properly. You should see ranking cards on screen before running the script.

**CSV doesn't download**
— Chrome might be blocking automatic downloads. Go to `chrome://settings/content/automaticDownloads` and set it to Allow.

**CSV looks garbled in Excel**
— The file uses UTF-8 encoding with BOM. In Excel, use File > Open (or Data > From Text/CSV) and select UTF-8 encoding.

## Important Notes

- **Don't interact with the tab** while the script is running. Working in other tabs is fine.
- If the U.S. News website changes its layout, the script may stop working. If that happens, let Jina know.
- You need to **paste and run the script separately** for each subject. It cannot do all 5 at once.
- `Stop & Save` is only a fallback. Under normal conditions, the script should save automatically when loading and page sweeping are complete.
