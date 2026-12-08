"""Recover displayed equations and illustrated margins omitted by PDF text reflow."""
import re
from pathlib import Path

import fitz
from PIL import Image

FIGURE = re.compile(r'^图\s*(\d+[.．]\d+\s*[-－–—]\s*\d+)')
CJK = re.compile(r'[\u3400-\u9fff]')
EQUAL = re.compile(r'[=＝≈≃≡∝≤≥≠]')
SPACE = re.compile(r'\s+')
from teaching_edits import EDITED_PAGES


def clean(text):
    return SPACE.sub('', text).replace('－','-').replace('．','.').replace('—','-').replace('–','-')


def page_lines(page):
    result = []
    for block in page.get_text('dict', flags=0)['blocks']:
        for line in block.get('lines', []):
            spans = line['spans']
            text = ''.join(s['text'] for s in spans).strip()
            if text:
                result.append((fitz.Rect(line['bbox']), text, max(s['size'] for s in spans)))
    return result


def image_crop(page, rect, target):
    target.parent.mkdir(parents=True, exist_ok=True)
    pix = page.get_pixmap(matrix=fitz.Matrix(2.2, 2.2), clip=rect & page.rect, alpha=False)
    if pix.width<3 or pix.height<3:
        return False
    Image.frombytes('RGB',(pix.width,pix.height),pix.samples).save(target,quality=87,method=3)
    return True


def add_layout(page, book_id, printed, reading, destination):
    if (book_id, printed) in EDITED_PAGES:
        return reading
    lines = page_lines(page)
    paragraphs = [clean(p) for p in reading['paragraphs']]
    anchors = []
    for box,text,size in lines:
        token=clean(text)
        if 11 <= size <= 25 and len(token)>=5 and CJK.search(token):
            index=next((i for i,p in enumerate(paragraphs) if token in p),None)
            if index is not None: anchors.append((box,index))
    def after(box, fig=''):
        if fig:
            exact=re.compile('图'+re.escape(fig)+r'(?!\d)')
            referred=next((i for i,p in enumerate(paragraphs) if exact.search(p)),None)
            if referred is not None: return referred
        earlier=[(r,i) for r,i in anchors if r.y1<=box.y1+1 and r.x0<box.x1+40 and box.x0<r.x1+40]
        if not earlier: earlier=[(r,i) for r,i in anchors if r.y1<=box.y1+2]
        return max(earlier,key=lambda row:row[0].y1)[1] if earlier else 0

    additions=[]
    def add(kind,box,name,caption,index,text=None):
        target=Path(destination)/'layout'/book_id/(str(printed)+'-'+name+'.webp')
        if not image_crop(page,box,target): return
        item={'kind':kind,'src':book_id+'/'+target.name,'after':index,'caption':caption}
        if text: item['text']=text
        additions.append(item)

    images=[fitz.Rect(x['bbox']) for x in page.get_image_info()]
    clusters=list(page.cluster_drawings())
    illustrations=[r for r in images+clusters if 22<r.width<477 and 19<r.height<350 and r.x0>15 and r.x1<581 and r.y0>27]
    known={clean(f['src'].split('/')[-1].split('.webp')[0]) for f in reading['figures']}
    occupied=[]
    for box,text,size in lines:
        match=FIGURE.match(text)
        if not match or size>10.8: continue
        ident=clean(match[1])
        cx=(box.x0+box.x1)/2
        candidates=[r for r in illustrations if -6<=box.y0-r.y1<=57 and r.x0-24<cx<r.x1+24]
        if not candidates: continue
        # Prefer a complete local illustration to a tiny label near its caption.
        rect=min(candidates,key=lambda r:abs(box.y0-r.y1)+.15*abs((r.x0+r.x1)/2-cx)-min(r.width,160)*.09)
        occupied.append(rect)
        if ident in known: continue
        crop=fitz.Rect(rect.x0-8,rect.y0-10,rect.x1+10,min(box.y0-1,rect.y1+17))
        # Include graph symbols and tick labels that extend beyond their drawn axes.
        for label,value,_ in lines:
            if not CJK.search(value) and len(value)<12 and label.intersects(crop) and label.y1<=box.y0:
                crop |= label
        add('figure',crop,'fig-'+ident,'图 '+ident,after(box,ident))
        known.add(ident)

    # Introductory questions often have an unnumbered photo on the right.
    for r in images:
        if not (r.x0>300 and r.y0<320 and r.width>76 and 55<r.height<250): continue
        if any((r & k).get_area()>min(r.get_area(),k.get_area())*.65 for k in occupied): continue
        if any(FIGURE.match(v) and -8<=b.y0-r.y1<62 and r.x0-25<=b.x0<=r.x1+25 for b,v,_ in lines): continue
        i=next((i for i,p in enumerate(paragraphs) if '？' in p and len(p)>7),None)
        if i is not None:
            add('figure',r,'intro','教材情境图',i)
            break

    seen=[]
    for r,t,size in lines:
        if not (10<=size<=20 and 35<r.y0<757 and EQUAL.search(t) and not CJK.search(t) and len(clean(t))<=95): continue
        if any(r.intersects(k) for k in occupied+seen): continue
        if not any(a.y1<r.y0+4 and r.y0-a.y1<75 and a.x0<r.x1+30 and r.x0<a.x1+30 for a,_ in anchors): continue
        band=fitz.Rect(max(21,r.x0-62),r.y0-10,min(569,r.x1+62),r.y1+11)
        fragments=[(b,u) for b,u,s in lines if b.intersects(band) and not CJK.search(u) and not FIGURE.match(u)
                   and b.y0>=r.y0-12 and b.y1<=r.y1+13 and len(clean(u))<=110 and s<=20]
        rect=fitz.Rect(r)
        for b,_ in fragments: rect |= b
        seen.append(rect)
        caption='教材公式'
        # Straight one-line formulae can also be selected and copied accurately.
        simple=clean(t).replace('＝','=') if len(fragments)==1 and '�' not in t and clean(t) not in ('＝','=') else None
        add('formula',fitz.Rect(rect.x0-4,rect.y0-3,rect.x1+4,rect.y1+3),'eq-'+str(len(seen)),caption,after(r),simple)
    reading['supplements']=additions
    return reading
