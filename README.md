# ToEE Builds

Static site (GitHub Pages) for planning party builds in *The Temple of Elemental Evil* (Steam edition).

- Open `index.html` locally or via GitHub Pages (served from `main`, root).
- Each party lives in `js/parties/<id>.js`. To add one: copy an existing file, add a `<script>` tag in `index.html`, and add its id to `js/parties/index.js`.
- `js/rules.js` computes ability scores, HP, BAB and saves at any level (D&D 3.5).
