# Encodes scripts/.map.png (from build_map_image.mjs) into the web sizes. Called by npm run map-image.
from PIL import Image
import os
im = Image.open('scripts/.map.png').convert('RGB')
out = 'public/img/free-air-map-us'
im.save(f'{out}-1600.webp', 'WEBP', quality=78, method=6)
im.resize((800, 500), Image.LANCZOS).save(f'{out}-800.webp', 'WEBP', quality=78, method=6)
im.save(f'{out}-1600.jpg', 'JPEG', quality=80, optimize=True, progressive=True)
os.remove('scripts/.map.png')
for f in ('-800.webp', '-1600.webp', '-1600.jpg'):
    print(f'{out}{f}', os.path.getsize(out + f) // 1024, 'KB')
