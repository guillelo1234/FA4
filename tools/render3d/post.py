import sys, os
from PIL import Image
src=os.environ.get('SRC','/tmp/final3d'); dst=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','public','items')
for sub in ('hd','4k'): os.makedirs(f'{dst}/{sub}',exist_ok=True)
for n in sys.argv[1].split(','):
    im=Image.open(f'{src}/{n}.png').convert('RGBA'); bb=im.getbbox()
    if not bb: print('empty',n); continue
    w,h=im.size; cx=(bb[0]+bb[2])/2; cy=(bb[1]+bb[3])/2; side=int(max(bb[2]-bb[0],bb[3]-bb[1])*1.07)
    box=(int(cx-side/2),int(cy-side/2),int(cx-side/2)+side,int(cy-side/2)+side)
    canvas=Image.new('RGBA',(side,side),(0,0,0,0)); canvas.paste(im.crop((max(0,box[0]),max(0,box[1]),min(w,box[2]),min(h,box[3]))),(max(0,-box[0]),max(0,-box[1])))
    for sz,path,q in ((4096,f'{dst}/4k/{n}.webp',88),(2048,f'{dst}/hd/{n}.webp',88),(768,f'{dst}/{n}.webp',90)):
        out=canvas.resize((sz,sz),Image.LANCZOS); out.save(path,'WEBP',quality=q,method=4,exact=True)
    print(n,'ok',os.path.getsize(f'{dst}/4k/{n}.webp')//1024,'KB 4k',os.path.getsize(f'{dst}/{n}.webp')//1024,'KB ui')
