import sys,numpy as np
from PIL import Image
S=sys.argv[1];O=sys.argv[2];Q=int(sys.argv[3]);W=int(sys.argv[4])
for n in sys.argv[5:]:
    o=lambda f:np.asarray(Image.open(f"{S}/sp_{n}_{f}.png").convert("RGB")).astype(float)/255
    Image.fromarray((o("far")*255).astype("uint8")).resize((W,W),Image.LANCZOS).save(f"{O}/{n}-far.webp",quality=Q,method=6)
    for l in ("mid","near"):
        b,w=o(l+"_black"),o(l+"_white");top=np.median(w[:20])  # the empty white
        a=np.clip(1-(w-b).mean(2)/top,0,1);a=np.clip((a-.06)/.88,0,1)
        for _ in range(2):  # slivers of grass caught by the clip plane
            k=max(2,a.shape[0]//350);u,d=np.roll(a,k,0),np.roll(a,-k,0);a=np.where(np.maximum(u,d)<.25,0,a)
        c=np.clip(b/np.maximum(a,.05)[...,None],0,1)
        im=Image.fromarray((np.dstack([c,a])*255).astype("uint8"),"RGBA").resize((W,W),Image.LANCZOS)
        im.save(f"{O}/{n}-{l}.webp",quality=Q,method=6,alpha_quality=80)
import os
if os.path.exists(f"{S}/fl_19.png"):
    F=[np.asarray(Image.open(f"{S}/fl_{i:02d}.png").convert("RGB")).astype(float) for i in range(20)]
    w=F[0].shape[0];box=(int(w*.115),int(w*.34),int(w*.475),int(w*.84));fw,fh=180,250
    strip=Image.new("RGB",(fw*16,fh))
    for i in range(16):
        f=F[i]
        if i<4:k=(i+.5)/4;f=F[16+i]*(1-k)+F[i]*k  # ends where it began
        im=np.asarray(Image.fromarray(f.astype("uint8")).crop(box).resize((fw,fh),Image.LANCZOS)).astype(float)
        im[:, :3]*=0;im[:, -3:]*=0;im*=np.clip((fh-np.arange(fh))/40,0,1)[:,None,None]
        strip.paste(Image.fromarray(im.clip(0,255).astype("uint8")),(i*fw,0))
    q=np.asarray(strip).astype(float)/255;a=np.clip(q.max(2)*1.02-.02,0,1);c=np.clip(q/np.maximum(a,.02)[...,None],0,1)
    Image.fromarray((np.dstack([c,a])*255).astype("uint8"),"RGBA").save(f"{O}/flame.webp",quality=74,method=6)
