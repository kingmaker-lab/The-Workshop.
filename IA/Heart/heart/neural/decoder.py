"""HEART_006: bounded, untrained causal decoder backbone (forward only)."""
from __future__ import annotations

import math
import random
from dataclasses import dataclass
from typing import Sequence

from .attention import CausalAttention
from .embeddings import TokenEmbeddings

Vector = tuple[float, ...]
Matrix = tuple[Vector, ...]


@dataclass(frozen=True, slots=True)
class DecoderResult:
    token_ids: tuple[int, ...]
    hidden: Matrix
    # Optional trace: layers × sequence × sequence. None avoids retaining matrices.
    attention: tuple[Matrix, ...] | None


@dataclass(frozen=True, slots=True)
class _DecoderBlock:
    attention: CausalAttention
    output_projection: Matrix
    expand: Matrix
    contract: Matrix


def _matrix(rng: random.Random, n_in: int, n_out: int) -> Matrix:
    scale = 1.0 / math.sqrt(n_in)
    return tuple(tuple(rng.uniform(-scale, scale) for _ in range(n_in)) for _ in range(n_out))


def _linear(matrix: Matrix, vector: Vector) -> Vector:
    return tuple(sum(weight * x for weight, x in zip(row, vector)) for row in matrix)


def _norm(vector: Vector) -> Vector:
    """Feature-wise LayerNorm, per token, with identity affine parameters."""
    mean = math.fsum(vector) / len(vector)
    centered = tuple(x - mean for x in vector)
    variance = math.fsum(x * x for x in centered) / len(centered)
    factor = 1.0 / math.sqrt(variance + 1e-5)
    return tuple(x * factor for x in centered)


def _gelu(vector: Vector) -> Vector:
    return tuple(0.5 * x * (1.0 + math.erf(x / math.sqrt(2.0))) for x in vector)


def _bound(name: str, value: int, lo: int, hi: int) -> int:
    if type(value) is not int or not lo <= value <= hi:
        raise ValueError(f"{name} must be an integer in [{lo}, {hi}]")
    return value


class CausalDecoder:
    """Stack of pre-norm attention and MLP residual blocks, then final LayerNorm.

    One attention head per block, deterministic but untrained parameters. Returns
    hidden vectors, not vocabulary logits or text. No training, cache, storage
    or interaction with the assistant runtime or its tool router.
    """

    def __init__(self, dimension: int = 16, *, layers: int = 2, ff_dimension: int = 32,
                 seed: int = 23, max_tokens: int = 64):
        self.dimension = _bound("dimension", dimension, 2, 32)
        self.layers = _bound("layers", layers, 1, 4)
        self.ff_dimension = _bound("ff_dimension", ff_dimension, self.dimension,
                                   4 * self.dimension)
        self.max_tokens = _bound("max_tokens", max_tokens, 1, 64)
        if type(seed) is not int:
            raise TypeError("seed must be an integer")
        rng = random.Random(seed)
        self._blocks = tuple(
            _DecoderBlock(
                CausalAttention(dimension, seed=rng.getrandbits(64), max_tokens=max_tokens),
                _matrix(rng, dimension, dimension),
                _matrix(rng, dimension, ff_dimension),
                _matrix(rng, ff_dimension, dimension),
            )
            for _ in range(layers)
        )

    def forward(self, token_ids: Sequence[int], embeddings: TokenEmbeddings, *,
                capture_attention: bool = False) -> DecoderResult:
        if type(capture_attention) is not bool:
            raise TypeError("capture_attention must be boolean")
        ids, hidden, padding = self._blocks[0].attention._prepare_inputs(
            token_ids, embeddings, add_positions=True
        )
        zero = (0.0,) * self.dimension
        hidden = tuple(zero if pad else row for row, pad in zip(hidden, padding))
        traces: list[Matrix] | None = [] if capture_attention else None
        for block in self._blocks:
            normalized = tuple(zero if pad else _norm(row) for row, pad in zip(hidden, padding))
            attended, weights = block.attention._attend(
                normalized, padding, capture_weights=capture_attention
            )
            if traces is not None:
                assert weights is not None
                traces.append(weights)
            after_attention = tuple(
                zero if pad else tuple(a + b for a, b in zip(row, _linear(block.output_projection, vector)))
                for row, vector, pad in zip(hidden, attended, padding)
            )
            updated = []
            for row, pad in zip(after_attention, padding):
                if pad:
                    updated.append(zero)
                    continue
                ffn = _linear(block.contract, _gelu(_linear(block.expand, _norm(row))))
                updated.append(tuple(a + b for a, b in zip(row, ffn)))
            hidden = tuple(updated)
        return DecoderResult(
            ids,
            tuple(zero if pad else _norm(row) for row, pad in zip(hidden, padding)),
            None if traces is None else tuple(traces),
        )
