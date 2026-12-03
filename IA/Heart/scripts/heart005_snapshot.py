"""Print a deterministic digest of 24 HEART_005 reference results."""

from hashlib import sha256
from json import dumps
from dataclasses import asdict
from heart.neural import CausalAttention, TokenEmbeddings
rows=[]
for seed in (5, 17, 2301):
    attention=CausalAttention(8, seed=seed, max_tokens=64)
    embeddings=TokenEmbeddings(288, dimension=8, seed=seed+1)
    for ids in ([8], [8,9,10], [256,12,256,18], list(range(64))):
        for positions in (True, False):
            rows.append(asdict(attention.forward(ids, embeddings, add_positions=positions)))
print(sha256(dumps(rows, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()).hexdigest())
