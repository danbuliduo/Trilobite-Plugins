# Trilobite Ysbang Cashcow Sales Extractor

## 插件简介

从药师帮供应商管理平台自动提取摇钱树销售流水数据。

- 支持按日期范围筛选（单日/时间段）
- 自动翻页抓取所有记录
- 支持聚合模式（多天合并）与单日模式
- 输出字段：订单ID、支付时间、商品信息、药店信息、结算金额等

---

## 插件目录

```text
src/trilobite-ysbang-cashcow-sales-extractor/1.0.0/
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
| `args.username` | `string` | 药师帮账号（手机号），可选 |
| `args.password` | `string` | 药师帮密码，可选 |

> **注意**：提供 `username` 和 `password` 时，插件会自动填充登录信息并等待手动输入验证码后继续。不提供时插件会在登录页面等待手动完成登录。

### 调用示例

```javascript
// 方式1：提取单日数据（默认今天）
const result1 = await trilobite.plugin.run(
  "trilobite-ysbang-cashcow-sales-extractor",
  "",
  {}
);

// 方式2：指定日期
const result2 = await trilobite.plugin.run(
  "trilobite-ysbang-cashcow-sales-extractor",
  "",
  {
    startDate: "2026-05-10",
    endDate: "2026-05-10"
  }
);

// 方式3：日期范围（聚合模式）
const result3 = await trilobite.plugin.run(
  "trilobite-ysbang-cashcow-sales-extractor",
  "",
  {
    startDate: "2026-05-01",
    endDate: "2026-05-10",
    aggregation: true
  }
);

// 方式4：日期范围（单日模式）
const result4 = await trilobite.plugin.run(
  "trilobite-ysbang-cashcow-sales-extractor",
  "",
  {
    startDate: "2026-05-01",
    endDate: "2026-05-10"
    // aggregation: false（默认）
  }
);

// 方式5：支持多种日期格式
const result5 = await trilobite.plugin.run(
  "trilobite-ysbang-cashcow-sales-extractor",
  "",
  {
    startDate: "2026年05月10日",
    endDate: "2026/05/10"
  }
);

// 方式6：自动登录并提取（插件会自动填充账号密码并等待验证码）
const result6 = await trilobite.plugin.run(
  "trilobite-ysbang-cashcow-sales-extractor",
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

### 单日模式（`aggregation: false`，默认）

```json
{
  "account": "138****8000",
  "2026-05-10": [
    {
      "orderId": "S123456789",
      "paymentTime": "2026-05-10 14:30:25",
      "shipTime": "2026-05-10 15:20:00",
      "refundTime": "",
      "orderStatus": "已完成",
      "productName": "复方感冒灵颗粒",
      "productSpec": "10g*9袋/盒",
      "manufacturer": "广州白云山制药总厂",
      "approvalNumber": "国药准字Z1234567",
      "productCode": "1234567890123",
      "drugId": "12345",
      "activityId": "67890",
      "purchaseQuantity": "5",
      "settlementPrice": "15.50",
      "settlementAmount": "77.50",
      "transactionPrice": "18.00",
      "pharmacyName": "某某大药房",
      "pharmacyId": "P12345",
      "pharmacyAddress": "广州市天河区xxx路",
      "supplier": "xxx医药公司",
      "distributor": "xxx配送公司",
      "source": "线上"
    }
  ]
}
```

### 聚合模式（`aggregation: true`）

```json
{
  "account": "138****8000",
  "startDate": "2026-05-01",
  "endDate": "2026-05-10",
  "totalOrders": 156,
  "orders": [
    {
      "orderId": "S123456789",
      "paymentTime": "2026-05-10 14:30:25",
      "shipTime": "2026-05-10 15:20:00",
      "refundTime": "",
      "orderStatus": "已完成",
      "productName": "复方感冒灵颗粒",
      "productSpec": "10g*9袋/盒",
      "manufacturer": "广州白云山制药总厂",
      "approvalNumber": "国药准字Z1234567",
      "productCode": "1234567890123",
      "drugId": "12345",
      "activityId": "67890",
      "purchaseQuantity": "5",
      "settlementPrice": "15.50",
      "settlementAmount": "77.50",
      "transactionPrice": "18.00",
      "pharmacyName": "某某大药房",
      "pharmacyId": "P12345",
      "pharmacyAddress": "广州市天河区xxx路",
      "supplier": "xxx医药公司",
      "distributor": "xxx配送公司",
      "source": "线上"
    }
  ]
}
```

---

## 字段说明

### 账号信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `account` | `string` | 当前登录的药师帮账号 |

### 订单信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `orderId` | `string` | 订单编号 |
| `paymentTime` | `string` | 支付时间（格式：`YYYY-MM-DD HH:mm:ss`） |
| `shipTime` | `string` | 出库时间 |
| `refundTime` | `string` | 退款时间（无退款时为空） |
| `orderStatus` | `string` | 订单状态：已完成、已取消、已退款等 |

### 商品信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `productName` | `string` | 商品名称 |
| `productSpec` | `string` | 规格 |
| `manufacturer` | `string` | 生产企业 |
| `approvalNumber` | `string` | 批准文号 |
| `productCode` | `string` | 商品编码 |
| `drugId` | `string` | 药品ID |
| `activityId` | `string` | 活动ID |

### 价格与数量

| 字段 | 类型 | 说明 |
|------|------|------|
| `purchaseQuantity` | `string` | 购买数量 |
| `settlementPrice` | `string` | 结算单价 |
| `settlementAmount` | `string` | 结算金额 |
| `transactionPrice` | `string` | 交易单价 |

### 药店信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `pharmacyName` | `string` | 药店名称 |
| `pharmacyId` | `string` | 药店ID |
| `pharmacyAddress` | `string` | 药店地址 |

### 其他

| 字段 | 类型 | 说明 |
|------|------|------|
| `supplier` | `string` | 供应商 |
| `distributor` | `string` | 配送商 |
| `source` | `string` | 订单来源 |

---

## 模式说明

### 单日模式（默认）

按日期分别抓取数据，返回结构以日期为键分组：

```
{
  "2026-05-01": [...订单1],
  "2026-05-02": [...订单2],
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
  "orders": [...全部订单]
}
```

适用场景：只需整体汇总数据，减少返回结构的层级。

---

## 注意事项

- 页面结构依赖药师帮平台 DOM，平台改版可能影响提取稳定性
- 单日数据量大时会自动翻页，建议设置合理的日期范围
- 每次搜索后等待 3 秒确保数据加载完成
- iframe 内操作使用原生 DOM 方法（避免 Playwright `fill()` 与 Ant Design 组件的兼容问题）
- 支持自动登录：提供 `username` 和 `password` 时，插件会先自动填充登录信息，用户只需手动输入验证码后继续
- 登录提示框会显示在页面顶部，登录成功后自动关闭

---

## 版本记录

### v1.0.0

- 支持药师帮供应商管理平台销售流水提取
- 支持多种日期格式输入
- 支持单日模式和聚合模式
- 自动翻页抓取所有记录
- iframe 内 DOM 操作使用原生方法确保稳定性
- 支持自动登录功能（自动填充账号密码，等待手动输入验证码）
- 输出账号信息（account 字段）
- 登录提示框功能，提升用户体验
