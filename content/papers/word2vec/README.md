# Word2Vec

The original source is Mikolov, Chen, Corrado and Dean, arXiv 1301.3781v3. The page is built around one sentence: words that keep the same company end up with similar lists of numbers, and Word2Vec learned those lists from plain text by hiding words and guessing them.

It is also the worked example of the explanation pattern in `docs/paper-authoring.md`.

| Figure              | Role                | Where the numbers come from                                                                                                               |
| ------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `word2vec-window`   | Storyboard, `watch` | An illustration of Figure 1: the guess and the bar heights are invented. Closer adds skip-gram, In full the window size.                  |
| `word2vec-near`     | Experiment          | Cosine similarity between rows of the course model’s word table, computed in the browser by `nearest()` in `model.ts`.                    |
| `word2vec-evidence` | Results             | Table 3, typed once in `model.ts`. The test question is from Table 1.                                                                     |
| `word2vec-arrow`    | The maths           | Invented points in `model.ts`. Two beats at Idea and Closer. In full goes on to cosine similarity, which `maths.json` also works through. |

`tests/unit/paper-word2vec.test.ts` pins the nearest neighbours and the arithmetic. `tests/e2e/word2vec.spec.ts` steps every beat at all three depths and measures the screens at 390 × 664 and 678 × 466.
