# Word2Vec

The original source is Mikolov, Chen, Corrado and Dean, arXiv 1301.3781v3. The activities use invented coordinates and a fixed sentence, with no training in the browser.

| Activity                         | Claim and source                                                                                        | Worked operations                                                                                                                                                                                              |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Watch the words teach each other | Centre and context exchange roles in Figure 1 and §§3.1–3.2. A sampled radius sets the skip-gram pairs. | Inspect two context positions, then four. Both occurrences of “the” remain.                                                                                                                                    |
| Share out the clues              | §3.1 shares and averages the projection.                                                                | Add lane entries, divide by the context count, repeat. The default gives [2,3]. Radius two gives [2,2]. Reverse the rows and test a negative entry.                                                            |
| Which relationships improved?    | Table 3 matches training data and dimension. §4.1 describes scoring.                                    | Read percent correct on a common scale. The signed gaps are +31 and −5 percentage points.                                                                                                                      |
| Move an arrow to a new word      | §4 selects a new word by cosine distance after offset transfer.                                         | Subtract the origin of the relation, move the difference, multiply corresponding entries, add, square entries and recover lengths, multiply lengths, divide. The default matching direction gives 12 ÷ 12 = 1. |

Unit tests pin the arithmetic, and the browser test changes inputs and depth on a phone.

The Closer caption names the clues in the current radius. The final arrow stage shows both the landing and selected candidate rays at every depth.

The moving window keeps the sentence fixed. Each occurrence sends its own two-number clue into the shared row. Radius one averages to [2, 3], while radius two averages to [2, 2]. The sentence supplies the training target. Reversing the flow sends the centre into separate prediction pairs and labels each target’s offset in full depth.
