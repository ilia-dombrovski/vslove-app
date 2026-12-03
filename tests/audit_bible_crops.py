"""Read-only browser audit of publisher highlight geometry, not verse text.
Requires pillow and playwright. The three owner-approved controls must agree
with iPhone geometry before the bank is measured. No screenshots/text saved.
"""
import argparse
import hashlib
import os
import io
import json
import math
from pathlib import Path
from urllib.parse import urlsplit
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
        count=sum(max(abs(a-b) for a,b in zip(px[x,y],TARGET))<=5 for x in range(15,325))
        if count>=105:rows.append(y)
    groups=[]
    for y in rows:
        if not groups or y-groups[-1][-1]>3:groups.append([y])
        else:groups[-1].append(y)
    groups=[g for g in groups if g[-1]-g[0]>=25]
    if len(groups)!=1:
        raise ValueError("highlight not unique or not found")
    top,bottom=groups[0][0]-1,groups[0][-1]+2
    if top<3 or bottom>HEIGHT-3:
        raise ValueError("highlight touches viewport edge")
    return top,bottom

# Read only numerical geometry in the browser. Do not return or retain verse text.
# A matching numeric token in the first line of the highlighted area is required.
NUMBER_RECT = r"""({number,top,bottom}) => {
  const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  const hits=[];
  while(walk.nextNode()){
    const n=walk.currentNode,m=/^\s*(\d{1,3})(?!\d)/.exec(n.data);
    if(!m||m[1]!==number)continue;
    const start=m[0].length-m[1].length,r=document.createRange();
    r.setStart(n,start);r.setEnd(n,start+m[1].length);
    const b=r.getBoundingClientRect();
    if(b.width>0&&b.height>0&&b.left>=5&&b.left<=55&&b.top>=top&&b.bottom<=Math.min(bottom,top+42))
      hits.push({x:b.left,y:b.top,w:b.width,h:b.height});
  }
  return hits;
}"""

def diagnostics(frame,page,number):
    try:
        # Only computed geometry, styling, counts and numeric marker positions.
        info=frame.evaluate(r"""(number) => {
          const rect=e=>{const b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)]};
          const nodes=[...document.querySelectorAll('body *')], highlights=[], scroll=[], nums=[];
          for(const e of nodes){
            const s=getComputedStyle(e),b=rect(e),cls=typeof e.className==='string'?e.className.slice(0,100):'';
            if(s.backgroundColor!=='rgba(0, 0, 0, 0)'&&b[2]>100)
              highlights.push({tag:e.tagName,cls,b,bg:s.backgroundColor});
            if(e.scrollHeight>e.clientHeight+30&&e.clientHeight>0)
              scroll.push({tag:e.tagName,cls,b,scroll:e.scrollTop,height:e.scrollHeight,overflow:s.overflowY});
          }
          const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
          while(walk.nextNode()){
            const n=walk.currentNode,m=/^\s*(\d{1,3})(?!\d)/.exec(n.data);
            if(!m||m[1]!==number)continue;
            const r=document.createRange(),start=m[0].length-m[1].length;
            r.setStart(n,start);r.setEnd(n,start+m[1].length);
            const b=r.getBoundingClientRect();
            nums.push({tag:n.parentElement.tagName,cls:String(n.parentElement.className).slice(0,100),b:[b.left,b.top,b.width,b.height]});
          }
          return {ready:document.readyState,nodes:nodes.length,width:innerWidth,height:innerHeight,
             highlights:highlights.slice(0,20),scroll:scroll.slice(0,12),nums:nums.slice(0,12)};
        }""",number)
        from collections import Counter
        img=Image.open(io.BytesIO(page.locator("iframe").screenshot(timeout=5000))).convert("RGB")
        info["colors"]=Counter(img.getdata()).most_common(10)
        return info
    except Exception as e:
        return {"error":type(e).__name__}

def measure(page,path):
    # Replace the entire browsing context so a hung navigation cannot leak
    # a previous verse or prevent a real reload of the same URL.
    page.locator("iframe").evaluate("""(e,url)=>{
      const fresh=e.cloneNode(false);fresh.src=url;e.replaceWith(fresh);
    }""",BASE+path)
    last=None
    frame=None
    for _ in range(40):
        page.wait_for_timeout(500)
        frames=page.frames[1:]
        if not frames:continue
        frame=frames[0]
        if frame.url.rstrip("/")!=(BASE+path).rstrip("/"):
            continue
        try:
            png=page.locator("iframe").screenshot(timeout=5000,animations="disabled")
            top,bottom=detect(png)
            hits=frame.evaluate(NUMBER_RECT,{"number":path.rsplit("/",1)[1],"top":top,"bottom":bottom})
            if len(hits)!=1:
                last=None
                continue
            b=hits[0]
            x=max(0,int(b["x"])-2);y=max(top,int(b["y"])-2)
            w=min(WIDTH-x,math.ceil(b["x"]+b["w"]+2)-x)
            h=min(bottom-y,math.ceil(b["y"]+b["h"]+2)-y)
            if w<4 or h<4:continue
            lines=max(1,round((bottom-top-10)/(77/3)))
            result={"top":top,"bottom":bottom,"lines":lines,"mask":{"x":x,"y":y,"w":w,"h":h,"color":"#63583b"}}
            if result==last:
                return result
            last=result
        except (ValueError,TimeoutError):
            last=None
    raise ValueError("highlight/verse number not verified; "+json.dumps(diagnostics(frame,page,path.rsplit('/',1)[1]) if frame else {"frame":"missing"},ensure_ascii=False))

