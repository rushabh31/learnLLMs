# Vision Transformer

The primary source is arXiv 2010.11929 v2. The reader traces an eight-by-eight pixel mosaic cut into sixteen two-by-two patches through Figure 1 and Equations 1–4. The selected patch stays identified as the sequence changes. All four colours in each patch appear in its flattened row, in top-left to bottom-right order. Drawn routes are illustrative. The patch-width comparison counts dense score entries per head, without modeling runtime. The transfer figure uses ImageNet top-1 accuracy from Table 2. The worked projection uses disclosed weights with zero bias.

Run `npm run content:check` and `npx vitest run tests/unit/paper-vision-transformer.test.ts` from the root. In a browser, use the paper’s opener to follow a patch, then try the controls at all three depths. The optional projection is linked from the takeaway.

The selected ribbon label uses the text colour for highlighted tiles, including when pixel swatches sit between the background tile and its label.

The grid traces side division, grid area, the extra class row and the score square. The RGB shape explorer illustrates one patch unfolding and projecting from P²C inputs into a fixed D, while (N + 1) rows enter the encoder. The brightness editor compares opposite sides of a toy patch and exposes the signed contributions. Table 2 endpoints show the same-model subtraction separately from the run spreads.

The shape explorer labels the three colour planes and draws each with a contrasting border. Row lengths share the same count scale, so equal counts use equal lengths. The grid's score square is a schematic showing one query row and one key column, with the exact pair count printed alongside.

Watch a patch keeps the image and the patch order visible during the walkthrough. The selected patch unfolds into a row of colour indices, then the existing toy weight rows turn four entries into two. The class row takes the first slot. In full depth, one invented position vector is added to the projected row. Selecting a patch traces its contribution to the class row and leaves the input image unchanged.
