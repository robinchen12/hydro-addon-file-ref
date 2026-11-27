# 附件引用补全

> file-ref 0.2.2 · HydroOJ 插件

新版自研插件：把 Hydro 的「附件引用」`file://文件名` 补全。Hydro 只在四处替换（题目题面 / 比赛正文 / 作业正文 / 训练简介），训练每个章节（section）的正文和同一页里内联渲染的讨论/评论都没换，于是从「文件」列表点文件、弹窗「复制链接」拿到的 `file://xxx.mp4` 粘进章节说明后就是死地址（图片不显示、视频播不了，markdown-it 还会直接拦掉 `file:` 协议）。插件在模板渲染前按与 Hydro 完全一致的规则补上这几处（前缀 `./<tid>/file/`、`./<tid>/file/public/`），只改本次响应数据、不动数据库；题目题面故意不碰（核心会先按 `additional_file` 校验）。已在本机实例对训练/作业/比赛逐个实机验收（`file://` 残留 0，视频图片全部解析到真实地址）。

## 演示视频

> [观看中文配音介绍视频](https://github.com/robinchen12/hydro-addon-file-ref/releases/tag/video)（1280×720，约 1 分钟）

## 功能

- 把 Hydro 的「附件引用」`file://文件名` 补全
- Hydro 只在四处替换（题目题面 / 比赛正文 / 作业正文 / 训练简介），训练每个章节（section）的正文和同一页里内联渲染的讨论/评论都没换，于是从「文件」列表点文件、弹窗「复制链接」拿到的 `file://xxx.mp4` 粘进章节说明后就是死地址（图片不显示、视频播不了，markdown-it 还会直接拦掉 `file:` 协议）
- 插件在模板渲染前按与 Hydro 完全一致的规则补上这几处（前缀 `./<tid>/file/`、`./<tid>/file/public/`），只改本次响应数据、不动数据库
- 题目题面故意不碰（核心会先按 `additional_file` 校验）
- 已在本机实例对训练/作业/比赛逐个实机验收（`file://` 残留 0，视频图片全部解析到真实地址）

## 路由

训练/作业/比赛详情页（钩 `handler/after/<Name>#get`，无独立页面）

## 安装

```bash
# 1. 放进 Hydro 的 addons 目录
git clone https://github.com/robinchen12/hydro-addon-file-ref.git /root/.hydro/addons/file-ref

# 2. 登记到 /root/.hydro/addon.json 的 addons 数组
#    形如 "/root/.hydro/addons/file-ref"

# 3. 重启
pm2 restart hydrooj
```

## 配置

安装后在「控制面板 → 系统设置」中搜索 `file-ref` 对应的配置项。部分插件需要先安装同站点的其他插件（如宠物/课程依赖硬币系统），请按「功能」一节说明准备。

## 兼容

- HydroOJ 5.x Community
- Node.js 18+

## License

MIT，详见 [LICENSE](./LICENSE)
