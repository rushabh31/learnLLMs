# Follow a translation through the Transformer

Open **Watch a translation** on the paper opener, or use Continue after the opening question. Step manually with Back and Next, choose a stage, or play from the current stage. Play pauses when you leave the figure, hide the page or change an input. With reduced motion, all ten stages remain available using the manual controls.

The source is “The cat sleeps”. The illustration follows three reader rows through lookup, position stamps, attention, add and normalise, and the per-position feed-forward network. The writer starts with a start symbol and uses “Die” to predict the next word. Try the training view to see the shifted target sequence and the causal mask. In the final stage, Write next appends a token and shows the next prediction.

All displayed translation tokens, embedding samples, attention shares and vocabulary scores are teaching examples. The illustration uses whole words and a three-word vocabulary. The tiny next-word model used elsewhere in the paper has no encoder. The original Transformer used subword tokens and beam search in its reported translation results. [Vaswani et al., arXiv v7, §§5.1 and 6.1](https://arxiv.org/pdf/1706.03762#page=7)

Paper dimensions were checked on 16 December 2026 against the base configuration. Sections 3.1–3.5 describe stacks of six layers, width 512, eight attention heads of width 64, residual addition followed by layer normalisation, a feed-forward width of 2048, and positional encodings. Table 3 distinguishes base and big. [Vaswani et al., arXiv v7, pp. 3–6](https://arxiv.org/pdf/1706.03762#page=3)

The translation walkthrough has its own lazy-loaded module. Its stage and settings live in one mounted visual, so changing reading depth can reveal more detail at the same stage. The paper’s numerical tables and the small model’s output are calculated independently.

Follow **Read → Memory → Write ↻** above the drawing. At stage 5 the reader finishes three rows, one per English word. Their violet outlines match the Memory label. These rows stay fixed while the writer adds German words. At stage 8 Memory lights up again because “Die” looks back at all three rows. The thickest line comes from “cat”. Switch to Closer to see that it supplies 75% of this example’s mix. At the last stage, In full shows the causal mask expanding as the German line grows.

The drawing keeps the three English positions in the same place. Lookups, position stamps and per-word feed-forward lanes show the three rows changing in place. The writer starts below the stored rows. At the bridge, a question travels back to the reader and weighted paths bring English information into the writer. Path widths and the share strip show how much each row contributes. The calculation in full uses one invented feature with values 0, 8 and 4.

At stages 3 and 8, Idea shows the paths alone. Closer adds each path’s percentage. In full adds the value carried by each path. Each label and its background share the same depth setting so hidden labels leave the paths unobstructed.

The direction from a whole translation to a single position and back was inspired by [Jay Alammar’s _The Illustrated Transformer_](https://jalammar.github.io/illustrated-transformer/).
