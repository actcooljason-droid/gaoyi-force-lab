"""Produce reflowable textbook extracts and individually cropped source figures."""
import re, json
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
import fitz
from teaching_edits import EDITED_PAGES, SPARSE_FIGURES
from build_sources import DEST, BOOKS, read, write_module

def render_crop(page, box, path, erase=()):
    if path.exists(): return
    path.parent.mkdir(parents=True,exist_ok=True)
    p=page.get_pixmap(matrix=fitz.Matrix(2,2),clip=fitz.Rect(box),alpha=False)
    im=Image.frombytes('RGB',(p.width,p.height),p.samples)
    for area in erase:
        im.paste('white',tuple(round((v-box[i%2])*2) for i,v in enumerate(area)))
    im.save(path,quality=88,method=3)

def content(page):
    return [l for b in page.get_text('dict',flags=0)['blocks'] for l in b.get('lines',[])]

def plain(line):
    return ''.join(s['text'] for s in line['spans']).strip()

def norm(s):
    s=s.replace('\u3000',' ').replace('\xad','').replace('⸺','——')
    return re.sub(r'(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])','',s.strip())

def text_with_exponents(line):
    spans=line['spans'];text=''
    largest=max(s['size'] for s in spans)
    bases=[s['origin'][1] for s in spans if s['size']>=largest-.5]
    baseline=sorted(bases)[len(bases)//2]
    normal='0123456789-−+'
    for span in spans:
        v=span['text'];dy=span['origin'][1]-baseline
        if v.strip() and all(c in normal for c in v.strip()) and span['size']<largest*.82 and abs(dy)>1:
            chars='⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁻⁺' if dy<0 else '₀₁₂₃₄₅₆₇₈₉₋₋₊'
            v=v.strip().translate(str.maketrans(normal,chars))
        text+=v
    return text.strip()

def body_lines(page):
    # The PDF may split a single printed row immediately before an exponent.
    # Retain adjacent non-Chinese fragments (units, exponents and trailing brackets).
    result=[]
    for block in page.get_text('dict',flags=0)['blocks']:
        rows=[]
        for line in block.get('lines',[]):
            x,y,x2,y2=line['bbox']
            prev=rows[-1] if rows else None
            if prev and abs((prev['bbox'][1]+prev['bbox'][3])/2-(y+y2)/2)<4 and -3<=x-prev['bbox'][2]<=8:
                prev['spans']+=line['spans']; prev['bbox']=(prev['bbox'][0],min(y,prev['bbox'][1]),x2,max(y2,prev['bbox'][3]))
            else: rows.append({'bbox':line['bbox'],'spans':list(line['spans'])})
        result.extend(rows)
    return result

def extract_reading(page,book,pn):
    lines=content(page); paragraphs=[];pending='';prev=None
    def flush():
        nonlocal pending
        if pending.strip(): paragraphs.append(norm(pending))
        pending=''
    for l in body_lines(page):
        spans=l['spans']; size=max(s['size'] for s in spans);v=text_with_exponents(l); x,y,x2,y2=l['bbox']
        if not (11.2<=size<=24.6 and 36<y<765 and re.search('[\u3400-\u9fff]',v) and '�' not in v):continue
        if not any(re.search('FZ|STSong|SimSun|Song|Hei|Kai',s['font']) for s in spans):continue
        if re.match(r'^(图|表)\s*\d',v) and len(v)<28:continue
        if re.search('练习与应用|复习与提高',v): continue
        if prev and (y<prev[1]-4 or y-prev[1]>31 or (x>prev[0]+13 and pending[-1:] in '。？；！）”') or size>=13.5 or prev[2]>=13.5): flush()
        pending+=v
        prev=(x,y,size)
    flush()
    for i in range(1,len(paragraphs)):
        if paragraphs[i]=='问题' and paragraphs[i-1].endswith('？'):
            paragraphs[i-1],paragraphs[i]=paragraphs[i],paragraphs[i-1]
    figures=[]
    for l in lines:
        t=norm(plain(l)); m=re.match(r'^图\s*(\d+\.\d+\s*[-－]\s*\d+)(?:\s|$)',t)
        if not m or max(s['size'] for s in l['spans'])>10:continue
        name=re.sub(r'\s','',m[1]).replace('－','-')
        x,y,x2,y2=l['bbox'];center=(x+x2)/2
        eligible=[]
        for im in page.get_image_info():
            r=fitz.Rect(im['bbox'])
            if 28<r.width<440 and 28<r.height<350 and -8<y-r.y1<31 and r.x0-10<center<r.x1+10:eligible.append(r)
        if not eligible:
            for r in page.cluster_drawings(x_tolerance=5,y_tolerance=5):
                if 38<r.width<380 and 24<r.height<260 and 0<y-r.y1<28 and r.x0-20<center<r.x1+20:
                    # Exclude the text-shaped publisher watermark from geometry clusters.
                    if r.y0<535 and r.y1>610 and r.width>200:continue
                    eligible.append(r)
        if eligible:
            r=min(eligible,key=lambda r:abs(r.y1-y)); r=fitz.Rect(r.x0-5,r.y0-7,r.x1+5,min(y-1,r.y1+7)) & page.rect
            dest=DEST/'figures'/book/f'{name}.webp';render_crop(page,r,dest);figures.append({'src':f'{book}/{name}.webp','caption':t})
    return {'page':pn,'paragraphs':paragraphs,'figures':figures}

def build_book(book):
    d=fitz.open(BOOKS/book['filename'])
    for s in [s for s in read('sources.json')['sections'] if s['book_id']==book['id']]:
        pages=[];off=s['pdf_start']-s['printed_start']
        for n in range(s['pdf_start'],s['pdf_end']+1):
            pg=d[n-1]; printed=n-off
            if (book['id'],printed) in EDITED_PAGES:
                info={'page':printed,'adapted':True,'paragraphs':EDITED_PAGES[book['id'],printed],'figures':[]}
            else:
                info=extract_reading(pg,book['id'],printed)
                if (DEST/'source_layout.py').exists():
                    from source_layout import add_layout
                    info=add_layout(pg,book['id'],printed,info,DEST)
            if info['paragraphs'] or info['figures'] or info.get('supplements'):pages.append(info)
            # The mixed final page can still contain the end of the explanatory text.
            if '练习与应用' in re.sub(r'\s','',pg.get_text()):break
        write_module(DEST/'readings'/f"{s['id']}.mjs",pages)

PRACTICE={'B1-1-1':(14,14),'B1-1-2':(19,20),'B1-1-3':(26,26),'B1-1-4':(31,31),'B1-1':(33,34),
'B1-2-1':(38,38),'B1-2-2':(41,41),'B1-2-3':(46,46),'B1-2-4':(53,53),'B1-2':(54,55),
'B1-4-1':(87,87),'B1-4-2':(92,93),'B1-4-3':(98,98),'B1-4-4':(103,103),'B1-4-5':(107,108),'B1-4-6':(112,112),'B1-4':(113,115)}
# Crops are confined to source illustrations or data tables. No exercise uses a page image as its stem.
FIG={
'1.2-10':(20,61,130,273,169),'1.2-11':(20,331,73,510,180),'1.2-12':(20,473,187,537,322),
'1.3-8':(26,114,172,232,207),'1.3-9':(26,301,114,536,221),'1.4-6':(31,352,382,506,546),
'1-2':(34,91,286,249,411),'1-3':(34,98,492,247,620),'1-4':(34,349,173,490,274),
'2.1-4':(38,319,473,528,504),'2.2-6':(41,343,590,504,743),
'2.4-8':(53,85,528,179,731),'2.4-9':(53,184,526,282,731),'2.4-10':(53,356,525,497,730),
'2-1':(54,61,597,277,655),'2-3':(55,313,501,527,620),
'4.2-6':(93,318,125,533,195),'4.2-7':(93,327,336,513,509),'表3':(93,65,74,285,265),'表6':(93,65,532,537,625),
'4-1':(113,98,480,247,546),'4-2':(113,366,227,491,314),'4-3':(113,313,487,532,586),
'4.3-8':(98,316,631,526,715),'4.5-6':(107,351,664,472,731),'4.5-8':(108,351,360,488,439),
'4-4':(114,450,247,535,392),'4-5':(114,207,509,260,621),'4-6':(114,359,631,476,685),
'4-7':(115,204,412,276,657),'4-8':(115,358,269,497,315),'4-9':(115,356,599,502,669)}
# Illustrations also accompany qualitative questions and their original examples.
FIG.update({
    '1.1-3': (14, 436, 332, 528, 482),
    '1.3-10': (26, 82, 412, 531, 480),
    '1.4-5': (31, 330, 609, 587, 830),
    '2.2-4': (41, 78, 445, 273, 572),
    '2.2-5': (41, 406, 246, 591, 392),
    '2.3-6': (46, 41, 684, 546, 826),
    '1-1': (33, 80, 455, 267, 575),
    '1-5': (34, 295, 456, 535, 572),
    '2-2': (54, 322, 130, 498, 307),
    '4.2-2': (90, 91, 274, 506, 400),
    '4.5-7': (108, 59, 217, 277, 350),
})
EXTRAS={'B1-4-2':{1:['表3'],2:['表6']}}
def build_practice():
    d=fitz.open(BOOKS/read('sources.json')['books'][0]['filename'])
    for name,(n,x,y,x2,y2) in FIG.items():
        erase=[(394,503,438,509)] if name=='4.2-7' else []
        render_crop(d[n+4],(x,y,x2,y2),DEST/'practice-figures'/f'{name}.webp',erase)
    for id,(start,end) in PRACTICE.items():
        qs=[];current=None;group='A';expected=1
        for n in range(start,end+1):
            page=d[n+4]; lines=[]
            for b in page.get_text('dict',flags=0)['blocks']:
                bl=b.get('lines',[])
                if not bl:continue
                spans=[s for l in bl for s in l['spans']]
                if not any('FZKT' in s['font'] and 10.2<s['size']<11 for s in spans):continue
                lines.append({'bbox':b['bbox'],'spans':spans})
            lines.sort(key=lambda l:((l['bbox'][1]>445) if n==114 else False,l['bbox'][0]>290,l['bbox'][1],l['bbox'][0]))
            for l in lines:
                if not any('FZKT' in s['font'] and 10<=s['size']<11.5 for s in l['spans']):continue
                txt=norm(text_with_exponents(l))
                if id=='B1-4-5' and txt.startswith('C3.'):txt=txt[1:]
                m=re.match(r'^(\d{1,2})[.．]\s+(.+)',txt) if not re.match(r'^\d+\.\s*\d+\s*(N|kg)',txt) else None
                if m and int(m[1])==1 and expected>1 and id.count('-')==1:
                    group='B';expected=1
                if m and int(m[1])==expected:
                    current={'number':expected,'group':group if id.count('-')==1 else '', 'page':n,'text':m[2]};qs.append(current);expected+=1
                elif current:
                    current['text']+=txt
        for q in qs:
            q['text']=norm(q['text']).replace('m/s2','m/s²')
            if id=='B1-1-2' and q['number']==6:q['text']=q['text'].split('表格。')[0]+'表格。分别写出三个位置的坐标，以及抛出点到最高点、最高点到落地点、抛出点到落地点的位移。'
            q['figures']=[key for key in FIG if re.search(r'图\s*'+re.escape(key)+r'(?!\d)',q['text'])]
            q['figures']+=EXTRAS.get(id,{}).get(q['number'],[])
            clean_question(id,q)
        write_module(DEST/'practice'/f'{id}.mjs',qs)
def clean_question(id,q):
    k=(id,q['group'],q['number']);s=q['text']
    if k==('B1-4-1','',1):
        s=re.sub(r'（1）.*?（2）','（1）匀速行驶的小车释放软球，松手时在正下方地面作标记。软球会落在标记处吗？为什么？（2）',s)
        q['adapted']=True
    if k==('B1-4-5','',2):s=s.rstrip('C')
    if k==('B1-1-2','',5):s=re.sub(r'在哪段表.*?时间驶向','在哪段时间驶向',s)
    if k==('B1-1','A',7):
        s=s.split('表三种')[0]+s[s.index('（1）'):]
        q['table']=[['交通工具','初速 / m/s','时间 / s','末速 / m/s'],['自行车下坡',2,2,6],['火车出站',0,100,20],['飞机飞行',200,10,200]]
    if k==('B1-2-1','',1):s=re.sub(r'表2.*?（2）','（2）',s)
    if k==('B1-2-1','',2):
        q['table']=[['时间 / s',0,5,10,15,20,25,30],['速度 / km/h',54,59,65,70,76,81,86]]
    if k==('B1-4-2','',1):s=s.split('请填在表3中。')[0]+'请填在表3中。'
    if k==('B1-4-2','',2):s=s.replace('表6 实验记录','').replace('m1a -','a 对 1/m ')
    if k==('B1-2','A',6):s=s[:s.index('（3）')]+'（3）Δs=s₂−s₁=s₃−s₂=…=sₙ−sₙ₋₁=aT²。'
    if k==('B1-2','B',2):s=s.replace('晴天时的53','晴天时的 3/5')
    if k==('B1-4','A',5):s=s.replace('x＝2mF （t1＋t2）','x＝[F/(2m)]（t₁＋t₂）')
    if k==('B1-4','A',7):
        q['table']=[['试次','甲拉力 / N','乙拉力 / N','甲位移 / cm','乙位移 / cm'],[1,0.1,0.2,22.3,43.5],[2,0.2,0.3,29.0,43.0],[3,0.3,0.4,41.0,55.4]]
    if k==('B1-4','B',3):
        s=s.split('表2 各种')[0];q['table']=[['路面','动摩擦因数'],['干沥青与混凝土','0.7～0.8'],['干碎石','0.6～0.7'],['湿沥青与混凝土','0.32～0.4']]
    q['text']=s
if __name__=='__main__':
    build_practice()
    with ProcessPoolExecutor(max_workers=4) as pool:
        list(pool.map(build_book,read('sources.json')['books']))
