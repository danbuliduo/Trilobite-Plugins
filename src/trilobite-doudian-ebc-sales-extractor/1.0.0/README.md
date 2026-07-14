# Trilobite Doudian EBC Sales Extractor

## 插件简介

从抖音电商 Compass 后台提取商品流量数据。

> **注意**：此插件目前仍在开发中，已实现功能包括页面导航和日期选择，数据提取部分待完善。

- 支持抖音电商 Compass 后台导航
- 支持按自然日选择日期
- 数据提取功能开发中

---

## 插件目录

```text
src/trilobite-doudian-ebc-sales-extractor/1.0.0/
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
| `context.browser` | `Browser` | Playwright `Browser` 实例 |
| `command` | `string` | 预留字段（当前未使用） |
| `args.date` | `string` \| `number` \| `Date` | 日期参数（可选） |

### 日期参数格式

| 类型 | 示例 | 说明 |
|------|------|------|
| 字符串 | `"2026-03-01"` | 指定日期 |
| 数字 | `-1` | 昨天 |
| 数字 | `0` | 今天 |
| 数字 | `1` | 明天 |
| 数字 | `-2` | 前天 |
| 不传 | - | 默认选择昨天 |

### 调用示例

```javascript
// 方式1：不传日期（默认昨天）
const result1 = await trilobite.plugin.run(
  "trilobite-doudian-ebc-sales-extractor",
  "",
  {}
);

// 方式2：指定日期字符串
const result2 = await trilobite.plugin.run(
  "trilobite-doudian-ebc-sales-extractor",
  "",
  {
    date: "2026-03-01"
  }
);

// 方式3：使用数字（-1 表示昨天）
const result3 = await trilobite.plugin.run(
  "trilobite-doudian-ebc-sales-extractor",
  "",
  {
    date: -1
  }
);

// 方式4：使用 Date 对象
const result4 = await trilobite.plugin.run(
  "trilobite-doudian-ebc-sales-extractor",
  "",
  {
    date: new Date("2026-03-01")
  }
);
```

---

## 返回结构

```json
{
  "success": true,
  "date": "2026-03-01",
  "message": "日期选择完成"
}
```

> **开发进度**：当前版本仅完成页面导航和日期选择功能，数据提取功能正在开发中。

---

## 注意事项

- 页面结构依赖抖音电商 Compass 后台 DOM，平台改版可能影响功能稳定性
- 使用日历控件选择自然日日期，支持精确的年月导航
- 数据提取功能开发中，暂不支持完整数据导出

---

## 版本记录

### v1.0.0

- 支持抖音电商 Compass 后台导航（`/shop/merchandise-traffic`）
- 支持按自然日选择日期
- 日历控件精确年月导航
- 数据提取功能开发中
