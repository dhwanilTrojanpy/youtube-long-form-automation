#!/usr/bin/env python3
"""Real document pages for the `page` scene: render pages of a PDF (court filing, report, letter) to PNG and find
the box of a phrase for the highlight. Uses pypdfium2 (PDFium; Apache-2.0 / BSD-3-Clause).

  .venv/bin/python tools/pdf_page.py <file.pdf> <out_dir> [--pages 1,2] [--match "text"] [--scale 2.5]

Writes <stem>_p<N>.png and <stem>_p<N>.json (source file, page, size, and for --match the boxes as fractions
x, y, w, h of the image, one per line of the phrase). Scanned pages have no text layer: the box is then set by eye.
"""
import argparse, datetime, json
from pathlib import Path


def render(pdf, out_dir, pages=None, match=None, scale=2.5):
    import pypdfium2 as pdfium
    pdf = Path(pdf); out_dir = Path(out_dir); out_dir.mkdir(parents=True, exist_ok=True)
    doc = pdfium.PdfDocument(str(pdf)); res = []
    for n in (pages or range(1, len(doc) + 1)):
        page = doc[n - 1]
        img = page.render(scale=scale).to_pil().convert("RGB")
        png = out_dir / f"{pdf.stem}_p{n}.png"; img.save(png)
        info = {"file": str(png), "pdf": str(pdf), "page": n, "pages": len(doc), "image": {"w": img.width, "h": img.height},
                "rendered": datetime.date.today().isoformat(), "matches": []}
        if match:
            tp = page.get_textpage(); W, H = page.get_size()
            s = tp.search(match, match_case=False)
            hit = s.get_next()
            while hit:
                idx, cnt = hit
                for r in range(tp.count_rects(idx, cnt)):
                    l, b, rr, t = tp.get_rect(r)
                    info["matches"].append({"box": [round(l / W, 4), round(1 - t / H, 4), round((rr - l) / W, 4), round((t - b) / H, 4)]})
                hit = s.get_next()
            if not info["matches"]:
                info["match_note"] = "phrase not found (a scanned page has no text layer; set the box by eye)"
        png.with_suffix(".json").write_text(json.dumps(info, indent=1)); res.append(info)
    return res


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("pdf"); ap.add_argument("out_dir"); ap.add_argument("--pages"); ap.add_argument("--match"); ap.add_argument("--scale", type=float, default=2.5)
    a = ap.parse_args()
    print(json.dumps(render(a.pdf, a.out_dir, [int(x) for x in a.pages.split(",")] if a.pages else None, a.match, a.scale), indent=1))
