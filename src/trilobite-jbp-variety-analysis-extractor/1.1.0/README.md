# Trilobite JBP Variety Analysis Extractor (多仓库版)

## 插件简介

从1药城（JBP）供应商后台自动提取品种分析数据，支持多仓库批量提取。

- 支持按日期范围筛选（单日/时间段）
- 支持多仓库批量提取（通过 URLs 参数）
- 自动导航到品种分析页面
- 自动翻页抓取所有记录
- 支持聚合模式（多天合并）与单日模式
- 输出字段：仓库名称、商品名称、规格、生产厂家、批准文号、销量等

---

## 插件目录

```text
src/trilobite-jbp-variety-analysis-extractor/1.1.0/
  ├── index.js
  ├── package.json
  └── README.md
```

---

## 调用方式

### 入口方法

`activate(context, command, args)`

### 参数说明

| 参数 | 类型 | 说明 |
|------|------|------|
| `context.page` | `Page` | Playwright `Page` 实例 |
| `command` | `string` | 预留字段（当前未使用） |
| `args.startDate` | `string` | 开始日期，支持多种格式：`2025-05-10`、`2025年05月10日`、`2025/05/10`、`20250510` |
| `args.endDate` | `string` | 结束日期，默认与开始日期相同 |
| `args.aggregation` | `boolean` | 是否聚合模式：`true` 多天合并返回，`false` 按日期分组返回（默认） |
| `args.username` | `string` | JBP 账号（手机号），可选 |
| `args.password` | `string` | JBP 密码，可选 |
| `args.urls` | `string[]` | 仓库页面 URL 数组，用于多仓库批量提取（可选） |

> **多仓库模式说明**：提供 `urls` 数组时，插件会依次访问每个仓库页面并提取数据。URL 应包含 `warehouseName` 参数以区分不同仓库。

### 调用示例

```javascript
// 方式1：提取单日数据（默认今天，当前仓库）
const result1 = await trilobite.plugin.run(
  "trilobite-jbp-variety-analysis-extractor",
  "",
  {}
);

// 方式2：指定日期
const result2 = await trilobite.plugin.run(
  "trilobite-jbp-variety-analysis-extractor",
  "",
  {
    startDate: "2026-05-10",
    endDate: "2026-05-10"
  }
);

// 方式3：日期范围（聚合模式）
const result3 = await trilobite.plugin.run(
  "trilobite-jbp-variety-analysis-extractor",
  "",
  {
    startDate: "2026-05-01",
    endDate: "2026-05-10",
    aggregation: true
  }
);

// 方式4：日期范围（单日模式）
const result4 = await trilobite.plugin.run(
  "trilobite-jbp-variety-analysis-extractor",
  "",
  {
    startDate: "2026-05-01",
    endDate: "2026-05-10"
    // aggregation: false（默认）
  }
);

// 方式5：多仓库批量提取（聚合模式）
const result5 = await trilobite.plugin.run(
  "trilobite-jbp-variety-analysis-extractor",
  "",
  {
    startDate: "2026-05-01",
    endDate: "2026-05-10",
    aggregation: true,
    urls: [
      "https://sps.yaoex.com/web/index?warehouseName=广州仓",
      "https://sps.yaoex.com/web/index?warehouseName=深圳仓"
    ]
  }
);

// 方式6：多仓库批量提取（单日模式）
const result6 = await trilobite.plugin.run(
  "trilobite-jbp-variety-analysis-extractor",
  "",
  {
    startDate: "2026-05-01",
    endDate: "2026-05-02",
    urls: [
      "https://sps.yaoex.com/web/index?warehouseName=广州仓",
      "https://sps.yaoex.com/web/index?warehouseName=深圳仓"
    ]
  }
);

// 方式7：自动登录并提取
const result7 = await trilobite.plugin.run(
  "trilobite-jbp-variety-analysis-extractor",
  "",
  {
    startDate: "2026-05-10",
    endDate: "2026-05-10",
    username: "13800138000",
    password: "yourpassword"
  }
);
```

---

## 返回结构

### 单日模式 - 单仓库（`aggregation: false`，默认）

