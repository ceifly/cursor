"""Rendering helpers for the MVC views."""

from html import escape

from app.models import User


def layout(title: str, body: str) -> str:
    return f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>{escape(title)}</title>
</head>
<body>
  <nav>
    <a href="/">首页</a> |
    <a href="/users">用户列表</a>
  </nav>
  <main>
    {body}
  </main>
</body>
</html>"""


def home_view() -> str:
    return layout(
        "Python MVC Demo",
        """
<h1>Python MVC Demo</h1>
<p>这是一个简易的 Python 路由与 MVC 示例项目。</p>
""",
    )


def users_index_view(users: list[User]) -> str:
    items = "\n".join(
        f'<li><a href="/users/{user.id}">{escape(user.name)}</a> - {escape(user.email)}</li>'
        for user in users
    )
    return layout("用户列表", f"<h1>用户列表</h1>\n<ul>{items}</ul>")


def user_detail_view(user: User) -> str:
    return layout(
        user.name,
        f"""
<h1>{escape(user.name)}</h1>
<p>ID: {user.id}</p>
<p>Email: {escape(user.email)}</p>
""",
    )


def not_found_view(path: str) -> str:
    return layout("404 Not Found", f"<h1>404</h1><p>找不到路径：{escape(path)}</p>")

