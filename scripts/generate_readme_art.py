#!/usr/bin/env python3
"""
generate_readme_art.py
======================

Generates ultra-detailed, layered vector SVG artwork for the DocuMind AI
README showcase. All assets are pure SVG (<animate>, <animateTransform>,
radial/linear gradients, isometric geometry) so they animate smoothly on
GitHub without any CSS or JavaScript dependencies.

Usage:
    python scripts/generate_readme_art.py

Outputs (written to public/readme/):
    hero-banner.svg        (1000x360) - 3D cyber-studio hero scene
    pipeline-visual.svg    (1000x200) - 4-stage animated RAG pipeline
    section-*.svg          (1000x56)  - dark-glass section dividers x4
    footer-banner.svg      (1000x105) - closing studio banner
"""

from pathlib import Path

# ---------------------------------------------------------------------------
# Palette (60% Royal Purple / 40% Vibrant Golden-Yellow Cyber-Studio)
# ---------------------------------------------------------------------------
OBSIDIAN = "#0B0719"
ROYAL_PURPLE = "#4C1D95"
VIOLET = "#7C3AED"
AMBER = "#F59E0B"
GOLD_BRIGHT = "#FBBF24"
GOLD_PILL = "#F59E0B"
WHITE = "#FFFFFF"
SLATE_LIGHT = "#E4E4E7"
SLATE_DARK = "#1F2937"
GLASS_PURPLE_BORDER = "rgba(124, 58, 237, 0.55)"
GRID_PURPLE = "rgba(124, 58, 237, 0.18)"

OUT_DIR = Path("public/readme")
OUT_DIR.mkdir(parents=True, exist_ok=True)


def radial(name, stops, cx="50%", cy="50%", r="50%"):
    stop_str = "".join(
        f'<stop offset="{off}" stop-color="{color}" stop-opacity="{op}"/>'
        for off, color, op in stops
    )
    return f'<radialGradient id="{name}" cx="{cx}" cy="{cy}" r="{r}">{stop_str}</radialGradient>'


def linear(name, stops, x1="0%", y1="0%", x2="100%", y2="0%"):
    stop_str = "".join(
        f'<stop offset="{off}" stop-color="{color}" stop-opacity="{op}"/>'
        for off, color, op in stops
    )
    return f'<linearGradient id="{name}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{stop_str}</linearGradient>'


def blur(name, std="8"):
    return (
        f'<filter id="{name}" x="-50%" y="-50%" width="200%" height="200%">'
        f'<feGaussianBlur stdDeviation="{std}" result="blur"/>'
        f'<feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>'
        f'</filter>'
    )


def write_svg(name, width, height, defs, body):
    svg = (
        f'<svg width="{width}" height="{height}" viewBox="0 0 {width} {height}" '
        f'xmlns="http://www.w3.org/2000/svg">\n'
        f'  <defs>{"".join(defs)}</defs>\n'
        f'{body}\n'
        f'</svg>'
    )
    (OUT_DIR / name).write_text(svg, encoding="utf-8")
    print(f"  ✓ wrote {OUT_DIR / name} ({len(svg)} bytes)")


