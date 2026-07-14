# Trilobite Jiuzhouheying Sales Detail Extractor (多店铺版)

## 插件简介

从九州合盈商家后台自动提取销售明细数据，支持多店铺批量提取。

- 支持按日期范围筛选（单日/时间段）
- 支持多店铺批量提取（通过 URLs 参数）
- 自动翻页抓取所有记录
- 支持聚合模式（多天合并）与单日模式
- 输出字段：店铺名称、订单ID、商品信息、价格信息、店铺信息、补贴信息、利润率等

---

## 插件目录

```text
src/trilobite-jiuzhouheying-sales-detail-extractor/1.1.1/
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
| `args.urls` | `string[]` | 店铺页面 URL 数组，用于多店铺批量提取（可选） |

> **多店铺模式说明**：提供 `urls` 数组时，插件会依次访问每个店铺页面并提取数据。URL 应包含 `changeStoreId` 参数以区分不同店铺。

### 调用示例

```javascript
// 方式1：提取单日数据（默认今天，当前店铺）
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

// 方式5：多店铺批量提取（聚合模式）
const result5 = await trilobite.plugin.run(
  "trilobite-jiuzhouheying-sales-detail-extractor",
  "",
  {
    startDate: "2026-05-01",
    endDate: "2026-05-10",
    aggregation: true,
    urls: [
      "https://yjj.yyjzt.com/sale/orderDetailMerchant?changeStoreId=1001",
      "https://yjj.yyjzt.com/sale/orderDetailMerchant?changeStoreId=1002"
    ]
  }
);

// 方式6：多店铺批量提取（单日模式）
const result6 = await trilobite.plugin.run(
  "trilobite-jiuzhouheying-sales-detail-extractor",
  "",
  {
    startDate: "2026-05-01",
    endDate: "2026-05-02",
    urls: [
      "https://yjj.yyjzt.com/sale/orderDetailMerchant?changeStoreId=1001",
      "https://yjj.yyjzt.com/sale/orderDetailMerchant?changeStoreId=1002"
    ]
  }
);
```

---

## 返回结构

### 单日模式 - 单店铺（`aggregation: false`，默认）

```json
{
  "2026-05-10": [
    {
      "storeName": "当前店铺",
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

### 单日模式 - 多店铺

```json
{
  "2026-05-10": [
    {
      "storeName": "店铺_1001",
      "orderId": "123456789",
      ...
    },
    {
      "storeName": "店铺_1002",
      "orderId": "223456789",
      ...
    }
  ]
}
```

### 聚合模式 - 多店铺

```json
{
  "startDate": "2026-05-01",
  "endDate": "2026-05-10",
  "totalStores": 2,
  "stores": ["店铺_1001", "店铺_1002"],
  "totalRecords": 312,
  "orders": [
    {
      "storeName": "店铺_1001",
      "orderId": "123456789",
      ...
    },
    {
      "storeName": "店铺_1002",
      "orderId": "223456789",
      ...
    }
  ]
}
```

---

## 字段说明

### 店铺信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `storeName` | `string` | 店铺名称（多店铺模式时从 URL 中提取 `changeStoreId`） |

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
- 多店铺模式下，每个店铺 URL 应包含 `changeStoreId` 参数以正确识别店铺
- 自动处理侧边栏展开/收起状态，确保菜单导航稳定

---

## 版本记录

### v1.1.1

- 性能优化：动态等待替代固定等待时间，提升笔记本等低性能环境稳定性
- 增加查询和分页操作的超时时间
- 增加数据验证和空数据重试机制
- 优化网络等待策略，使用 `networkidle2` 替代 `domcontentloaded`

### v1.1.0

- 支持九州合盈商家后台销售明细提取
- 支持多种日期格式输入
- 支持单日模式和聚合模式
- 自动翻页抓取所有记录
- 原生 DOM 操作日期选择器确保稳定性
- 支持多店铺批量提取（通过 URLs 参数）
- 自动处理侧边栏菜单状态
- 输出完整的销售明细字段（店铺、订单、商品、价格、补贴、财务等）