def verified_apply(report,refs,path):
    # Fail closed: no generated data file is replaced on partial or failed audit.
    expected={p for _,p in refs}
    if set(report["items"])!=expected or report["errors"]:
        raise ValueError("Complete successful audit required before applying")
    items={}
    for key,p in report["items"].items():
        if p["lines"]>=15:
            items[key]={"lines":p["lines"],"excluded":True}
            continue
        m=p["mask"]
        if not (1<=p["lines"]<=14 and 0<=p["top"]<p["bottom"]<=HEIGHT and p["bottom"]-p["top"]>=32
                and 0<=m["x"]<m["x"]+m["w"]<=WIDTH and p["top"]<=m["y"]<m["y"]+m["h"]<=p["bottom"]):
            raise ValueError("Invalid measured geometry: "+key)
        items[key]=p
    Path(path).write_text("// Generated from successful geometry measurements; no verse text.\nwindow.OgonekBibleMeasuredCrops="+json.dumps(items,ensure_ascii=False,separators=(",",":"))+";\n",encoding="utf-8")

def network_probe(context,path="1kings/7/7"):
    # Compare publisher top-level navigation with the embedded version.
    # Log only resource origin/path and status, never bodies or query strings.
    page=context.new_page()
    seen=set()
    def event(kind,req,status):
        u=urlsplit(req.url)
        if u.scheme not in ("http","https"):return
        key=(kind,u.netloc,u.path,status,req.resource_type)
        if key in seen:return
        seen.add(key)
        if len(seen)<=80:print("NETWORK",*key,flush=True)
    page.on("requestfailed",lambda req:event("failed",req,req.failure))
    page.on("response",lambda res:event("response",res.request,res.status) if res.request.resource_type in ("document","xhr","fetch","script") else None)
    try:
        try:page.goto(BASE+path,wait_until="domcontentloaded",timeout=12000)
        except TimeoutError:pass
        page.wait_for_timeout(5000)
        print("DIRECT",page.evaluate("""() => ({nodes:document.getElementsByTagName('*').length,scrollY:scrollY,ready:document.readyState})"""),flush=True)
    except Exception as e:print("DIRECT FAILED",type(e).__name__,flush=True)
    finally:page.close()

def valid_item(p):
    if not isinstance(p,dict) or type(p.get("lines")) is not int or p["lines"]<1:
        return False
    if p["lines"]>=15:
        return p.get("excluded") is True
    m=p.get("mask")
    if not isinstance(m,dict):return False
    nums=[p.get("top"),p.get("bottom"),m.get("x"),m.get("y"),m.get("w"),m.get("h")]
    if not all(type(n) is int for n in nums):return False
    return (0<=p["top"]<p["bottom"]<=HEIGHT and p["bottom"]-p["top"]>=32
            and m["w"]>=4 and m["h"]>=4 and 0<=m["x"]<m["x"]+m["w"]<=WIDTH
            and p["top"]<=m["y"]<m["y"]+m["h"]<=p["bottom"]
            and m.get("color")=="#63583b")

