# Trilobite Dayi Medical Info Extractor

## 插件简介

从大医网（dayi.org.cn）提取疾病详细信息。

- 支持关键词搜索疾病
- 自动提取疾病详情页面内容
- 结构化输出：章节标题、子标题、段落
- 支持批量关键词处理

---

## 插件目录

```text
src/trilobite-dayi-medical-info-extractor/1.0.0/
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
| `args` | `string[]` | 关键词数组，每个关键词会单独处理 |

### 调用示例

```javascript
// 方式1：单个关键词
const result1 = await trilobite.plugin.run(
  "trilobite-dayi-medical-info-extractor",
  "",
  ["感冒"]
);

// 方式2：多个关键词（批量处理）
const result2 = await trilobite.plugin.run(
  "trilobite-dayi-medical-info-extractor",
  "",
  ["感冒", "发烧", "咳嗽"]
);
```

---

## 返回结构

### 成功

```json
{
  "感冒": [
    {
      "section": "疾病定义",
      "nodes": [
        { "type": "sub_title", "text": "基本概念" },
        { "type": "paragraph", "text": "感冒是一种常见的急性上呼吸道感染..." }
      ]
    },
    {
      "section": "病因",
      "nodes": [
        { "type": "sub_title", "text": "主要病因" },
        { "type": "paragraph", "text": "感冒多由病毒感染引起..." }
      ]
    },
    {
      "section": "治疗",
      "nodes": [
        { "type": "sub_title", "text": "一般治疗" },
        { "type": "paragraph", "text": "注意休息，多饮水..." }
      ]
    }
  ]
}
```

### 未找到详情

```json
{
  "未知疾病": "未发现详情内容(.field-container)"
}
```

### 处理出错

```json
{
  "某关键词": "Error: 处理失败的具体原因"
}
```

---

## 返回字段说明

### 成功结果结构

每个关键词返回的数组包含多个章节对象：

| 字段 | 类型 | 说明 |
|------|------|------|
| `section` | `string` | 章节标题（如"疾病定义"、"病因"、"治疗"等） |
| `nodes` | `array` | 章节内容节点数组 |

### 节点类型

| 类型 | 说明 |
|------|------|
| `sub_title` | 子标题（从 `<span>` 标签提取） |
| `paragraph` | 段落（从 `<p>` 标签提取） |

### 异常情况

| 返回值 | 说明 |
|--------|------|
| `"未发现详情内容(.field-container)"` | 搜索结果页面未找到详情内容 |
| `"Error: xxx"` | 处理过程中发生错误 |

---

## 注意事项

- 页面结构依赖大医网（dayi.org.cn）DOM，网站改版可能影响提取稳定性
- 每个关键词会打开新的标签页处理，处理完成后自动关闭
- 搜索结果默认取第一个条目
- 建议控制关键词数量，避免同时打开过多标签页

---

## 版本记录

### v1.0.0

- 支持大医网疾病关键词搜索
- 自动提取疾病详情页面内容
- 结构化输出章节和内容节点
- 支持批量关键词处理
- 自动管理标签页（打开新页，处理后关闭）