def build_hero():
    W, H = 1000, 360
    defs = [
        radial("heroBg", [("0%", OBSIDIAN, "1"), ("45%", ROYAL_PURPLE, "1"), ("100%", "#060410", "1")]),
        radial("orbGold", [("0%", "#FCD34D", "1"), ("50%", AMBER, "1"), ("100%", "#B45309", "0.75")], cx="50%", cy="50%", r="60%"),
        linear("screenGrad", [("0%", "#1A102E", "1"), ("100%", "#2E1065", "1")], x1="0%", y1="0%", x2="0%", y2="100%"),
        linear("glassCard", [("0%", "rgba(124,58,237,0.45)", "0.9"), ("100%", "rgba(11,7,25,0.85)", "0.9")], x1="0%", y1="0%", x2="100%", y2="100%"),
        blur("goldGlow", "14"),
        blur("softGlow", "6"),
    ]
    body = f'''  <rect width="{W}" height="{H}" fill="url(#heroBg)"/>
  <g stroke="{GRID_PURPLE}" stroke-width="1" opacity="0.3">
    <line x1="0" y1="{H}" x2="{W}" y2="0"/>
    <line x1="333" y1="{H}" x2="1300" y2="0"/>
    <line x1="666" y1="{H}" x2="1600" y2="0"/>
    <line x1="0" y1="144" x2="{W}" y2="{H}"/>
    <line x1="0" y1="0" x2="{W}" y2="144"/>
  </g>
  <g transform="translate(210,210)">
    <ellipse cx="210" cy="244" rx="62" ry="22" fill="#1F1A3E" stroke="{VIOLET}" stroke-width="1.5" opacity="0.9"/>
    <rect x="148" y="244" width="124" height="46" fill="#252045" stroke="{VIOLET}" stroke-width="1.5" opacity="0.85"/>
    <ellipse cx="210" cy="290" rx="62" ry="22" fill="none" stroke="{VIOLET}" stroke-width="1.5" opacity="0.5"/>
    <g fill="{GOLD_BRIGHT}">
      <circle cx="168" cy="218" r="2.5"><animate attributeName="cy" values="218;238;218" dur="2.5s" repeatCount="indefinite"/></circle>
      <circle cx="188" cy="224" r="2"><animate attributeName="cy" values="224;244;224" dur="2.2s" repeatCount="indefinite"/></circle>
      <circle cx="208" cy="216" r="3"><animate attributeName="cy" values="216;236;216" dur="2.8s" repeatCount="indefinite"/></circle>
      <circle cx="228" cy="220" r="2"><animate attributeName="cy" values="220;240;220" dur="2.4s" repeatCount="indefinite"/></circle>
      <circle cx="248" cy="226" r="2.5"><animate attributeName="cy" values="226;246;226" dur="2.6s" repeatCount="indefinite"/></circle>
    </g>
    <g filter="url(#goldGlow)">
      <circle cx="190" cy="148" r="28" fill="url(#orbGold)" opacity="0.95">
        <animate attributeName="cy" values="148;140;148" dur="4s" repeatCount="indefinite"/>
        <animate attributeName="r" values="28;33;28" dur="4s" repeatCount="indefinite"/>
      </circle>
      <circle cx="190" cy="148" r="10" fill="{WHITE}" opacity="0.95"/>
    </g>
    <ellipse cx="190" cy="148" rx="34" ry="14" fill="none" stroke="{AMBER}" stroke-width="1" opacity="0.55">
      <animateTransform attributeName="transform" type="rotate" values="0 190 148;360 190 148" dur="5s" repeatCount="indefinite"/>
    </ellipse>
    <circle cx="224" cy="148" r="2.2" fill="{GOLD_BRIGHT}" filter="url(#goldGlow)">
      <animateTransform attributeName="transform" type="rotate" values="0 190 148;360 190 148" dur="5s" repeatCount="indefinite"/>
    </circle>
    <ellipse cx="190" cy="148" rx="26" ry="10" fill="none" stroke="{AMBER}" stroke-width="1" opacity="0.55">
      <animateTransform attributeName="transform" type="rotate" values="0 190 148;-360 190 148" dur="6.5s" repeatCount="indefinite"/>
    </ellipse>
    <circle cx="216" cy="148" r="2.2" fill="{GOLD_BRIGHT}" filter="url(#goldGlow)">
      <animateTransform attributeName="transform" type="rotate" values="0 190 148;-360 190 148" dur="6.5s" repeatCount="indefinite"/>
    </circle>
    <g filter="url(#softGlow)">
      <rect x="115" y="240" width="190" height="78" rx="16" fill="url(#glassCard)" stroke="{GLASS_PURPLE_BORDER}" stroke-width="2"/>
      <rect x="122" y="246" width="82" height="42" rx="8" fill="url(#screenGrad)" stroke="{VIOLET}" stroke-width="1.5" opacity="0.95"/>
      <rect x="216" y="246" width="82" height="42" rx="8" fill="url(#screenGrad)" stroke="{VIOLET}" stroke-width="1.5" opacity="0.95"/>
      <rect x="132" y="252" width="22" height="28" rx="2" fill="{WHITE}" opacity="0.95"/>
      <rect x="138" y="256" width="14" height="4" rx="1" fill="{SLATE_DARK}" opacity="0.9"/>
      <rect x="138" y="262" width="10" height="4" rx="1" fill="{SLATE_DARK}" opacity="0.7"/>
      <rect x="138" y="268" width="16" height="4" rx="1" fill="{AMBER}" opacity="0.95"/>
      <rect x="138" y="274" width="12" height="4" rx="1" fill="{AMBER}" opacity="0.8"/>
      <rect x="138" y="280" width="18" height="4" rx="1" fill="{AMBER}" opacity="0.9"/>
      <rect x="226" y="252" width="20" height="6" rx="1" fill="{GOLD_BRIGHT}" opacity="0.9"/>
      <rect x="226" y="260" width="14" height="4" rx="1" fill="{WHITE}" opacity="0.9"/>
      <rect x="226" y="266" width="10" height="4" rx="1" fill="{SLATE_LIGHT}" opacity="0.85"/>
      <rect x="226" y="272" width="18" height="4" rx="1" fill="{WHITE}" opacity="0.9"/>
      <rect x="226" y="278" width="12" height="4" rx="1" fill="{SLATE_LIGHT}" opacity="0.85"/>
    </g>
  </g>
  <g transform="translate(620,0)">
    <text x="0" y="108" text-anchor="start" font-family="Arial,Helvetica,sans-serif" font-size="62" font-weight="950" fill="{WHITE}" letter-spacing="2" filter="url(#softGlow)">DOCUMIND AI</text>
    <text x="0" y="151" text-anchor="start" font-family="Arial,Helvetica,sans-serif" font-size="24" font-weight="800" fill="url(#orbGold)" letter-spacing="1.5">CITEBASE &bull; ENTERPRISE RAG SAAS</text>
    <text x="0" y="198" text-anchor="start" font-family="Arial,Helvetica,sans-serif" font-size="17" fill="{SLATE_LIGHT}" letter-spacing="0.5" opacity="0.95">Zero-Hallucination Team Knowledge &amp; Interactive PDF Citations</text>
    <g filter="url(#goldGlow)" transform="translate(0,238)">
      <rect x="0" y="0" width="320" height="46" rx="23" fill="{AMBER}"><animate attributeName="opacity" values="0.9;1;0.9" dur="3s" repeatCount="indefinite"/></rect>
      <text x="20" y="31" font-family="Arial,Helvetica,sans-serif" font-size="18" font-weight="900" fill="{OBSIDIAN}">⚡ 1-CLICK LIVE RECRUITER DEMO</text>
    </g>
  </g>
  <rect x="40" y="352" width="920" height="2" fill="none" stroke="{AMBER}" stroke-width="1.5" opacity="0.5">
    <animate attributeName="stroke-dasharray" values="200 400;400 200" dur="4s" repeatCount="indefinite"/>
  </rect>'''
    write_svg("hero-banner.svg", W, H, defs, body)


