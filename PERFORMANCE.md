# 公开页面性能

测量与实现证据见 GitHub [#244](https://github.com/nardinmarcus/blogman/issues/244) 与 [#245](https://github.com/nardinmarcus/blogman/issues/245)。查询预算、流式渲染、PDF 懒加载与 hydration 由 `tests/lib/public-read/query-budget.test.ts`、`tests/app/article-page-stream.test.ts`、`tests/lib/wechat-copy-lazy-pdf.test.ts`、`tests/lib/hydration-*.test.ts` 守护。

## 缓存边界

生产文章页实测为 `no-store`；源码里的 `revalidate` 不是命中缓存的证据。公开读取不做跨请求缓存（`tests/lib/public-read/cache-guardrail.test.ts`），因为密码、隐藏、撤回等最新管理状态必须逐请求生效。若确需缓存，先定义失效与访问控制语义，再改测试。

## 复测方式

1. 记录实际生产版本，用同一文章和浏览器条件分别测首次访问与重复访问。
2. 从点击测到标题可见且正文已渲染；HTTP 总耗时、Worker wall/CPU 与本地模拟分开报告。
3. 等 hydration 与导航完成后检查页面错误和控制台。
4. 与历史样本差距大时，先做有界的旧版/新版对照，不直接归因于最近改动或网络。

首访波动（2026-09 中位数约 4.3 秒）是已知限制；只有出现具体、影响用户的重复问题才重开调查。
