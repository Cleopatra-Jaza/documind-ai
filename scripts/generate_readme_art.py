#!/usr/bin/env python3
"""Generate 3D Royal Purple & Golden-Framed Cyber-Studio SVG assets for README."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "readme"
OUT.mkdir(parents=True, exist_ok=True)

BG, P1, P2, P3 = "#0B0719", "#4C1D95", "#7C3AED", "#A78BFA"
G1, G2, G3, W = "#F59E0B", "#FBBF24", "#FDE68A", "#F8FAFC"


def defs(w, h):
    return f"""
  <defs>
    <linearGradient id="goldFrame" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{G3}"/><stop offset="45%" stop-color="{G1}"/><stop offset="100%" stop-color="{G2}"/>
    </linearGradient>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#120826"/><stop offset="50%" stop-color="{BG}"/><stop offset="100%" stop-color="#1a0b35"/>
    </linearGradient>
    <linearGradient id="sweepGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="{G2}" stop-opacity="0"/>
      <stop offset="50%" stop-color="{G2}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="{G2}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="purpleGlow" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{P2}" stop-opacity="0.9"/><stop offset="100%" stop-color="{P1}" stop-opacity="0.9"/>
    </linearGradient>
    <linearGradient id="goldGlow" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{G3}"/><stop offset="100%" stop-color="{G1}"/>
    </linearGradient>
    <filter id="glow"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="glowStrong"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="shadow"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000" flood-opacity="0.6"/></filter>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="{P2}" stroke-opacity="0.13" stroke-width="1"/>
    </pattern>
    <radialGradient id="orbP" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="{P3}" stop-opacity="0.9"/><stop offset="100%" stop-color="{P2}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="orbG" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="{G2}" stop-opacity="0.9"/><stop offset="100%" stop-color="{G1}" stop-opacity="0"/>
    </radialGradient>
  </defs>"""


def frame(w, h, rx=18):
    return f"""
  <rect x="2" y="2" width="{w-4}" height="{h-4}" rx="{rx}" fill="url(#bgGrad)" stroke="url(#goldFrame)" stroke-width="3"/>
  <rect x="8" y="8" width="{w-16}" height="{h-16}" rx="{max(8, rx-6)}" fill="none" stroke="{G1}" stroke-opacity="0.45" stroke-width="1.2"/>
  <rect x="2" y="2" width="{w-4}" height="{h-4}" rx="{rx}" fill="url(#grid)" opacity="0.55"/>
  <path d="M22 42 L22 22 L42 22" fill="none" stroke="{G2}" stroke-width="2.5" filter="url(#glow)"/>
  <path d="M{w-22} 42 L{w-22} 22 L{w-42} 22" fill="none" stroke="{G2}" stroke-width="2.5" filter="url(#glow)"/>
  <path d="M22 {h-42} L22 {h-22} L42 {h-22}" fill="none" stroke="{G2}" stroke-width="2.5" filter="url(#glow)"/>
  <path d="M{w-22} {h-42} L{w-22} {h-22} L{w-42} {h-22}" fill="none" stroke="{G2}" stroke-width="2.5" filter="url(#glow)"/>"""


def sweep(w, h):
    return f"""
  <g opacity="0.55">
    <rect x="-220" y="0" width="180" height="{h}" fill="url(#sweepGrad)" transform="skewX(-20)">
      <animate attributeName="x" from="-260" to="{w+260}" dur="6s" repeatCount="indefinite"/>
    </rect>
  </g>"""


def particles(w, h, count=18, seed=1):
    out = []
    for i in range(count):
        x = 30 + ((i * 97 * seed) % (w - 60))
        y = 20 + ((i * 53 * seed) % (h - 40))
        r = 1.5 + (i % 3) * 0.8
        dur = 3 + (i % 5)
        dy = 10 + (i % 4) * 6
        col = G2 if i % 2 == 0 else P3
        out.append(
            f"""<circle cx="{x}" cy="{y}" r="{r}" fill="{col}" opacity="0.7" filter="url(#glow)">
      <animate attributeName="cy" values="{y};{y-dy};{y}" dur="{dur}s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.2;0.9;0.2" dur="{dur}s" repeatCount="indefinite"/>
    </circle>"""
        )
    return "\n".join(out)


def iso_cube(cx, cy, size, top_c, left_c, right_c, stroke=G2, glow=False):
    s, h = size, size * 0.58
    top = f"{cx},{cy-h} {cx+s},{cy-h/2} {cx},{cy} {cx-s},{cy-h/2}"
    left = f"{cx-s},{cy-h/2} {cx},{cy} {cx},{cy+s} {cx-s},{cy-h/2+s}"
    right = f"{cx+s},{cy-h/2} {cx},{cy} {cx},{cy+s} {cx+s},{cy-h/2+s}"
    filt = ' filter="url(#glowStrong)"' if glow else ""
    return f"""<g{filt}>
    <polygon points="{left}" fill="{left_c}" stroke="{stroke}" stroke-width="1" stroke-opacity="0.8"/>
    <polygon points="{right}" fill="{right_c}" stroke="{stroke}" stroke-width="1" stroke-opacity="0.8"/>
    <polygon points="{top}" fill="{top_c}" stroke="{stroke}" stroke-width="1.2" stroke-opacity="0.9"/>
  </g>"""


def diamond_icon(cx, cy, s, color):
    return f"""<g transform="translate({cx},{cy})">
    <g>
      <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="10s" repeatCount="indefinite"/>
      <polygon points="0,{-s} {s*0.75},0 0,{s} {-s*0.75},0" fill="{color}" fill-opacity="0.18" stroke="{G2}" stroke-width="1.5"/>
      <polygon points="0,{-s*0.55} {s*0.42},0 0,{s*0.55} {-s*0.42},0" fill="{G2}" fill-opacity="0.35" stroke="{G3}" stroke-width="1"/>
      <circle cx="0" cy="0" r="{s*0.18}" fill="{G2}" filter="url(#glow)"/>
    </g>
    <circle cx="0" cy="0" r="{s+8}" fill="none" stroke="{P2}" stroke-width="1" stroke-dasharray="4 6" opacity="0.8">
      <animateTransform attributeName="transform" type="rotate" from="360" to="0" dur="14s" repeatCount="indefinite"/>
    </circle>
  </g>"""


def write(name, content):
    (OUT / name).write_text(content, encoding="utf-8")
    print("wrote", name)


def make_section(name, num, title):
    w, h = 1000, 64
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="{title}">
{defs(w,h)}{frame(w,h,14)}{sweep(w,h)}
  <g filter="url(#glowStrong)" opacity="0.35"><ellipse cx="500" cy="32" rx="260" ry="18" fill="{P2}"/></g>
  {diamond_icon(58,32,16,P2)}
  <text x="95" y="39" font-family="'Segoe UI', Arial Black, sans-serif" font-size="24" font-weight="800" fill="{W}" letter-spacing="2" filter="url(#shadow)">{num} <tspan fill="{G2}">•</tspan> {title}</text>
  <g opacity="0.9"><line x1="92" y1="48" x2="760" y2="48" stroke="url(#goldFrame)" stroke-width="1.5" stroke-opacity="0.6"/><circle cx="760" cy="48" r="2.5" fill="{G2}" filter="url(#glow)"/></g>
  {particles(w,h,10, len(name)+len(num))}
  <g transform="translate({w-90},32)" opacity="0.85">
    <polygon points="0,-14 12,-7 12,7 0,14 -12,7 -12,-7" fill="{P1}" stroke="{G2}" stroke-width="1.2"/>
    <polygon points="0,-7 6,-3.5 6,3.5 0,7 -6,3.5 -6,-3.5" fill="{G1}" fill-opacity="0.5" stroke="{G3}" stroke-width="0.8">
      <animate attributeName="opacity" values="0.4;1;0.4" dur="2.4s" repeatCount="indefinite"/>
    </polygon>
  </g>
</svg>"""
    write(name, svg)