def build_pipeline():
    W, H = 1000, 200
    defs = [
        radial("pipeBg", [("0%", ROYAL_PURPLE, "1"), ("70%", OBSIDIAN, "1"), ("100%", "#060410", "1")], cx="50%", cy="50%", r="80%"),
        linear("stageCard", [("0%", "rgba(124,58,237,0.4)", "0.95"), ("100%", "rgba(11,7,25,0.85)", "0.95")], x1="0%", y1="0%", x2="100%", y2="100%"),
        blur("nodeGlow", "10"),
        blur("pulseGlow", "4"),
    ]
    body = f'''  <rect width="{W}" height="{H}" fill="url(#pipeBg)"/>
  <rect x="14" y="14" width="972" height="172" rx="24" fill="none" stroke="{GLASS_PURPLE_BORDER}" stroke-width="2" opacity="0.9"/>
  <rect x="14" y="14" width="70" height="12" rx="6" fill="{AMBER}" filter="url(#pulseGlow)"><animate attributeName="opacity" values="0.7;1;0.7" dur="3s" repeatCount="indefinite"/></rect>
  <g>
    <line x1="248" y1="100" x2="384" y2="100" stroke="{VIOLET}" stroke-width="3" stroke-dasharray="10,6" opacity="0.55"><animate attributeName="stroke-dashoffset" values="0;-32" dur="2s" repeatCount="indefinite"/></line>
    <polygon points="377,94 391,100 377,106" fill="{AMBER}"/>
    <circle cx="252" cy="100" r="4" fill="{GOLD_BRIGHT}" filter="url(#nodeGlow)"><animate attributeName="cx" values="252;380;252" dur="2.5s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.5;1;0.5" dur="2.5s" repeatCount="indefinite"/></circle>
    <line x1="458" y1="100" x2="594" y2="100" stroke="{VIOLET}" stroke-width="3" stroke-dasharray="10,6" opacity="0.55"><animate attributeName="stroke-dashoffset" values="0;-32" dur="2s" repeatCount="indefinite"/></line>
    <polygon points="587,94 601,100 587,106" fill="{AMBER}"/>
    <circle cx="462" cy="100" r="4" fill="{GOLD_BRIGHT}" filter="url(#nodeGlow)"><animate attributeName="cx" values="462;590;462" dur="2.5s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.5;1;0.5" dur="2.5s" repeatCount="indefinite"/></circle>
    <line x1="668" y1="100" x2="794" y2="100" stroke="{VIOLET}" stroke-width="3" stroke-dasharray="10,6" opacity="0.55"><animate attributeName="stroke-dashoffset" values="0;-32" dur="2s" repeatCount="indefinite"/></line>
    <polygon points="787,94 801,100 787,106" fill="{AMBER}"/>
    <circle cx="672" cy="100" r="4" fill="{GOLD_BRIGHT}" filter="url(#nodeGlow)"><animate attributeName="cx" values="672;790;672" dur="2.5s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.5;1;0.5" dur="2.5s" repeatCount="indefinite"/></circle>
  </g>
  <g>
    <g filter="url(#nodeGlow)">
      <rect x="122" y="38" width="136" height="124" rx="18" fill="url(#stageCard)" stroke="{AMBER}" stroke-width="2.5" opacity="0.95"/>
      <circle cx="190" cy="60" r="52" fill="#15102E" stroke="{VIOLET}" stroke-width="3" opacity="0.95"/>
      <text x="190" y="56" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="24" font-weight="900" fill="{WHITE}">1</text>
      <text x="190" y="87" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="15.5" font-weight="850" fill="{GOLD_BRIGHT}">LlamaParse OCR + Inngest</text>
      <text x="190" y="106" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="11.5" fill="{SLATE_LIGHT}">PDF/DOCX extraction, chunking &amp; async ingest</text>
    </g>
    <g filter="url(#nodeGlow)">
      <rect x="332" y="38" width="136" height="124" rx="18" fill="url(#stageCard)" stroke="{AMBER}" stroke-width="2.5" opacity="0.95"/>
      <circle cx="400" cy="60" r="52" fill="#15102E" stroke="{VIOLET}" stroke-width="3" opacity="0.95"/>
      <text x="400" y="56" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="24" font-weight="900" fill="{WHITE}">2</text>
      <text x="400" y="87" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="15.5" font-weight="850" fill="{GOLD_BRIGHT}">pgvector + FTS RRF</text>
      <text x="400" y="106" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="11.5" fill="{SLATE_LIGHT}">768-dim vectors + keyword search with RRF</text>
    </g>
    <g filter="url(#nodeGlow)">
      <rect x="542" y="38" width="136" height="124" rx="18" fill="url(#stageCard)" stroke="{AMBER}" stroke-width="2.5" opacity="0.95"/>
      <circle cx="610" cy="60" r="52" fill="#15102E" stroke="{VIOLET}" stroke-width="3" opacity="0.95"/>
      <text x="610" y="56" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="24" font-weight="900" fill="{WHITE}">3</text>
      <text x="610" y="87" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="15.5" font-weight="850" fill="{GOLD_BRIGHT}">Cohere Rerank-v3.5</text>
      <text x="610" y="106" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="11.5" fill="{SLATE_LIGHT}">Cross-encoder re-scoring top-15 to top-5</text>
    </g>
    <g filter="url(#nodeGlow)">
      <rect x="752" y="38" width="136" height="124" rx="18" fill="url(#stageCard)" stroke="{AMBER}" stroke-width="2.5" opacity="0.95"/>
      <circle cx="820" cy="60" r="52" fill="#15102E" stroke="{VIOLET}" stroke-width="3" opacity="0.95"/>
      <text x="820" y="56" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="24" font-weight="900" fill="{WHITE}">4</text>
      <text x="820" y="87" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="15.5" font-weight="850" fill="{GOLD_BRIGHT}">Gemini 2.5 Flash + Citations</text>
      <text x="820" y="106" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="11.5" fill="{SLATE_LIGHT}">Streaming answers with page-level citations</text>
    </g>
  </g>'''
    write_svg("pipeline-visual.svg", W, H, defs, body)


