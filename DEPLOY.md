# 部署指南

Blogman 的正式部署方式是 `OpenNext + Cloudflare Workers`。

## 首次部署

### 1. 安装依赖和环境变量

```bash
npm install
cp .env.example .env.local
```

至少填写：

```env
ADMIN_PASSWORD=change-me
ADMIN_TOKEN_SALT=change-me-to-a-random-string
AI_CONFIG_ENCRYPTION_SECRET=change-me-to-another-random-string
NEXT_PUBLIC_SITE_URL=https://your-domain.com
```

### 2. 登录 Cloudflare

```bash
npx wrangler login
```

### 3. 初始化资源

```bash
npm run cf:init -- --site-url=https://your-domain.com
```

这一步会生成本地的 `wrangler.local.toml`，自动写入真实 D1 / R2 绑定，并通过增量迁移账本初始化 D1。已有 current schema 会先验证再登记 baseline，不会重放整份 schema 或忽略错误。

### 4. 设置 secrets

```bash
npx wrangler secret put ADMIN_PASSWORD -c wrangler.local.toml
npx wrangler secret put ADMIN_TOKEN_SALT -c wrangler.local.toml
npx wrangler secret put AI_CONFIG_ENCRYPTION_SECRET -c wrangler.local.toml
```

如需外部 AI：

```bash
npx wrangler secret put AI_API_KEY -c wrangler.local.toml
```

如需发文后立刻重建个人主页（向主页仓库发送 `repository_dispatch: blog-published`）：

```bash
npx wrangler secret put HOMEPAGE_DISPATCH_TOKEN -c wrangler.local.toml
```

填一个只对主页仓库有效的 GitHub fine-grained token（Repository permissions → Contents: Read and write）。默认目标仓库是 `nardinmarcus/homepage`，可用 `HOMEPAGE_DISPATCH_REPO`（`owner/name`）改掉。不设这个 secret 时功能关闭。首次发布和已发布文章的修订上线都会触发；撤回、删除不会。

### 5. 生成类型并部署

```bash
npm run cf-typegen
npm run build
npm run deploy
```

部署在上传 Worker 前按当前 Git commit 候选身份执行 pending migrations。任一迁移失败都会停止部署；可在部署前只读检查：

```bash
node scripts/migrations.mjs plan --database DB --remote --config wrangler.local.toml
node scripts/migrations.mjs verify --database DB --remote --config wrangler.local.toml
```

## 本地 Worker 预览

```bash
npm run preview
```

脚本会优先读取 `wrangler.local.toml`。模板仓库里的 `wrangler.toml` 不带真实资源绑定，不能直接拿来部署生产。

## 日常更新

```bash
git pull
npm install
npm run verify
npm run deploy
```

## 已有站点的发布核对

- 以 `scripts/cf-config.sh` 实际选出的配置为准（优先 `wrangler.local.toml`），再与提供方核对 Worker、账户、域名和资源绑定；不要仅凭文件名判定生产配置。
- `.github/workflows/verify.yml` 负责验证，不会自动部署。分别记录推送的 commit、CI 结果、实际部署的 commit、Worker version 和流量比例；后续仅文档提交不表示生产代码已重新部署。
- 上传前用 migration runner 的 `plan` / `verify` 核对账本；数据库变更仍只通过 `scripts/migrations.mjs`，不以临时 DDL 修补部署。
- 对同一候选的构建产物做身份校验，上传前重新读取线上版本以排除并发发布。提供方成功后，还要分别核验实际域名、现有版本 URL 和页面引用的资源；构建成功或首页 200 不能替代所有这些证据。
- 结果未知时先查询原部署，不重复上传来探测状态；部署、切流、回滚是不同操作。

### 公开页面缓存

Worker 使用 Cache API，保留 OpenNext 默认的空增量缓存。迁移 013 在更新文章版本、发布状态、地址、分类和设置的同一事务中更换全站缓存版本。每次读取缓存前都查 D1 版本，只有静态的 `robots.txt` 单独按构建区分。若查询失败，直接交给 Next 渲染。新增影响公开页面的写入来源时，要在同一事务里更新 `public_cache_generation`。

发布后，在同一地点连续两次匿名 GET 规范域名首页、公开文章、分类、RSS 和站点地图。等第一次响应完整返回后稍候再请求，检查 `X-Blog-Cache` 从 `MISS` 变为 `HIT`，浏览器仍收到 `private, no-store`。不同地区、不同构建和不同爬虫渲染模式可能分别首次填充。带 Cookie、授权头、查询参数或 RSC 标记的请求，以及后台、草稿、隐藏和加密文章均不应命中。用测试站文章核对修改后首次请求立即返回新内容，下架后无法通过原地址读到旧正文。渲染期间任何一次 D1 读取失败，该页照常返回但不写入缓存。

回滚用 `npx wrangler rollback <旧 version id> -c <实际配置>`，保留迁移 013：旧版 Worker 不读这张表，触发器继续更新版本号。不要在旧提交上跑 `npm run deploy` 来回滚，迁移账本已有 013，旧提交会报 `Ledger contains unknown migration numbers` 并停止。

### OpenNext 的 AI binding 与部署认证

OpenNext 的部署准备会通过 `getPlatformProxy` 读取环境；AI binding 可能因此触发只接受 OAuth 的 remote proxy。此处报未登录，不等于用于 Worker 上传的 API Token 无效。

未配置 OpenNext 缓存或 skew protection 时，`npm run deploy` 直接用 Wrangler 上传，不经过这个代理（`scripts/open-next-deploy-mode.mjs`）；否则需要 `npx wrangler login`。

保留 AI binding 和现有密钥，不为满足代理登录而删除绑定或换凭据。使用已打包的只读快照手动上传时，显式 `--no-bundle`，并将 `--outdir` 指向快照外的可写目录。

## 常见问题

### `npm run deploy` 报缺少 D1 或 R2

先执行：

```bash
npm run cf:init -- --site-url=https://your-domain.com
```

### 后台登录提示鉴权未配置完成

至少补齐：

```bash
npx wrangler secret put ADMIN_PASSWORD -c wrangler.local.toml
npx wrangler secret put ADMIN_TOKEN_SALT -c wrangler.local.toml
```

### AI Provider 已保存的 Key 无法解密

通常是 `AI_CONFIG_ENCRYPTION_SECRET` 或 `ADMIN_TOKEN_SALT` 被改了。建议固定 `AI_CONFIG_ENCRYPTION_SECRET`，不要和 token salt 复用。

### RSS / sitemap / canonical 指向错域名

`.env.local`（构建时）与 `wrangler.local.toml`（运行时）的 `NEXT_PUBLIC_SITE_URL` 不一致；`npm run deploy` 会在构建前拒绝这种情况。
