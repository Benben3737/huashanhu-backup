# 化山湖网站整站备份

- 来源：腾讯 CloudBase 托管版化山湖 https://huashanhu-d8gc6g7x681612ecd-1542175561.tcloudbaseapp.com/
- 首次备份：2026-11-30（此后每三天自动备份一次，有变化才更新）
- 内容：整站全部文件，保持原目录结构；`xifang-yinyueshi/` 为西方音乐史考研子站。
- `xifang-edits-backup.json`：子站通过「保存到服务器」存下的云端改动（覆盖层数据）。恢复子站时，光有 index.html 还不够，这份改动数据也要一并恢复到 CloudBase 数据库 xifang_edits 集合，页面打开时会自动贴回。
