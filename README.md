# 纸浅

夜市纸网捞金鱼。纸越湿，水越透，也越容易破。

一局 50 秒，三张纸。按住下网，松开提起。干纸只看得见水面的草金；纸湿了才看得清锦鲤、龙睛，再湿才够得到荷叶边的狮子头。连击到 3，收摊前十秒，水底会亮起灯笼鱼。拖得太猛，纸会裂。

最高分和鱼鉴记在这台浏览器里。

源码在 <https://github.com/ceifly/cursor/tree/cursor/paper-shallow-7174>。

这次用的 GitHub 连接不能新建仓库，也不能打开 Pages，所以 `ceifly/paper-shallow` 还没建出来，预览地址 <https://ceifly.github.io/paper-shallow/> 也还没生效。建好公开仓库 `paper-shallow` 之后，把这个分支推到它的 `main`，再在 Settings → Pages 里把 Build and deployment 选成 **GitHub Actions**。

## 本地打开

```bash
python3 -m http.server 8765
```

然后打开 <http://127.0.0.1:8765/>。

规则测试：

```bash
npm test
```
