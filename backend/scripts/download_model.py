import os
import pathlib

from fastembed import TextEmbedding

cache = os.getenv("FASTEMBED_CACHE", str(pathlib.Path(__file__).resolve().parents[1] / ".models"))
model = TextEmbedding("BAAI/bge-small-en-v1.5", cache_dir=cache)
list(model.embed(["warm up"]))
print("Model ready in", cache)