#!/usr/bin/env python3
"""Render poster Kajian Ummahat (1080x1920) dari config JSON.

Usage:
    python3 render.py config.json out.png [--html out.html] [--scale 1]

Field config (lihat references/example-config.json untuk contoh lengkap):
  theme       : nama tema di references/themes.json (kuning, sage, mint, peach, lavender, rose, biru, mocca, blush, abu)
  theme_override : dict vars opsional untuk menimpa warna tema
  mode        : "kajian" (default) | "info"
  seed        : int, variasi pola watercolor
  bg_image    : path gambar background watercolor (opsional; jika kosong -> wash prosedural)
  bg_overlay  : warna CSS overlay di atas bg_image, mis. "rgba(255,255,255,.25)"
  decor       : list {src, x, y, w, rotate, opacity, front}
  photo       : path foto pemateri (opsional) ; photo_mode: "clip" (default) | "cutout" (PNG transparan)
  logo_badge  : true -> logo di dalam lingkaran putih transparan (gaya poster 2026)
"""
import argparse
import json
import pathlib
import sys

SKILL = pathlib.Path(__file__).resolve().parent.parent

DEFAULTS = {
    "mode": "kajian",
    "seed": 7,
    "title": "KAJIAN",
    "subtitle": "DUA PEKANAN",
    "org": "UMMAHAT KUTTAB AL-FATIH BEJI",
    "jenis": "KAJIAN KITAB",
    "kitab": "MUKHTASAR MINHAJUL QASHIDIN",
    "penulis": "Karya Al-Imam Ibnu Qudamah Al-Maqdisi",
    "pemateri": "USTADZ ABDUL KHOIR RAHMAT, LC.",
    "tempat": ["Masjid Al-Fatih", "KAF Beji, Lantai 3"],
    "waktu": "07.30 - 09.30",
    "logo_badge": True,
    "photo_mode": "clip",
    "narahubung": {"nama": "Mbak Shofa", "telp": "0896-7788-7565"},
}


def to_url(p):
    if not p or str(p).startswith(("http://", "https://", "data:", "file://")):
        return p
    return pathlib.Path(p).expanduser().resolve().as_uri()


def build(cfg_path):
    cfg = json.loads(pathlib.Path(cfg_path).read_text())
    themes = json.loads((SKILL / "references/themes.json").read_text())
    merged = {**DEFAULTS, **cfg}
    name = merged.get("theme", "kuning")
    if name not in themes:
        sys.exit(f"Tema '{name}' tidak ada. Pilihan: {', '.join(k for k in themes if not k.startswith('_'))}")
    theme = json.loads(json.dumps(themes[name]))
    theme["vars"].update(merged.get("theme_override", {}))
    if "wash" in merged:
        theme["wash"] = merged["wash"]
    merged["theme"] = theme
    merged["logo"] = to_url(merged.get("logo") or SKILL / "assets/logo-posku-alfatih-ummahat.png")
    for k in ("photo", "bg_image"):
        merged[k] = to_url(merged.get(k))
    for d in merged.get("decor", []):
        d["src"] = to_url(d["src"])
    if merged["mode"] != "info":
        t = merged.get("tanggal") or {}
        for f in ("nama_hari", "hari", "bulan", "tahun"):
            if f not in t:
                sys.exit(f"config.tanggal.{f} wajib diisi (contoh: nama_hari 'JUM’AT', hari '06', bulan 'NOVEMBER', tahun '2026')")
    html = (SKILL / "templates/poster.html").read_text()
    html = html.replace("__FONTS__", (SKILL / "assets/fonts").as_uri())
    html = html.replace("__ASSETS__", (SKILL / "assets").as_uri())
    html = html.replace("__CFG__", json.dumps(merged, ensure_ascii=False).replace("</", "<\\/"))
    return html


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("config")
    ap.add_argument("out")
    ap.add_argument("--html", help="simpan juga HTML hasil build")
    ap.add_argument("--scale", type=float, default=1, help="deviceScaleFactor (1 = 1080x1920)")
    a = ap.parse_args()

    html = build(a.config)
    out = pathlib.Path(a.out).resolve()
    tmp = pathlib.Path(a.html).resolve() if a.html else out.with_suffix(".build.html")
    tmp.write_text(html)

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        sync_playwright = None
    errors = []
    if sync_playwright:
        with sync_playwright() as p:
            b = p.chromium.launch(args=["--allow-file-access-from-files"])
            pg = b.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=a.scale)
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
            pg.goto(tmp.as_uri())
            pg.wait_for_selector("body[data-ready='1']", timeout=15000)
            pg.wait_for_timeout(300)
            jpg = out.suffix.lower() in (".jpg", ".jpeg")
            pg.screenshot(path=str(out), type="jpeg" if jpg else "png", **({"quality": 95} if jpg else {}))
            b.close()
    else:  # fallback: Node Playwright
        import subprocess
        r = subprocess.run(["node", str(SKILL / "scripts/shot.js"), str(tmp), str(out), str(a.scale)])
        if r.returncode:
            sys.exit("Render gagal: butuh Playwright (pip install playwright / npm i playwright) + Chromium.")
    if not a.html:
        tmp.unlink()
    for e in errors:
        print("[page error]", e, file=sys.stderr)
    print(out)


if __name__ == "__main__":
    main()
