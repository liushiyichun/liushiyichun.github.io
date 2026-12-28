---
title: "Linux 系统文件夹说明及用途"
description: "Linux 文件系统采用层次化的树形结构，遵循 Filesystem Hierarchy Standard (FHS) 标准。本文将详细介绍各个重要目录的用途及"
pubDatetime: 2026-12-25T00:00:00+08:00
tags: ["技术", "Linux", "系统"]
---

# Linux 系统文件夹说明及用途

## 概述

Linux 文件系统采用层次化的树形结构，遵循 Filesystem Hierarchy Standard (FHS) 标准。本文将详细介绍各个重要目录的用途及部署建议。

---

## 根目录 `/`

根目录是整个文件系统的起点，所有其他目录都是其子目录。

---

## 关键目录详解

### `/bin` - 基本用户命令

**用途**：存放系统启动和单用户模式下必需的基本用户命令

**用法示例**：

```bash
# 常用命令位置
/bin/ls
/bin/cp
/bin/mv
```

**部署建议**：❌ 不建议部署自定义程序

---

### `/boot` - 引导文件

**用途**：存放系统启动所需的文件，包括内核、initrd/initramfs、引导加载程序配置

**用法示例**：

```bash
# 内核文件
/boot/vmlinuz-*
# 初始内存盘
/boot/initrd.img-*
# 引导配置
/boot/grub/grub.cfg
```

**部署建议**：❌ 绝对不要部署程序到此目录（空间有限且关键）

---

### `/dev` - 设备文件

**用途**：存放设备文件，所有硬件设备通过此目录访问

**用法示例**：

```bash
/dev/sda      # 第一块SCSI/SATA硬盘
/dev/tty1     # 第一个虚拟终端
/dev/null     # 空设备
/dev/random   # 随机数生成器
```

**部署建议**：❌ 系统自动管理，不可部署程序

---

### `/etc` - 配置文件

**用途**：存放系统及应用程序的配置文件

**常用子目录**：

```bash
/etc/nginx/          # Nginx配置
/etc/mysql/          # MySQL配置
/etc/systemd/        # systemd配置
/etc/ssh/            # SSH配置
/etc/default/        # 默认配置变量
```

**部署建议**：

- ✅ 应用配置文件 → `/etc/<应用名>/`
- ✅ 环境变量配置 → `/etc/environment` 或 `/etc/profile.d/`
- ✅ 服务启动参数 → `/etc/default/<服务名>`

**示例**：

```bash
# 部署Java应用配置
/etc/myapp/
├── application.yml
├── logback.xml
└── app.conf
```

---

### `/home` - 用户主目录

**用途**：普通用户的主目录存放位置

**用法示例**：

```bash
/home/username/
├── .bashrc          # Shell配置
├── .ssh/            # SSH密钥
├── documents/       # 用户文档
└── downloads/       # 下载文件
```

**部署建议**：

- ✅ 用户级应用数据 → `/home/<user>/.local/share/`
- ✅ 用户脚本 → `/home/<user>/bin/`
- ❌ 不推荐部署系统服务

---

### `/lib` - 共享库

**用途**：存放系统启动和根目录下命令所需的共享库及内核模块

**用法示例**：

```bash
/lib/x86_64-linux-gnu/libc.so.6  # C标准库
/lib/modules/                      # 内核模块
/lib/firmware/                     # 固件
```

**部署建议**：❌ 不可部署自定义程序（使用 `/usr/lib`）

---

### `/media` 和 `/mnt` - 挂载点

**用途**：

- `/media`：自动挂载的可移动媒体（USB、光盘等）
- `/mnt`：临时手动挂载点

**用法示例**：

```bash
/media/username/USB_DRIVE/  # 自动挂载U盘
/mnt/backup_drive/          # 手动挂载备份磁盘
```

**部署建议**：❌ 不部署程序，仅作挂载点

---

### `/opt` - 可选应用软件包

**用途**：存放第三方或手动安装的软件包，每个软件独立子目录

**推荐度**：⭐⭐⭐⭐⭐ 高度推荐

**用法示例**：

```bash
/opt/
├── jdk-17/
│   ├── bin/
│   ├── lib/
│   └── conf/
├── jenkins/
│   ├── jenkins.war
│   └── plugins/
└── teamviewer/
```

**部署建议**：

- ✅ 商业软件 → `/opt/<公司名>/<产品名>/`
- ✅ 手动编译安装的软件 → `/opt/<软件名>/`
- ✅ Java应用包 → `/opt/<app>/`
- ✅ 版本独立的软件 → `/opt/<app>-<version>/`

**最佳实践**：

```bash
# 部署Spring Boot应用
/opt/myapp/
├── bin/
│   └── startup.sh
├── lib/
│   └── myapp.jar
├── conf/
│   └── application.properties
└── logs/ -> /var/log/myapp/
```

---

### `/proc` - 进程信息（虚拟文件系统）

