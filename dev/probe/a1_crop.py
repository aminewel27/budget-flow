# Taglia le foto lunghe in pezzi alti H px (per guardarle). Uso: python3 a1_crop.py file.png [H]
import sys
from PIL import Image
f=sys.argv[1];H=int(sys.argv[2]) if len(sys.argv)>2 else 1400
im=Image.open(f);w,h=im.size;n=0
for y in range(0,h,H):
  im.crop((0,y,w,min(h,y+H))).save(f[:-4]+f'_p{n}.jpg',quality=80);n+=1
print(n)
