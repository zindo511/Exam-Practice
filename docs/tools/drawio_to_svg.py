"""Dựng ảnh xem trước SVG từ file .drawio (chỉ hộp, chữ, tam giác - đủ cho wireframe của skill)."""
import os
import sys
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape


def parse_style(s):
    d = {}
    for part in s.split(";"):
        if "=" in part:
            k, v = part.split("=", 1)
            d[k] = v
        elif part:
            d[part] = True
    return d


def render(diagram):
    cells = []
    W = H = 0
    for c in diagram.iter("mxCell"):
        if c.get("vertex") != "1":
            continue
        g = c.find("mxGeometry")
        x, y, w, h = (float(g.get(k, 0)) for k in ("x", "y", "width", "height"))
        W, H = max(W, x + w), max(H, y + h)
        cells.append((c.get("value", ""), parse_style(c.get("style", "")), x, y, w, h))
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W + 20:.0f}" height="{H + 20:.0f}" '
           f'viewBox="-10 -10 {W + 20:.0f} {H + 20:.0f}" font-family="Arial, sans-serif">',
           f'<rect x="-10" y="-10" width="{W + 20:.0f}" height="{H + 20:.0f}" fill="#FFFFFF"/>']
    for val, st, x, y, w, h in cells:
        fill = st.get("fillColor", "none")
        stroke = st.get("strokeColor", "none")
        if "triangle" in st:
            out.append(f'<polygon points="{x},{y} {x + w},{y} {x + w / 2},{y + h}" fill="{fill}"/>')
        elif "text" not in st:
            rx = 0
            if st.get("rounded") == "1":
                rx = min(w, h) * float(st.get("arcSize", 15)) / 100
            out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx:.1f}" '
                       f'fill="{fill if fill != "none" else "none"}" stroke="{stroke}"/>')
        if val:
            fs = float(st.get("fontSize", 12))
            fstyle = int(st.get("fontStyle", 0))
            align = st.get("align", "center")
            if align == "left":
                tx, anchor = x + float(st.get("spacingLeft", 0 if "text" in st else 4)), "start"
            else:
                tx, anchor = x + w / 2, "middle"
            attrs = [f'font-size="{fs}"', f'fill="{st.get("fontColor", "#000000")}"', f'text-anchor="{anchor}"',
                     'dominant-baseline="central"']
            if fstyle & 1:
                attrs.append('font-weight="bold"')
            if fstyle & 2:
                attrs.append('font-style="italic"')
            if fstyle & 4:
                attrs.append('text-decoration="underline"')
            out.append(f'<text x="{tx}" y="{y + h / 2}" {" ".join(attrs)}>{escape(val)}</text>')
    out.append("</svg>")
    return "\n".join(out)


for path in sys.argv[2:]:
    base = os.path.splitext(os.path.basename(path))[0]
    for d in ET.parse(path).getroot().findall("diagram"):
        name = os.path.join(sys.argv[1], f"{base}_{d.get('name')}.svg")
        with open(name, "w", encoding="utf-8", newline="\n") as f:
            f.write(render(d))
        print(name)
