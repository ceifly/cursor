"""A minimal path router with MVC-friendly handler dispatch."""

import re
from collections.abc import Callable
from dataclasses import dataclass

from app.views import not_found_view

ControllerAction = Callable[[dict[str, str]], tuple[int, str]]


@dataclass(frozen=True)
class Route:
    pattern: str
    handler: ControllerAction
    regex: re.Pattern[str]


class Router:
    """Register path patterns and dispatch them to controller actions."""

    def __init__(self) -> None:
        self._routes: list[Route] = []

    def add_route(self, pattern: str, handler: ControllerAction) -> None:
        regex = self._compile_pattern(pattern)
        self._routes.append(Route(pattern=pattern, handler=handler, regex=regex))

    def dispatch(self, path: str) -> tuple[int, str]:
        normalized_path = path.rstrip("/") or "/"
        for route in self._routes:
            match = route.regex.fullmatch(normalized_path)
            if match:
                return route.handler(match.groupdict())

        return 404, not_found_view(normalized_path)

    def _compile_pattern(self, pattern: str) -> re.Pattern[str]:
        normalized_pattern = pattern.rstrip("/") or "/"
        escaped = re.escape(normalized_pattern)
        with_params = re.sub(r"\\\{([a-zA-Z_][a-zA-Z0-9_]*)\\\}", r"(?P<\1>[^/]+)", escaped)
        return re.compile(with_params)

