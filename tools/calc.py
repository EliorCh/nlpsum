import math, re, itertools, json
from fractions import Fraction as F
from collections import Counter

def med(a, b, ins=1, dele=1, sub=2):
    M, N = len(a), len(b)
    D = [[0]*(N+1) for _ in range(M+1)]
    for i in range(M+1): D[i][0] = i*dele
    for j in range(N+1): D[0][j] = j*ins
    for i in range(1, M+1):
        for j in range(1, N+1):
            D[i][j] = min(D[i-1][j]+dele, D[i][j-1]+ins, D[i-1][j-1] + (0 if a[i-1]==b[j-1] else sub))
    return D[M][N]

print("== MED (1,1,2)")
for a,b in [("book","back"),("faculty","facility"),("innovation","notation"),("comparison","comprehension"),
            ("display","playdate"),("innovation","annotation"),("production","comprehension"),
            ("intention","execution"),("flat","cat"),("graffe","giraffe"),("graffe","graft"),("graffe","grail"),
            ("kitten","sitting"),("sunday","saturday"),("leda","deal"),("drive","brief"),("drive","divers"),
            ("language","languages"),("parsing","passing"),("tagging","bagging"),("token","taken"),
            ("corpus","corpora"),("stone","tones"),("listen","silent"),("bigram","trigram"),("smoothing","soothing")]:
    print(a,b, med(a,b), "lev:", med(a,b,1,1,1))

print("== review bigram")
txt = """A very high quality movie that doesn't fit well in any single genre, brings together a superb cast, gives
them a superb story, and probably lets you down at the end. If you liked the first one, you probably will
like this one even though it is not nearly as funny as the first. Overall, this is a decent story about loss,
recovery, and learning to move on again."""
toks = re.findall(r"[A-Za-z']+", txt.replace("’","'"))
low = [t.lower() for t in toks]
print(len(low), low)
uc = Counter(low); bc = Counter(zip(low, low[1:]))
def bp(s, start_uni=True):
    w = s.split()
    terms = []
    if start_uni: terms.append((w[0], F(uc[w[0]], len(low))))
    for x,y in zip(w,w[1:]):
        terms.append((f"{y}|{x}", F(bc[(x,y)], uc[x])))
    p = F(1)
    for _,v in terms: p*=v
    return terms, p
for s in ["you probably will like this one","as funny as the first"]:
    t,p = bp(s, False); print(s, "no-start:", [(a,str(b)) for a,b in t], p)
    t,p = bp(s, True); print(s, "with unigram start:", [(a,str(b)) for a,b in t], p)
for w in ["you","probably","will","like","this","one","as","funny","the","first","a","superb","story"]:
    print(w, uc[w])

print("== confusion")
C = [[50,10,10],[20,50,20],[5,5,50]]
tot = sum(map(sum,C)); print("total",tot)
for k,n in enumerate("ABC"):
    col = sum(C[i][k] for i in range(3)); row = sum(C[k])
    p = F(C[k][k],col); r = F(C[k][k],row); f1 = 2*p*r/(p+r)
    print(n, "P",C[k][k],"/",col, float(p), "R",C[k][k],"/",row, float(r), "F1", float(f1))
print("acc", sum(C[i][i] for i in range(3)), "/", tot, sum(C[i][i] for i in range(3))/tot)

print("== NB")
neg = 0.6*(2*2*1)/34**3; pos = 0.4*(1*1*2)/29**3
print(neg, pos)

print("== chi2")
print((5-20)**2/20 + (35-20)**2/20 + (495-480)**2/480 + (465-480)**2/480)

print("== tf-idf")
idf = {"vehicle":math.log10(1000/40),"astronomy":math.log10(1000/14),"inflation":math.log10(1000/27),"the":0,"good":math.log10(1000/850)}
print({k:round(v,3) for k,v in idf.items()})
cnt = {"vehicle":[4,6,1,0],"astronomy":[0,0,12,0],"inflation":[1,0,0,15]}
for w,c in cnt.items():
    print(w,[round(math.log10(x+1)*idf[w],3) for x in c])

print("== word cosine (pie,data,computer)")
V = {"cherry":[442,8,2],"digital":[5,1683,1670],"information":[5,3982,3325]}
def cos(a,b): return sum(x*y for x,y in zip(a,b))/math.sqrt(sum(x*x for x in a))/math.sqrt(sum(y*y for y in b))
for a,b in [("cherry","information"),("digital","information"),("cherry","digital")]:
    print(a,b,round(cos(V[a],V[b]),4))
print("dot cherry.info", sum(x*y for x,y in zip(V["cherry"],V["information"])))
for k,v in V.items(): print(k, round(math.sqrt(sum(x*x for x in v)),2))

