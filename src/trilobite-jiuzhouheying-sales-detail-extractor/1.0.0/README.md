# Trilobite Jiuzhouheying Sales Detail Extractor

> **⚠️ 此版本已废弃**：请使用最新版本 [1.1.1](./1.1.1/README.md)

## 插件简介

从九州合盈商家后台自动提取销售明细数据。

- 支持按日期范围筛选（单日/时间段）
- 自动翻页抓取所有记录
- 支持聚合模式（多天合并）与单日模式
- 输出字段：订单ID、商品信息、价格信息、店铺信息、补贴信息、利润率等

---

## 插件目录

```text
src/trilobite-jiuzhouheying-sales-detail-extractor/1.0.0/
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

### 调用示例

```javascript
// 方式1：提取单日数据（默认今天）
const result1 = await trilobite.plugin.run(
  "trilobite-jiuzhouheying-sales-detail-extractor",
  "",
  {}
);

// 方式2：指定日期
const result2 = await trilobite.plugin.run(
  "trilobite-jiuzhouheying-sales-detail-extractor",
  "",
  {
    startDate: "2026-05-10",
    endDate: "2026-05-10"
  }
);

// 方式3：日期范围（聚合模式）
const result3 = await trilobite.plugin.run(
  "trilobite-jiuzhouheying-sales-detail-extractor",
  "",
  {
    startDate: "2026-05-01",
    endDate: "2026-05-10",
    aggregation: true
  }
);

// 方式4：日期范围（单日模式）
const result4 = await trilobite.plugin.run(
  "trilobite-jiuzhouheying-sales-detail-extractor",
  "",
  {
    startDate: "2026-05-01",
    endDate: "2026-05-10"
    // aggregation: false（默认）
  }
);

// 方式5：支持多种日期格式
const result5 = await trilobite.plugin.run(
  "trilobite-jiuzhouheying-sales-detail-extractor",
  "",
  {
    startDate: "2026年05月10日",
    endDate: "2026/05/10"
  }
);
```

---

## 返回结构

### 单日模式（`aggregation: false`，默认）

```json
{
  "2026-05-10": [
    {
      "orderId": "123456789",
      "subOrderId": "987654321",
      "shopName": "某某大药房",
      "customerName": "张三",
      "shippingAddress": "广东省广州市天河区xxx路",
      "orderTime": "2026-05-10 14:30:25",
      "deliveryTime": "2026-05-10 15:20:00",
      "platformCode": "123456",
      "erpCode": "ERP12345",
      "companyCode": "123456789",
      "category": "西药",
      "productName": "复方感冒灵颗粒",
      "manufacturer": "广州白云山制药总厂",
      "spec": "10g*9袋/盒",
      "salesQuantity": "5",
      "deliveryQuantity": "5",
      "salesPrice": "15.50",
      "avgPrice": "14.00",
      "salesAmount": "77.50",
      "deliveryAmount": "75.00",
      "merchantSubsidy": "2.50",
      "platformSubsidy": "5.00",
      "grossProfit": "10.50",
      "grossProfitRate": "14.5%",
      "taxRate": "13%",
      "approvalNumber": "国药准字Z1234567",
      "marketingAuthHolder": "广州白云山制药",
      "batchNumber": "B20260501",
      "batchSerial": "SN123456789",
      "status": "已完成"
    }
  ]
}
```

### 聚合模式（`aggregation: true`）

```json
{
  "startDate": "2026-05-01",
  "endDate": "2026-05-10",
  "totalOrders": 156,
  "orders": [
    {
      "orderId": "123456789",
      "subOrderId": "987654321",
      "shopName": "某某大药房",
      "customerName": "张三",
      "shippingAddress": "广东省广州市天河区xxx路",
      "orderTime": "2026-05-10 14:30:25",
      "deliveryTime": "2026-05-10 15:20:00",
      "platformCode": "123456",
      "erpCode": "ERP12345",
      "companyCode": "123456789",
      "category": "西药",
      "productName": "复方感冒灵颗粒",
      "manufacturer": "广州白云山制药总厂",
      "spec": "10g*9袋/盒",
      "salesQuantity": "5",
      "deliveryQuantity": "5",
      "salesPrice": "15.50",
      "avgPrice": "14.00",
      "salesAmount": "77.50",
      "deliveryAmount": "75.00",
      "merchantSubsidy": "2.50",
      "platformSubsidy": "5.00",
      "grossProfit": "10.50",
      "grossProfitRate": "14.5%",
      "taxRate": "13%",
      "approvalNumber": "国药准字Z1234567",
      "marketingAuthHolder": "广州白云山制药",
      "batchNumber": "B20260501",
      "batchSerial": "SN123456789",
      "status": "已完成"
    }
  ]
}
```

---

## 字段说明

### 订单信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `orderId` | `string` | 订单编号 |
| `subOrderId` | `string` | 子订单号 |
| `orderTime` | `string` | 下单时间（格式：`YYYY-MM-DD HH:mm:ss`） |
| `deliveryTime` | `string` | 出库时间 |
| `status` | `string` | 订单状态 |

### 店铺与客户信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `shopName` | `string` | 店铺名称 |
| `customerName` | `string` | 客户姓名 |
| `shippingAddress` | `string` | 收货地址 |

### 商品编码

| 字段 | 类型 | 说明 |
|------|------|------|
| `platformCode` | `string` | 平台编码 |
| `erpCode` | `string` | ERP编码 |
| `companyCode` | `string` | 本公司商品编码 |
| `category` | `string` | 商品编码分类 |

### 商品信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `productName` | `string` | 商品名称 |
| `manufacturer` | `string` | 生产厂家 |
| `spec` | `string` | 规格 |
| `approvalNumber` | `string` | 批准文号 |
| `marketingAuthHolder` | `string` | 上市许可持有人 |

### 数量信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `salesQuantity` | `string` | 销售数量 |
| `deliveryQuantity` | `string` | 出库数量 |

### 价格信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `salesPrice` | `string` | 销售单价 |
| `avgPrice` | `string` | 活动均价 |
| `salesAmount` | `string` | 销售金额 |
| `deliveryAmount` | `string` | 出库金额 |

### 补贴信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `merchantSubsidy` | `string` | 商户补贴金额 |
| `platformSubsidy` | `string` | 平台补贴金额 |

### 财务与批次信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `grossProfit` | `string` | 毛利 |
| `grossProfitRate` | `string` | 毛利率（含百分号） |
| `taxRate` | `string` | 税率 |
| `batchNumber` | `string` | 批号 |
| `batchSerial` | `string` | 批号流水 |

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

- 页面结构依赖九州合盈商家后台 DOM，平台改版可能影响提取稳定性
- 单日数据量大时会自动翻页，建议设置合理的日期范围
- 每次搜索后等待数据加载完成
- 使用原生 DOM 方法操作日期选择器组件，确保与 Element UI 的兼容性
- 使用 micro-app 容器，页面加载需要额外等待时间

---

## 版本记录

### v1.0.0

- 支持九州合盈商家后台销售明细提取
- 支持多种日期格式输入
- 支持单日模式和聚合模式
- 自动翻页抓取所有记录
- 原生 DOM 操作日期选择器确保稳定性
- 输出完整的销售明细字段（订单、商品、价格、补贴、财务等）