def build_section(name, title, icon_svg):
    W, H = 1000, 56
    defs = [
        linear("secGrad", [("0%", OBSIDIAN, "1"), ("45%", ROYAL_PURPLE, "1"), ("100%", OBSIDIAN, "1")]),
        blur("secGlow", "5"),
    ]
    body = f'''  <rect width="{W}" height="{H}" fill="url(#secGrad)" rx="28" stroke="{AMBER}" stroke-width="1" opacity="0.95"/>
  <rect x="0" y="0" width="70" height="{H}" rx="28" fill="{AMBER}" filter="url(#secGlow)">
    <animate attributeName="width" values="70;300;70" dur="3.5s" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="0.85;1;0.85" dur="3.5s" repeatCount="indefinite"/>
  </rect>
  <g transform="translate(110,{H/2-14})">{icon_svg}</g>
  <text x="220" y="{H/2+7}" font-family="Arial,Helvetica,sans-serif" font-size="18" font-weight="900" fill="{WHITE}" letter-spacing="1.8">{title}</text>'''
    write_svg(name, W, H, defs, body)


def build_all_sections():
    icons = {
        "section-showcase.svg": (
            "UI SHOWCASE &amp; SCREENSHOTS",
            '<rect x="0" y="2" width="26" height="24" rx="4" fill="none" stroke="#FBBF24" stroke-width="2"/>'
            '<rect x="6" y="8" width="14" height="12" rx="2" fill="#FBBF24" opacity="0.9"/>'
            '<rect x="4" y="4" width="6" height="6" fill="#FBBF24"/>'
            '<rect x="18" y="4" width="6" height="6" fill="#FBBF24"/>'
            '<rect x="4" y="16" width="6" height="6" fill="#FBBF24"/>'
            '<rect x="18" y="16" width="6" height="6" fill="#FBBF24"/>'
        ),
        "section-features.svg": (
            "KEY FEATURES",
            '<path d="M8 2 L14 14 L10 14 L16 24 L10 10 L4 10 L10 24 L6 14 Z" fill="#FCD34D"/>'
            '<circle cx="10" cy="13" r="3" fill="#F59E0B" opacity="0.95"/>'
        ),
        "section-arch.svg": (
            "SYSTEM ARCHITECTURE",
            '<polygon points="10,2 18,2 14,10" fill="none" stroke="#FBBF24" stroke-width="2"/>'
            '<rect x="6" y="14" width="8" height="10" rx="2" fill="#FBBF24" opacity="0.95"/>'
            '<rect x="2" y="14" width="8" height="10" rx="2" fill="#FBBF24" opacity="0.6"/>'
            '<rect x="18" y="14" width="8" height="10" rx="2" fill="#FBBF24" opacity="0.6"/>'
            '<rect x="10" y="26" width="8" height="6" rx="2" fill="#FBBF24" opacity="0.95"/>'
        ),
        "section-setup.svg": (
            "LOCAL SETUP &amp; DEPLOYMENT",
            '<rect x="2" y="4" width="24" height="20" rx="4" fill="none" stroke="#FCD34D" stroke-width="2"/>'
            '<rect x="6" y="8" width="12" height="4" rx="1" fill="#FCD34D" opacity="0.95"/>'
            '<rect x="6" y="14" width="16" height="4" rx="1" fill="#FCD34D" opacity="0.75"/>'
            '<rect x="6" y="20" width="10" height="4" rx="1" fill="#FCD34D" opacity="0.95"/>'
            '<circle cx="22" cy="8" r="3" fill="#F59E0B" opacity="0.95"/>'
            '<circle cx="22" cy="20" r="2.5" fill="#F59E0B" opacity="0.85"/>'
        ),
    }
    for name, (title, icon) in icons.items():
        build_section(name, title, icon)


