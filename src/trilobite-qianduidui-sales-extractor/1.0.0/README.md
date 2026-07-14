# Trilobite Qianduidui Sales Extractor

## 插件简介

从钱多多管理系统自动提取销售记录数据。

- 支持按日期范围筛选（单日/时间段）
- 自动翻页抓取所有记录
- 支持聚合模式（多天合并）与单日模式
- 输出字段：结算信息、订单信息、客户信息、商品信息、价格信息等

---

## 插件目录

```text
src/trilobite-qianduidui-sales-extractor/1.0.0/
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
| `args.username` | `string` | 钱多多账号（手机号），可选 |
| `args.password` | `string` | 钱多多密码，可选 |

> **注意**：提供 `username` 和 `password` 时，插件会自动登录钱多多系统后再进行数据提取。

### 调用示例

```javascript
// 方式1：提取单日数据（默认今天）
const result1 = await trilobite.plugin.run(
  "trilobite-qianduidui-sales-extractor",
  "",
  {}
);

// 方式2：指定日期
const result2 = await trilobite.plugin.run(
  "trilobite-qianduidui-sales-extractor",
  "",
  {
    startDate: "2026-05-10",
    endDate: "2026-05-10"
  }
);

// 方式3：日期范围（聚合模式）
const result3 = await trilobite.plugin.run(
  "trilobite-qianduidui-sales-extractor",
  "",
  {
    startDate: "2026-05-01",
    endDate: "2026-05-10",
    aggregation: true
  }
);

// 方式4：日期范围（单日模式）
const result4 = await trilobite.plugin.run(
  "trilobite-qianduidui-sales-extractor",
  "",
  {
    startDate: "2026-05-01",
    endDate: "2026-05-10"
    // aggregation: false（默认）
  }
);

// 方式5：支持多种日期格式
const result5 = await trilobite.plugin.run(
  "trilobite-qianduidui-sales-extractor",
  "",
  {
    startDate: "2026年05月10日",
    endDate: "2026/05/10"
  }
);

// 方式6：自动登录并提取
const result6 = await trilobite.plugin.run(
  "trilobite-qianduidui-sales-extractor",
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
  "2026-05-10": [
    {
      "sequence": "1",
      "settlementTime": "2026-05-10",
      "settlementNo": "JSD22482605100001",
      "warehouse": "长沙仓",
      "customerName": "隆林者保万鸿药店",
      "customerId": "SYNC1111165232",
      "customerType": "单体药店",
      "orderId": "YBM20260510134020127704",
      "orderStatus": "配送中",
      "orderCreateTime": "2026-05-10 13:40:20",
      "outboundTime": "2026-05-10 15:01:12",
      "outboundNo": "XSCK20260510009606",
      "erpOutboundNo": "XSGBCT00027012",
      "productCode": "600204759",
      "erpProductCode": "01030791",
      "productName": "樟冰油(原强力狮子油)(狮马龙)",
      "spec": "25ml",
      "manufacturer": "英吉利制药厂有限公司",
      "approvalNumber": "国药准字ZC20110013",
      "batchNumber": "20251219",
      "validUntil": "2029-11-30",
      "supplyNo": "QCGD260429000122",
      "supplyAmount": "16920.00",
      "salesQuantity": "4",
      "salesPrice": "61.19",
      "salesAmount": "244.76",
      "commercialRebate": "9.79",
      "settlementAmount": "234.97"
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
      "sequence": "1",
      "settlementTime": "2026-05-10",
      "settlementNo": "JSD22482605100001",
      "warehouse": "长沙仓",
      "customerName": "隆林者保万鸿药店",
      "customerId": "SYNC1111165232",
      "customerType": "单体药店",
      "orderId": "YBM20260510134020127704",
      "orderStatus": "配送中",
      "orderCreateTime": "2026-05-10 13:40:20",
      "outboundTime": "2026-05-10 15:01:12",
      "outboundNo": "XSCK20260510009606",
      "erpOutboundNo": "XSGBCT00027012",
      "productCode": "600204759",
      "erpProductCode": "01030791",
      "productName": "樟冰油(原强力狮子油)(狮马龙)",
      "spec": "25ml",
      "manufacturer": "英吉利制药厂有限公司",
      "approvalNumber": "国药准字ZC20110013",
      "batchNumber": "20251219",
      "validUntil": "2029-11-30",
      "supplyNo": "QCGD260429000122",
      "supplyAmount": "16920.00",
      "salesQuantity": "4",
      "salesPrice": "61.19",
      "salesAmount": "244.76",
      "commercialRebate": "9.79",
      "settlementAmount": "234.97"
    }
  ]
}
```

---

## 字段说明

### 序号与结算信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `sequence` | `string` | 序号 |
| `settlementTime` | `string` | 结算时间 |
| `settlementNo` | `string` | 结算单号 |

### 仓库与客户信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `warehouse` | `string` | 发货仓库 |
| `customerName` | `string` | 客户名称 |
| `customerId` | `string` | 客户ID |
| `customerType` | `string` | 客户类型（单体药店、连锁加盟、批零一体等） |

### 订单信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `orderId` | `string` | 订单编号 |
| `orderStatus` | `string` | 订单状态（出库中、未支付、配送中等） |
| `orderCreateTime` | `string` | 订单创建时间 |
| `outboundTime` | `string` | 出库时间 |
| `outboundNo` | `string` | 出库单号 |
| `erpOutboundNo` | `string` | ERP出库单号 |

### 商品编码

| 字段 | 类型 | 说明 |
|------|------|------|
| `productCode` | `string` | 商品编码 |
| `erpProductCode` | `string` | ERP商品编码 |

### 商品信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `productName` | `string` | 商品名称 |
| `spec` | `string` | 规格 |
| `manufacturer` | `string` | 生产厂家 |
| `approvalNumber` | `string` | 批准文号 |

### 批次信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `batchNumber` | `string` | 批号 |
| `validUntil` | `string` | 有效期至 |

### 供货信息

| 字段 | 类型 | 说明 |
|------|------|------|
| `supplyNo` | `string` | 供货单号 |
| `supplyAmount` | `string` | 供货金额（元） |

### 价格与数量

| 字段 | 类型 | 说明 |
|------|------|------|
| `salesQuantity` | `string` | 销售数量 |
| `salesPrice` | `string` | 销售单价（含税） |
| `salesAmount` | `string` | 销售金额（含税） |
| `commercialRebate` | `string` | 商业返利 |
| `settlementAmount` | `string` | 结算金额 |

---

## 模式说明

### 单日模式（默认）

按日期分别抓取数据，返回结构以日期为键分组：

```
{
  "2026-05-01": [...记录1],
  "2026-05-02": [...记录2],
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
  "orders": [...全部记录]
}
```

适用场景：只需整体汇总数据，减少返回结构的层级。

---

## 注意事项

- 页面结构依赖钱多多管理系统 DOM，平台改版可能影响提取稳定性
- 数据量大时会自动翻页，建议设置合理的日期范围
- 每次搜索后等待数据加载完成
- 使用原生 DOM 方法操作日期选择器组件，确保与 Element UI 的兼容性
- 页面使用 Vxe Table 组件，表格结构与标准 Element UI 不同
- 支持自动登录功能：提供 `username` 和 `password` 时会自动登录

---

## 版本记录

### v1.0.0

- 支持钱多多管理系统销售记录提取
- 支持多种日期格式输入
- 支持单日模式和聚合模式
- 自动翻页抓取所有记录
- 原生 DOM 操作日期选择器确保稳定性
- 输出完整的销售记录字段（结算、订单、商品、价格等 25 个字段）
- 支持自动登录功能
