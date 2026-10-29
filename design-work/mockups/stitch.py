# usage: python -I stitch.py out.png cols url1 url2 ...   (downloads Figma screenshot URLs, lays them out in a grid)
import sys, subprocess, io
from PIL import Image
out, cols, urls = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [Image.open(io.BytesIO(subprocess.run(['curl', '-sfL', u], capture_output=True).stdout)).convert('RGB') for u in urls]
w, h = ims[0].size; g = 24; rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * w + (cols - 1) * g, rows * h + (rows - 1) * g), (217, 217, 220))
for i, im in enumerate(ims): sheet.paste(im, ((i % cols) * (w + g), (i // cols) * (h + g)))
sheet.save(out); print(sheet.size)
