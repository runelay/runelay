import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer


def fold(s):
    return "".join(
        c
        for c in unicodedata.normalize("NFD", s.lower())
        if not unicodedata.combining(c)
    )


def unit(x):
    return x / np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-9)


root = Path(__file__).resolve().parent
model = Path(sys.argv[1])
for file, digest in {
    "model.onnx": "ca456c06b3a9505ddfd9131408916dd79290368331e7d76bb621f1cba6bc8665",
    "tokenizer.json": "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39",
}.items():
    with (model / file).open("rb") as source:
        if hashlib.file_digest(source, "sha256").hexdigest() != digest:
            raise ValueError(f"Unexpected model file {file}")
tokenizer = Tokenizer.from_file(str(model / "tokenizer.json"))
tokenizer.enable_padding(pad_id=1, pad_token="<pad>")
options = ort.SessionOptions()
options.intra_op_num_threads = 3
session = ort.InferenceSession(
    str(model / "model.onnx"), options, providers=["CPUExecutionProvider"]
)
topics = []
vocab = {}
for i, line in enumerate((root / "topics.txt").read_text().splitlines()):
    head, tail = line.split("|")
    if not re.fullmatch(r"[a-z]+(?: [a-z]+){0,4}", fold(head.strip())):
        raise ValueError(f"Invalid topic on line {i + 1}")
    topics.append(head.strip())
    for word in (head + " " + tail).split():
        vocab.setdefault(word, set()).add(i)
keys = sorted(vocab)
texts = topics + keys
vectors = []
for i in range(0, len(texts), 32):
    batch = tokenizer.encode_batch(["query: " + s for s in texts[i : i + 32]])
    ids = np.array([t.ids for t in batch], dtype=np.int64)
    mask = np.array([t.attention_mask for t in batch], dtype=np.int64)
    out = session.run(
        None,
        {
            "input_ids": ids,
            "attention_mask": mask,
            "token_type_ids": np.zeros_like(ids),
        },
    )[0]
    vectors.extend((out * mask[:, :, None]).sum(1) / mask.sum(1)[:, None])
raw = unit(np.array(vectors))
raw = unit(raw - raw.mean(0))
centers = raw[: len(topics)]
terms = raw[len(topics) :]
context = unit(np.array([centers[sorted(vocab[k])].mean(0) for k in keys]))
matrix = np.vstack([centers, unit(terms + context * 1.3)])
basis = np.linalg.svd(matrix, full_matrices=False)[2][:64].T
basis *= np.sign(basis[np.argmax(abs(basis), axis=0), np.arange(64)])
quantized = np.rint(100 * unit(matrix @ basis)).astype(int).tolist()
result = {
    "topics": dict(zip(map(fold, topics), quantized[: len(topics)])),
    "terms": dict(zip(map(fold, keys), quantized[len(topics) :])),
}
(root / "vectors.json").write_text(json.dumps(result, separators=(",", ":")) + "\n")
print(len(result["topics"]), len(result["terms"]))
