# Vision Transformer

The primary source is arXiv 2010.11929 v2.

At Idea the page has three figures. `vit-grid` cuts a blocky eight-by-eight cat three ways and counts patches and the comparisons between them. `vit-reader` is the storyboard: five beats that follow the patch with the ear through Figure 1 and Equations 1 to 4 and end on a label. Its connections and answer bars are invented. `vit-transfer` shows ImageNet top-1 accuracy of ViT-L/16 after two different pretraining collections, from Table 2, on an axis that starts at 80%. Table 5 has other numbers for the same pairs, fine-tuned at a lower resolution, so do not mix the two tables in one chart.

The counts on the cut figure leave out the class token, so that halving the patch width gives exactly sixteen times the comparisons. In full and `maths.json` include the class token.

`vit-projection` (Closer) compares opposite sides of a two-by-two toy patch with disclosed weights and zero bias. `vit-shape` (In full) shows the RGB input length, the projection shape and the encoder input shape.

Run `npm run content:check` and `npx vitest run tests/unit/paper-vision-transformer.test.ts` from the root.
