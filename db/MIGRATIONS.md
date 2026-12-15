# D1 增量迁移

D1 schema 只通过 `scripts/migrations.mjs` 修改：它按编号执行 `db/ledger-migrations` 中未应用的 migration，并在 `migration_ledger` 记录编号、校验和与候选身份。`db/migrations` 是引入账本前的历史补丁，不是 runner 的输入。

## 接口

`--config` 指向实际部署配置：

```bash
node scripts/migrations.mjs plan --database DB --remote --config wrangler.local.toml    # 只读：已应用 / 待执行
node scripts/migrations.mjs verify --database DB --remote --config wrangler.local.toml  # 只读：账本完整性；有待执行项时非零
node scripts/migrations.mjs apply --database DB --remote --config wrangler.local.toml --candidate "$(git rev-parse HEAD)"
npm run migrations:rehearse  # 在临时本地 D1 上从零应用全部 migration 并 verify
```

## 新增 migration

新建下一个编号的 `NNN_name.sql`，首行 `-- migration-number: NNN`；编号、合并后冻结和 `DROP TABLE` 守卫由 runner 与 `tests/migrations/ledger-guardrails.test.ts` 检查。守卫二选一：

- `NNN_name.preflight.sql`：只读检查已有 schema 形状，返回任意 `issue` 行即拒绝执行。
- `NNN_name.data.mjs`：需要先读数据（如确认待删表为空）才能决定时用，生成的 SQL 与主 migration 同批提交。

## 失败与恢复

失败的 migration 不会登记，部署随之停止；修正尚未应用的 migration 或新增前向 migration 后重试。D1 Time Travel（`wrangler d1 time-travel restore`）会覆盖整库，新事实写入后优先前向修复，不回到旧时间点。
