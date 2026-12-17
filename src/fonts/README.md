# The wordmark font

`newsreader-italic-wordmark.woff2` (about 1 kB) holds three glyphs, "L", "M" and "s": the letters of the italic "LLMs" in the wordmark. With it, a page does not have to fetch the whole Newsreader italic (147 kB) to draw one word. It is declared as `decodeLLMs wordmark` in `src/styles/layout.css`.

It has no other letters. **If the wordmark's italic text changes, make the file again with the new letters.**

## Making it again

You need [fontTools](https://github.com/fonttools/fonttools) with woff2 support: `pip install "fonttools[woff]"`. From the root of the repo:

```sh
tmp=$(mktemp -d)
fonttools varLib.instancer \
  node_modules/@fontsource-variable/newsreader/files/newsreader-latin-opsz-italic.woff2 \
  opsz=19 wght=400 -o "$tmp/italic.ttf"
pyftsubset "$tmp/italic.ttf" --text="LMs" --flavor=woff2 \
  --output-file=src/fonts/newsreader-italic-wordmark.woff2
```

That is the italic of `@fontsource-variable/newsreader`, fixed at optical size 19 and weight 400, cut down to the three letters.

## It must stay inlined

Vite puts files under 4 kB into the stylesheet as a `data:` address, so this font costs no request. `npm run check:size` fails if the font is emitted as a file of its own, for example because `assetsInlineLimit` was lowered.