print("== softmax")
def sm(v,T=1):
    e=[math.exp(x/T) for x in v]; s=sum(e); return [x/s for x in e]
print([round(x,3) for x in sm([0.35,-0.75,1.27])])
print("T1",[round(x,3) for x in sm([0,1,2],1)], "T2",[round(x,3) for x in sm([0,1,2],2)], "T0.5",[round(x,3) for x in sm([0,1,2],0.5)])
print("CE uniform10", -math.log(0.1), -math.log10(0.1), -math.log2(0.1))

print("== Markov chain")
T = {"HOT":{"HOT":.6,"WARM":.3,"COLD":.1},"WARM":{"HOT":.3,"WARM":.6,"COLD":.1},"COLD":{"HOT":.1,"WARM":.1,"COLD":.8}}
pi = {"HOT":.1,"WARM":.7,"COLD":.2}
for seq in [["HOT","WARM","WARM","HOT"],["HOT","COLD","HOT","COLD"],["COLD","COLD","COLD","COLD"],["WARM","WARM","HOT","COLD"]]:
    p_noinit = 1
    for a,b in zip(seq,seq[1:]): p_noinit*=T[a][b]
    print(seq, "given start:", round(p_noinit,6), "with pi:", round(pi[seq[0]]*p_noinit,6))

print("== HMM counts")
sents = ["I/O am/O a/O huge/O fan/NOUN of/O this/O team/NOUN ./O",
 "Will/O you/O go/VERB to/O their/O game/NOUN tomorrow/NOUN at/O the/O stadium/NOUN ?/O",
 "This/O team/NOUN won/VERB seven/O games/NOUN last/O season/NOUN ./O"]
tags = ["NOUN","VERB","O"]
trans = Counter(); tc = Counter(); init = Counter(); emis = Counter()
for s in sents:
    pr = [tuple(x.rsplit("/",1)) for x in s.split()]
    init[pr[0][1]] += 1
    for (w,t) in pr: tc[t]+=1; emis[(t,w.lower())]+=1
    for (w1,t1),(w2,t2) in zip(pr,pr[1:]): trans[(t1,t2)]+=1
print("tagcounts", tc, "init", init)
for a in tags:
    row = [trans[(a,b)] for b in tags]; tot_out = sum(row)
    print(a, row, "out-total", tot_out, "C(tag)", tc[a], [f"{r}/{tot_out}" for r in row],
          "add1:", [round((r+1)/(tot_out+3),3) for r in row])
print("emis NOUN", {w:c for (t,w),c in emis.items() if t=="NOUN"})
print("emis VERB", {w:c for (t,w),c in emis.items() if t=="VERB"})
print("vocab size", len({w for (t,w) in emis}))

print("== CKY")
G = {("A","B"):["S","T"],("X","B"):["S","T"],("A","T"):["X"]}
lex = {"a":["A"],"b":["B"]}
def cky(s):
    n=len(s); tab={}
    for i,c in enumerate(s): tab[(i,i+1)]=set(lex[c])
    for L in range(2,n+1):
        for i in range(0,n-L+1):
            j=i+L; cell=set()
            for k in range(i+1,j):
                for B_ in tab[(i,k)]:
                    for C_ in tab[(k,j)]:
                        cell |= set(G.get((B_,C_),[]))
            tab[(i,j)]=cell
    return tab
for s in ["aaabb","aaabbb","ab","aabb"]:
    t=cky(s); n=len(s)
    print(s, "accept" if "S" in t[(0,n)] else "reject")
    for L in range(1,n+1):
        print(" L",L,[sorted(t[(i,i+L)]) for i in range(n-L+1)])

print("== PCFG")
print(1.0*0.2*0.7*0.7*0.4*0.01*1.0*1.0*0.01, 1.0*0.2*0.3*0.7*1.0*1.0*0.01*0.7*0.01)

print("== Shannon")
print(-(0.5*math.log(0.5)+0.3*math.log(0.3)+0.2*math.log(0.2)))

print("== Bayes party", F(1,2)*F(1,60000)/F(1,20))
print("== dice X=4", F(3,36), "X=7", F(6,36))
print("== Heaps k=30,b=0.7 N=1e6:", 30*1e6**0.7, " N=4e6:", 30*4e6**0.7)
print("== perplexity example")
ps=[0.25,0.33,0.0065,0.52,0.68]
print("BeRP i want chinese food: prod", math.prod(ps), "PP", math.prod(ps)**(-1/len(ps)))
print("P(i want to eat chinese)", 0.25*0.33*0.66*0.28*0.021*0.52)
print("PP uniform 10:", 10)
