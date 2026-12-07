"""Application entry point for the simple MVC demo."""

from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse

from app.controllers import HomeController, UserController
from app.router import Router


def create_router() -> Router:
    home_controller = HomeController()
    user_controller = UserController()

    router = Router()
    router.add_route("/", home_controller.index)
    router.add_route("/users", user_controller.index)
    router.add_route("/users/{id}", user_controller.show)
    return router


class MVCRequestHandler(BaseHTTPRequestHandler):
    router = create_router()

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        status, body = self.router.dispatch(path)
        payload = body.encode("utf-8")

        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


def run(host: str = "127.0.0.1", port: int = 8000) -> None:
    server = HTTPServer((host, port), MVCRequestHandler)
    print(f"Serving on http://{host}:{port}")
    server.serve_forever()


if __name__ == "__main__":
    run()

