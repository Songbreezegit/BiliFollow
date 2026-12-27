# BiliFollow · B站关注管理器

在 B 站关注页直接搜索、分组和整理关注。按 UP 主最后一次公开投稿的时间，找出半年、1 年或更久没有更新的账号。

**[安装油猴脚本](https://raw.githubusercontent.com/Songbreezegit/BiliFollow/main/BiliFollow.user.js)**　·　[下载演示版](https://github.com/Songbreezegit/BiliFollow/releases/latest/download/BiliFollow-demo.html)　·　[版本发布](https://github.com/Songbreezegit/BiliFollow/releases)　·　[使用指南](docs/usage.md)

![BiliFollow 列表视图，使用演示账号展示搜索、分组和分页](docs/images/manager-ui.png)

## 开始使用

1. 在浏览器中安装 [篡改猴（Tampermonkey）](https://www.tampermonkey.net/)。
2. 点击上方的「安装油猴脚本」，在篡改猴页面确认安装。
3. 登录 B 站，进入自己的个人空间，点击「关注数」。如果关注页已经打开，刷新一次。
4. 点击右下角的蓝色小电视，打开关注管理器。

![右下角的关注管理器按钮](docs/images/launcher-blue.png)

想先试用，可以下载并打开 `BiliFollow-demo.html`。演示版使用虚构账号，无需登录。

## 整理关注

- **查找 UP 主**　按 `/` 聚焦搜索框，输入昵称、UID、签名、分组或备注。先显示已加载的结果，点击「搜索全部关注」查完整名单。
- **分页浏览**　首屏显示 20 位，随后预读下一页。可以切换到每页 30 位，也可以在列表和卡片之间切换。
- **批量分组**　跨页勾选 UP 主，调整分组和特别关注。支持添加备注、导出 CSV 和 JSON。
- **按投稿时间清理**　选择 3 个月、半年、1 年、2 年或 3 年未更新，也可以叠加关注时长筛选。

### 找出半年没更新的 UP 主

打开「批量清理」，选好范围，把「最后投稿」设为「半年未更新」。默认跳过特别关注、互相关注和有备注的账号。没有公开视频或无法确定投稿日期的账号也会跳过。

勾选想取消关注的 UP 主，点击「核对名单」。**只有在核对页确认后，才会开始取消关注。**

![在批量清理中按半年未更新筛选，使用演示数据](docs/images/last-post.png)

[查看卡片视图](docs/images/manager-cards.png)　·　[查看窄屏布局](docs/images/manager-390.png)

## 安装与更新

- 如果浏览器只下载了文件，可在篡改猴的「管理面板 → 实用工具」中导入 `BiliFollow.user.js`。
- 没有看到小电视时，检查脚本是否启用，或从篡改猴菜单选择「打开关注管理器」。Chrome 用户可参照[篡改猴的权限说明](https://www.tampermonkey.net/faq.php?locale=zh_CN&q=Q209)。
- 当前版本手动更新。重新打开安装链接，确认更新后刷新关注页。

## 开发

使用 Python 3 构建脚本，使用 Node.js 24 运行单元测试。

```sh
python tools/package_userscript.py
node --check BiliFollow.user.js
npm test
```

[开发与测试说明](docs/development.md)包含项目结构、演示版构建、浏览器模拟测试和旧版独立扩展的说明。

## 许可与标识

Copyright © 2026 Songbreezegit。项目代码按 [GNU GPL 第 3 版](LICENSE)（`GPL-3.0-only`）发布。

BiliFollow 是非官方工具。[bilibili 字标](https://ir.bilibili.com/media/mwvbaepv/logoenblue.svg)和[小电视站标](https://www.bilibili.com/favicon.ico)来自 B 站官网，相关品牌标识的权利归各自权利人所有。
