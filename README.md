# Sub-Store Workers

几年前想部署到 Workers 实现长期在线，但后续发现不支持 eval()，核心的脚本操作无法使用所以停更了。

如果你需要一个仅仅是用于订阅转换的工具，不需要脚本功能，并且可以持续在线，那么这个项目可能适合你。

在 Cloudflare Workers 上运行 Sub-Store。

## 特性

- ✅ 使用 Durable Objects (SQLite) 持久化存储
- ✅ Cron Triggers 定时同步
- ✅ 不修改 Sub-Store 源代码
- ✅ GitHub Actions 自动部署（前后端）
- ✅ 每 3 天自动检查更新并部署

### 为什么从 D1 换到 Durable Objects

Workers 会在多实例下并发处理请求。为了兼容 Sub-Store 的原有存储模型（单用户数据聚合在一条记录中），同一时刻多个请求对同一用户执行“读-改-写”时，若没有额外的版本控制/锁机制，在 D1 中容易出现后写覆盖先写（丢更新）。Durable Objects 按 Object ID 提供单活实例与串行处理能力，更适合这种高冲突写入场景，因此能更稳地保证单用户数据一致性。

---

## ⚠️ 功能限制

> [!CAUTION]
> **脚本相关操作**：
> 
> 本项目通过 **QuickJS (WASM)** 为 Sub-Store 的「脚本过滤/脚本操作」提供兼容实现（实验性）。
> - ✅ 支持 `async/await`（通过 QuickJS Promise + pendingJobs 驱动）
> - ✅ 默认启用 CPU/内存/栈限制，避免脚本无限循环/内存失控
> - ⚠️ 仍属于兼容层能力：与 Node 环境不等价，不支持 `require`/本地文件等
> - ⚠️ 大脚本/大数据会有额外开销（需要在宿主与 QuickJS 之间做数据序列化/复制）
> 
> 如遇到部分脚本功能无法使用，请查看 [Sub-Store 相关教程](https://xream.notion.site/Sub-Store-abe6a96944724dc6a36833d5c9ab7c87) 将其部署到 VPS/Docker 运行

- **脚本**：QuickJS 兼容实现
- **GeoIP**: 已实现，需要在仪表盘配置 mmdb 文件 URL
- **代理请求**: 不可用，但也不需要
- **推送通知**: shoutrrr 不可用，可以使用其他方式 Bark、Pushover

---

## 🚀 Cloudflare Workers 快速部署

> [!NOTE]
> 部署过程完全通过 GitHub 网页操作，**无需修改任何代码文件**。
> 
> 每次部署自动从官方仓库拉取最新版本：
> - 后端：[sub-store-org/Sub-Store](https://github.com/sub-store-org/Sub-Store)（从源码编译，适配 Workers 环境）
> - 前端：[sub-store-org/Sub-Store-Front-End](https://github.com/sub-store-org/Sub-Store-Front-End)（直接使用 release 的 dist.zip）

### 第一步：Fork 仓库

点击 GitHub 页面右上角的 **Fork** 按钮，将仓库复制到你的账号。

### 第二步：创建 Cloudflare Pages 项目（前端）

如果你想直接使用官方前端，可以跳过此步骤，并且后面的 GitHub Variables 中的 `DEPLOY_SUB_STORE_FRONTEND` 也无需设置。

*建议使用官方前端*

1. 在 Cloudflare Dashboard 选择 **Workers & Pages**
2. 点击 **Create** → **Pages** → **Direct Upload**
3. 项目名称填 `sub-store-frontend`
4. 随便上传一个文件完成创建（后续会自动部署）

### 第三步：获取 Cloudflare API Token

1. 访问 [Cloudflare API Tokens](https://dash.cloudflare.com/profile/api-tokens)
2. 点击 **Create Token**
3. 选择 **Custom token**，配置权限：
   - Account → Workers Scripts → Edit
   - Account → Cloudflare Pages → Edit
4. 创建并**复制 Token**

### 第四步：获取 Account ID

1. 打开 [Cloudflare Dashboard](https://dash.cloudflare.com)
2. 右侧会显示 **Account ID**，复制它

### 第五步：配置 GitHub Secrets / Variables

在你 Fork 的仓库中：

1. 点击 **Settings** → **Secrets and variables** → **Actions**
2. 点击 **New repository secret**，添加以下 Secrets：

| Secret 名称 | 说明 | 示例 |
|-------------|------|------|
| `CF_API_TOKEN` | Cloudflare API Token | `xxxxxxxxx` |
| `CF_ACCOUNT_ID` | Cloudflare Account ID | `xxxxxxxxx` |
| `JWT_SECRET` | JWT 签名密钥（必填，建议 32 位以上随机字符串） | `your-long-random-secret` |

3. 点击 **Variables** → **New repository variable**，按需添加以下 Variables：

| Variable 名称 | 说明 | 示例 |
|---------------|------|------|
| `DEPLOY_SUB_STORE_FRONTEND` | 是否部署 Sub-Store 前端 (可选，任意值为部署，不设置该变量则不部署前端) | `true` |

### 第六步：触发部署

1. 点击仓库的 **Actions** 标签
2. 选择 **Deploy to Cloudflare**
3. 点击 **Run workflow** → **Run workflow**

前端部署规则：

- 自动检查 / 定时任务：只有检测到前端需要更新，且已设置 `DEPLOY_SUB_STORE_FRONTEND` 时，才会部署前端
- 手动运行：如果将 `deploy_frontend` 选择为 `deploy`，即使没有设置 `DEPLOY_SUB_STORE_FRONTEND`，也会强制部署前端
- 如果你想一直跳过前端部署，不设置 `DEPLOY_SUB_STORE_FRONTEND`，并在手动运行时选择 `skip` 即可

部署完成后：
- 后端：`https://sub-store.<your-subdomain>.workers.dev` 或你的域名
- 前端：请到你的 Cloudflare Pages 项目中查看并绑定域名
- 控制台：`你的后端域名/dashboard/`

---

## 🚀 Deno Deploy 快速部署

Deno Deploy 目前无前端部分

### 第一步：Fork 仓库

点击 GitHub 页面右上角的 **Fork** 按钮，将仓库复制到你的账号。

### 第二步：创建 Deno Deploy 项目

1. 登录 [Deno Deploy](https://console.deno.com/)
2. 点击 **New Playground**
3. 点击右上角 **Settings**
4. 项目名称修改为 `sub-store`
5. 编辑 **Playground Configuration** 配置

- Install command: `deno install`
- Build command: `deno task build`
- Pre-deploy command: `deno task migrate`
- Entrypoint: `src/deno.js`
- 其他保持默认

### 第三步：获取 Deno Personal access Token

点击右上角头像进入 **Account Settings**

在 **Personal access tokens** 中创建一个 token (有效期根据需要自定义) 并复制它。

### 第四步：配置 GitHub Secrets / Variables

在你 Fork 的仓库中：

1. 点击 **Settings** → **Secrets and variables** → **Actions**
2. 点击 **New repository secret**，添加以下 Secrets：

| Secret 名称 | 说明 | 示例 |
|-------------|------|------|
| `DENO_DEPLOY_TOKEN` | Deno Deploy Personal access Token | `xxxxxxxxx` |
| `JWT_SECRET` | JWT 签名密钥（必填，建议 32 位以上随机字符串） | `your-long-random-secret` |

### 第五步：触发部署

1. 点击仓库的 **Actions** 标签
2. 选择 **Deploy to Deno Deploy**
3. 点击 **Run workflow** → **Run workflow**

### 第六步：创建数据库

1. 登录 [Deno Deploy](https://console.deno.com/)
2. 点击 **Databases**
4. 点击 **Provision database** 选择 **Prisma Postgres**
5. 数据库创建完成后点击 **Assign** → **Select app** → 选择你的项目名称点击 **Attach database**

---

## 👥 多用户管理

首次部署后，访问 `后端域名/dashboard/` 进入管理面板。

初始管理员用户名：admin
初始管理员密码：admin

登录后请立即更改用户名密码

每个用户拥有独立的 Sub-Store 空间，互不干扰。

---

## 🔄 自动更新

配置完成后，GitHub Actions 会：

- **每 3 天**自动检查 Sub-Store 官方仓库是否有新版本
- 如果有更新，自动部署新版本
- 无需任何手动操作

你也可以随时通过 Actions → Run workflow 手动触发部署。

---

## 🛠️ 本地开发

### 前置要求

- Node.js 24 和根目录 `package.json` 的 `packageManager` 指定的 pnpm 版本。测试与部署工作流从同一字段读取版本。
- 从仓库根目录执行 `pnpm run install:backend` 时，安装脚本沿用项目的 pnpm，避免自动切换到上游后端声明的版本。

### 快速开始

需要先下载 Sub-Store 源码到 `sub-store` 目录并且安装依赖

```bash
# 安装项目依赖
pnpm install

# 下载 Sub-Store 源码并安装后端依赖
pnpm run fetch:substore

# 首次本地运行时复制示例，并将 JWT_SECRET 改为本地专用随机值
cp -n wrangler.toml.example wrangler.toml

# 启动 Workers 开发服务器
pnpm run dev:workers

# 验证上游源码转换，编译并在隔离的本地 Worker 上测试产物
pnpm run test:transform
pnpm run build:workers
pnpm run test:workers

# 预览(使用与 Workers 相同的环境)
pnpm run preview:workers
```

访问 http://localhost:3000 测试

`pnpm run fetch:substore` 默认获取官方最新正式版。要复现某一版本的构建，可运行 `SUBSTORE_VERSION=2.44.53 pnpm run fetch:substore`。安装使用上游锁文件，脚本仅为已核对的 shoutrrr-ts 0.2.0 发布包补齐缺失的校验值。

部署工作流在上传 Worker 前运行源码转换测试，随后用 Wrangler 在本地加载构建产物，验证后端版本和五个样例节点到 Mihomo 的转换，包括 QX Hysteria 2 的混淆参数。测试使用临时数据，不访问真实订阅。Wrangler 启动超时为 120 秒，API 测试超时为 90 秒，CI 对整个测试步骤另设 4 分钟上限。

### 可用命令

| 命令 | 说明 |
|------|------|
| `pnpm run build:workers` | 构建 Workers |
| `pnpm run dev:workers` | 启动 Workers 本地开发服务器 |
| `pnpm run dev:deno` | 启动 Deno skeleton 服务 |
| `pnpm run migrate:deno-pg` | 执行 Deno/Postgres schema migration skeleton |
| `pnpm run preview:workers` | 预览 Workers 构建产物 |
| `pnpm run deploy:workers:local` | 从本地部署到 Cloudflare |
| `pnpm run deploy:workers:action` | 从 GitHub Actions 部署到 Cloudflare |
| `pnpm run install:backend` | 安装 Sub-Store 后端依赖 |
| `pnpm run fetch:substore` | 下载 Sub-Store 源码并安装后端依赖 |
| `pnpm run tail` | 实时查看 Cloudflare Worker 生产环境的日志 |
| `pnpm run prepare:quickjs-wasm` | 准备 QuickJS WASM | 

---

## 故障排除

### 订阅下载超时

Workers HTTP 请求超时为 10-55 秒。如果目标服务器响应慢，可能会超时。

---

## License

[AGPL-3.0](LICENSE)
