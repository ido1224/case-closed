#!/bin/sh
cd "$(dirname "$0")"

{ printf '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="description" content="Case Closed: a two-player card game of courtroom Rules.">\n<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}[hidden]{display:none!important}</style>\n';
  grep -v 'claude:viewport-fit-sides' src/head.html; printf '</head><body>\n<div id="app"></div>\n<script src="https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js"></script>\n<script>\n'; cat src/engine.js; echo; cat src/i18n.js; echo; cat src/ui.js; printf '</script>\n</body></html>\n'; } > index.html
node -e "const s=require('fs').readFileSync('index.html','utf8'); const m=s.match(/<script>([\s\S]*)<\/script>/); new Function(m[1]); console.log('syntax ok', s.length, 'bytes')"
