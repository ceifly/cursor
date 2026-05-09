"""Domain models and in-memory data access."""

from dataclasses import dataclass


@dataclass(frozen=True)
class User:
    """A simple user model used by the demo controllers."""

    id: int
    name: str
    email: str


class UserRepository:
    """Tiny in-memory repository to keep the example dependency-free."""

    def __init__(self) -> None:
        self._users = {
            1: User(id=1, name="Alice", email="alice@example.com"),
            2: User(id=2, name="Bob", email="bob@example.com"),
        }

    def all(self) -> list[User]:
        return list(self._users.values())

    def get(self, user_id: int) -> User | None:
        return self._users.get(user_id)