def make_hero():
    w, h = 1000, 360
    streams = []
    for i in range(7):
        sx, sy = 120 + i * 18, 90 + (i % 3) * 10
        col = G2 if i % 2 else P3
        dur = 2.2 + i * 0.2
        streams.append(
            f"""<circle r="2.2" fill="{col}" filter="url(#glow)">
        <animateMotion dur="{dur}s" repeatCount="indefinite" path="M{sx},{sy} C{sx+40},{sy-10} 260,120 300,165"/>
        <animate attributeName="opacity" values="0;1;0" dur="{dur}s" repeatCount="indefinite"/>
      </circle>"""
        )
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="DocuMind AI Hero Banner">
{defs(w,h)}{frame(w,h,20)}{sweep(w,h)}
  <ellipse cx="220" cy="180" rx="180" ry="120" fill="{P2}" fill-opacity="0.18" filter="url(#glowStrong)"/>
  <ellipse cx="760" cy="140" rx="200" ry="100" fill="{G1}" fill-opacity="0.10" filter="url(#glowStrong)"/>
  <ellipse cx="520" cy="300" rx="260" ry="40" fill="{P2}" fill-opacity="0.15" filter="url(#glow)"/>
  <g transform="translate(70,70)">
    <polygon points="160,220 340,170 200,120 20,170" fill="#1a1033" stroke="{P2}" stroke-width="1.2" stroke-opacity="0.8"/>
    <polygon points="20,170 200,120 200,135 20,185" fill="#140c28" stroke="{P2}" stroke-width="1" stroke-opacity="0.5"/>
    <polygon points="200,120 340,170 340,185 200,135" fill="#1f1140" stroke="{P2}" stroke-width="1" stroke-opacity="0.5"/>
    <polygon points="120,180 290,135 200,105 30,150" fill="#23144a" stroke="{G1}" stroke-width="1" stroke-opacity="0.5"/>
    <g transform="translate(70,40)">
      <polygon points="0,70 90,45 90,0 0,25" fill="#0f172a" stroke="{P3}" stroke-width="1.2"/>
      <polygon points="5,65 85,43 85,5 5,27" fill="#120a2a" stroke="{G2}" stroke-width="0.8" stroke-opacity="0.7"/>
      <polygon points="8,62 82,41 82,8 8,29" fill="#1e1b4b" />
      <text x="18" y="38" font-family="monospace" font-size="7" fill="{G2}" opacity="0.9">RAG &gt; hybrid</text>
      <text x="18" y="48" font-family="monospace" font-size="6" fill="{P3}" opacity="0.9">chunks: 15→5</text>
      <text x="18" y="58" font-family="monospace" font-size="6" fill="#86efac" opacity="0.9">status: ready</text>
      <rect x="8" y="29" width="74" height="34" fill="url(#sweepGrad)" opacity="0.25"><animate attributeName="opacity" values="0.1;0.35;0.1" dur="3s" repeatCount="indefinite"/></rect>
      <polygon points="40,70 50,67 50,82 40,85" fill="#334155"/>
      <polygon points="25,88 65,77 65,82 25,93" fill="#334155" stroke="{P2}" stroke-width="0.6"/>
    </g>
    <g transform="translate(175,55)">
      <polygon points="0,60 80,38 80,0 0,22" fill="#0f172a" stroke="{P3}" stroke-width="1.2"/>
      <polygon points="4,56 76,36 76,4 4,24" fill="#120a2a" stroke="{G2}" stroke-width="0.8" stroke-opacity="0.7"/>
      <polygon points="7,53 73,34 73,7 7,26" fill="#1a1035"/>
      <polyline points="14,46 28,38 42,42 58,28 68,30" fill="none" stroke="{G2}" stroke-width="1.5" filter="url(#glow)"/>
      <circle cx="68" cy="30" r="2" fill="{G2}" filter="url(#glow)"/>
      <text x="12" y="24" font-family="monospace" font-size="6" fill="{P3}">faithfulness 100%</text>
      <polygon points="35,60 45,57 45,72 35,75" fill="#334155"/>
      <polygon points="22,78 58,68 58,72 22,82" fill="#334155" stroke="{P2}" stroke-width="0.6"/>
    </g>
    <g transform="translate(235,20)">
      <animateTransform attributeName="transform" type="translate" values="235,20;235,10;235,20" dur="4s" repeatCount="indefinite"/>
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 0 25;360 0 25" dur="12s" repeatCount="indefinite"/>
        {iso_cube(0,25,28,'#3b1d6e','#2a1252','#4c1d95',G2,True)}
        <circle cx="0" cy="10" r="6" fill="{G2}" fill-opacity="0.8" filter="url(#glowStrong)"><animate attributeName="r" values="5;7;5" dur="2s" repeatCount="indefinite"/></circle>
      </g>
      <ellipse cx="0" cy="25" rx="52" ry="18" fill="none" stroke="{G2}" stroke-width="1" stroke-dasharray="6 5" opacity="0.8"><animateTransform attributeName="transform" type="rotate" from="0 0 25" to="360 0 25" dur="8s" repeatCount="indefinite"/></ellipse>
      <ellipse cx="0" cy="25" rx="38" ry="38" fill="none" stroke="{P3}" stroke-width="0.8" stroke-dasharray="3 6" opacity="0.6"><animateTransform attributeName="transform" type="rotate" from="360 0 25" to="0 0 25" dur="10s" repeatCount="indefinite"/></ellipse>
      <g><animateTransform attributeName="transform" type="rotate" from="0 0 25" to="360 0 25" dur="4s" repeatCount="indefinite"/><circle cx="52" cy="25" r="3" fill="{G2}" filter="url(#glow)"/></g>
      <g><animateTransform attributeName="transform" type="rotate" from="180 0 25" to="540 0 25" dur="5s" repeatCount="indefinite"/><circle cx="38" cy="25" r="2.5" fill="{P3}" filter="url(#glow)"/></g>
    </g>
    <g transform="translate(300,150)">
      <ellipse cx="0" cy="0" rx="28" ry="10" fill="#2a1555" stroke="{G2}" stroke-width="1.2"/>
      <path d="M-28 0 L-28 38 Q0 52 28 38 L28 0" fill="#1a0f3a" stroke="{G2}" stroke-width="1.2"/>
      <ellipse cx="0" cy="0" rx="28" ry="10" fill="#3b1d6e" stroke="{G2}" stroke-width="1.2"/>
      <ellipse cx="0" cy="13" rx="28" ry="10" fill="none" stroke="{P3}" stroke-width="0.8" opacity="0.7"/>
      <ellipse cx="0" cy="26" rx="28" ry="10" fill="none" stroke="{P3}" stroke-width="0.8" opacity="0.7"/>
      <text x="-18" y="28" font-family="monospace" font-size="7" fill="{G3}">pgvector</text>
    </g>
    {''.join(streams)}
  </g>
  <g transform="translate(520,72)">
    <text x="0" y="0" font-family="'Segoe UI', Arial Black, sans-serif" font-size="18" font-weight="700" fill="{G2}" letter-spacing="5">ENTERPRISE KNOWLEDGE PLATFORM</text>
    <text x="0" y="58" font-family="'Segoe UI', Arial Black, sans-serif" font-size="54" font-weight="900" fill="{W}" filter="url(#shadow)">DOCUMIND</text>
    <text x="0" y="108" font-family="'Segoe UI', Arial Black, sans-serif" font-size="54" font-weight="900" fill="url(#goldGlow)" filter="url(#shadow)">AI</text>
    <text x="88" y="108" font-family="'Segoe UI', Arial Black, sans-serif" font-size="34" font-weight="800" fill="{P3}" filter="url(#shadow)">(CITEBASE)</text>
    <line x1="0" y1="130" x2="420" y2="130" stroke="url(#goldFrame)" stroke-width="2"/>
    <text x="0" y="162" font-family="'Segoe UI', Arial, sans-serif" font-size="20" font-weight="600" fill="#E9D5FF">Enterprise Team Knowledge &amp; Grounded RAG SaaS</text>
    <text x="0" y="190" font-family="'Segoe UI', Arial, sans-serif" font-size="14" fill="#C4B5FD">Hybrid RRF • Cohere Rerank • Gemini 2.5 Flash • Supabase pgvector</text>
    <g transform="translate(0,215)">
      <rect x="0" y="0" rx="14" width="340" height="48" fill="url(#goldGlow)" filter="url(#glow)"/>
      <rect x="2" y="2" rx="12" width="336" height="44" fill="none" stroke="{G3}" stroke-width="1" opacity="0.8"/>
      <text x="170" y="31" text-anchor="middle" font-family="'Segoe UI', Arial Black, sans-serif" font-size="16" font-weight="800" fill="#1a0b2e" letter-spacing="1">⚡ 1-CLICK LIVE RECRUITER DEMO</text>
      <animate attributeName="opacity" values="0.92;1;0.92" dur="2.2s" repeatCount="indefinite"/>
    </g>
  </g>
  {particles(w,h,22,3)}
  <g transform="translate(520,330)" font-family="'Segoe UI', Arial, sans-serif" font-size="11" font-weight="700">
    <rect x="0" y="0" rx="10" width="120" height="22" fill="{P1}" fill-opacity="0.7" stroke="{P3}" stroke-width="1"/><text x="60" y="15" text-anchor="middle" fill="{W}">NEXT.JS 16</text>
    <rect x="130" y="0" rx="10" width="120" height="22" fill="{P1}" fill-opacity="0.7" stroke="{P3}" stroke-width="1"/><text x="190" y="15" text-anchor="middle" fill="{W}">PGVECTOR RAG</text>
    <rect x="260" y="0" rx="10" width="120" height="22" fill="{P1}" fill-opacity="0.7" stroke="{G2}" stroke-width="1"/><text x="320" y="15" text-anchor="middle" fill="{G2}">PRODUCTION READY</text>
  </g>
