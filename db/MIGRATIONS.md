# D1 增量迁移

Blogman 的部署和初始化只通过 `scripts/migrations.mjs` 修改 D1 schema。Runner 按编号执行 `db/ledger-migrations` 中尚未应用的 migration，并在 `migration_ledger` 保存编号、SHA-256 校验和、应用时间和候选身份。

## 接口

以下示例使用远端 D1；`--config` 应指向实际部署配置：

```bash
node scripts/migrations.mjs plan --database DB --remote --config wrangler.local.toml
node scripts/migrations.mjs status --database DB --remote --config wrangler.local.toml
node scripts/migrations.mjs verify --database DB --remote --config wrangler.local.toml
node scripts/migrations.mjs apply --database DB --remote --config wrangler.local.toml --candidate "$(git rev-parse HEAD)"
```

- `plan`：只读展示已应用项、待执行项，以及已有 current schema 是否会执行 `baseline`。
- `status`：只读展示账本是 `uninitialized`、`pending` 还是 `current`。
- `verify`：先校验账本表及不可变 trigger 的 canonical contract，再校验连续顺序、账本前缀和已应用文件校验和；存在待迁移项时返回非零。
- `apply`：先执行与 `plan` 相同的全部只读校验；每项写入前再次取得 schema 指纹，并把原子指纹 guard、必要的账本/baseline 初始化、migration SQL 和账本登记放在同一批次。检查后若受影响 schema 漂移，该批次整体回滚并立即返回非零。

本地演练必须使用隔离的 Cloudflare D1 runtime：

```bash
D1_STATE="$(mktemp -d)"
trap 'rm -r -- "${D1_STATE}"' EXIT
node scripts/migrations.mjs apply \
  --database DB \
  --local \
  --persist-to "${D1_STATE}" \
  --config wrangler.toml \
  --candidate local-check
```

## 新增 migration

在 `db/ledger-migrations` 新建下一个三位编号文件（如 `012_add_example.sql`），首行 `-- migration-number: 012`。同一文件的全部语句构成一个原子 migration。编号/声明由 runner 校验；已合并 migration 及其 companion 的字节由 `tests/migrations/frozen-ledger.sha256` 冻结，修复只能新增前向 migration；`DROP TABLE` 必须带下列 sidecar 守卫（`tests/migrations/ledger-guardrails.test.ts`）。

可选 companion（都参与账本 checksum）：

- `NNN_name.preflight.sql`：写入前只读验证已有 schema 形状，返回任意 `issue` 行即 fail-closed。
- `NNN_name.data.mjs`：需要运行时 secret 或先读数据才能决定的一次性数据迁移；每次只能执行一条 `SELECT` / `WITH`，生成的 SQL 与主 migration 同批提交。
- `NNN_name.baseline.sql` / `NNN_name.remote.baseline.sql`：已有 schema 的 baseline 登记与 remote 限制下的只读替换，由 runner 内置合同绑定。

`db/migrations` 是引入账本前的历史补丁，不是 runner 的输入。各 migration 的意图见其 SQL 注释和对应 PR。

请求路径不执行 DDL、schema ensure、seed 或 runner（`tests/migrations/ledger-guardrails.test.ts`、`tests/integration/request-db-readonly.test.ts`）；缺表/缺列统一为 `DATABASE_MIGRATION_REQUIRED`（503）。

D1 备份与恢复使用 Cloudflare D1 Time Travel（`wrangler d1 time-travel info` / `restore`）。恢复会覆盖整库；新事实出现后优先前向修复，不用旧时间点覆盖。

## 失败与回退

失败 migration 不会登记成功，后续 migration 和部署都不会继续。修复方式是保留账本及所有已成功的 additive 事实，新增或修正尚未应用的前向 migration 后重试。不得 down migration、删除账本或回写已应用记录。
