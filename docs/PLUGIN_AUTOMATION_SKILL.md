# Trilobite 插件自动化开发 Skill 规范

本规范用于指导 AI 与开发者在本仓库内协作开发插件，目标是：

- 保持工程结构清晰，避免开发中间态污染正式插件区
- 保持插件形态统一，降低接入与维护成本
- 确保打包产物与元数据可被稳定消费

---

## 1. 工程分区与职责（强约束）

仓库采用三段式分区：

### `src/`（正式源代码区）

- 存放可发布、可打包的插件源码（最终版本）。
- 只有经过验证的代码才能进入此目录。
- 构建脚本默认从此目录扫描并打包。

### `dev/`（开发实验区）

- 存放 AI 编写、调试、实验中的插件代码。
- **AI 只能在 `dev/` 中新增插件，或修改 `dev/` 内已有插件。**
- 未确认稳定前，禁止将实验代码直接写入 `src/`，避免污染正式代码。

### `repository/`（构建产物区）

- 存放打包后的插件 zip 与校验文件（`.zip.sha256`）。
- 作为分发/消费侧读取区，不在此目录进行源码开发。
- `manifest.json` 会同步写入根目录与 `repository/`。

---

## 2. 标准目录结构

每个插件以插件 ID 作为目录名，按版本分层：

```text
src/
  <plugin-id>/
    <version>/
      index.js
      package.json
      README.md
```

同理，`dev/` 也应遵循同样结构，便于后续迁移到 `src/`。

---

## 3. 文件与入口约定

### `index.js`（通常为插件入口）

- 一般作为插件主入口文件。
- 必须导出一个类（CommonJS：`module.exports = YourPluginClass`）。
- 主执行方法建议为：`activate(context, command, args)`。

### `package.json`（插件元信息）

- `name` 必须与插件目录名（`<plugin-id>`）一致。
- `version` 必须与版本目录名（`<version>`）一致。
- 推荐包含：`author`、`description`、`tags`、`main`。

### `README.md`（插件说明）

- 至少说明：插件用途、输入参数、返回结构、调用示例、注意事项。
- 若使用特定站点选择器/XPath，建议注明维护风险点。

---

## 4. 插件代码形态（共性约定）

### 导出形态

- 一个插件版本对应一个主类。
- 主类通过 `index.js` 导出，供宿主动态加载。

### 执行入口

- 推荐统一方法签名：`async activate(context, command, args)`。
- `context` 通常包含 Playwright `page`（必要时可通过 `page.context()` 获取浏览器上下文）。

### 参数约定

- `command`：可选命令字符串，用于区分子动作。
- `args`：数组或对象，按插件业务定义，建议在 README 中明确 schema。

### 返回约定

- 返回 `Promise<Object>`。
- 建议使用结构化 JSON，避免返回不可解析的自由文本。
- 推荐包含状态字段（如 `result`）和数据字段（如 `data`/`exception`）。

---

## 5. 自动化与浏览器操作约定

- 统一使用 Playwright API（`goto`、`locator`、`evaluate` 等）。
- 涉及新标签页/弹窗时，必须显式关闭临时页面，避免内存泄漏。
- 必须考虑超时、空结果、页面结构变化等异常分支。
- 对于站点特定选择器（CSS/XPath），应采用“失败降级”策略，尽量返回可用错误信息。

---

## 6. AI 变更边界（必须遵守）

- AI 默认只在 `dev/` 内创建新插件与迭代代码。
- AI 不得将未经确认的实验逻辑直接写入 `src/`。
- AI 不直接编辑 `repository/` 中的打包产物（由构建脚本生成）。
- 需要进入 `src/` 的变更应基于“已在 `dev/` 验证通过”的版本进行迁移。

---

## 7. 从开发到发布的推荐流程

1. 在 `dev/<plugin-id>/<version>/` 实现与调试插件。
2. 完成 README 与参数/返回结构说明。
3. 验证通过后，将稳定代码迁移到 `src/<plugin-id>/<version>/`。
4. 执行构建脚本打包到 `repository/`，并更新 manifest。
5. 对外消费以 `repository/` 产物与 manifest 为准。

---

## 8. 典型返回结构示例

```js
{
  "result": "success",
  "data": {
    "access": {
      "https://example.com/video/1": { "title": "...", "likes": 123 }
    },
    "exception": {
      "https://example.com/video/2": "invalid"
    }
  }
}
```

---

> 本文档是本项目的插件开发协作基线。若与具体业务需求冲突，以“先在 `dev/` 验证，再进入 `src/` 发布”的原则为最高优先级。