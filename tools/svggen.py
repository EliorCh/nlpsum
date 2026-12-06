import math
def plot(fn, xs, ys, xl, yl, title, w=340, h=230, logx=False, logy=False, pts=None, xt=None, yt=None, cls="hyp"):
    L,R,T,B=50,15,22,40
    X=lambda x:L+(w-L-R)*(x-xs[0])/(xs[1]-xs[0]); Y=lambda y:h-B-(h-T-B)*(y-ys[0])/(ys[1]-ys[0])
    s=f'<g><rect class="pbg" x="{L}" y="{T}" width="{w-L-R}" height="{h-T-B}"/>'
    for t,lab in (xt or []): s+=f'<line class="pgrid" x1="{X(t):.1f}" y1="{T}" x2="{X(t):.1f}" y2="{h-B}"/><text class="tick" x="{X(t):.1f}" y="{h-B+15}" font-size="11" text-anchor="middle">{lab}</text>'
    for t,lab in (yt or []): s+=f'<line class="pgrid" x1="{L}" y1="{Y(t):.1f}" x2="{w-R}" y2="{Y(t):.1f}"/><text class="tick" x="{L-5}" y="{Y(t)+4:.1f}" font-size="11" text-anchor="end">{lab}</text>'
    s+=f'<rect class="pfr" x="{L}" y="{T}" width="{w-L-R}" height="{h-T-B}"/>'
    N=200; P=[]
    for i in range(N+1):
        x=xs[0]+(xs[1]-xs[0])*i/N; y=fn(x)
        if ys[0]<=y<=ys[1]*1.0001: P.append(f'{X(x):.1f},{Y(y):.1f}')
    s+=f'<polyline class="crv {cls}" points="{" ".join(P)}"/>'
    for (x,y) in (pts or []): s+=f'<circle class="pd" cx="{X(x):.1f}" cy="{Y(y):.1f}" r="3.5"/>'
    s+=f'<text x="{(L+w-R)/2}" y="{h-6}" font-size="12" text-anchor="middle" class="tmut">{xl}</text>'
    s+=f'<text x="12" y="{(T+h-B)/2}" font-size="12" text-anchor="middle" class="tmut" transform="rotate(-90 12 {(T+h-B)/2})">{yl}</text>'
    s+=f'<text x="{(L+w-R)/2}" y="14" font-size="13" text-anchor="middle" font-weight="700">{title}</text></g>'
    return s
# Zipf from the slide table (percent frequency vs rank)
data=[(1,6.4),(2,3.9),(3,2.9),(4,2.2),(5,2.1),(6,1.9),(7,1.2)]
a=6.5
z1=plot(lambda r:a/r,(1,20),(0,7),"rank","frequency %","Zipf: f(r) = a / r",pts=data,xt=[(1,"1"),(5,"5"),(10,"10"),(15,"15"),(20,"20")],yt=[(0,"0"),(2,"2"),(4,"4"),(6,"6")])
z2=plot(lambda lr:math.log10(a)-lr,(0,3.2),(-2.6,1),"log(rank)","log(freq)","log-log: קו ישר עם שיפוע 1-",pts=[(math.log10(r),math.log10(f)) for r,f in data+[(1350,0.00649)]],xt=[(0,"0"),(1,"1"),(2,"2"),(3,"3")],yt=[(-2,"-2"),(-1,"-1"),(0,"0"),(1,"1")])
z2=z2.replace('<g>','<g transform="translate(360,0)">',1)
open("svg/zipf.svg","w").write(f'<svg viewBox="0 0 710 235" role="img" aria-label="חוק Zipf">{z1}{z2}</svg>')
h=plot(lambda n:30*(n*1e6)**0.7/1e6,(0,30),(0,6),"N (מיליוני tokens)","V (מיליוני types)","Heaps: V = k·N^β  (k=30, β=0.7)",w=420,h=240,xt=[(0,"0"),(10,"10"),(20,"20"),(30,"30")],yt=[(0,"0"),(2,"2"),(4,"4"),(6,"6")])
open("svg/heaps.svg","w").write(f'<svg viewBox="0 0 420 240" role="img" aria-label="חוק Heaps" style="max-width:520px">{h}</svg>')
print(30*(30e6)**0.7/1e6)
