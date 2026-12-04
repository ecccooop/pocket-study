# PocketStudy · 口袋知识库（安卓独立 App + 电脑网页版）

专为「**多 AI 写资料 + 手机分块分科目查阅 + 一键发给 Grok 讲透 + 分科目 FSRS 算法背诵**」打造的免费、本地优先、离线可用学习软件。

## 一键推送到 GitHub 自动打包安卓 `.apk`

本项目已内置 **Capacitor 原生安卓工程**（含安卓原生系统分享插件）以及 **GitHub Actions 云端自动打包流水线**，电脑完全不需要安装 Android Studio：

1. 在 GitHub 上新建一个仓库（例如 `pocket-study`，公开或私有都可以，**不要**勾选 Add a README）。
2. 在本项目目录运行：
   ```bash
   git remote add origin https://github.com/你的用户名/pocket-study.git
   git push -u origin main
   ```
3. 推送后等待约 2~3 分钟：
   - **下载安卓 `.apk` 安装包**：打开你的 GitHub 仓库 → 右侧 **Releases** → 点击 **`PocketStudy-Android.apk`** 即可直接下载到手机安装（也可在 Actions 页面下载）。
   - **开启电脑/手机网页版（可选）**：在 GitHub 仓库进入 **Settings → Pages → Source 选择 GitHub Actions**，以后每次推送都会自动部署免费网页版，方便在电脑上粘贴多 AI 资料再同步到手机 App。

## 本地开发

```bash
npm install
npm run dev
```
