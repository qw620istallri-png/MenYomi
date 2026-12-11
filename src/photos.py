"""Add or refresh dish photos from Wikimedia Commons.

src/photos.json maps a word to the Commons file chosen by hand:
    {"親子丼": {"file": "Oyakodon_003.jpg", "id": "...", "author": "...", "licence": "..."}}
For each entry with no photos/<id>.webp yet, this script reads the author and licence from the
Commons API, downloads the 500 px thumbnail, crops it to 4:3, saves a 480×360 WebP named by the
hash of its bytes, and writes the id back. One request at a time, a pause between them, as Wikimedia asks.

    python src/photos.py            # needs network access to commons.wikimedia.org and Pillow
"""
import hashlib, io, json, re, time, urllib.parse, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
UA = 'MenyomiPhotos/1.0 (https://github.com/qw620istallri-png/menyomi)'

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()

def info(name):
    q = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'prop': 'imageinfo', 'iiprop': 'url|extmetadata',
                                'iiurlwidth': 500, 'iiextmetadatafilter': 'LicenseShortName|Artist', 'titles': 'File:' + name})
    page = next(iter(json.loads(get('https://commons.wikimedia.org/w/api.php?' + q))['query']['pages'].values()))
    ii = page['imageinfo'][0]; meta = ii.get('extmetadata', {})
    author = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', meta.get('Artist', {}).get('value', ''))).strip()
    return ii['thumburl'], author, meta.get('LicenseShortName', {}).get('value', '')

def main():
    from PIL import Image
    path = HERE / 'photos.json'; table = json.loads(path.read_text(encoding='utf-8'))
    out = ROOT / 'photos'; out.mkdir(exist_ok=True); done = {}
    for word, p in table.items():
        if p.get('id') and (out / (p['id'] + '.webp')).exists():
            continue
        if p['file'] in done:
            p.update(done[p['file']]); continue
        thumb, author, licence = info(p['file']); time.sleep(1)
        im = Image.open(io.BytesIO(get(thumb))).convert('RGB'); time.sleep(1)
        w, h = im.size; s = max(480 / w, 360 / h); im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
        x, y = (im.width - 480) // 2, (im.height - 360) // 2; im = im.crop((x, y, x + 480, y + 360))
        buf = io.BytesIO(); im.save(buf, 'WEBP', quality=62); data = buf.getvalue()
        pid = hashlib.sha1(data).hexdigest()[:12]; (out / (pid + '.webp')).write_bytes(data)
        done[p['file']] = dict(id=pid, author=author, licence=licence); p.update(done[p['file']])
        print(word, p['file'], licence)
    path.write_text(json.dumps(table, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')

if __name__ == '__main__':
    main()
