"""Read-only browser audit of publisher highlight geometry, not verse text.
Requires pillow and playwright. The three owner-approved controls must agree
with iPhone geometry before the bank is measured. No screenshots/text saved.
"""
import argparse
import io
import json
from pathlib import Path
import shutil
import time
from PIL import Image
from playwright.sync_api import sync_playwright, TimeoutError

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://bible.recoveryversion.ru/"
WIDTH, HEIGHT = 340, 480
TARGET = (99, 88, 59)
CONTROLS = {"gen/1/26": (125,366), "gen/2/2": (125,238), "gen/2/18": (125,212)}

def data():
    source=(ROOT/"src/important-verses.js").read_text(encoding="utf-8")
    verses=json.loads(source[source.index("=[")+1:source.rindex("]")+1])
    source=(ROOT/"src/bible-schedule.js").read_text(encoding="utf-8")
    start=source.index("const BOOKS=")+len("const BOOKS=")
    books=json.JSONDecoder().raw_decode(source[start:])[0]
    slugs={b["a"]:b["u"] for b in books}
    return [(v["book"]+" "+v["cv"],slugs[v["book"]]+"/"+v["cv"].replace(":","/")) for v in verses]

def detect(png):
    img=Image.open(io.BytesIO(png)).convert("RGB")
    if img.size!=(WIDTH,HEIGHT):
        raise ValueError("unexpected viewport")
    px=img.load()
    rows=[]
    for y in range(HEIGHT):
        count=sum(max(abs(a-b) for a,b in zip(px[x,y],TARGET))<=3 for x in range(15,325))
        if count>=105:rows.append(y)
    groups=[]
    for y in rows:
        if not groups or y-groups[-1][-1]>2:groups.append([y])
        else:groups[-1].append(y)
    groups=[g for g in groups if g[-1]-g[0]>=25]
    if len(groups)!=1:
        raise ValueError("highlight not unique or not found")
    top,bottom=groups[0][0]-1,groups[0][-1]+2
    if top<3 or bottom>HEIGHT-3:
        raise ValueError("highlight touches viewport edge")
    return top,bottom

def measure(page,path):
    # A real foreign frame with the same sandbox and fixed layout as the app.
    frame=page.frames[1]
    # Do not wait for unrelated scripts/images or tracking requests.
    try:
        response=frame.goto(BASE+path,wait_until="domcontentloaded",timeout=12000)
        if response and response.status>=400:
            raise ValueError("HTTP "+str(response.status))
    except TimeoutError:
        pass
    if not frame.url.startswith(BASE):
        raise ValueError("navigation did not reach publisher: "+frame.url[:100])
    last=None
    for _ in range(12):
        page.wait_for_timeout(400)
        try:
            bounds=detect(page.locator("iframe").screenshot(timeout=5000))
        except ValueError:
            continue
        if bounds==last:
            top,bottom=bounds
            digits=len(path.rsplit("/",1)[1])
            lines=max(1,round((bottom-top-10)/(77/3)))
            return {"top":top,"bottom":bottom,"lines":lines,"mask":{"x":18,"y":top+8,"w":min(34,14+10*(digits-1)),"h":23,"color":"#63583b"}}
        last=bounds
    raise ValueError("highlight did not stabilize")

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--limit",type=int,default=0,help="0 = full bank after control checks")
    parser.add_argument("--out",default="bible-crop-audit.json")
    args=parser.parse_args()
    refs=data()
    report={"version":1,"viewport":[WIDTH,HEIGHT],"total":len(refs),"controls":{},"items":{},"errors":{}}
    def save():
        Path(args.out).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    with sync_playwright() as p:
        chrome=shutil.which("google-chrome") or shutil.which("chromium")
        browser=p.chromium.launch(executable_path=chrome,headless=True,args=["--no-sandbox"])
        context=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=1,color_scheme="dark",is_mobile=True,has_touch=True)
        page=context.new_page()
        page.set_content('<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}iframe{display:block;width:340px;height:480px;border:0}</style><iframe sandbox="allow-scripts allow-same-origin"></iframe>')
        try:
            for path,expected in CONTROLS.items():
                try:
                    result=measure(page,path)
                    report["controls"][path]=result
                    print("CONTROL",path,json.dumps(result),flush=True)
                    if abs(result["top"]-expected[0])>5 or abs(result["bottom"]-expected[1])>5:
                        raise ValueError("different layout from approved phone")
                except Exception as e:
                    report["errors"][path]=str(e).splitlines()[0][:200]
                    print("CONTROL FAILED",path,report["errors"][path],flush=True)
                    return 2
            # Single browser; at most one navigation per second, abort repeated failures.
            failures=0
            for ref,path in (refs[:args.limit] if args.limit else refs):
                started=time.monotonic()
                try:
                    report["items"][path]=report["controls"].get(path) or measure(page,path)
                    failures=0
                    print("MEASURED",path,json.dumps(report["items"][path],separators=(",",":")),flush=True)
                except Exception as e:
                    report["errors"][path]=str(e).splitlines()[0][:200]
                    print("UNRESOLVED",path,report["errors"][path],flush=True)
                    failures+=1
                save()
                if failures>=5:
                    print("Stopped after five consecutive failures",flush=True)
                    break
                time.sleep(max(0,1.0-(time.monotonic()-started)))
            print("SUMMARY",len(report["items"]),"measured of",len(refs),";",len(report["errors"]),"unresolved",flush=True)
            return 0 if len(report["items"])==len(refs) else 3
        finally:
            save()
            browser.close()

if __name__=="__main__":
    raise SystemExit(main())
