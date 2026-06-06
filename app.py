import os
import re
import time
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# XML feed URL
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache
cache = {
    "data": None,
    "last_fetched": 0
}
CACHE_DURATION = 600  # 10 minutes cache

def fetch_and_parse_feed(force_refresh=False):
    current_time = time.time()
    if not force_refresh and cache["data"] and (current_time - cache["last_fetched"] < CACHE_DURATION):
        return cache["data"], "cache"
    
    req = urllib.request.Request(FEED_URL, headers={'User-Agent': 'Mozilla/5.0'})
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
        
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry in root.findall('atom:entry', ns):
            title = entry.find('atom:title', ns)
            title_text = title.text if title is not None else "Unknown Date"
            
            updated = entry.find('atom:updated', ns)
            updated_text = updated.text if updated is not None else ""
            
            link_elem = entry.find('atom:link', ns)
            link_href = link_elem.attrib.get('href') if link_elem is not None else ""
            
            content_elem = entry.find('atom:content', ns)
            content_text = content_elem.text if content_elem is not None else ""
            
            # Extract tags (headers inside the content, e.g. <h3>Feature</h3>)
            tags = re.findall(r'<h3>(.*?)</h3>', content_text)
            # Normalize tags (e.g. "Feature", "Changed", "Deprecated", "Fix", "Announcements")
            tags = [tag.strip() for tag in tags if tag.strip()]
            if not tags:
                tags = ["General"]
            
            # Parse the content to extract a clean text preview for Twitter sharing
            # Remove HTML tags to create a clean summary
            clean_text = re.sub(r'<[^>]+>', ' ', content_text)
            clean_text = ' '.join(clean_text.split())
            if len(clean_text) > 180:
                summary = clean_text[:177] + "..."
            else:
                summary = clean_text
            
            entries.append({
                'title': title_text,
                'updated': updated_text,
                'link': link_href,
                'content': content_text,
                'summary': summary,
                'tags': list(set(tags))  # unique tags
            })
            
        cache["data"] = entries
        cache["last_fetched"] = current_time
        return entries, "network"
    except Exception as e:
        print(f"Error fetching or parsing feed: {e}")
        # Return stale cache if network fails, or an empty list with error flag
        if cache["data"]:
            return cache["data"], "stale_cache"
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('force_refresh', 'false').lower() == 'true'
    try:
        data, source = fetch_and_parse_feed(force_refresh=force_refresh)
        return jsonify({
            "status": "success",
            "source": source,
            "count": len(data),
            "last_updated": cache["last_fetched"],
            "data": data
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    # Default port 5001 to avoid conflicting with macOS AirPlay Receiver port 5000
    app.run(host='0.0.0.0', port=5001, debug=True)
