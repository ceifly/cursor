import unittest

from app.main import create_router


class RouterTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self.router = create_router()

    def test_home_route(self) -> None:
        status, body = self.router.dispatch("/")

        self.assertEqual(status, 200)
        self.assertIn("Python MVC Demo", body)

    def test_users_index_route(self) -> None:
        status, body = self.router.dispatch("/users")

        self.assertEqual(status, 200)
        self.assertIn("Alice", body)
        self.assertIn("Bob", body)

    def test_user_detail_route(self) -> None:
        status, body = self.router.dispatch("/users/1")

        self.assertEqual(status, 200)
        self.assertIn("alice@example.com", body)

    def test_missing_route(self) -> None:
        status, body = self.router.dispatch("/missing")

        self.assertEqual(status, 404)
        self.assertIn("找不到路径", body)

    def test_invalid_user_id_returns_not_found(self) -> None:
        status, body = self.router.dispatch("/users/not-a-number")

        self.assertEqual(status, 404)
        self.assertIn("not-a-number", body)


if __name__ == "__main__":
    unittest.main()

