# 音场

一个用于练习音程听辨和音名辨认的轻量网页应用。支持手机与桌面浏览器，可离线训练，成绩保存在当前浏览器。

## 功能

- **音程听辨**：练习六种常见音程、全部十二种上行音程，或按历史错题加权练习弱项。
- **单音辨认**：以 C4 为参考，练习七个自然音或十二个半音。
- **三种乐器音色**：三角钢琴、Rhodes 电钢琴和拱面吉他，带轻微房间混响。
- **训练记录**：逐题保存作答结果，查看正确率、连续答对数、各音程或音名的统计和训练历史。
- **离线使用**：构建产物包含应用资源和训练音频，可部署到 HTTPS 网站并添加至主屏幕。

## 开始使用

需要 Node.js 22.13 或更高版本。

```sh
git clone https://github.com/xiaobobo125/music-training.git
cd music-training
npm ci
npm run dev
```

在浏览器中打开 Vite 显示的本机地址。局域网访问时，开发服务器也会显示对应地址。

## 检查与构建

```sh
npm test
npm run build
npm run preview
```

`npm test` 运行音频校准、训练逻辑和成绩记录测试。构建生成 `dist/` 目录，可部署到 HTTPS 静态网站。iPhone 或 iPad 首次在线打开并加载完成后，可在浏览器分享菜单中选择“添加到主屏幕”。

## 项目结构

- `src/engine/`：题目生成、音频播放及三种本地采样。
- `src/components/`：波形展示和界面图标。
- `src/services/`：本地成绩记录与统计。
- `src/main.tsx`、`src/style.css`：React 页面和样式。
- `public/*-license.txt`：第三方音源来源与许可说明。
- `tests/`：训练、记录与音高校准测试。

## 隐私

作答记录和音色选择保存在当前网站的浏览器本地存储中。应用没有账户系统，训练页面不会把作答数据上传到服务器。不同浏览器、设备和网站地址的本地记录互不共享。纯前端应用无法阻止使用浏览器开发工具分析页面或音频。

## 许可

项目代码基于 [MIT License](LICENSE) 开放。

随应用提供的录音分别采用各自的原始许可，**不包含在项目代码的 MIT 许可中**：

- 三角钢琴：Salamander Grand Piano，Alexander Holm，CC BY 3.0。录音来源和署名说明见 [钢琴许可文件](public/piano-license.txt)。
- Rhodes 电钢琴：jRhodes3，Jeffrey Learman，CC BY 4.0。录音来源和署名说明见 [电钢琴许可文件](public/rhodes-license.txt)。
- 拱面吉他：Karoryfer Shinyguitar，D. Smolken，CC0 1.0。录音来源和说明见 [吉他许可文件](public/guitar-license.txt)。
