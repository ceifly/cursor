# Simple Python MVC Demo

这是一个简易的 Python 项目示例，演示如何用标准库实现基础路由与 MVC 分层。

## 项目结构

```text
app/
  main.py          # HTTP 服务入口
  router.py        # 简易路由器
  controllers.py   # 控制器：处理请求并调用模型与视图
  models.py        # 模型：示例用户与内存仓库
  views.py         # 视图：HTML 渲染
tests/
  test_router.py   # 路由与页面响应测试
```

## 运行

```bash
python3 -m app.main
```

启动后访问：

- http://127.0.0.1:8000/
- http://127.0.0.1:8000/users
- http://127.0.0.1:8000/users/1

## 测试

```bash
python3 -m unittest
```

