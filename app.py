import os
import re
import html
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup

app = Flask(__name__)

# Simple in-memory cache
cache = {
    "data": None,
    "last_fetched": None
}

def clean_id(text):
    """Generate a clean URL-friendly ID from a text string."""
    return re.sub(r'[^a-zA-Z0-9_-]', '_', text)

def parse_content_html(content_html, date_text):
    """Parse HTML release notes and split them into structured update blocks."""
    if not content_html:
        return []
        
    soup = BeautifulSoup(content_html, 'html.parser')
    updates = []
    
    current_category = "General"
    current_paragraphs = []
    item_index = 0
    
    # Iterate through children of soup body
    for child in soup.children:
        if child.name is None:
            continue
            
        if child.name == 'h3':
            # Save the previous block if we gathered any content for it
            if current_paragraphs:
                content_snippet = "".join(str(p) for p in current_paragraphs)
                text_content = "".join(p.get_text() for p in current_paragraphs)
                
                updates.append({
                    'id': f"{clean_id(date_text)}_{item_index}",
                    'category': current_category,
                    'html': content_snippet,
                    'text': text_content.strip()
                })
                item_index += 1
                current_paragraphs = []
            current_category = child.get_text().strip()
        else:
            current_paragraphs.append(child)
            
    # Save the final block
    if current_paragraphs:
        content_snippet = "".join(str(p) for p in current_paragraphs)
        text_content = "".join(p.get_text() for p in current_paragraphs)
        
        updates.append({
            'id': f"{clean_id(date_text)}_{item_index}",
            'category': current_category,
            'html': content_snippet,
            'text': text_content.strip()
        })
        
    return updates

def fetch_feed():
    """Fetch the BigQuery release notes RSS feed and parse it."""
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    
    try:
        # Fetching XML
        req = urllib.request.Request(
            url, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BigQueryReleaseNotesViewer/1.0'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
    except Exception as e:
        print(f"Error fetching RSS feed: {e}")
        raise RuntimeError(f"Failed to fetch feed from Google: {str(e)}")
        
    try:
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry_elem in root.findall('atom:entry', ns):
            title_elem = entry_elem.find('atom:title', ns)
            updated_elem = entry_elem.find('atom:updated', ns)
            link_elem = entry_elem.find('atom:link[@rel="alternate"]', ns)
            if link_elem is None:
                link_elem = entry_elem.find('atom:link', ns)
            content_elem = entry_elem.find('atom:content', ns)
            
            title_text = title_elem.text if title_elem is not None else "Unknown Date"
            updated_text = updated_elem.text if updated_elem is not None else ""
            link_href = link_elem.attrib.get('href', '') if link_elem is not None else ""
            content_html = content_elem.text if content_elem is not None else ""
            
            # Split parsed HTML content into individual update blocks
            updates = parse_content_html(content_html, title_text)
            
            entries.append({
                'date': title_text,
                'updated': updated_text,
                'link': link_href,
                'updates': updates
            })
            
        return entries
    except Exception as e:
        print(f"Error parsing RSS XML: {e}")
        raise RuntimeError(f"Failed to parse release notes feed: {str(e)}")

@app.route('/')
def index():
    """Render the homepage."""
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    """API endpoint to get parsed release notes."""
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    if force_refresh or cache["data"] is None:
        try:
            notes = fetch_feed()
            cache["data"] = notes
        except Exception as e:
            # Return error if fetch fails and there is no cached data
            if cache["data"] is None:
                return jsonify({"error": str(e)}), 500
            # If we have cache, fallback to cache but log the warning
            print(f"Fetch failed: {e}. Falling back to cached data.")
            
    return jsonify(cache["data"])

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(debug=True, host='127.0.0.1', port=port)
