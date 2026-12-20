/*
 * Party registry. To add a party:
 *   1. Copy js/parties/fragarach-scather.js to js/parties/<new-id>.js and edit it.
 *   2. Add a <script> tag for it in index.html (before this file).
 *   3. Add its id to the list below.
 */
window.PARTIES = ["fragarach-scather", "hammer-of-st-cuthbert", "temple-reborn"]
  .map((id) => window.PARTY_DATA[id])
  .filter(Boolean);