**用途**：内核暴露运行中进程和系统信息的虚拟文件系统

**用法示例**：

```bash
/proc/cpuinfo   # CPU信息
/proc/meminfo   # 内存信息
/proc/1234/     # PID 1234的进程信息
```

**部署建议**：❌ 系统虚拟文件系统，不可部署

---

### `/root` - root用户主目录

**用途**：系统管理员（root）的主目录

**用法示例**：

```bash
/root/
├── .bashrc
├── .ssh/
└── scripts/
```

**部署建议**：

- ⚠️ root级脚本 → `/root/bin/`
- ❌ 不推荐部署普通应用

---

### `/run` - 运行时数据

**用途**：存放系统启动以来的运行时可变数据（如进程PID、socket）

**用法示例**：

```bash
/run/
├── systemd/        # systemd运行时
├── mysqld/         # MySQL运行文件
├── docker.sock     # Docker socket
└── *.pid           # 进程PID文件
```

**部署建议**：❌ 系统管理，不部署程序（重启会清空）

---

### `/sbin` - 系统管理命令

**用途**：存放系统管理员使用的管理命令

**用法示例**：

```bash
/sbin/fdisk      # 分区工具
/sbin/iptables   # 防火墙规则
/sbin/systemctl  # 服务管理
```

**部署建议**：❌ 不可部署自定义程序

---

### `/srv` - 服务数据

**用途**：存放系统服务的具体数据

**推荐度**：⭐⭐⭐⭐ 推荐用于服务数据

**用法示例**：

```bash
/srv/
├── git/           # Git仓库
├── www/           # 网站文件（传统位置）
├── ftp/           # FTP共享文件
└── nginx/         # Nginx服务数据
```

**部署建议**：

- ✅ Web应用静态资源 → `/srv/www/<项目>/`
- ✅ Git仓库 → `/srv/git/<repo>.git`
- ✅ FTP共享目录 → `/srv/ftp/`
- ✅ Docker数据卷（部分场景）

**对比说明**：

- 应用程序本身 → `/opt` 或 `/usr/local`
- 应用数据 → `/srv`

---

### `/tmp` - 临时文件

**用途**：存放临时文件，系统重启时通常清空

**用法示例**：

```bash
/tmp/
├── app_temp/
├── session_cache/
└── *.tmp
```

**部署建议**：

- ✅ 临时缓存 → `/tmp/<app>/`
- ✅ 上传临时处理 → `/tmp/upload_*`
- ⚠️ 注意：权限为1777（所有用户可写，只有所有者可删）
- ❌ 不存放重要数据（可能被系统清理）

---

### `/usr` - 用户系统资源

**用途**：最大的目录，存放系统级应用程序和文件

**推荐度**：⭐⭐⭐⭐⭐ 重要目录

**子目录**：

```bash
/usr/
├── bin/           # 普通用户命令
├── sbin/          # 系统管理命令
├── lib/           # 共享库
├── local/         # 本地安装软件（本机）
├── share/         # 架构无关的数据
├── include/       # C/C++头文件
└── src/           # 源代码
```

**部署建议**：

**`/usr/local/`** - **推荐部署自编译软件**

```bash
/usr/local/
├── bin/           # 可执行文件
├── lib/           # 库文件
├── etc/           # 配置文件（较少用）
└── share/
```

**示例**：

```bash
# Python虚拟环境
/usr/local/venv/myapp/

# 手动编译的Nginx
/usr/local/nginx/
├── sbin/nginx
├── conf/
└── html/
```

---

### `/var` - 可变数据

**用途**：存放经常变化的数据（日志、缓存、数据库、邮件等）

**推荐度**：⭐⭐⭐⭐⭐ 非常重要

**子目录**：

```bash
/var/
├── log/           # 日志文件
├── lib/           # 应用状态数据
├── cache/         # 应用缓存
├── tmp/           # 长期临时文件
├── spool/         # 任务队列
└── www/           # 某些发行版的Web根目录
```

**部署建议**：

| 类型    | 推荐位置                 | 示例                       |
| ----- | -------------------- | ------------------------ |
| 应用日志  | `/var/log/<app>/`    | `/var/log/myapp/app.log` |
| 数据库文件 | `/var/lib/<db>/`     | `/var/lib/mysql/`        |
| 缓存数据  | `/var/cache/<app>/`  | `/var/cache/nginx/`      |
| PID文件 | `/var/run/`（或`/run`） | `/var/run/myapp.pid`     |
| 备份文件  | `/var/backups/`      | `/var/backups/`          |
| 邮件队列  | `/var/spool/mail/`   | 系统邮件                     |

**日志部署示例**：

```bash
# 应用日志配置
/var/log/myapp/
├── access.log
├── error.log
└── audit.log

# 使用logrotate管理
/etc/logrotate.d/myapp
```

---

## 部署程序决策树

