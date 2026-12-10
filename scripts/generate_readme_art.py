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
    pipeline-visual.svg    (1000x210) - 4-stage animated RAG pipeline
    section-*.svg          (1000x58)  - dark-glass section dividers x4
    footer-banner.svg      (1000x110) - closing studio banner
"""

import os
from pathlib import Path

# ---------------------------------------------------------------------------
# Palette (60% Royal Purple / 40% Vibrant Golden-Yellow Cyber-Studio)
# ---------------------------------------------------------------------------
OBSIDIAN = "#0B0719"      # deep dark obsidian background
ROYAL_PURPLE = "#2E1065"  # royal purple accent
VIOLET = "#7E22CE"
AMBER = "#F59E0B"         # vibrant golden-yellow
GOLD_BRIGHT = "#FCD34D"
WHITE = "#FFFFFF"
SLATE_LIGHT = "#E4E4E7"
SLATE_DARK = "#1F2937"
GLASS_PURPLE = "rgba(126, 34, 206, 0.35)"
GLASS_PURPLE_BORDER = "rgba(126, 34, 206, 0.55)"
GRID_PURPLE = "rgba(126, 34, 206, 0.18)"

OUT_DIR = Path("public/readme")
OUT_DIR.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def grad(name, stops, x1="0%", y1="0%", x2="100%", y2="0%"):
    """Build a <linearGradient> element string."""
    stop_str = "".join(
        f'<stop offset="{off}" stop-color="{color}" stop-opacity="{op}"/>'
        for off, color, op in stops
    )
    return (
        f'<linearGradient id="{name}" x1="{x1}" y1="{y1}" '
        f'x2="{x2}" y2="{y2}">{stop_str}</linearGradient>'
    )


def radial(name, stops, cx="50%", cy="50%", r="50%"):
    """Build a <radialGradient> element string."""
    stop_str = "".join(
        f'<stop offset="{off}" stop-color="{color}" stop-opacity="{op}"/>'
        for off, color, op in stops
    )
    return f'<radialGradient id="{name}" cx="{cx}" cy="{cy}" r="{r}">{stop_str}</radialGradient>'


def filter_blur(name, std_deviation="8"):
    return (
        f'<filter id="{name}" x="-50%" y="-50%" width="200%" height="200%">'
        f'<feGaussianBlur stdDeviation="{std_deviation}" result="blur"/>'
        f'<feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>'
        f"</filter>"
    )


def animate_attr(attr, values, dur, repeat="indefinite"):
    return f'<animate attributeName="{attr}" values="{values}" dur="{dur}s" repeatCount="{repeat}"/>'


def animate_transform(values, dur, repeat="indefinite"):
    return (
        f'<animateTransform attributeName="transform" type="rotate" '
        f'values="{values}" dur="{dur}s" repeatCount="{repeat}"/>'
    )


def write_svg(name, width, height, defs_str, body_str):
    svg = (
        f'<svg width="{width}" height="{height}" viewBox="0 0 {width} {height}" '
        f'xmlns="http://www.w3.org/2000/svg">\n'
        f'  <defs>{defs_str}</defs>\n'
        f'{body_str}\n'
        f"</svg>"
    )
    path = OUT_DIR / name
    path.write_text(svg, encoding="utf-8")
    print(f"  ✓ wrote {path} ({len(svg)} bytes)")


# ===========================================================================
# 1. hero-banner.svg  (1000 x 360)
# ===========================================================================
def build_hero():
    W, H = 1000, 360

    defs = []
    defs.append(radial("heroBg", [
        ("0%", OBSIDIAN, "1"), ("45%", ROYAL_PURPLE, "1"), ("100%", "#060410", "1")
    ]))
    defs.append(radial("orbGold", [
        ("0%", GOLD_BRIGHT, "1"), ("50%", AMBER, "1"), ("100%", "#B45309", "0.75")
    ], cx="50%", cy="50%", r="60%"))
    defs.append(radial("orbPurple", [
        ("0%", VIOLET, "1"), ("60%", ROYAL_PURPLE, "0.8"), ("100%", OBSIDIAN, "0.2")
    ], cx="50%", cy="50%", r="70%"))
    defs.append(grad("glassCard", [
        ("0%", "rgba(126,34,206,0.45)", "0.9"), ("100%", "rgba(11,7,25,0.85)", "0.9")
    ], x1="0%", y1="0%", x2="100%", y2="100%"))
    defs.append(filter_blur("goldGlow", "14"))
    defs.append(filter_blur("softGlow", "6"))
    defs.append(grad("screenGrad", [
        ("0%", "#1A102E", "1"), ("100%", "#2E1065", "1")
    ]))

    # Background studio
    body = f'<rect width="{W}" height="{H}" fill="url(#heroBg)"/>'

    # Subtle grid
    body += (
        f'<g stroke="{GRID_PURPLE}" stroke-width="1" opacity="0.3">'
        f'<line x1="0" y1="{H}" x2="{W}" y2="0"/>'
        f'<line x1="{W*0.33}" y1="{H}" x2="{W+300}" y2="0"/>'
        f'<line x1="{W*0.66}" y1="{H}" x2="{W+600}" y2="0"/>'
        f'<line x1="0" y1="{H*0.4}" x2="{W}" y2="{H}"/>'
        f'<line x1="0" y1="0" x2="{W}" y2="{H*0.4}"/>'
        f"</g>"
    )

    # ---- Left: Isometric AI Workstation ----
    lx, ly = 210, 210  # workstation anchor

    # Vector database cylinder (back)
    body += (
        f'<ellipse cx="{lx}" cy="{ly+34}" rx="62" ry="22" fill="#1F1A3E" stroke="{VIOLET}" '
        f'stroke-width="1.5" opacity="0.9"/>'
        f'<rect x="{lx-62}" y="{ly+34}" width="124" height="46" fill="#252045" '
        f'stroke="{VIOLET}" stroke-width="1.5" opacity="0.85"/>'
        f'<ellipse cx="{lx}" cy="{ly+80}" rx="62" ry="22" fill="none" stroke="{VIOLET}" '
        f'stroke-width="1.5" opacity="0.5"/>'
    )
    # Data particles streaming into cylinder
    body += (
        f'<g fill="{GOLD_BRIGHT}">'
        f'<circle cx="{lx-42}" cy="{ly+8}" r="2.5">{animate_attr("cy","8;28;8","2.5")}</circle>'
        f'<circle cx="{lx-22}" cy="{ly+14}" r="2">{animate_attr("cy","14;34;14","2.2")}</circle>'
        f'<circle cx="{lx-2}" cy="{ly+6}" r="3">{animate_attr("cy","6;26;6","2.8")}</circle>'
        f'<circle cx="{lx+18}" cy="{ly+10}" r="2">{animate_attr("cy","10;30;10","2.4")}</circle>'
        f'<circle cx="{lx+38}" cy="{ly+16}" r="2.5">{animate_attr("cy","16;36;16","2.6")}</circle>'
        f"</g>"
    )

    # Holographic Lady Robo AI core orb (floating above workstation)
    orb_cx, orb_cy = lx - 20, ly - 62
    body += (
        f'<g filter="url(#goldGlow)">'
        f'<circle cx="{orb_cx}" cy="{orb_cy}" r="28" fill="url(#orbGold)" opacity="0.95">'
        f'{animate_attr("cy", f"{orb_cy};{orb_cy-8};{orb_cy}", "4")}'
        f'{animate_attr("r", "28;33;28", "4")}'
        f'</circle>'
        f'<circle cx="{orb_cx}" cy="{orb_cy}" r="10" fill="{WHITE}" opacity="0.95"/>'
        f'</g>'
    )
    # Orbiting vector rings around orb
    for i, (rx_, ry_, dur_, rot_) in enumerate([
        (34, 14, "5", "0 0 360"),
        (26, 10, "6.5", "0 0 -360"),
    ]):
        body += (
            f'<ellipse cx="{orb_cx}" cy="{orb_cy}" rx="{rx_}" ry="{ry_}" '
            f'fill="none" stroke="{AMBER}" stroke-width="1" opacity="0.55">'
            f'{animate_transform(rot_, dur_)}'
            f'</ellipse>'
        )
        # Ring particle
        body += (
            f'<circle cx="{orb_cx+rx_}" cy="{orb_cy}" r="2.2" fill="{GOLD_BRIGHT}" '
            f'filter="url(#goldGlow)">'
            f'{animate_transform(f"0 {orb_cx} {orb_cy};360 {orb_cx} {orb_cy}", dur_)}'
            f'</circle>'
        )

    # Glassmorphic workstation desk
    body += (
        f'<g filter="url(#softGlow)">'
        f'<rect x="{lx-95}" y="{ly+30}" width="190" height="78" rx="16" fill="url(#glassCard)" '
        f'stroke="{GLASS_PURPLE_BORDER}" stroke-width="2"/>'
        f'<rect x="{lx-88}" y="{ly+36}" width="82" height="42" rx="8" fill="url(#screenGrad)" '
        f'stroke="{VIOLET}" stroke-width="1.5" opacity="0.95"/>'
        f'<rect x="{lx+6}" y="{ly+36}" width="82" height="42" rx="8" fill="url(#screenGrad)" '
        f'stroke="{VIOLET}" stroke-width="1.5" opacity="0.95"/>'
        # PDF document on left screen
        f'<rect x="{lx-78}" y="{ly+42}" width="22" height="28" rx="2" fill="{WHITE}" opacity="0.95"/>'
        f'<rect x="{lx-72}" y="{ly+46}" width="14" height="4" rx="1" fill="{SLATE_DARK}" opacity="0.9"/>'
        f'<rect x="{lx-72}" y="{ly+52}" width="10" height="4" rx="1" fill="{SLATE_DARK}" opacity="0.7"/>'
        f'<rect x="{lx-72}" y="{ly+58}" width="16" height="4" rx="1" fill="{AMBER}" opacity="0.95"/>'
        f'<rect x="{lx-72}" y="{ly+64}" width="12" height="4" rx="1" fill="{AMBER}" opacity="0.8"/>'
        f'<rect x="{lx-72}" y="{ly+70}" width="18" height="4" rx="1" fill="{AMBER}" opacity="0.9"/>'
        # Right screen - data grid
        f'<rect x="{lx+16}" y="{ly+42}" width="20" height="6" rx="1" fill="{GOLD_BRIGHT}" opacity="0.9"/>'
        f'<rect x="{lx+16}" y="{ly+50}" width="14" height="4" rx="1" fill="{WHITE}" opacity="0.9"/>'
        f'<rect x="{lx+16}" y="{ly+56}" width="10" height="4" rx="1" fill="{SLATE_LIGHT}" opacity="0.85"/>'
        f'<rect x="{lx+16}" y="{ly+62}" width="18" height="4" rx="1" fill="{WHITE}" opacity="0.9"/>'
        f'<rect x="{lx+16}" y="{ly+68}" width="12" height="4" rx="1" fill="{SLATE_LIGHT}" opacity="0.85"/>'
        f"</g>"
    )

    # ---- Right: Typography & CTA ----
    tx = 620

    # Main title
    body += (
        f'<text x="{tx}" y="{H*0.30}" text-anchor="start" font-family="Arial,Helvetica,sans-serif" '
        f'font-size="62" font-weight="950" fill="{WHITE}" letter-spacing="2" filter="url(#softGlow)">'
        f"DOCUMIND AI</text>"
    )
    # Golden gradient subtitle
    body += (
        f'<text x="{tx}" y="{H*0.42}" text-anchor="start" font-family="Arial,Helvetica,sans-serif" '
        f'font-size="24" font-weight="800" fill="url(#orbGold)" letter-spacing="1.5">'
        f"CITEBASE &bull; ENTERPRISE RAG SAAS</text>"
    )
    # Tagline
    body += (
        f'<text x="{tx}" y="{H*0.55}" text-anchor="start" font-family="Arial,Helvetica,sans-serif" '
        f'font-size="17" fill="{SLATE_LIGHT}" letter-spacing="0.5" opacity="0.95">'
        f"Zero-Hallucination Team Knowledge &amp; Interactive PDF Citations</text>"
    )

    # Gold CTA button
    body += (
        f'<g filter="url(#goldGlow)" transform="translate({tx},{H*0.66})">'
        f'<rect x="0" y="0" width="320" height="46" rx="23" fill="{AMBER}">'
        f'{animate_attr("opacity","0.9;1;0.9","3")}</rect>'
        f'<text x="20" y="31" font-family="Arial,Helvetica,sans-serif" font-size="18" '
        f'font-weight="900" fill="{OBSIDIAN}">⚡ 1-CLICK LIVE RECRUITER DEMO</text>'
        f"</g>"
    )

    # Bottom accent glow line
    body += (
        f'<rect x="40" y="{H-8}" width="{W-80}" height="2" fill="none" stroke="{AMBER}" '
        f'stroke-width="1.5" opacity="0.5">'
        f'{animate_attr("stroke-dasharray","200 400;400 200","4")}'
        f'</rect>'
    )

    write_svg("hero-banner.svg", W, H, "".join(defs), body)


# ===========================================================================
# 2. pipeline-visual.svg  (1000 x 210)
# ===========================================================================
def build_pipeline():
    W, H = 1000, 210

    defs = []
    defs.append(radial("pipeBg", [
        ("0%", ROYAL_PURPLE, "1"), ("70%", OBSIDIAN, "1"), ("100%", "#060410", "1")
    ], cx="50%", cy="50%", r="80%"))
    defs.append(grad("stageCard", [
        ("0%", "rgba(126,34,206,0.4)", "0.95"), ("100%", "rgba(11,7,25,0.85)", "0.95")
    ]))
    defs.append(filter_blur("nodeGlow", "10"))
    defs.append(filter_blur("pulseGlow", "4"))

    body = f'<rect width="{W}" height="{H}" fill="url(#pipeBg)"/>'

    # Border frame
    body += (
        f'<rect x="14" y="14" width="{W-28}" height="{H-28}" rx="24" fill="none" '
        f'stroke="{GLASS_PURPLE_BORDER}" stroke-width="2" opacity="0.9"/>'
    )
    body += (
        f'<rect x="14" y="14" width="70" height="12" rx="6" fill="{AMBER}" filter="url(#pulseGlow)">'
        f'{animate_attr("opacity","0.7;1;0.7","3")}</rect>'
    )

    stages = [
        ("1", "LlamaParse OCR\n+ Inngest", "PDF/DOCX text extraction,\nchunking & async ingest"),
        ("2", "pgvector + FTS\nHybrid RRF", "768-dim vectors + keyword\nsearch with RRF ranking"),
        ("3", "Cohere Rerank-v3.5", "Cross-encoder re-scoring\ntop-15 → top-5 precision"),
        ("4", "Gemini 2.5 Flash\n+ Live Citations", "Streaming answers with\npage-level citations"),
    ]

    cx = [190, 400, 610, 820]
    cy = H // 2
    node_r = 52

    # Connectors with animated pulse dots
    for i in range(3):
        x1 = cx[i] + node_r + 6
        x2 = cx[i+1] - node_r - 6
        body += (
            f'<line x1="{x1}" y1="{cy}" x2="{x2}" y2="{cy}" stroke="{VIOLET}" '
            f'stroke-width="3" stroke-dasharray="10,6" opacity="0.55">'
            f'{animate_attr("stroke-dashoffset","0;-32","2")}'
            f'</line>'
        )
        # Arrow head
        body += (
            f'<polygon points="{x2-7},{cy-6} {x2+1},{cy} {x2-7},{cy+6}" fill="{AMBER}"/>'
        )
        # Animated pulse dot traveling
        body += (
            f'<circle cx="{x1+4}" cy="{cy}" r="4" fill="{GOLD_BRIGHT}" filter="url(#nodeGlow)">'
            f'{animate_attr("cx", f"{x1+4};{x2-4};{x1+4}", "2.5")}'
            f'{animate_attr("opacity","0.5;1;0.5","2.5")}</circle>'
        )

    # Stage nodes
    for i, (num, title, desc) in enumerate(stages):
        x = cx[i]
        # Node card
        body += (
            f'<g filter="url(#nodeGlow)">'
            f'<rect x="{x-node_r-8}" y="{cy-62}" width="{node_r*2+16}" height="124" rx="18" '
            f'fill="url(#stageCard)" stroke="{AMBER}" stroke-width="2.5" opacity="0.95"/>'
            f'<circle cx="{x}" cy="{cy-40}" r="{node_r}" fill="#15102E" '
            f'stroke="{VIOLET}" stroke-width="3" opacity="0.95"/>'
            f'<text x="{x}" y="{cy-36}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" '
            f'font-size="24" font-weight="900" fill="{WHITE}">{num}</text>'
            f'<text x="{x}" y="{cy-8}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" '
            f'font-size="15.5" font-weight="850" fill="{GOLD_BRIGHT}" letter-spacing="0.3">{title.replace(chr(10), " ")}</text>'
            f'<text x="{x}" y="{cy+16}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" '
            f'font-size="11.5" fill="{SLATE_LIGHT}" letter-spacing="0.2">{desc.replace(chr(10), " ")}</text>'
            f'</g>'
        )

    write_svg("pipeline-visual.svg", W, H, "".join(defs), body)


# ===========================================================================
# 3. Section banners  (1000 x 58) x4
# ===========================================================================
def build_section(name, title, grad_name, accent, icon_svg):
    W, H = 1000, 58

    defs = []
    defs.append(grad(grad_name, [
        ("0%", OBSIDIAN, "1"), ("45%", ROYAL_PURPLE, "1"), ("100%", OBSIDIAN, "1")
    ]))
    defs.append(filter_blur("secGlow", "5"))

    body = (
        f'<rect width="{W}" height="{H}" fill="url({grad_name})" rx="29" '
        f'stroke="{accent}" stroke-width="1" opacity="0.95"/>'
    )
    # Animated gold accent line
    body += (
        f'<rect x="0" y="0" width="70" height="{H}" rx="29" fill="{accent}" filter="url(#secGlow)">'
        f'{animate_attr("width","70;300;70","3.5")}'
        f'{animate_attr("opacity","0.85;1;0.85","3.5")}</rect>'
    )
    # Icon
    body += f'<g transform="translate(110,{H/2-14})">{icon_svg}</g>'
    # Title
    body += (
        f'<text x="220" y="{H/2+7}" font-family="Arial,Helvetica,sans-serif" font-size="18" '
        f'font-weight="900" fill="{WHITE}" letter-spacing="1.8">{title}</text>'
    )

    write_svg(name, W, H, "".join(defs), body)


# Section icons as inline SVG paths
ICON_GRID = (
    '<rect x="0" y="2" width="26" height="24" rx="4" fill="none" stroke="#FBBF24" stroke-width="2"/>'
    '<rect x="6" y="8" width="14" height="12" rx="2" fill="#FBBF24" opacity="0.9"/>'
    '<rect x="4" y="4" width="6" height="6" fill="#FBBF24"/>'
    '<rect x="18" y="4" width="6" height="6" fill="#FBBF24"/>'
    '<rect x="4" y="16" width="6" height="6" fill="#FBBF24"/>'
    '<rect x="18" y="16" width="6" height="6" fill="#FBBF24"/>'
)
ICON_ZAP = (
    '<path d="M8 2 L14 14 L10 14 L16 24 L10 10 L4 10 L10 24 L6 14 Z" fill="#FCD34D"/>'
    '<circle cx="10" cy="13" r="3" fill="#F59E0B" opacity="0.95"/>'
)
ICON_ARCH = (
    '<polygon points="10,2 18,2 14,10" fill="none" stroke="#FBBF24" stroke-width="2"/>'
    '<rect x="6" y="14" width="8" height="10" rx="2" fill="#FBBF24" opacity="0.95"/>'
    '<rect x="2" y="14" width="8" height="10" rx="2" fill="#FBBF24" opacity="0.6"/>'
    '<rect x="18" y="14" width="8" height="10" rx="2" fill="#FBBF24" opacity="0.6"/>'
    '<rect x="10" y="26" width="8" height="6" rx="2" fill="#FBBF24" opacity="0.95"/>'
)
ICON_SETUP = (
    '<rect x="2" y="4" width="24" height="20" rx="4" fill="none" stroke="#FCD34D" stroke-width="2"/>'
    '<rect x="6" y="8" width="12" height="4" rx="1" fill="#FCD34D" opacity="0.95"/>'
    '<rect x="6" y="14" width="16" height="4" rx="1" fill="#FCD34D" opacity="0.75"/>'
    '<rect x="6" y="20" width="10" height="4" rx="1" fill="#FCD34D" opacity="0.95"/>'
    '<circle cx="22" cy="8" r="3" fill="#F59E0B" opacity="0.95"/>'
    '<circle cx="22" cy="20" r="2.5" fill="#F59E0B" opacity="0.85"/>'
)


def build_all_sections():
    build_section("section-showcase.svg", "UI SHOWCASE & SCREENSHOTS",
                  "secGradShow", AMBER, ICON_GRID)
    build_section("section-features.svg", "KEY FEATURES",
                  "secGradFeat", "#FBBF24", ICON_ZAP)
    build_section("section-arch.svg", "SYSTEM ARCHITECTURE",
                  "secGradArch", AMBER, ICON_ARCH)
    build_section("section-setup.svg", "LOCAL SETUP & DEPLOYMENT",
                  "secGradSetup", "#FBBF24", ICON_SETUP)


# ===========================================================================
# 4. footer-banner.svg  (1000 x 110)
# ===========================================================================
def build_footer():
    W, H = 1000, 110

    defs = []
    defs.append(grad("footGrad", [
        ("0%", OBSIDIAN, "1"), ("50%", ROYAL_PURPLE, "1"), ("100%", OBSIDIAN, "1")
    ]))
    defs.append(filter_blur("footGlow", "6"))

    body = f'<rect width="{W}" height="{H}" fill="url(#footGrad)" rx="20"/>'
    # Top wave accent
    body += (
        f'<path d="M0,{H*0.15} Q{W*0.25},{H*0.05} {W*0.5},{H*0.15} '
        f'T{W},{H*0.15} V{H*0.35} H0 Z" fill="{AMBER}" opacity="0.9">'
        f'{animate_attr("opacity","0.6;1;0.6","2.5")}</path>'
    )
    # Bottom wave accent
    body += (
        f'<path d="M0,{H*0.65} Q{W*0.25},{H*0.75} {W*0.5},{H*0.65} '
        f'T{W},{H*0.65} V{H*0.85} H0 Z" fill="#FBBF24" opacity="0.85">'
        f'{animate_attr("opacity","0.6;1;0.6","2.5")}</path>'
    )
    # Main text
    body += (
        f'<text x="{W/2}" y="{H*0.48}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" '
        f'font-size="19" font-weight="900" fill="{WHITE}" letter-spacing="0.4">'
        f"Engineered by Fathima Jaza &bull; Next.js 16 &bull; Supabase pgvector &bull; "
        f"Google Gemini 2.5</text>"
    )
    # Sub text
    body += (
        f'<text x="{W/2}" y="{H*0.72}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" '
        f'font-size="13.5" fill="{GOLD_BRIGHT}" letter-spacing="1">'
        f"Recruiter-Ready RAG SaaS &bull; 60% Royal Purple &bull; 40% Vibrant Golden-Yellow 3D Cyber-Studio</text>"
    )

    write_svg("footer-banner.svg", W, H, "".join(defs), body)


# ===========================================================================
# Main
# ===========================================================================
def main():
    print("Generating README artwork assets...\n")
    build_hero()
    build_pipeline()
    build_all_sections()
    build_footer()
    print(f"\nAll assets written to {OUT_DIR.resolve()}")


if __name__ == "__main__":
    main()
