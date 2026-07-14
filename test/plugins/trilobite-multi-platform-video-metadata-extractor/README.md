# Trilobite Multi Platform Video Metadata Extractor

## 插件简介

输入短视频链接，自动提取公开可见的基础信息与互动数据。

- 支持平台：抖音（Douyin）、微信视频号（Weixin Channels）
- 输出字段：标题、账号名、发布时间、点赞、评论、收藏、分享
- 支持批量链接输入，并区分成功与异常结果

---

## 插件目录

```text
src/trilobite-multi-platform-video-metadata-extractor/1.0.0/
  ├── index.js
  ├── package.json
  └── README.md
```

---

## 调用方式

### 入口方法

`activate(context, command, args)`

### 参数说明

- `context.page`: Playwright `Page` 实例
- `command`: 预留字段（当前未使用）
- `args.urls`: 待提取的 URL 数组（`string[]`）

### 调用示例

```javascript
const result = await trilobite.plugin.run(
  "trilobite-multi-platform-video-metadata-extractor",
  "",
  {
    urls: [
      "https://www.douyin.com/video/123456789",
      "https://v.douyin.com/abcdefg/",
      "https://channels.weixin.qq.com/finder-preview/pages/sph?id=xxx"
    ]
  }
);

if (result.result === "success") {
  for (const [url, meta] of Object.entries(result.data.access)) {
    trilobite.log(`${url} -> ${meta.title} / ${meta.likes}`);
  }
  for (const [url, reason] of Object.entries(result.data.exception)) {
    trilobite.log(`${url} failed: ${reason}`);
  }
}
```

---

## 返回结构（与代码一致）

### 成功（只要传入 `args.urls` 为非空数组即返回 `success`）

```json
{
  "result": "success",
  "data": {
    "access": [
      "https://www.douyin.com/video/123456": {
        "url": "https://www.douyin.com/video/123456",
        "accountName": "示例账号",
        "title": "示例标题",
        "publishTime": "2025-03-12 14:30",
        "likes": 12000,
        "comments": 3500,
        "favorites": 800,
        "shares": 256
      }
    ],
    "exception": [
      "https://example.com/invalid": "unsupported_url_type"
    ]
  }
}
```

### 参数无效

```json
{
  "result": "invalid",
  "data": {}
}
```

---

## `data.exception` 可能值

- `unsupported_url_type`：不属于当前支持的平台 URL
- `invalid`：页面判定为无效或内容不存在
- `unknown`：等待关键元素超时/页面状态未知
- `error`：执行过程抛出异常

---

## 字段说明

成功数据位于 `data.access[url]`，字段如下：

- `url`: 原始链接
- `accountName`: 发布者名称
- `title`: 标题/文案
- `publishTime`: 发布时间文本（平台相关）
- `likes`: 点赞数（数值化）
- `comments`: 评论数（数值化）
- `favorites`: 收藏数（数值化）
- `shares`: 分享数（数值化）

数字字段支持简写转数值：

- `1.2w` / `1.2万` -> `12000`
- `3.5k` / `3.5千` -> `3500`

---

## 支持 URL 规则

### 抖音

- `https://www.douyin.com/video/...`
- `https://www.douyin.com/user/.../video/...`
- `https://v.douyin.com/...`

### 微信视频号

- `https://channels.weixin.qq.com/finder-preview/pages/sph?id=...`
- `https://weixin.qq.com/sph/...`
- `https://channels.weixin.qq.com/sph/...`

---

## 注意事项

- 页面结构依赖站点 DOM（抖音主要使用 XPath，视频号主要使用 CSS 选择器），站点改版会影响提取稳定性。
- 单条链接失败不会中断整批任务，会进入 `data.exception`。
- 当前实现会复用同一个 `page` 顺序处理 URL，建议在上层控制总数量和请求频率。

---

## 版本记录

### v1.0.0

- 支持抖音 + 微信视频号链接识别与提取
- 支持批量链接处理
- 返回结构统一为 `access`/`exception` 双通道
- 支持互动数简写格式自动转整数