import { htmlEscape, jsonForHtml, type Bundle } from './model.ts'
import player from './player.js?raw'
import style from './player.css?raw'

export function html(bundle: Bundle) {
  const title = htmlEscape(bundle.title || 'Reelstep')
  // Scripts and styles are fixed source files. Only escaped text and inert
  // JSON contain user input. No dependency on the editor or the network.
  return `<!doctype html>
<html lang="${bundle.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${title}</title>
<style>${style}</style>
</head>
<body>
<header id="top"><h1 id="title"></h1><span id="count"></span>
<button id="print"><svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z"/></svg></button></header>
<main>
<div id="middle"><div id="stage"><img id="frame" alt=""><button id="target" hidden></button></div></div>
<footer id="bottom"><div id="bar"></div><p id="caption" aria-live="polite"></p>
<button id="play"></button><button id="prev">←</button><button id="next"></button></footer>
</main>
<article id="paper"></article>
<noscript>Enable JavaScript to view this walkthrough.</noscript>
<script id="reelstep-data" type="application/json">${jsonForHtml(bundle)}</script>
<script>${player}</script>
</body></html>`
}
