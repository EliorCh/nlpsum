"""Exams page body from the practice bank: question first; hint, what-to-study and solution are closed until opened."""
import json, re

LET = "אבגדהוזח"
EXAMS = [("25A", "בוחן תשפ״ה (7.1.2025)"), ("26A", "בוחן תשפ״ו (29.12.2025)")]


def loc(h):
    return h.replace("../nlpsum/", "").replace(' target="_blank"', "")


def tag(ok):
    return '<span class="tag-t t">נכון</span>' if ok else '<span class="tag-t f">לא נכון</span>'


def block(kind, title, inner):
    return f'<details class="{kind}"><summary>{title}</summary>{inner}</details>'


def learn_html(lk):
    return "<ul>" + "".join(f'<li>{t} <a href="{a}">({sec})</a></li>' for a, sec, t in lk) + "</ul>"


def question(q):
    pts = f" ({q['points']} נק׳)" if q.get("points") else ""
    h = [f'<div class="exq" id="q{q["id"]}"><h3>שאלה {q["num"]}{pts}: {q["title"]}</h3>']
    lk = q.get("learn")
    hints = lambda p: [x for x in p.get("hints", []) if x["label"] == "רמז"]
    if q["type"] == "tf":
        p = q["parts"][0]
        h.append(loc(p["q"]))
        h.append('<ol class="stmts">' + "".join(f"<li>{it['s']}</li>" for it in q["items"]) + "</ol>")
        for x in hints(p): h.append(block("hint", "💡 רמז", x["html"]))
        if lk: h.append(block("learn", "📖 מה צריך ללמוד", learn_html(lk)))
        sol = '<div class="tf">' + "".join(f"{tag(it['a'])}<span><b>{LET[i]}.</b> {it['why']}</span>" for i, it in enumerate(q["items"])) + "</div>" + loc(p.get("sol", ""))
        h.append(block("ans", "פתרון", sol))
    elif q["type"] in ("mcq", "multi"):
        p = q["parts"][0]
        h.append(loc(p["q"]))
        h.append('<ol class="stmts">' + "".join(f"<li>{o}</li>" for o in q["options"]) + "</ol>")
        for x in hints(p): h.append(block("hint", "💡 רמז", x["html"]))
        if lk: h.append(block("learn", "📖 מה צריך ללמוד", learn_html(lk)))
        cor = q["correct"] if isinstance(q["correct"], list) else [q["correct"]]
        h.append(block("ans", "פתרון", f"<p><b>התשובה: {', '.join(LET[i] for i in cor)}</b></p>" + loc(p["sol"])))
    else:
        if q.get("intro"): h.append(loc(q["intro"]))
        multi = len(q["parts"]) > 1
        for k, p in enumerate(q["parts"]):
            h.append(loc(p["q"]))
            for x in hints(p): h.append(block("hint", "💡 רמז", x["html"]))
            if lk and (k == 0 if not multi else k == len(q["parts"]) - 1) and not multi: h.append(block("learn", "📖 מה צריך ללמוד", learn_html(lk)))
            h.append(block("ans", "פתרון" + (f" · {p.get('label', '')}" if multi else ""), loc(p["sol"])))
        if lk and multi: h.append(block("learn", "📖 מה צריך ללמוד", learn_html(lk)))
    h.append("</div>")
    return "\n".join(h)


def body():
    qs = json.load(open("/home/claude/build/bank_raw.json"))
    out = ['<p class="lede">שני בחני האמצע של השנים הקודמות, כל שאלה עם כל הנתונים שלה. כדאי לנסות לבד קודם: מתחת לכל שאלה יש רמז, הפניה למה שצריך ללמוד כדי לפתור אותה, ורק בסוף הפתרון המלא. בשני הבחנים: שעה אחת, עמוד נוסחאות אחד ומחשבון, 10 שאלות. ב<a href="../nlpque/">אתר התרגול</a> אותן שאלות עם בדיקה אוטומטית, ועוד שאלות באותו סגנון.</p>',
           '<div class="row noprint" style="margin:6px 0 14px"><button type="button" class="btn ghost" onclick="document.querySelectorAll(\'details.ans\').forEach(d=>d.open=true)">לפתוח את כל הפתרונות</button><button type="button" class="btn ghost" onclick="document.querySelectorAll(\'details\').forEach(d=>d.open=false)">לסגור הכול</button></div>']
    for code, label in EXAMS:
        out.append(f'<section id="y{code}"><h2>{label}</h2>')
        out += [question(q) for q in qs if q["exam"] == code]
        out.append("</section>")
    return "\n".join(out)