```
部署什么程序？
    │
    ├─ 发行版管理的包（apt/yum）
    │   └─ 自动部署到 /usr/bin, /etc, /var/lib
    │
    ├─ 手动编译的通用软件
    │   └─ /usr/local/  (推荐)
    │
    ├─ 第三方商业软件/独立应用
    │   └─ /opt/  (推荐)
    │
    ├─ Web应用/服务数据
    │   ├─ 程序本身 → /opt/<app>
    │   └─ 数据资源 → /srv/www/
    │
    ├─ 配置文件
    │   └─ /etc/<app>/
    │
    ├─ 日志文件
    │   └─ /var/log/<app>/
    │
    └─ 用户应用
        └─ /home/<user>/.local/
```

---

## 部署最佳实践示例

### 场景1：部署Java Spring Boot应用

```bash
# 应用包位置
/opt/myapp/
├── bin/start.sh
├── lib/myapp.jar
├── conf/
│   └── application.properties -> /etc/myapp/application.properties
└── logs/ -> /var/log/myapp/

# 配置文件
/etc/myapp/application.properties

# 日志文件
/var/log/myapp/
├── myapp.log
└── access.log

# 服务单元
/etc/systemd/system/myapp.service

# 数据目录（如需要）
/var/lib/myapp/data/
```

### 场景2：部署Python Web应用（Django/Flask）

```bash
# 应用代码
/opt/mywebapp/
├── manage.py
├── requirements.txt
├── myapp/
├── static/        # 静态文件
└── media/         # 用户上传

# 虚拟环境
/opt/venv/mywebapp/

# 配置文件
/etc/mywebapp/settings.py

# 静态资源服务（Nginx）
/srv/www/static/mywebapp/

# 日志
/var/log/mywebapp/
```

### 场景3：部署数据库

```bash
# 数据目录（由包管理器决定）
/var/lib/postgresql/14/main/   # PostgreSQL
/var/lib/mysql/                 # MySQL
/var/lib/redis/                 # Redis

# 配置文件
/etc/postgresql/14/main/
/etc/mysql/my.cnf

# 日志
/var/log/postgresql/
/var/log/mysql/
```

### 场景4：部署前端静态网站

```bash
# 构建产物
/srv/www/mysite/html/
├── index.html
├── css/
├── js/
└── assets/

# Nginx配置
/etc/nginx/sites-available/mysite

# 日志
/var/log/nginx/mysite-*.log

# 或者使用Docker部署
/opt/docker/mysite/
└── docker-compose.yml
```

---

## 目录快速参考表

| 目录           | 用途      | 可部署程序   | 推荐程度  |
| ------------ | ------- | ------- | ----- |
| `/`          | 根目录     | ❌       | -     |
| `/bin`       | 基本命令    | ❌       | -     |
| `/boot`      | 引导文件    | ❌       | -     |
| `/dev`       | 设备文件    | ❌       | -     |
| `/etc`       | 配置文件    | ✅ 配置文件  | ⭐⭐⭐⭐⭐ |
| `/home`      | 用户目录    | ⚠️ 用户程序 | ⭐⭐⭐   |
| `/lib`       | 共享库     | ❌       | -     |
| `/media`     | 媒体挂载    | ❌       | -     |
| `/mnt`       | 临时挂载    | ❌       | -     |
| `/opt`       | 第三方软件   | ✅✅ 推荐   | ⭐⭐⭐⭐⭐ |
| `/proc`      | 进程信息    | ❌       | -     |
| `/root`      | root主目录 | ⚠️ 谨慎   | ⭐⭐    |
| `/run`       | 运行时数据   | ❌       | -     |
| `/sbin`      | 管理命令    | ❌       | -     |
| `/srv`       | 服务数据    | ✅ 数据目录  | ⭐⭐⭐⭐  |
| `/tmp`       | 临时文件    | ⚠️ 临时数据 | ⭐⭐    |
| `/usr`       | 系统资源    | ✅ 推荐    | ⭐⭐⭐⭐⭐ |
| `/usr/local` | 本地软件    | ✅✅ 推荐   | ⭐⭐⭐⭐⭐ |
| `/var`       | 可变数据    | ✅ 日志/数据 | ⭐⭐⭐⭐⭐ |

---

## 注意事项

1. **权限管理**：部署程序时注意遵守最小权限原则
2. **FHS标准**：遵循标准可提高系统可维护性
3. **分区规划**：重要目录（/home, /var, /opt）建议独立分区
4. **备份策略**：区分需要备份的数据（/etc, /home, /opt, /srv）和不需要的（/tmp, /proc）
5. **符号链接**：可使用软链接灵活调整存储位置

---

## 总结

- **通用程序** → `/usr/local/`
- **第三方应用** → `/opt/`
- **配置文件** → `/etc/`
- **日志文件** → `/var/log/`
- **服务数据** → `/srv/` 或 `/var/lib/`
- **用户文件** → `/home/`

选择合适的目录可以让系统更规范、更易于管理和维护。
