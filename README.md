# 纸浅

夜市纸网捞金鱼。纸越湿，水越透，也越容易破。

预览：<https://ceifly.github.io/paper-shallow/>

一局 50 秒，三张纸。按住下网，松开提起。干纸只看得见水面的草金；纸湿了才看得清锦鲤、龙睛，再湿才够得到荷叶边的狮子头。连击到 3，收摊前十秒，水底会亮起灯笼鱼。拖得太猛，纸会裂。

最高分和鱼鉴记在这台浏览器里。没有账号，也没有服务器。

## 本地打开

```bash
python3 -m http.server 8765
```

然后打开 <http://127.0.0.1:8765/>。

规则测试：

```bash
npm test
```

## 页面

静态文件，用 GitHub Actions 部署到 GitHub Pages。仓库 Settings → Pages → Build and deployment 选 **GitHub Actions**。
