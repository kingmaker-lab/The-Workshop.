"""HEART_006 forward-only protocol acceptance."""
import math
import random
import unittest

from heart.neural import BPETokenizer, CausalDecoder, TokenEmbeddings

PAD = BPETokenizer.PAD_ID


class CausalDecoderTests(unittest.TestCase):
    def setUp(self):
        self.embedding = TokenEmbeddings(300, dimension=8, seed=17)
        self.decoder = CausalDecoder(8, layers=3, ff_dimension=16, seed=23)

    def test_future_extension_and_mutation_leave_prefix_identical_at_every_layer(self):
        for seed in (2301, 2303, 2307):
            rng = random.Random(seed)
            seq = [rng.randrange(20, 240) for _ in range(11)]
            seq[1] = PAD
            whole = self.decoder.forward(seq, self.embedding, capture_attention=True)
            for cut in (1, 4, 8):
                prefix = self.decoder.forward(seq[:cut], self.embedding, capture_attention=True)
                new_seq = seq[:cut] + [(i + 43) % 256 for i in seq[cut:]] + [10, 11]
                changed = self.decoder.forward(new_seq, self.embedding, capture_attention=True)
                with self.subTest(seed=seed, cut=cut):
                    self.assertEqual(prefix.hidden, whole.hidden[:cut])
                    self.assertEqual(prefix.hidden, changed.hidden[:cut])
                    self.assertEqual(prefix.attention, tuple(tuple(row[:cut] for row in layer[:cut])
                                                              for layer in whole.attention))
                    self.assertEqual(prefix.attention, tuple(tuple(row[:cut] for row in layer[:cut])
                                                              for layer in changed.attention))

    def test_past_changes_later_context(self):
        lhs = self.decoder.forward([11, 42, 72, 9], self.embedding)
        rhs = self.decoder.forward([91, 42, 72, 9], self.embedding)
        self.assertNotEqual(lhs.hidden[-1], rhs.hidden[-1])

    def test_padding_keys_queries_and_hidden_are_zero(self):
        out = self.decoder.forward([PAD, 9, 10, PAD, 11], self.embedding, capture_attention=True)
        for i in (0, 3):
            self.assertEqual(out.hidden[i], (0.0,) * 8)
        for matrix in out.attention:
            for i, row in enumerate(matrix):
                if i in (0, 3):
                    self.assertEqual(row, (0.0,) * 5)
                else:
                    self.assertEqual(row[0], 0.0)
                    self.assertEqual(row[3], 0.0)
                    self.assertTrue(all(x == 0.0 for x in row[i + 1:]))
                    self.assertAlmostEqual(sum(row), 1.0, places=12)

    def test_pad_embedding_cannot_contaminate_non_pad_tokens(self):
        ids = [11, PAD, 12]
        original = self.decoder.forward(ids, self.embedding, capture_attention=True)
        self.embedding.input_weights[PAD] = [400.0] * 8
        self.assertEqual(original, self.decoder.forward(ids, self.embedding, capture_attention=True))

    def test_all_padding_and_maximum_length(self):
        out = self.decoder.forward([PAD] * 64, self.embedding, capture_attention=True)
        self.assertEqual(out.hidden, ((0.0,) * 8,) * 64)
        self.assertEqual(out.attention, (((0.0,) * 64,) * 64,) * 3)
        full = self.decoder.forward(list(range(64)), self.embedding)
        self.assertEqual(len(full.hidden), 64)
        self.assertTrue(all(math.isfinite(x) for row in full.hidden for x in row))

    def test_output_is_finite_normalized_and_trace_is_optional(self):
        ids = [10, 11, 12, 13]
        light = self.decoder.forward(ids, self.embedding)
        traced = self.decoder.forward(ids, self.embedding, capture_attention=True)
        self.assertIsNone(light.attention)
        self.assertEqual(light.hidden, traced.hidden)
        self.assertEqual(len(traced.attention), 3)
        self.assertEqual(tuple(map(len, light.hidden)), (8, 8, 8, 8))
        for vector in light.hidden:
            self.assertTrue(all(math.isfinite(x) for x in vector))
            self.assertAlmostEqual(sum(vector), 0.0, places=12)
            variance = sum(x * x for x in vector) / len(vector)
            self.assertGreater(variance, 0.9)
            self.assertLessEqual(variance, 1.0)

    def test_same_seed_is_exact_new_seed_changes_result_without_mutation(self):
        ids = [9, 41, 42, 9]
        before = self.embedding.lookup(ids)
        reference = self.decoder.forward(ids, self.embedding)
        twin = CausalDecoder(8, layers=3, ff_dimension=16, seed=23)
        other = CausalDecoder(8, layers=3, ff_dimension=16, seed=97)
        self.assertEqual(reference, twin.forward(ids, self.embedding))
        self.assertNotEqual(reference, other.forward(ids, self.embedding))
        self.assertEqual(before, self.embedding.lookup(ids))

    def test_depth_changes_model_but_position_still_applies_once(self):
        ids = [8, 8, 8]
        shallow = CausalDecoder(8, layers=1, ff_dimension=16, seed=23)
        self.assertNotEqual(shallow.forward(ids, self.embedding), self.decoder.forward(ids, self.embedding))
        self.assertNotEqual(self.decoder.forward(ids, self.embedding).hidden[0],
                            self.decoder.forward(ids, self.embedding).hidden[1])

    def test_bounds_and_invalid_values(self):
        for kwargs in ({"dimension": 33}, {"layers": 0}, {"layers": True}, {"layers": 5},
                       {"dimension": 4, "ff_dimension": 17}, {"max_tokens": 65}):
            with self.subTest(kwargs=kwargs), self.assertRaises(ValueError):
                CausalDecoder(**kwargs)
        with self.assertRaises(TypeError):
            CausalDecoder(seed=False)
        for ids in ([], [1] * 65, [False], [-1], [300], [0.5]):
            with self.subTest(ids=ids), self.assertRaises(ValueError):
                self.decoder.forward(ids, self.embedding)
        with self.assertRaises(TypeError):
            self.decoder.forward([1], self.embedding, capture_attention=1)
        with self.assertRaises(ValueError):
            self.decoder.forward([1], TokenEmbeddings(300, dimension=7))
        for invalid in (float("nan"), float("inf"), 1_000_001):
            self.embedding.input_weights[1][0] = invalid
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                self.decoder.forward([1], self.embedding)

    def test_bpe_integration_uses_synthetic_inputs(self):
        tokenizer = BPETokenizer()
        tokenizer.train(["coração causal", "atenção a cada posição"] * 4, vocab_size=280)
        ids = tokenizer.encode("Olá, coração!")[:32]
        e = TokenEmbeddings(tokenizer.vocab_size, dimension=8, seed=7)
        out = self.decoder.forward(ids, e)
        self.assertEqual(out.token_ids, tuple(ids))
        self.assertEqual(len(out.hidden), len(ids))


if __name__ == "__main__":
    unittest.main()