def checkpoint(refs,path,resume=True):
    digest=hashlib.sha256(json.dumps(refs,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
    fresh={"version":2,"viewport":[WIDTH,HEIGHT],"bank":digest,"total":len(refs),"controls":{},"items":{},"errors":{}}
    if not resume or not Path(path).exists():return fresh
    old=json.loads(Path(path).read_text(encoding="utf-8"))
    if old.get("version")!=2 or old.get("bank")!=digest or old.get("viewport")!=[WIDTH,HEIGHT]:
        raise ValueError("Checkpoint does not match the current bank/layout; use --fresh or a different --out")
    allowed={p for _,p in refs}
    fresh["items"]={k:v for k,v in old.get("items",{}).items() if k in allowed and valid_item(v)}
    fresh["errors"]={k:str(v)[:3500] for k,v in old.get("errors",{}).items() if k in allowed and k not in fresh["items"]}
    return fresh

def save_report(report,path):
    dest=Path(path);dest.parent.mkdir(parents=True,exist_ok=True)
    temp=dest.with_name(dest.name+".tmp")
    temp.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    os.replace(temp,dest)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--limit",type=int,default=0,help="0 = full bank after control checks")
    parser.add_argument("--out",default="bible-crop-audit.json")
    parser.add_argument("--apply",help="Write measured JS only if every reference passes")
    parser.add_argument("--fresh",action="store_true",help="Do not resume an existing version 2 checkpoint")
    parser.add_argument("--chrome-path",help="Path to installed Chrome or Chromium")
    parser.add_argument("--headed",action="store_true",help="Run with a visible browser on the local computer")
    parser.add_argument("--retries",type=int,default=2,choices=range(1,4))
    parser.add_argument("--passes",type=int,default=5,choices=range(1,11))
    parser.add_argument("--backoff",type=int,default=30,help="Seconds between passes; capped at 5 minutes")
    parser.add_argument("--max-minutes",type=int,default=100)
    parser.add_argument("--probe",default="1kings/7/7",help="Additional publisher verse to test availability")
    args=parser.parse_args()
    refs=data()
    report=checkpoint(refs,args.out,not args.fresh)
    print("RESUME",len(report["items"]),"previously measured of",len(refs),flush=True)
    def save():
        save_report(report,args.out)
    def retry(page,path):
        last=None
        for attempt in range(args.retries):
            try:
                result=measure(page,path)
                if not valid_item(result):raise ValueError("invalid measured geometry")
                return result
            except Exception as e:
                last=e
                if attempt+1<args.retries:page.wait_for_timeout(1000*(attempt+1))
        raise last
    with sync_playwright() as p:
        chrome=args.chrome_path or shutil.which("google-chrome") or shutil.which("chromium")
        browser=p.chromium.launch(channel="chrome" if not chrome else None,executable_path=chrome,headless=not args.headed,args=["--no-sandbox"])
        context=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=1,color_scheme="dark",is_mobile=True,has_touch=True)
        page=context.new_page()
        page.on("requestfailed",lambda req: print("PUBLISHER REQUEST FAILED",req.failure,flush=True) if req.url.startswith(BASE) and req.is_navigation_request() else None)
        # Use the same top-level origin as the actual test app; serve only
        # the small local measurement harness, never copy publisher content.
        harness="https://test.bible-fire.ru/__crop_audit_harness"
        html='<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}iframe{display:block;width:340px;height:480px;border:0}</style><iframe referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin"></iframe>'
        page.route(harness,lambda route:route.fulfill(status=200,content_type="text/html",body=html))
        page.goto(harness,wait_until="domcontentloaded")
        deadline=time.monotonic()+max(1,args.max_minutes)*60
        selected=refs[:args.limit] if args.limit else refs
        try:
            for pass_no in range(1,args.passes+1):
                if time.monotonic()>=deadline:break
                print("PASS",pass_no,"of",args.passes,"; measured",len(report["items"]),"/",len(refs),flush=True)
                # Revalidate controls on each pass. Do not apply a bank whose
                # layout is incompatible with the known correct phone samples.
                report["controls"]={}
                for path,expected in CONTROLS.items():
                    try:
                        result=retry(page,path)
                        if abs(result["top"]-expected[0])>5 or abs(result["bottom"]-expected[1])>5:
                            raise ValueError("different layout from approved phone")
                        report["controls"][path]=result
                        report["items"][path]=result
                        report["errors"].pop(path,None)
                        print("CONTROL",path,json.dumps(result),flush=True)
                    except Exception as e:
                        report["errors"][path]=str(e).splitlines()[0][:3500]
                        print("CONTROL FAILED",path,report["errors"][path],flush=True)
                    save()
                if len(report["controls"])!=len(CONTROLS):
                    # An alternate public verse can distinguish a whole-site
                    # outage from an individual control failure.
                    try:
                        result=retry(page,args.probe)
                        print("PROBE OK",args.probe,json.dumps(result),flush=True)
                    except Exception as e:
                        print("PROBE FAILED",args.probe,str(e).splitlines()[0][:350],flush=True)
                    if pass_no==1:network_probe(context,args.probe)
                    # No unvalidated geometry is published. If no controls
                    # work, avoid hammering the publisher with 1185 requests.
                else:
                    failures=0
                    for ref,path in selected:
                        if time.monotonic()>=deadline:break
                        if path in report["items"]:continue
                        started=time.monotonic()
                        try:
                            result=retry(page,path)
                            report["items"][path]=result
                            report["errors"].pop(path,None)
                            failures=0
                            print("MEASURED",path,json.dumps(result,separators=(",",":")),flush=True)
                        except Exception as e:
                            report["errors"][path]=str(e).splitlines()[0][:3500]
                            print("UNRESOLVED",path,report["errors"][path],flush=True)
                            failures+=1
                        save()
                        if failures>=5:
                            print("Repeated failures; next pass will reopen controls and resume",flush=True)
                            break
                        time.sleep(max(0,1.0-(time.monotonic()-started)))
                    if len(report["items"])==len(refs) and not report["errors"]:
                        if args.apply:verified_apply(report,refs,args.apply)
                        print("SUMMARY",len(report["items"]),"measured of",len(refs),flush=True)
                        return 0
                    if args.limit and all(path in report["items"] for _,path in selected):return 0
                if pass_no<args.passes:
                    delay=min(300,max(5,args.backoff)*pass_no,max(0,deadline-time.monotonic()))
                    print("RETRY PASS IN",round(delay),"seconds",flush=True)
                    time.sleep(delay)
            print("SUMMARY",len(report["items"]),"measured of",len(refs),";",len(report["errors"]),"unresolved",flush=True)
            return 3
        finally:
            save()
            browser.close()

if __name__=="__main__":
    raise SystemExit(main())
