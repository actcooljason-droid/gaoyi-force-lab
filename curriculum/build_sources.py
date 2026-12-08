"""Rebuild the compact curriculum and original-page reader from the local teaching archive."""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import hashlib
import json
import re

import fitz
from PIL import Image
from teaching_edits import EDITED_PAGES

DEST = Path(__file__).resolve().parent
SOURCE = DEST.parents[1] / 'learning_system' / 'data'
BOOKS = DEST.parents[3] / '高中物理教材'


def read(name):
    return json.loads((SOURCE / name).read_text())


def records(name):
    return [json.loads(row) for row in (SOURCE / name).read_text().splitlines()]


def write_module(path, value, start='export default '):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(start + json.dumps(value, ensure_ascii=False, separators=(',', ':')) + ';\n')


def process_book(book):
    sources = read('sources.json')
    sections = [s for s in sources['sections'] if s['book_id'] == book['id']]
    atoms = records('atomic_knowledge_points.jsonl')
    items = records('test_items.jsonl')
    lessons = {s['id']: s for s in read('lessons.json')}
    path = BOOKS / book['filename']
    assert hashlib.sha256(path.read_bytes()).hexdigest() == book['sha256'], path
    doc = fitz.open(path)
    out = DEST / 'pages' / book['id']
    out.mkdir(parents=True, exist_ok=True)
    chapters = []
    for s in sections:
        course = s['id']
        start, end = s['pdf_start'], s['pdf_end']
        offset = start - s['printed_start']
        next_chapter = not chapters or chapters[-1]['number'] != s['chapter_number']
        if next_chapter:
            chapter = {'id': course.rsplit('-', 1)[0], 'title': s['chapter'], 'number': s['chapter_number'], 'sections': []}
            chapters.append(chapter)
        local_atoms = [a for a in atoms if a['section_id'] == course]
        local_items = [q for q in items if q['lesson_id'] == course]
        mode = 'force' if book['id'] == 'B1' and s['chapter_number'] == 3 else 'studio' if book['id'] == 'B1' else 'reading'
        points = [{'id': a['id'], 'title': a['title']} for a in local_atoms]
        section = {'id': course, 'title': s['title'], 'number': s['section_number'], 'printedStart': s['printed_start'],
                   'printedEnd': s['printed_end'], 'points': points, 'module': s['module'], 'mode': mode, 'capabilities': {'textbook':True, 'practice':book['id']=='B1', 'review':book['id']=='B1', 'studio':mode in ('force','studio')}}
        chapter['sections'].append(section)
        pages, practice, review = [], None, None
        for pdf_number in range(start, end + 1):
            pg = doc[pdf_number-1]
            pn = pdf_number - offset
            raw = re.sub(r'\s', '', pg.get_text())
            if '练习与应用' in raw and practice is None:
                practice = pn
            if '复习与提高' in raw:
                review = pn
            fname = out / f'{pn}.webp'
            if (book['id'],pn) in EDITED_PAGES:
                fname.unlink(missing_ok=True)
            elif not fname.exists():
                pix = pg.get_pixmap(matrix=fitz.Matrix(1.85, 1.85), alpha=False)
                Image.frombytes('RGB', (pix.width, pix.height), pix.samples).save(fname, quality=81, method=4)
            pages.append({'print': pn, 'pdf': pdf_number, **({'adapted': True} if (book['id'],pn) in EDITED_PAGES else {})})
        section['practiceStart'] = practice
        if review is not None:
            chapter['reviewStart'] = review
            chapter['reviewEnd'] = pages[-1]['print']
        keep_atom = ('id', 'title', 'claim', 'reason', 'worked', 'boundary', 'source_pages')
        keep_item = ('id', 'atom_id', 'type', 'ability', 'prompt', 'options', 'answer', 'explanation', 'rubric', 'source_kind')
        data = {'id':course, 'question':lessons[course]['question'], 'pages':pages,
                'atoms':[{k:a[k] for k in keep_atom if k in a} for a in local_atoms],
                'items':[{k:q[k] for k in keep_item if k in q} for q in local_items]}
        write_module(DEST/'sections'/f'{course}.mjs', data)
    return {'id': book['id'], 'title': book['title'].split('物理')[-1].replace(' ', ''), 'sourceTitle': book['title'],
            'sourceHash': book['sha256'], 'chapters': chapters}


if __name__ == '__main__':
    with ProcessPoolExecutor(max_workers=4) as pool:
        catalog = list(pool.map(process_book, read('sources.json')['books']))
    outfile=DEST/'catalog.mjs'
    write_module(outfile, catalog, "import {applyCapabilities} from './capabilities.mjs';\nexport const catalog = ")
    with outfile.open('a') as out:out.write('applyCapabilities(catalog);\n')
