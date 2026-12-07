# DBDraft 插件规范（format 1）

插件给 DBDraft 的 AI 助手提供额外的工具，只用于数据库设计：检查命名、估算容量、生成某种约定的字段、校验某类规范等。

插件只能根据工具参数做计算，然后返回文字结果。**不能联网、不能读写文件、不能执行命令**。助手需要的表结构由它自己通过 DBDraft 的内置工具读取，再作为参数传给插件。

## 目录结构

```
plugins/<name>/
├── dbdraft-plugin.json   清单（必需）
├── index.mjs             入口（必需，名称可在清单里改）
├── README.md             说明（建议）
└── 其他 .mjs / .js / .json / .md / .txt 文件
```

- 最多 30 个文件，单个不超过 256 KB，合计不超过 1 MB。
- 只允许 `.mjs`、`.js`、`.json`、`.md`、`.txt`。
- 不能有依赖包（没有 `package.json` 依赖，也不会执行 `npm install`）。需要的代码直接放进插件目录。

## 清单 `dbdraft-plugin.json`

| 字段 | 必需 | 说明 |
|---|---|---|
| `format` | 是 | 固定为 `1` |
| `name` | 是 | 小写字母、数字和短横线，以字母开头，最长 30 个字符；必须和目录名一致 |
| `title` | 否 | 显示名称 |
| `description` | 是 | 一两句话说明插件做什么 |
| `version` | 是 | 版本号，如 `1.0.0` |
| `category` | 是 | 固定为 `"database-design"`，DBDraft 只接受数据库设计相关的插件 |
| `databases` | 否 | `null` 表示所有数据库；或者列表，取值：`generic`、`postgresql`、`mysql`、`sql_server`、`mariadb`、`sqlite`、`clickhouse`、`cockroachdb`、`oracle` |
| `author`、`homepage`、`tags` | 否 | 作者、主页、标签（最多 10 个） |
| `entry` | 是 | 入口文件，必须是 `.mjs` |
| `tools` | 是 | 1 到 20 个工具，每个 `{ "name", "description" }`；工具名用小写字母、数字和下划线，最长 30 个字符 |

只有清单里声明的工具会被注册。入口文件导出了但清单没声明的工具会被忽略。

## 入口文件

入口文件导出 `tools` 数组，每一项：

```js
export const tools = [
    {
        name: 'check_names',              // 与清单一致
        description: '给模型看的说明',
        parameters: {                      // 参数，见下
            names: { type: 'array', items: { type: 'string' }, required: true, description: '名称列表' },
        },
        async execute(args) {              // 返回字符串，或可序列化为 JSON 的值
            return '结果';
        },
    },
];
```

参数类型：`string`、`number`、`integer`、`boolean`、`array`（`items`）、`object`（必须写 `additionalProperties`，`properties` 同样是参数格式），都可以带 `description`、`enum`；必填参数写 `required: true`。

- 每次调用最长 30 秒，结果超过 20000 个字符会被截断。
- 抛出的异常会作为错误结果返回给助手。

## 代码规则

为了让插件只能做计算，DBDraft 安装前会检查所有 `.mjs` / `.js` 文件，下面任何一条不满足都会拒绝安装：

- `import` 只能引用插件目录内的文件，或这些内置模块：`node:assert`、`node:buffer`、`node:crypto`、`node:path`、`node:string_decoder`、`node:url`、`node:util`。
- 不能出现：`require(`、`import(`、`import.meta`、`eval(`、`Function(`、`process`、`globalThis`、`fetch(`、`WebSocket`、`XMLHttpRequest`、`EventSource`、`WebAssembly`、`Worker(`。注释里出现也算，请换个说法。
- 不能压缩或混淆：单行不超过 1000 个字符，不能有很长的编码字符串。

## 审核与安装

- **官方插件**：放在本仓库 `plugins/` 下，经过审核合并。DBDraft 安装时会核对每个文件的 SHA-256，并再跑一遍代码规则。
- **用户自己添加**：在 DBDraft 的「插件市场」页填 GitHub 地址（仓库、或 `tree/<分支或提交>/<目录>`）。DBDraft 会固定到具体提交，依次做清单校验、代码规则检查，再用用户配置的模型审查说明和源码：判断与数据库设计无关或有可疑行为就拒绝。

## 运行限制

装好的插件不在 AI 助手的进程里运行，而是每个插件单独一个受限的 Node 进程：

- 只能读取插件自己的目录，不能写文件、启动子进程或 Worker、加载原生模块；
- 只能加载插件目录里的文件和上面列出的内置模块，联网相关的全局对象（`fetch`、`WebSocket` 等）被移除；
- 进程的环境变量是空的，读不到 API Key；
- 只注册清单里声明的工具，每次调用最长 30 秒。

这些检查和限制只能尽量拦截问题，不能保证插件绝对安全，请只安装你信任的插件。

## 提交官方插件

1. 从 `templates/plugin` 复制一份到 `plugins/<name>`，修改清单和代码。
2. 运行 `node scripts/build-index.mjs`，它会检查插件并更新 `plugins.json`。
3. 提交 `plugins/<name>` 和 `plugins.json`，发起合并请求。
