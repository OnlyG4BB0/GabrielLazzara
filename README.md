# Gabriel Lazzara, web developer in Palermo

**Live:** [onlyg4bb0.github.io/GabrielLazzara](https://onlyg4bb0.github.io/GabrielLazzara/) in Italian, [/en/](https://onlyg4bb0.github.io/GabrielLazzara/en/) in English.

I design and build websites, landing pages and web apps for businesses and professionals. For fun, 3D games that run in the browser. I am based in Palermo, Sicily, and I work remotely across Italy.

## Client work

- **[Rent Boat Mondello](https://rentboatmondello.it)**: dinghy rental and boat trips. Prices, three excursions with their own pages, request form and WhatsApp with the message already written, weather, map, structured data. PHP and Tailwind on Oracle Cloud.

## Projects you can try in the browser

- **[TeaAmo Palermo](https://onlyg4bb0.github.io/teaamo-palermo/)**: a redesign project, not client work, for a bubble tea and smash burger place, with a menu of 3D models you can turn and take apart. React, TypeScript, Three.js.
- **[BLOCKSTRIKE](https://onlyg4bb0.github.io/blockstrike/)**: first-person shooter made of blocks, with bots, online matches and a map editor. TypeScript, Three.js.
- **[Only Ball](https://onlyg4bb0.github.io/onlyball/)**: a ball, a thousand metres to climb, six modes, online rooms for four. Three.js, Cannon.js, WebRTC.
- **[Botanical](https://onlyg4bb0.github.io/botanical-point-lines/)**: thirteen flowers and a bouquet drawn with thousands of strokes. Three.js, GLSL.
- **[Liquid Cube](https://onlyg4bb0.github.io/LiquidCube/)**, **[ColorBlast](https://onlyg4bb0.github.io/ColorBlast/)**, **[Weatherflow](https://onlyg4bb0.github.io/WeatherFlow/)**.

## Demo sites, not published yet

Their footage is on the home page.

- **Giò bags**: an invented bag shop in clay, stop-motion style, with catalogue, cart, orders and admin panel. Payments are simulated. React, TypeScript, Express, SQLite.
- **Bobertbot**: a personal chatbot project that looks at photos and videos and prepares PDF and Word documents. Answers by Google Gemini. React, Three.js, Fastify, PostgreSQL.

## Open source and tools

- **[Video 3D Studio](https://github.com/OnlyG4BB0/video-3d-studio)**: free Claude Code skill that renders 3D films from a description. Remotion, Three.js.
- **[GTA San Andreas Ultimate Edition](https://onlyg4bb0.github.io/gta-san-andreas-ultimate-edition/)**: free, unofficial Windows launcher that sets up 66 mods. C#, WPF, C++.
- **[Liquid Taskbar](https://github.com/OnlyG4BB0/liquid-taskbar)**, **[ReceiptVault](https://github.com/OnlyG4BB0/ReceiptVault)**, **[Luxury Sofà](https://github.com/OnlyG4BB0/Luxury-Sof-)** (demo shop).

## Contact

[Contact form](https://onlyg4bb0.github.io/GabrielLazzara/en/#contact) · gabrielelazzara67@gmail.com · [GitHub](https://github.com/OnlyG4BB0) · [Instagram](https://www.instagram.com/gabriel_lazzara_/) · [YouTube](https://www.youtube.com/@ONLY_G4BB0)

---

## How this site is made

Plain HTML, CSS and JavaScript modules: no framework, no bundler, no request to third parties until the visitor accepts statistics.

- The glass fox is ray traced in WebGL 2 by `js/fox.js`: refraction, dispersion, shadow and caustics are computed from the logo's own facets.
- The folding sheet in "How I work" is `js/fold.js`; the glass of the bar and buttons is `js/glass.js`.
- Everything that moves is paper being folded: `js/motion.js` opens titles line by line, turns corners down, unrolls rows and sends the message off as a paper dart. With animations off, in the footer or in the system, nothing travels and nothing waits: menu, theme and language only fade. The switch in the footer wins over the system.
- Everything works without JavaScript, without WebGL and with reduced motion, with simpler drawings.

| Where | What |
| --- | --- |
| `index.html` | Structure and Italian page |
| `content/strings.json` | Every text, in Italian and English |
| `content/legal/` | Privacy, cookie and legal pages. Tax code, VAT number and PEC are in `note-legali.it.html` and `note-legali.en.html` |
| `css/site.css`, `js/site.js` | Styles and behaviour |
| `assets/work/` | Real footage and screenshots of the projects |
| `scripts/build.py` | Builds everything else |

After any change to texts, styles or scripts, rebuild (Python 3, no packages needed):

```bash
python scripts/build.py
```

It writes the Italian and English pages, the legal pages, `404.html`, the structured data and `sitemap.xml`, and refreshes the version of every CSS and JS file. GitHub Pages publishes the `main` branch as it is.

The typeface is [Mona Sans](https://github.com/github/mona-sans), under the SIL Open Font License (`assets/fonts/OFL.txt`).