```json
{
  "2026-05-10": [
    {
      "warehouse": "当前仓库",
      "productName": "复方感冒灵颗粒",
      "spec": "10g*9袋/盒",
      "manufacturer": "广州白云山制药总厂",
      "approvalNumber": "国药准字Z1234567",
      "salesVolume": "100"
    }
  ]
}
```

### 单日模式 - 多仓库

```json
{
  "2026-05-10": [
    {
      "warehouse": "广州仓",
      "productName": "复方感冒灵颗粒",
      "spec": "10g*9袋/盒",
      "manufacturer": "广州白云山制药总厂",
      "approvalNumber": "国药准字Z1234567",
      "salesVolume": "100"
    },
    {
      "warehouse": "深圳仓",
      "productName": "复方感冒灵颗粒",
      "spec": "10g*9袋/盒",
      "manufacturer": "广州白云山制药总厂",
      "approvalNumber": "国药准字Z1234567",
      "salesVolume": "50"
    }
  ]
}
```

### 聚合模式 - 多仓库

```json
{
  "startDate": "2026-05-01",
  "endDate": "2026-05-10",
  "totalWarehouses": 2,
  "warehouses": ["广州仓", "深圳仓"],
  "totalRecords": 312,
  "orders": [
    {
      "warehouse": "广州仓",
      "productName": "复方感冒灵颗粒",
      "spec": "10g*9袋/盒",
      "manufacturer": "广州白云山制药总厂",
      "approvalNumber": "国药准字Z1234567",
      "salesVolume": "100"
    },
    {
      "warehouse": "深圳仓",
      "productName": "复方感冒灵颗粒",
      "spec": "10g*9袋/盒",
      "manufacturer": "广州白云山制药总厂",
      "approvalNumber": "国药准字Z1234567",
      "salesVolume": "50"
    }
  ]
}
```

---

## 字段说明

### 仓库信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `warehouse` | `string` | 仓库名称（多仓库模式时从 URL 中提取 `warehouseName`） |

### 商品信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `productName` | `string` | 商品名称 |
| `spec` | `string` | 规格 |
| `manufacturer` | `string` | 生产厂家 |
| `approvalNumber` | `string` | 批准文号 |

### 销量数据

| 字段 | 类型 | 说明 |
|------|------|------|
| `salesVolume` | `string` | 销售数量/销量 |

---

## 模式说明

### 单日模式（默认）

按日期分别抓取数据，返回结构以日期为键分组：

```
{
  "2026-05-01": [...品种1],
  "2026-05-02": [...品种2],
  ...
}
```

适用场景：需要按日期区分统计或进一步处理。

### 聚合模式（`aggregation: true`）

在指定时间范围内一次性抓取，返回合并结果：

```
{
  "startDate": "2026-05-01",
  "endDate": "2026-05-10",
  "totalOrders": 156,
  "orders": [...全部品种数据]
}
```

适用场景：只需整体汇总数据，减少返回结构的层级。

---

## 注意事项

- 页面结构依赖1药城（JBP）供应商后台 DOM，平台改版可能影响提取稳定性
- 数据量大时会自动翻页，建议设置合理的日期范围
- 每次搜索后等待数据加载完成
- 使用 Ant Design 日期选择器组件，通过 iframe 内 DOM 操作确保稳定性
- 插件会自动导航到"商品管理 > 品种分析"页面
- 多仓库模式下，每个仓库 URL 应包含 `warehouseName` 参数以正确识别仓库
- 支持自动登录功能：提供 `username` 和 `password` 时会自动登录

---

## 版本记录

### v1.1.0

- 支持1药城（JBP）供应商后台品种分析数据提取
- 支持多种日期格式输入
- 支持单日模式和聚合模式
- 自动翻页抓取所有记录
- iframe 内 Ant Design 组件操作确保稳定性
- 自动导航到品种分析页面
- 输出完整的品种分析字段（仓库、商品名称、规格、生产厂家、批准文号、销量）
- 支持多仓库批量提取（通过 URLs 参数）
- 支持自动登录功能
- 性能优化，等待时间缩短