</svg>"""
    write("hero-banner.svg", svg)


def make_pipeline():
    w, h = 1000, 200
    stages = [
        (90, "INGEST & PARSE", "PDF/DOCX/URL", "📄"),
        (330, "CHUNK & EMBED", "800c • 768-dim", "🧩"),
        (570, "HYBRID RETRIEVE", "RRF + Rerank", "🔎"),
        (810, "GROUNDED ANSWER", "Citations + TTS", "✨"),
    ]
    boxes = []
    for i, (x, label, sub, icon) in enumerate(stages):
        stroke = G2 if i == 3 else P2
        subcol = G3 if i == 3 else "#C4B5FD"
        circ = "#3a2505" if i == 3 else "#24104a"
        boxes.append(f"""
    <g transform="translate({x},55)">
      <rect x="-90" y="0" width="180" height="95" rx="14" fill="#1a0f35" stroke="{stroke}" stroke-width="1.6"/>
      <rect x="-86" y="4" width="172" height="87" rx="11" fill="none" stroke="{P3 if i!=3 else G3}" stroke-width="0.8" stroke-opacity="0.5"/>
      <circle cx="0" cy="28" r="20" fill="{circ}" stroke="{stroke}" stroke-width="1.2"/>
      <text x="0" y="34" text-anchor="middle" font-size="18">{icon}</text>
      <text x="0" y="66" text-anchor="middle" font-family="'Segoe UI', Arial Black, sans-serif" font-size="12" font-weight="800" fill="{W}" letter-spacing="0.5">{label}</text>
      <text x="0" y="82" text-anchor="middle" font-family="'Segoe UI', Arial, sans-serif" font-size="10" fill="{subcol}">{sub}</text>
      <circle cx="70" cy="10" r="4" fill="{G2}" opacity="0.8"><animate attributeName="opacity" values="0.2;1;0.2" dur="{1.5+i*0.2}s" repeatCount="indefinite"/></circle>
    </g>""")
    connectors = []
    for i, x in enumerate([210, 450, 690]):
        connectors.append(f"""
    <g>
      <line x1="{x}" y1="102" x2="{x+90}" y2="102" stroke="{G1}" stroke-width="2.5" stroke-opacity="0.7"/>
      <polygon points="{x+90},102 {x+82},97 {x+82},107" fill="{G2}"/>
      <circle r="5" fill="{G2}" filter="url(#glowStrong)"><animateMotion dur="{1.8+i*0.2}s" repeatCount="indefinite" path="M{x},102 L{x+90},102"/></circle>
      <circle r="3" fill="{W}" opacity="0.9"><animateMotion dur="{1.8+i*0.2}s" begin="0.5s" repeatCount="indefinite" path="M{x},102 L{x+90},102"/></circle>
    </g>""")
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="RAG Pipeline Visual">
{defs(w,h)}{frame(w,h,16)}{sweep(w,h)}
  <text x="500" y="36" text-anchor="middle" font-family="'Segoe UI', Arial Black, sans-serif" font-size="16" font-weight="800" fill="{G2}" letter-spacing="4">GROUNDED RAG PIPELINE • REAL-TIME • CITED</text>
  {''.join(connectors)}
  {''.join(boxes)}
  {particles(w,h,14,7)}
</svg>"""
    write("pipeline-visual.svg", svg)


