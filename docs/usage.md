# 使用说明

本说明面向网站的使用者：如何写博客、如何添加项目、如何上传/下载/删除文件。

## 一、博客使用

### 写一篇文章

文章存放在 `src/content/posts/` 目录下，每个文件是一篇文章（Markdown 或 MDX）。

1. 新建文件，例如 `src/content/posts/我的第一篇文章.md`
2. 文件头部写 frontmatter：

```markdown
---
title: "我的第一篇文章"
description: "一句话简介。"
pubDatetime: 2026-12-25T12:00:00+08:00
tags: ["技术", "随笔"]
---

正文内容……
```

- `title`：文章标题
- `description`：文章简介（用于列表和 SEO）
- `pubDatetime`：发布时间（东八区用 `+08:00`）
- `tags`：标签，建议 3~4 个，从大领域到具体领域（如 `["技术", "Java", "并发"]`）
- 可选 `order`：排序权重，数字越小越靠前，用于置顶（见下节「文章排序与置顶」）
- 可选 `featured: true`：设为首页精选
- 可选 `draft: true`：草稿，不会发布

3. 提交并推送到 GitHub 后，网站会自动重新部署，文章即上线。

### 文章排序与置顶

文章列表默认按「最后更新时间」从新到旧排列（有 `modDatetime` 用 `modDatetime`，否则用 `pubDatetime`）。

要灵活控制顺序，给文章加一个 `order` 数字即可：

- `order` 越小，排得越靠前；没有 `order` 的文章排在所有带 `order` 的文章之后。
- 想置顶，就把 `order` 设为 `1`，第二篇设为 `2`，以此类推。

例如本站把「欢迎来到我的博客」置顶为第一篇文章、「AI 编程提示词」排第二：

```markdown
---
title: "欢迎来到我的博客"
pubDatetime: 2026-12-24T12:00:00+08:00
order: 1
tags: ["公告"]
---
```

排序规则总结：

| 顺序 | 规则 |
|---|---|
| 1 | `order` 升序：数字小在前；未写 `order` 的文章排在最后 |
| 2 | 发布时间倒序：同为「无 order」的文章，按 `modDatetime`/`pubDatetime` 从新到旧 |
| 3 | 草稿 / 未来文章过滤：`draft: true` 不发布；`pubDatetime` 晚于构建当天的文章在正式环境不显示 |

> 提示：不要用「把日期改大」来置顶——正式环境会过滤掉未来日期的文章，且会让日期显示失真。置顶请用 `order`。

### 添加个人项目

编辑 `src/data/projects.ts`，往 `projects` 数组里加一条：

```ts
{
  name: "项目名称",
  description: "项目简介",
  url: "https://项目主页（可选）",
  repository: "https://github.com/xxx（可选）",
  tags: ["标签1", "标签2"],
  status: "active", // active | maintained | archived | planned
},
```

推送后 `/projects/` 页面会自动更新。

### 修改个人信息 / 关于页面

编辑 `src/content/pages/about.md`，即可更新「关于」页面内容。

### 修改网站名称、简介、社交链接

编辑 `astro-paper.config.ts` 中的 `site` 和 `socials`。

## 二、文件使用

文件存储在私有仓库 `personal-files` 中，分为两类：

| 目录 | 可见性 |
|---|---|
| `shared/`（含 `documents`、`java`、`python`、`packages`） | 公开，任何人可下载 |
| `private/`（含 `documents`、`backups`） | 私有，仅管理员可访问 |

### 公开下载（访客）

1. 打开网站顶部的「文件」页面（`/files/`）。
2. 看到所有 `shared/` 目录下的公开文件，点击「下载」即可。

### 管理文件（管理员）

1. 打开 `/admin/files/`（该页面不出现在导航中，直接输入地址访问）。
2. 输入管理员 Token，点击「验证」。
3. 验证通过后可进行以下操作：

#### 上传

- 拖拽文件到虚线框，或点击「点击浏览」选择文件。
- 选择「可见性」：共享（shared）或私有（private）。
- 选择「分类」：共享可选 文档/Java/Python/软件包；私有可选 文档/备份。
- 如要覆盖同名文件，勾选「覆盖同名文件」；否则同名文件会被拒绝。
- 点击「上传」。上传成功后列表会自动刷新。

> 默认单文件大小上限为 5 MiB。文件内容在浏览器内做 Base64 编码后上传。

#### 下载

- 在文件列表中点击对应行的「下载」。私有文件下载时，Token 只放在请求头中，不会出现在 URL 里。

#### 删除

- 点击「删除」，确认后文件会从仓库中真实删除（会产生一次 Git 提交）。

### 文件分类说明

分类就是 `shared/` 或 `private/` 下的第一级子目录。要新增分类，需同时：

1. 在 `src/pages/admin/files.astro` 的 `CATEGORIES` 里加上新目录名；
2. 上传文件时，Worker 会自动创建该目录（首次上传到新分类时自动创建）。

## 三、常见问题

- **页面显示「文件后端尚未配置」**：说明 `src/config/worker.ts` 中的 Worker 地址还没更新。
- **文件页面打不开 / 一直加载失败**：Worker 部署在 `workers.dev`，部分地区（如中国大陆直连）可能无法访问，需要使用代理或为 Worker 绑定自定义域名。
- **上传提示 413**：文件超过大小上限，可调大 `worker/wrangler.jsonc` 中的 `MAX_FILE_SIZE`。
- **上传提示 409**：同名文件已存在且未勾选「覆盖同名文件」。
