# Follow a translation through the Transformer

Open **Watch a translation** on the paper opener, or use Continue after the opening question. Step manually with Back and Next, choose a stage, or play from the current stage. Play pauses when you leave the figure, hide the page or change an input. With reduced motion, all ten stages remain available using the manual controls.

The source is “The cat sleeps”. The illustration follows three reader rows through lookup, position stamps, attention, add and normalise, and the per-position feed-forward network. The writer starts with a start symbol and uses “Die” to predict the next word. Try the training view to see the shifted target sequence and the causal mask. In the final stage, Write next appends a token and shows the next prediction.

All displayed translation tokens, embedding samples, attention shares and vocabulary scores are teaching examples. The illustration uses whole words and a three-word vocabulary. The tiny next-word model used elsewhere in the paper has no encoder. The original Transformer used subword tokens and beam search in its reported translation results. [Vaswani et al., arXiv v7, §§5.1 and 6.1](https://arxiv.org/pdf/1706.03762#page=7)

Paper dimensions were checked on 16 December 2026 against the base configuration. Sections 3.1–3.5 describe stacks of six layers, width 512, eight attention heads of width 64, residual addition followed by layer normalisation, a feed-forward width of 2048, and positional encodings. Table 3 distinguishes base and big. [Vaswani et al., arXiv v7, pp. 3–6](https://arxiv.org/pdf/1706.03762#page=3)

The translation walkthrough has its own lazy-loaded module. Its stage and settings live in one mounted visual, so changing reading depth can reveal more detail at the same stage. The paper’s numerical tables and the small model’s output are calculated independently.

The bridge lines use width to show the share contributed by each English row. In the last stage, Closer describes the fixed reader memory and In full shows the expanding causal mask alongside the choices.

The drawing keeps the three English positions in the same place. Lookups, position stamps and per-word feed-forward lanes show the three rows changing in place. The writer starts below the stored rows. At the bridge, a question travels back to the reader and weighted paths bring English information into the writer. Path widths and the share strip show how much each row contributes. The calculation in full uses one invented feature with values 0, 8 and 4.

The direction from a whole translation to a single position and back was inspired by [Jay Alammar’s _The Illustrated Transformer_](https://jalammar.github.io/illustrated-transformer/).