def make_footer():
    w, h = 1000, 115
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="DocuMind AI Footer Banner">
{defs(w,h)}{frame(w,h,16)}{sweep(w,h)}
  <path d="M0 78 C 120 58, 220 98, 340 78 S 560 58, 680 78 S 880 98, 1000 78" fill="none" stroke="{P2}" stroke-width="2" opacity="0.8"/>
  <path d="M0 90 C 140 72, 240 105, 360 88 S 580 68, 700 86 S 880 104, 1000 88" fill="none" stroke="{G1}" stroke-width="1.8" opacity="0.7"/>
  <path d="M0 66 C 100 50, 200 84, 320 66 S 540 46, 660 66 S 860 86, 1000 66" fill="none" stroke="{P3}" stroke-width="1" opacity="0.5"/>
  <g filter="url(#glowStrong)"><ellipse cx="500" cy="58" rx="220" ry="22" fill="{P2}" fill-opacity="0.18"/></g>
  <text x="500" y="50" text-anchor="middle" font-family="'Segoe UI', Arial Black, sans-serif" font-size="26" font-weight="900" fill="{W}" letter-spacing="2">DOCUMIND <tspan fill="{G2}">AI</tspan> <tspan fill="{P3}" font-size="18">(CITEBASE)</tspan></text>
  <text x="500" y="74" text-anchor="middle" font-family="'Segoe UI', Arial, sans-serif" font-size="12" fill="#D8B4FE" letter-spacing="2">Enterprise Team Knowledge • Grounded RAG • Hybrid Search • Production-Ready SaaS</text>
  <text x="500" y="98" text-anchor="middle" font-family="'Segoe UI', Arial, sans-serif" font-size="11" fill="{G3}" letter-spacing="1">Built with Next.js 16 • Supabase pgvector • Gemini • Vercel AI SDK • Inngest • Cohere • Upstash</text>
  {particles(w,h,12,11)}
</svg>"""
    write("footer-banner.svg", svg)


def main():
    make_hero()
    make_pipeline()
    make_section("section-showcase.svg", "01", "UI SHOWCASE &amp; LIVE SCREENSHOTS")
    make_section("section-overview.svg", "02", "OVERVIEW &amp; APPLICATION ROUTES")
    make_section("section-migrations.svg", "03", "DATABASE MIGRATIONS &amp; SCHEMA")
    make_section("section-features.svg", "04", "ENTERPRISE RAG &amp; SAAS FEATURES")
    make_section("section-arch.svg", "05", "SYSTEM ARCHITECTURE")
    make_section("section-setup.svg", "06", "LOCAL SETUP &amp; REALTIME CONFIG")
    make_section("section-env.svg", "07", "ENVIRONMENT VARIABLES &amp; PROJECT STRUCTURE")
    make_section("section-cicd.svg", "08", "CI/CD PIPELINE &amp; DOCKER DEPLOYMENT")
    make_footer()
    print("done")


if __name__ == "__main__":
    main()
