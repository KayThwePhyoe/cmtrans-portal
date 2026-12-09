# 🚀 部署到 Render — 完整步骤指南

> 本文档一步步带你把 **CMTrans Novel Translation Portal** 上线到 Render。
> 预计耗时：**5-10 分钟**（不含等 Render 构建）。

---

## 目录

- [第 0 步 · 前置准备](#第-0-步--前置准备)
- [第 1 步 · 创建 GitHub 仓库并推送代码](#第-1-步--创建-github-仓库并推送代码)
- [第 2 步 · 在 Render 上创建 Web Service](#第-2-步--在-render-上创建-web-service)
- [第 3 步 · 配置 Gemini API Key](#第-3-步--配置-gemini-api-key)
- [第 4 步 · 等待构建上线](#第-4-步--等待构建上线)
- [第 5 步 · 验证网站](#第-5-步--验证网站)
- [📌 常见问题（FAQ）](#-常见问题faq)
- [🔁 以后怎么更新](#-以后怎么更新)

---

## 第 0 步 · 前置准备

你需要准备好三样东西：

| # | 东西 | 去哪里拿 |
|---|------|----------|
| 1 | GitHub 账号 | 没有的话去 [github.com/signup](https://github.com/signup) 免费注册 |
| 2 | Render 账号 | 去 [render.com](https://render.com) 用 GitHub 一键登录 |
| 3 | Google Gemini API Key | 去 [aistudio.google.com/apikey](https://aistudio.google.com/apikey) 点「Create API Key」免费生成 |

### 获取 Gemini API Key 的详细步骤

1. 打开 https://aistudio.google.com/apikey
2. 如果提示登录，用 Google 账号登录
3. 点蓝色按钮 **Create API Key**
4. 在弹出的项目里随便选一个或者新建一个
5. 会生成一串以 `AIza` 开头的 key，**复制保存好**（只显示一次）

```
AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz1234567890abcde
↑ 这就是你的 API Key，等下要填到 Render 里
```

---

## 第 1 步 · 创建 GitHub 仓库并推送代码

### 1.1 在 GitHub 上创建一个空仓库

1. 登录 https://github.com
2. 点右上角 **+** → **New repository**
3. Repository name 随便起，比如 `cmtrans-portal`
4. **不要** 勾选 "Add a README file"、".gitignore"、"license"（保持空）
5. 点 **Create repository**
6. 页面上会显示类似这样的地址，**复制下来**：

```
https://github.com/你的用户名/cmtrans-portal.git
```

### 1.2 把本地代码推上去

打开 PowerShell，依次执行下面三行（**把 `你的用户名` 和 `cmtrans-portal` 换成你自己的**）：

```powershell
cd C:\Users\User\Documents\Trae-CN\temp_20261209_01\next-portal

git remote add origin https://github.com/你的用户名/cmtrans-portal.git

git branch -M main

git push -u origin main
```

### 1.3 验证推送成功

刷新 GitHub 仓库页面，应该能看到所有代码文件：
- `app/` 文件夹
- `render.yaml`
- `package.json`
- `tailwind.config.js`
- 等等...

如果看到了 ✅ 就成功了。

---

## 第 2 步 · 在 Render 上创建 Web Service

Render 有两种方式部署：**Blueprint（推荐）** 和 **Manual**。

### 方式 A：Blueprint（推荐，最快）

Blueprint 会读取仓库里的 `render.yaml` 文件，自动配置好一切。

1. 登录 https://render.com
2. 左侧菜单点 **New → Blueprint**
3. 在列表里找到你的 GitHub 仓库，点 **Connect**
4. （第一次用可能需要授权 Render 访问你的 GitHub）
5. 等 Render 扫描完仓库，会显示一个叫 **cmtrans-novel-portal** 的服务
6. 直接点下方的 **Apply** 按钮
7. Render 会自动开始构建（等下第 4 步讲）

### 方式 B：Manual（如果 Blueprint 不行就用这个）

1. 登录 https://render.com
2. 左侧菜单点 **New → Web Service**
3. 选择你的 GitHub 仓库 → **Connect**
4. 按下面填：

| 字段 | 填这个 |
|------|--------|
| **Name** | cmtrans-novel-portal（随便起） |
| **Root Directory** | 留空（项目根目录就是 Next.js 根目录） |
| **Runtime** | Node |
| **Build Command** | `npm install && npm run build` |
| **Start Command** | `npm run start` |
| **Region** | Singapore（离缅甸最近，延迟最低） |
| **Instance Type** | Free（免费版够用） |

5. 点 **Create Web Service**
6. 然后继续第 3 步加环境变量

---

## 第 3 步 · 配置 Gemini API Key

Render 创建完服务后，你会进入服务的控制台页面。

1. 左侧菜单点 **Environment**
2. 在 **Environment Variables** 区域点 **Add Environment Variable**
3. 按下面填：

| Key | Value |
|-----|-------|
| `GEMINI_API_KEY` | 你的 Google API Key（以 `AIza` 开头那串） |
| `NODE_ENV` | `production` |

4. **两个变量都加完之后，点右下角的 Save Changes**
5. Render 会自动触发一次新的部署（Deploy）

### （可选）自定义 Gemini 模型

默认用 `gemini-2.0-flash`，免费额度充足且速度快。
如果你想用更强大的 Pro 模型，可以额外加一个变量：

| Key | Value |
|-----|-------|
| `GEMINI_MODEL` | `gemini-2.0-pro-exp-02-05` |

Flash 和 Pro 的区别：
- **Flash**：速度快、免费额度多（1500 次/天）、适合大多数小说翻译
- **Pro**：质量更好、免费额度少（50 次/天）、翻译长文本更准确

---

## 第 4 步 · 等待构建上线

回到服务控制台的 **Events** 页面，你会看到 Render 正在跑：

```
1. Pulling repository                  ✅
2. Installing dependencies (npm ci)    ...（等几十秒）
3. Building (next build)               ...（等 1-2 分钟）
4. Starting service (next start)       ...
5. Live                                ✅🎉
```

整个过程约 **2-3 分钟**。

### 如果构建失败怎么办？

点那一行红色的 Deploy，里面有详细日志。常见问题和解决：

| 日志里的错误 | 解决方法 |
|-------------|----------|
| `ERR_PNPM_NO_MATCHING_VERSION` / 装依赖失败 | 先在本地 `npm install` 重新生成 `package-lock.json`，然后 `git push` |
| `TypeError ... ESM` 之类 | 刷新重试一次，偶尔是 Render 缓存问题 |
| 构建成功但启动后 404 | 检查 Start Command 是不是 `npm run start` |

---

## 第 5 步 · 验证网站

部署成功后，服务顶部会出现一个紫色的网址按钮，类似：

```
https://cmtrans-novel-portal.onrender.com
```

点进去验证：

1. **登录页**：深色背景、蓝色 SP logo、Single Sign in 卡片 → ✅
2. 输入 demo 账号 `admin` / `123456` → 登录成功跳转到 Dashboard ✅
3. 能看到 3 本示例小说（活着、三体、红楼梦）→ ✅
4. 点 Edit 进入编辑器 → ✅
5. 点 ⚙️ 设置里填一遍你的 API Key（**选填**，因为你已经在 Render 环境变量里配了）→ ✅
6. 点 **🤖 Translate All** 测试一下翻译 → ✅

### 你的网站已经上线了！🎊

把那个 `.onrender.com` 网址分享给朋友就能用了。

### （可选）绑自定义域名

如果你有自己的域名（比如 `novel.yourname.com`）：

1. Render 服务 → Settings → Custom Domain → Add
2. 输入域名，Render 会给你一条 CNAME 记录
3. 到你的域名 DNS 服务商那里添加这条记录
4. 等几分钟生效

---

## 📌 常见问题（FAQ）

### Q1：为什么不用 Vercel？
都可以！Next.js 是 Vercel 家的产品，Vercel 部署更丝滑。但你说作者用的 Render，我们就跟着用 Render。用 Vercel 的话只要把仓库连过去就能一键部署，**连 `render.yaml` 都不需要**。

### Q2：免费版 Render 会不会休眠？
Render Free Tier 会在没有流量的 **15 分钟后休眠**，下次访问需要 5-10 秒冷启动。
解决方法：
- 用 UptimeRobot / Better Stack 每 5 分钟 ping 一次 `/api/health`
- 或者升级到 Paid 版（$7/月起）

### Q3：API Key 安全吗？
✅ **绝对安全**。你填在 Render Environment Variables 里的 Key 只会在服务器上出现，
浏览器/用户完全看不到。代码里 `/api/translate` 路由用的是 `process.env.GEMINI_API_KEY`，
用户浏览器只请求 `/api/translate`，不会接触到 Key。

### Q4：翻译请求走哪里？
```
用户浏览器 → Render 服务器 → Google Gemini API
(/api/translate)   (process.env)    (generativelanguage.googleapis.com)
```
完全不经过用户浏览器的 CORS 限制，所以稳定。

### Q5：Gemini API 收费吗？
免费额度：
- **Flash**：每分钟 15 请求，每天 1500 请求
- **Pro**：每分钟 2 请求，每天 50 请求

翻译一本小说（1000 段）大概用掉 1/3 的免费额度。够用。

### Q6：中国大陆访问 Render 慢吗？
可能有点慢（几百 ms 延迟），但能用。Render Singapore 是离缅甸最近的区域。
如果觉得太慢，可以换日本东京或韩国首尔的服务。

### Q7：数据存哪里？
目前存在**用户浏览器 localStorage** 里（纯前端）。
如果要换成数据库（用户共享项目、跨设备同步），可以加：
- **Supabase**（免费 Postgres + Auth）
- **Render Postgres**（付费但同区域低延迟）
- **MongoDB Atlas**（免费 512MB）

---

## 🔁 以后怎么更新

本地改了代码后：

```powershell
cd C:\Users\User\Documents\Trae-CN\temp_20261209_01\next-portal

git add .
git commit -m "改了点什么"
git push
```

Render 会自动检测到 GitHub 有新 commit，自动重新部署。等 2-3 分钟就生效。

---

**🎉 到这里就全部完成了！祝你上线顺利！**

遇到问题可以查 Render 服务 → Logs → 能看到实时的错误日志。
