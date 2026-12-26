# Local semantic retrieval

After an empty literal search, the server combines FTS5 with static Portuguese embeddings. It reads the bundled vectors, with no inference service or per-document index. A query must contain 2–16 alphabetic tokens and at least two distinct terms in the vocabulary. The strongest topic must have cosine similarity of at least 0.7. At 0.8 with a lead of 0.1, the search can also add the topic's retrieval terms to the existing fallback. Explicit paired clues take precedence.

The server scores authorized candidates using cosine similarity to the combined title, description and body snippet, with a reciprocal lexical rank bonus of 0.06 divided by the one-based position. It considers up to 64 candidates per kind, or the requested limit when larger, before applying the existing kind and result limits. Grouped excerpt search uses expansion and retains database ordering for pagination. Out-of-vocabulary terms, ambiguous topics and documents without indexed retrieval terms can still be missed.

## Regeneration

The file `topics.txt` contains a retrieval label to the left of each pipe and additional vocabulary on the right. The generator embeds these strings offline with [multilingual E5 small](https://huggingface.co/intfloat/multilingual-e5-small/tree/614241f622f53c4eeff9890bdc4f31cfecc418b3/onnx), centers the vectors, mixes each term with the mean of its topic vectors, projects to 64 dimensions by SVD and quantizes to signed integers. The model weights stay outside this repository. No user data is needed.

Run from this directory with Python 3.12 and uv. The generator verifies the pinned files before loading them.

```sh
model_dir=$(mktemp -d)
base=https://huggingface.co/intfloat/multilingual-e5-small/resolve/614241f622f53c4eeff9890bdc4f31cfecc418b3/onnx
curl -fsSL "$base/model.onnx" -o "$model_dir/model.onnx"
curl -fsSL "$base/tokenizer.json" -o "$model_dir/tokenizer.json"
uv run --no-project --python 3.12 --with numpy==2.5.5 --with onnxruntime==1.32.0 --with tokenizers==0.22.2 generate.py "$model_dir"
```

Review vocabulary changes with fresh queries, unrelated documents and expected empty results. Floating-point libraries can differ slightly between machines.
