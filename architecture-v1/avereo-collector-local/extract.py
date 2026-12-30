"""Extraction du texte des documents, découpé en passages localisés.

Chaque passage garde sa place dans le document d'origine : page PDF, diapositive,
minutage de transcript, feuille Excel ou partie d'un document Word.
"""
import io
import logging
import posixpath
import re
import unicodedata
import xml.etree.ElementTree as ET
import zipfile
from dataclasses import dataclass, field

from pypdf import PdfReader

logging.getLogger('pypdf').setLevel(logging.ERROR)

CHUNK_SIZE = 1500      # taille visée d'un passage, en caractères
MAX_SHEET_CHUNKS = 60  # au-delà, une feuille Excel n'apporte que du bruit

# Formats lus, par extension, avec le type affiché dans la recherche.
KINDS = {
    '.pdf': 'PDF',
    '.docx': 'Word',
    '.pptx': 'PowerPoint',
    '.xlsx': 'Excel',
    '.odt': 'OpenDocument',
    '.txt': 'Texte',
}

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
MC = '{http://schemas.openxmlformats.org/markup-compatibility/2006}'
P = '{http://schemas.openxmlformats.org/presentationml/2006/main}'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
S = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
REL = '{http://schemas.openxmlformats.org/package/2006/relationships}'
TEXT = '{urn:oasis:names:tc:opendocument:xmlns:text:1.0}'

LIGATURES = str.maketrans({'ﬀ': 'ff', 'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬃ': 'ffi', 'ﬄ': 'ffl'})
TIMESTAMP = re.compile(r'^(\d{1,2}):(\d{2}):(\d{2})\b\s*(.*)$')
SPEAKER = re.compile(r'^(speaker|intervenant|locuteur|orateur)\b', re.I)
NOTES_PLACEHOLDERS_SKIPPED = {'sldNum', 'sldImg', 'hdr', 'ftr', 'dt'}


@dataclass
class Passage:
    loc: str                 # « p. 12 », « diapo 4 », « 00:12:34 – 00:14:08 », « partie 3 »…
    text: str
    page: int | None = None  # page PDF, pour ouvrir le document au bon endroit


@dataclass
class Extraction:
    kind: str
    passages: list[Passage] = field(default_factory=list)
    units: int = 0           # pages, diapositives, feuilles ou parties du document


