import numpy as np
from PIL import Image
for v in 'fb':
    im=Image.open('../r3d11/full4/out_'+v+'.webp').convert('RGBA'); W,H=im.size; w2,h2=W*2//3,round(H*2/3)
    im.resize((w2,h2),Image.LANCZOS).save('out_'+v+'.webp','WEBP',quality=84,method=6)
    lab=Image.open('../r3d11/full4/out_'+v+'_lab.png').convert('RGB')
    lab.resize((w2,h2),Image.NEAREST).save('out_'+v+'_lab.png',optimize=True)
    print(v,w2,h2)
