"""Controllers coordinate requests, models, and views."""

from app.models import UserRepository
from app.views import home_view, not_found_view, user_detail_view, users_index_view


class HomeController:
    def index(self, params: dict[str, str]) -> tuple[int, str]:
        return 200, home_view()


class UserController:
    def __init__(self, repository: UserRepository | None = None) -> None:
        self.repository = repository or UserRepository()

    def index(self, params: dict[str, str]) -> tuple[int, str]:
        return 200, users_index_view(self.repository.all())

    def show(self, params: dict[str, str]) -> tuple[int, str]:
        try:
            user_id = int(params["id"])
        except ValueError:
            return 404, not_found_view(f"/users/{params['id']}")

        user = self.repository.get(user_id)
        if user is None:
            return 404, not_found_view(f"/users/{user_id}")

        return 200, user_detail_view(user)

