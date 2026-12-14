import tempfile
import unittest
from pathlib import Path

from heart.conversation import ConversationStore


class ConversationTests(unittest.TestCase):
    def test_persistence_and_order(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "heart.db"
            store = ConversationStore(path)
            cid = store.create_conversation()
            store.add_message(cid, "user", "Olá, Heart")
            store.add_message(cid, "assistant", "Olá!")
            store.close()
            reopened = ConversationStore(path)
            self.assertEqual(
                [(m["role"], m["content"]) for m in reopened.recent(cid)],
                [("user", "Olá, Heart"), ("assistant", "Olá!")],
            )
            reopened.close()

    def test_sessions_are_isolated_and_search_is_literal(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = ConversationStore(Path(tmp) / "heart.db")
            first, second = store.create_conversation(), store.create_conversation()
            store.add_message(first, "user", "100% seguro _ aqui")
            store.add_message(second, "user", "outro diálogo")
            self.assertEqual(len(store.search(first, "100%")), 1)
            self.assertEqual(store.recent(second)[0]["content"], "outro diálogo")
            self.assertEqual(store.search(second, "100%"), [])
            with self.assertRaises(ValueError):
                store.add_message(first, "admin", "teste")
            store.close()

    def test_search_folds_accented_case_without_removing_accents(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "heart.db"
            store = ConversationStore(path)
            self.addCleanup(store.close)
            first, second = store.create_conversation(), store.create_conversation()
            older = store.add_message(first, "user", "CORAÇÃO, 100%_certo")
            newer = store.add_message(first, "assistant", "coração, 100%_certo")
            store.add_message(second, "user", "coração, 100%_certo")
            store.add_message(first, "user", "coração, 100XYcerto")
            street = store.add_message(first, "user", "Straße")
            self.assertEqual(
                [m["id"] for m in store.search(first, "CoRaÇãO, 100%_", limit=2)],
                [newer, older],
            )
            self.assertEqual(store.search(first, "coracao"), [])
            self.assertEqual([m["id"] for m in store.search(first, "STRASSE")], [street])
            with self.assertRaises(ValueError):
                store.search(first, 4)


if __name__ == "__main__":
    unittest.main()