def clean(text):
    text = unicodedata.normalize('NFC', text).translate(LIGATURES)
    text = text.replace('\x00', '').replace('\r\n', '\n').replace('\r', '\n')
    text = re.sub(r'[ \t  ]+', ' ', text)
    text = re.sub(r' ?\n ?', '\n', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()


def sniff(data):
    """Extension déduite du contenu, pour les fichiers dont le nom n'en porte pas."""
    if data[:4] == b'%PDF':
        return '.pdf'
    if data[:2] == b'PK':
        try:
            names = set(zipfile.ZipFile(io.BytesIO(data)).namelist())
        except zipfile.BadZipFile:
            return None
        for part, ext in (('word/document.xml', '.docx'), ('ppt/presentation.xml', '.pptx'),
                          ('xl/workbook.xml', '.xlsx'), ('content.xml', '.odt')):
            if part in names:
                return ext
    return None


def extract(data, ext):
    """Texte d'un document découpé en passages ; `ext` est une clé de KINDS."""
    if ext == '.pdf':
        return _pdf(data)
    if ext == '.txt':
        return _txt(data)
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        if ext == '.docx':
            return _docx(archive)
        if ext == '.pptx':
            return _pptx(archive)
        if ext == '.xlsx':
            return _xlsx(archive)
        if ext == '.odt':
            return _odt(archive)
    raise ValueError(f'format non pris en charge : {ext}')


# --- PDF ---------------------------------------------------------------------

def _pdf(data):
    reader = PdfReader(io.BytesIO(data))
    if reader.is_encrypted:
        reader.decrypt('')
    result = Extraction('PDF', units=len(reader.pages))
    for number, page in enumerate(reader.pages, start=1):
        try:
            text = clean(page.extract_text() or '')
        except Exception:  # une page illisible n'empêche pas de lire les suivantes
            continue
        if len(text) >= 20:
            result.passages.append(Passage(f'p. {number}', text, page=number))
    return result


# --- Texte et transcripts ------------------------------------------------------

def _decode(data):
    if data[:2] in (b'\xff\xfe', b'\xfe\xff'):
        return data.decode('utf-16')
    try:
        return data.decode('utf-8-sig')
    except UnicodeDecodeError:
        return data.decode('cp1252', errors='replace')


def _txt(data):
    lines = _decode(data).splitlines()
    entries = []  # [minutage, lignes] pour un transcript « 00:00:02 Speaker 1 »
    for line in lines:
        line = line.strip()
        match = TIMESTAMP.match(line)
        if match:
            rest = match[4].strip()
            entries.append([f'{int(match[1]):02d}:{match[2]}:{match[3]}', [] if not rest or SPEAKER.match(rest) else [rest]])
        elif entries and line:
            entries[-1][1].append(line)
    if len(entries) >= 3:
        return _transcript(entries)
    paragraphs = [(block, False) for block in re.split(r'\n\s*\n', '\n'.join(lines))]
    passages = _sections(paragraphs)
    return Extraction('Texte', passages, units=len(passages))


def _transcript(entries):
    """Regroupe les interventions en passages d'environ CHUNK_SIZE caractères, bornés par leur minutage."""
    result = Extraction('Transcript')
    window, size, start = [], 0, None
    for stamp, lines in entries:
        text = ' '.join(lines)
        if not text:
            continue
        if window and size + len(text) > CHUNK_SIZE:
            result.passages.append(Passage(f'{start} – {stamp}', clean('\n'.join(window))))
            window, size, start = [], 0, None
        if start is None:
            start = stamp
        window.append(text)
        size += len(text) + 1
    if window:
        result.passages.append(Passage(f'{start} – {entries[-1][0]}', clean('\n'.join(window))))
    result.units = len(result.passages)
    return result


def _sections(paragraphs):
    """Regroupe des paragraphes (texte, est_un_titre) en passages ; un titre ouvre un nouveau passage."""
    passages, buffer, size, heading = [], [], 0, ''

    def flush():
        nonlocal buffer, size
        if buffer:
            loc = f'partie {len(passages) + 1}' + (f' — {heading[:80]}' if heading else '')
            passages.append(Passage(loc, clean('\n'.join(buffer))))
        buffer, size = [], 0

    for text, is_heading in paragraphs:
        text = text.strip()
        if not text:
            continue
        if is_heading or (buffer and size + len(text) > CHUNK_SIZE):
            flush()
        if is_heading:
            heading = ' '.join(text.split())
        buffer.append(text)
        size += len(text) + 1
    flush()
    return passages


def _chunks(lines):
    chunks, buffer, size = [], [], 0
    for line in lines:
        if buffer and size + len(line) > CHUNK_SIZE:
            chunks.append('\n'.join(buffer))
            buffer, size = [], 0
        buffer.append(line)
        size += len(line) + 1
    if buffer:
        chunks.append('\n'.join(buffer))
    return chunks


# --- Word ----------------------------------------------------------------------

def _docx(archive):
    root = ET.fromstring(archive.read('word/document.xml'))
    for alternative in list(root.iter(MC + 'AlternateContent')):  # zones de texte en double : une seule version
        for fallback in alternative.findall(MC + 'Fallback'):
            alternative.remove(fallback)
    paragraphs = []
    _word_paragraphs(root, paragraphs)
    passages = _sections(paragraphs)
    return Extraction('Word', passages, units=len(passages))


def _word_paragraphs(node, out):
    for child in node:
        if child.tag == W + 'p':
            parts, boxes = [], []
            _word_runs(child, parts, boxes)
            style = child.find(f'{W}pPr/{W}pStyle')
            style_id = style.get(W + 'val', '') if style is not None else ''
            out.append((''.join(parts), bool(re.match(r'(heading|titre|title)', style_id, re.I))))
            for box in boxes:  # texte des zones de texte, après le paragraphe qui les porte
                _word_paragraphs(box, out)
        else:
            _word_paragraphs(child, out)


def _word_runs(node, parts, boxes):
    for child in node:
        if child.tag == W + 't':
            parts.append(child.text or '')
        elif child.tag == W + 'tab':
            parts.append(' ')
        elif child.tag in (W + 'br', W + 'cr'):
            parts.append('\n')
        elif child.tag == W + 'txbxContent':
            boxes.append(child)
        else:
            _word_runs(child, parts, boxes)


# --- PowerPoint et Excel -----------------------------------------------------------

def _part_relations(archive, names, part):
    """Relations internes d'une partie OOXML : identifiant -> (chemin dans l'archive, type)."""
    folder, name = posixpath.split(part)
    rels = posixpath.join(folder, '_rels', name + '.rels')
    if rels not in names:
        return {}
    relations = {}
    for rel in ET.fromstring(archive.read(rels)).iter(REL + 'Relationship'):
        if rel.get('TargetMode') == 'External':
            continue
        target = rel.get('Target', '')
        path = target.lstrip('/') if target.startswith('/') else posixpath.normpath(posixpath.join(folder, target))
        relations[rel.get('Id')] = (path, rel.get('Type', ''))
    return relations


def _drawing_lines(node):
    lines = []
    for paragraph in node.iter(A + 'p'):
        line = ''.join(t.text or '' for t in paragraph.iter(A + 't')).strip()
        if line:
            lines.append(line)
    return lines


def _pptx(archive):
    names = set(archive.namelist())
    presentation = ET.fromstring(archive.read('ppt/presentation.xml'))
    relations = _part_relations(archive, names, 'ppt/presentation.xml')
    slide_list = presentation.find(P + 'sldIdLst')
    slide_ids = [slide.get(R + 'id') for slide in slide_list] if slide_list is not None else []
    result = Extraction('PowerPoint', units=len(slide_ids))
    for number, relation_id in enumerate(slide_ids, start=1):
        part = relations.get(relation_id, ('', ''))[0]
        if part not in names:
            continue
        lines = _drawing_lines(ET.fromstring(archive.read(part)))
        for target, relation_type in _part_relations(archive, names, part).values():
            if relation_type.endswith('/notesSlide') and target in names:
                notes = []
                for shape in ET.fromstring(archive.read(target)).iter(P + 'sp'):
                    placeholder = shape.find(f'{P}nvSpPr/{P}nvPr/{P}ph')
                    if placeholder is None or placeholder.get('type') not in NOTES_PLACEHOLDERS_SKIPPED:
                        notes += _drawing_lines(shape)
                if notes:
                    lines.append('Notes : ' + ' '.join(notes))
        text = clean('\n'.join(lines))
        if text:
            result.passages.append(Passage(f'diapo {number}', text))
    return result


def _xlsx(archive):
    names = set(archive.namelist())
    shared = []
    if 'xl/sharedStrings.xml' in names:
        for item in ET.fromstring(archive.read('xl/sharedStrings.xml')).iter(S + 'si'):
            shared.append(''.join(t.text or '' for t in item.iter(S + 't')))
    workbook = ET.fromstring(archive.read('xl/workbook.xml'))
    relations = _part_relations(archive, names, 'xl/workbook.xml')
    result = Extraction('Excel')
    for sheet in workbook.iter(S + 'sheet'):
        result.units += 1
        part = relations.get(sheet.get(R + 'id'), ('', ''))[0]
        if part not in names:
            continue
        rows = []
        for row in ET.fromstring(archive.read(part)).iter(S + 'row'):
            cells = [value for value in (_cell_value(cell, shared) for cell in row.iter(S + 'c')) if value]
            if cells:
                rows.append(' | '.join(cells))
        name = sheet.get('name') or f'feuille {result.units}'
        chunks = _chunks(rows)[:MAX_SHEET_CHUNKS]
        for number, chunk in enumerate(chunks, start=1):
            loc = f'feuille « {name} »' + (f', partie {number}' if len(chunks) > 1 else '')
            result.passages.append(Passage(loc, clean(chunk)))
    return result


def _cell_value(cell, shared):
    cell_type = cell.get('t')
    if cell_type == 'inlineStr':
        return ''.join(t.text or '' for t in cell.iter(S + 't')).strip()
    value = cell.find(S + 'v')
    if value is None or value.text is None:
        return ''
    if cell_type == 's':
        index = int(value.text)
        return shared[index].strip() if index < len(shared) else ''
    return value.text.strip()


# --- OpenDocument ------------------------------------------------------------------

def _odt(archive):
    root = ET.fromstring(archive.read('content.xml'))
    paragraphs = [(''.join(node.itertext()), node.tag == TEXT + 'h')
                  for node in root.iter() if node.tag in (TEXT + 'p', TEXT + 'h')]
    passages = _sections(paragraphs)
    return Extraction('OpenDocument', passages, units=len(passages))
