# 开发与测试

[返回 BiliFollow](../README.md)

## 项目结构

| 路径 | 用途 |
| --- | --- |
| `userscript/main.js` | 篡改猴元数据、悬浮入口和弹窗生命周期 |
| `userscript/transport.js` | 油猴请求适配和账号校验 |
| `extension/` | 共享界面、分页、筛选、操作队列、B 站接口与旧版扩展入口 |
| `tools/package_userscript.py` | 用 Python 标准库生成单文件脚本 |
| `tools/package_extension.py` | 生成 HTML 演示版或打包旧版扩展 |
| `tests/` | Node.js 单元测试和 Playwright 浏览器测试 |

## 构建

以下命令从仓库根目录执行。构建脚本和演示版只需要 Python 标准库。项目使用 Python 3.13、Node.js 24 和 Playwright 1.66.1 验证。

```sh
python tools/package_userscript.py
node --check BiliFollow.user.js
python tools/package_extension.py --demo-only
```

修改源码后重新生成 `BiliFollow.user.js`，并一起提交。演示版输出为 `离线体验.html`。要在篡改猴中试装构建结果，可运行 `python tools/serve_userscript.py`，打开终端输出的安装链接。

## 自动化测试

```sh
npm test
python -m pip install playwright==1.66.1
python -m playwright install chromium
python tests/userscript_test.py
```

浏览器测试使用临时配置和模拟接口。可通过 `CHROMIUM_PATH` 指定 Chromium 可执行文件，截图输出到 `preview/`。

专项测试每次只设置一个变量。下面的 PowerShell 示例依次检查大列表与预读、批量清理、最后投稿时间。

```powershell
$env:LARGE_TEST = '1'
python tests/userscript_test.py
Remove-Item -LiteralPath Env:LARGE_TEST

$env:CLEANUP_TEST = '1'
python tests/userscript_test.py
Remove-Item -LiteralPath Env:CLEANUP_TEST

$env:LAST_POST_TEST = '1'
python tests/userscript_test.py
Remove-Item -LiteralPath Env:LAST_POST_TEST
```

## 旧版独立扩展

旧版 Manifest V3 扩展与油猴脚本共用部分源码，版本号分别维护。日常使用只需安装油猴脚本。

如需调试独立扩展，可在 Chrome 或 Edge 的扩展管理页开启开发者模式，选择「加载已解压的扩展程序」，打开仓库中的 `extension` 目录。参考 [Chrome 官方说明](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world?hl=zh-cn) 和 [Edge 官方说明](https://learn.microsoft.com/zh-cn/microsoft-edge/extensions/getting-started/extension-sideloading)。

```sh
python tools/package_extension.py
python tests/browser_test.py
python tests/panel_test.py
python tests/launcher_recovery_test.py
```

打包命令会在项目根目录中生成演示页和独立扩展 ZIP。工具栏 PNG 图标已包含在仓库中，需要重新生成时可安装 `sharp` 并运行 `node tools/icons.cjs`。
