# Cuts the parts of the screenshots that the slides and the page use.
# Slides get a JPEG at full size, the page a smaller WebP.
import json, sys
from PIL import Image
W, IMG = sys.argv[1], sys.argv[2]
for c in json.load(open(W + 'crops.json')):
    im = Image.open(W + 'shots/' + c['img'] + '.png').convert('RGB')
    x, y, w, h = [int(round(v * 2)) for v in c['crop']]
    im = im.crop((x, y, x + w, y + h))
    im.save(W + 'crops/' + c['name'] + '.jpg', quality=90)
    if im.width > 1800:
        im = im.resize((1800, round(im.height * 1800 / im.width)), Image.LANCZOS)
    im.save(IMG + c['name'] + '.webp', quality=82, method=6)