def build_footer():
    W, H = 1000, 105
    defs = [
        linear("footGrad", [("0%", OBSIDIAN, "1"), ("50%", ROYAL_PURPLE, "1"), ("100%", OBSIDIAN, "1")]),
        blur("footGlow", "6"),
    ]
    body = f'''  <rect width="{W}" height="{H}" fill="url(#footGrad)" rx="20"/>
  <path d="M0,16 Q250,4 500,16 T1000,16 V36 H0 Z" fill="{AMBER}" opacity="0.9"><animate attributeName="opacity" values="0.6;1;0.6" dur="2.5s" repeatCount="indefinite"/></path>
  <path d="M0,70 Q250,78 500,70 T1000,70 V90 H0 Z" fill="{GOLD_BRIGHT}" opacity="0.85"><animate attributeName="opacity" values="0.6;1;0.6" dur="2.5s" repeatCount="indefinite"/></path>
  <text x="{W/2}" y="51" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="19" font-weight="900" fill="{WHITE}" letter-spacing="0.4">Engineered by Fathima Jaza &bull; Next.js 16 &bull; Supabase pgvector &bull; Google Gemini 2.5</text>
  <text x="{W/2}" y="77" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="13.5" fill="{GOLD_BRIGHT}" letter-spacing="1">Recruiter-Ready RAG SaaS &bull; 60% Royal Purple &bull; 40% Vibrant Golden-Yellow 3D Cyber-Studio</text>'''
    write_svg("footer-banner.svg", W, H, defs, body)


def main():
    print("Generating README artwork assets...")
    build_hero()
    build_pipeline()
    build_all_sections()
    build_footer()
    print(f"All assets written to {OUT_DIR.resolve()}")


if __name__ == "__main__":
    main()
