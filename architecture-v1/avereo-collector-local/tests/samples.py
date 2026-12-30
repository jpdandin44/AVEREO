"""Petits documents de test fabriqués en mémoire : PDF, docx, pptx, xlsx et transcript."""
import io
import zipfile

W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
P_NS = 'http://schemas.openxmlformats.org/presentationml/2006/main'
A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main'
S_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships'

TRANSCRIPT = """00:00:02 Speaker 1
Allez, on attaque la journée ventilation.
00:00:35 Speaker 1
Concevoir la mise en œuvre d'un système de ventilation.
00:01:10 Speaker 2
La VMC double flux récupère la chaleur de l'air extrait.
"""


def zip_bytes(parts):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w') as archive:
        for name, content in parts.items():
            archive.writestr(name, content)
    return buffer.getvalue()


def docx(paragraphs):
    """paragraphs : liste de (texte, identifiant de style) ; style vide pour un paragraphe normal."""
    body = ''.join(_word_paragraph(text, style) for text, style in paragraphs)
    return zip_bytes({'word/document.xml': f'<w:document xmlns:w="{W_NS}"><w:body>{body}</w:body></w:document>'})


def _word_paragraph(text, style):
    properties = f'<w:pPr><w:pStyle w:val="{style}"/></w:pPr>' if style else ''
    return f'<w:p>{properties}<w:r><w:t>{text}</w:t></w:r></w:p>'


def pptx(slides):
    """slides : liste de (texte de la diapositive, notes de l'orateur)."""
    parts, ids, relations = {}, [], []
    for number, (text, notes) in enumerate(slides, start=1):
        ids.append(f'<p:sldId id="{255 + number}" r:id="rId{number}"/>')
        relations.append(f'<Relationship Id="rId{number}" Type="{R_NS}/slide" Target="slides/slide{number}.xml"/>')
        parts[f'ppt/slides/slide{number}.xml'] = (
            f'<p:sld xmlns:p="{P_NS}" xmlns:a="{A_NS}"><p:cSld><p:spTree>{_shape(text)}</p:spTree></p:cSld></p:sld>')
        if notes:
            parts[f'ppt/slides/_rels/slide{number}.xml.rels'] = (
                f'<Relationships xmlns="{REL_NS}"><Relationship Id="rId1" Type="{R_NS}/notesSlide" '
                f'Target="../notesSlides/notesSlide{number}.xml"/></Relationships>')
            parts[f'ppt/notesSlides/notesSlide{number}.xml'] = (
                f'<p:notes xmlns:p="{P_NS}" xmlns:a="{A_NS}"><p:cSld><p:spTree>'
                f'{_shape(notes, "body")}{_shape(str(number), "sldNum")}</p:spTree></p:cSld></p:notes>')
    parts['ppt/presentation.xml'] = (
        f'<p:presentation xmlns:p="{P_NS}" xmlns:r="{R_NS}"><p:sldIdLst>{"".join(ids)}</p:sldIdLst></p:presentation>')
    parts['ppt/_rels/presentation.xml.rels'] = f'<Relationships xmlns="{REL_NS}">{"".join(relations)}</Relationships>'
    return zip_bytes(parts)


def _shape(text, placeholder=''):
    properties = f'<p:nvSpPr><p:nvPr><p:ph type="{placeholder}"/></p:nvPr></p:nvSpPr>' if placeholder else ''
    return f'<p:sp>{properties}<p:txBody><a:p><a:r><a:t>{text}</a:t></a:r></a:p></p:txBody></p:sp>'


def xlsx(sheet_name, rows):
    """rows : liste de lignes ; une chaîne va dans les chaînes partagées, un nombre reste une valeur."""
    shared, xml_rows = [], []
    for number, row in enumerate(rows, start=1):
        cells = []
        for value in row:
            if isinstance(value, str):
                shared.append(value)
                cells.append(f'<c t="s"><v>{len(shared) - 1}</v></c>')
            else:
                cells.append(f'<c><v>{value}</v></c>')
        xml_rows.append(f'<row r="{number}">{"".join(cells)}</row>')
    strings = ''.join(f'<si><t>{value}</t></si>' for value in shared)
    return zip_bytes({
        'xl/workbook.xml': (f'<workbook xmlns="{S_NS}" xmlns:r="{R_NS}"><sheets>'
                            f'<sheet name="{sheet_name}" sheetId="1" r:id="rId1"/></sheets></workbook>'),
        'xl/_rels/workbook.xml.rels': (f'<Relationships xmlns="{REL_NS}"><Relationship Id="rId1" '
                                       f'Type="{R_NS}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
        'xl/sharedStrings.xml': f'<sst xmlns="{S_NS}">{strings}</sst>',
        'xl/worksheets/sheet1.xml': f'<worksheet xmlns="{S_NS}"><sheetData>{"".join(xml_rows)}</sheetData></worksheet>',
    })


def pdf(pages):
    """PDF minimal : une page par texte (ASCII) ; une chaîne vide donne une page blanche."""
    count = len(pages)
    font = 3 + 2 * count
    kids = ' '.join(f'{3 + 2 * index} 0 R' for index in range(count))
    objects = {
        1: b'<< /Type /Catalog /Pages 2 0 R >>',
        2: f'<< /Type /Pages /Kids [{kids}] /Count {count} >>'.encode(),
        font: b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    }
    for index, text in enumerate(pages):
        page, content = 3 + 2 * index, 4 + 2 * index
        stream = f'BT /F1 14 Tf 20 100 Td ({text}) Tj ET'.encode('latin-1') if text else b''
        objects[page] = (f'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 144] /Contents {content} 0 R '
                         f'/Resources << /Font << /F1 {font} 0 R >> >> >>').encode()
        objects[content] = b'<< /Length %d >>\nstream\n%s\nendstream' % (len(stream), stream)
    out, offsets = bytearray(b'%PDF-1.4\n'), []
    for number in range(1, font + 1):
        offsets.append(len(out))
        out += b'%d 0 obj\n%s\nendobj\n' % (number, objects[number])
    xref = len(out)
    out += b'xref\n0 %d\n0000000000 65535 f \n' % (font + 1)
    out += b''.join(b'%010d 00000 n \n' % offset for offset in offsets)
    out += b'trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (font + 1, xref)
    return bytes(out)
