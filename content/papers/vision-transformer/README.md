# Vision Transformer

The primary source is arXiv 2010.11929 v2. The reader traces an eight-by-eight pixel mosaic cut into sixteen two-by-two patches through Figure 1 and Equations 1–4. The selected patch stays identified as the sequence changes. All four colours in each patch appear in its flattened row, in top-left to bottom-right order. Drawn routes are illustrative. The patch-width comparison counts dense score entries per head, without modeling runtime. The transfer figure uses ImageNet top-1 accuracy from Table 2. The worked projection uses disclosed weights with zero bias.

Run `npm run content:check` and `npx vitest run tests/unit/paper-vision-transformer.test.ts` from the root. In a browser, use the paper’s opener to follow a patch, then try the controls at all three depths. The optional projection is linked from the takeaway.

The selected ribbon label uses the text colour for highlighted tiles, including when pixel swatches sit between the background tile and its label.
