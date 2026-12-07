#!/usr/bin/env python3
"""Build nlpsum: src/*.html fragments -> full pages, KaTeX rendered at build time, bidi wrapped."""
import json, re, subprocess, sys, os, glob, hashlib

REL = re.compile(r"=|<|>|\\le\b|\\ge\b|\\leq|\\geq|\\approx|\\neq|\\Longrightarrow|\\Rightarrow")
BIG = re.compile(r"\\frac|\\sum|\\prod|\\sqrt")
ASSIGN = re.compile(r"^\s*[\\A-Za-z|_^{}0-9]{1,12}\s*(=|<|>|\\approx)\s*[-+]?(\\pm)?[\d.,{}^ ]{1,12}\s*$")
def isf(t):
    t = t.replace("&lt;", "<").replace("&gt;", ">")
    if "\\cdot" not in t and ASSIGN.match(t): return False
    return bool(REL.search(t)) or (bool(BIG.search(t)) and len(t) > 12)

SRC = "/home/claude/build/src"
OUT = "/home/claude/nlpsum"
WRAP = glob.glob("/root/.claude/skills/synced/*/hebrew-study-guide-builder/scripts/wrap_bidi.py")[0]

pages = []
for f in sorted(glob.glob(SRC + "/*.html")):
    txt = open(f, encoding="utf-8").read()
    m = re.match(r"<!--(\{.*?\})-->\n", txt, re.S)
    meta = json.loads(m.group(1)); meta["body"] = re.sub(r"\$\$(.+?)\$\$", lambda mm: mm.group(0) if "\\begin" in mm.group(1) else "".join("$$" + x.strip() + "$$" for x in mm.group(1).split("\\qquad") if x.strip()), txt[m.end():], flags=re.S)
    pages.append(meta)
pages.sort(key=lambda p: p["order"])
import sys as _s0; _s0.path.insert(0, "/home/claude/build"); import exams_gen
for p in pages:
    if p["file"] == "exams.html":
        p["body"] = re.sub(r"\$\$(.+?)\$\$", lambda mm: mm.group(0) if "\\begin" in mm.group(1) else "".join("$$" + x.strip() + "$$" for x in mm.group(1).split("\\qquad") if x.strip()), exams_gen.body(), flags=re.S)

# ---- KaTeX: collect every $$..$$ and $..$ and render in one node call ----
DISP = re.compile(r"\$\$(.+?)\$\$", re.S)
INL = re.compile(r"(?<![\\$])\$(?!\$)(.+?)(?<!\\)\$")
exprs = []
for p in pages:
    for m in DISP.finditer(p["body"]): exprs.append([m.group(1), True])
    tmp = DISP.sub("", p["body"])
    for m in INL.finditer(tmp): exprs.append([m.group(1), isf(m.group(1))])
uniq = {json.dumps(e): e for e in exprs}
open("/tmp/kx.json", "w").write(json.dumps(list(uniq.values())))
import html as _h
for e in uniq.values(): pass
js = """
const katex=require('/home/claude/build/node_modules/katex');const fs=require('fs');
const xs=JSON.parse(fs.readFileSync('/tmp/kx.json','utf8'));const un=t=>t.replace(/&gt;/g,'>').replace(/&lt;/g,'<').replace(/&amp;/g,'&');const out={};let bad=0;
for(const [t,d] of xs){try{out[JSON.stringify([t,d])]=katex.renderToString(un(t),{displayMode:d,throwOnError:true,output:'html',strict:false});}
catch(e){bad++;console.error('KATEX ERROR:',t,e.message);out[JSON.stringify([t,d])]='<span style="color:red">'+t+'</span>';}}
fs.writeFileSync('/tmp/kx_out.json',JSON.stringify(out));if(bad)process.exit(1);
"""
open("/tmp/kx.js", "w").write(js)
r = subprocess.run(["node", "/tmp/kx.js"], capture_output=True, text=True)
if r.returncode: print(r.stderr); sys.exit(1)
R = json.load(open("/tmp/kx_out.json"))

def K(x): return json.dumps(x, ensure_ascii=False, separators=(",", ":"))
import sys as _s; _s.path.insert(0, "/home/claude/build"); import glossary
def render(body):
    body = re.sub(r"\{\{svg:(\w+)\}\}", lambda m: open("/home/claude/build/svg/"+m.group(1)+".svg", encoding="utf-8").read(), body)
    body = DISP.sub(lambda m: '<div class="fx math">' + R[K([m.group(1), True])] + "</div>", body)
    body = re.compile(INL.pattern + r"([.,;:](?![\d]))?").sub(lambda m: ('<span class="mblk">' + R[K([m.group(1), True])] + "</span>" if isf(m.group(1)) else '<span class="ltr math">' + R[K([m.group(1), False])] + "</span>" + (m.group(2) or "")), body)
    return body

def ver(f):
    return hashlib.md5(open(os.path.join(OUT, f), "rb").read()).hexdigest()[:8]

HEAD = """<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title} — סיכום עיבוד שפה טבעית</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700;800&family=Suez+One&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="katex/katex.min.css">
<style>.katex{{direction: ltr !important}}</style>
<link rel="stylesheet" href="guide.css?v={cv}">
<script data-goatcounter="https://eliorch.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
<!-- mta-theme --><link rel="stylesheet" href="../main/site-theme.css"><script src="../main/site-theme.js" data-course="nlp" data-fam="db" data-footer="body"{extra}></script><!-- /mta-theme -->
</head>
<body class="{bcls}">
<div class="layout">
<main>
{chap}<div class="wrap">
"""
FOOT = """{pager}
</div>
</main>
</div>
<script src="guide.js?v={jv}"></script>
</body>
</html>
"""
chapters = [p for p in pages if p["file"] != "index.html"]
n_topics = sum(1 for p in chapters if p.get("num"))
for p in pages:
    body = render(glossary.apply(p["body"]) if p["file"] not in ("index.html", "formulas.html") else p["body"])
    if p["file"] == "index.html":
        chap, extra, bcls = "", ' data-hero="section.hero" data-home-hide=".ixgrid"', "home"
        pager = ""
    else:
        k = chapters.index(p)
        lab = f'פרק {p["num"]} מתוך {n_topics}' if p.get("num") else p.get("kicker", "חזרה")
        chap = f'<header class="chap"><div class="chapmid"><div class="chapnum">{lab}</div><div class="chaptitle">{p["title"]}</div></div></header>\n'
        extra, bcls = "", "chapter pg-" + p["file"][:-5]
        prev = chapters[k - 1] if k > 0 else None
        nxt = chapters[k + 1] if k + 1 < len(chapters) else None
        pager = '<nav class="pager">' + (f'<a class="prev" href="{prev["file"]}"><span>→ הקודם</span>{prev["title"]}</a>' if prev else "") + \
                (f'<a class="next" href="{nxt["file"]}"><span>הבא ←</span>{nxt["title"]}</a>' if nxt else "") + "</nav>"
    html = HEAD.format(title=p["title"], cv=ver("guide.css"), extra=extra, bcls=bcls, chap=chap) + body + FOOT.format(pager=pager, jv=ver("guide.js"))
    open(os.path.join(OUT, p["file"]), "w", encoding="utf-8").write(html)

files = [os.path.join(OUT, p["file"]) for p in pages]
r = subprocess.run(["python3", WRAP] + files, capture_output=True, text=True)
print(r.stdout[-600:], r.stderr[-600:])
print("built", len(pages), "pages")
