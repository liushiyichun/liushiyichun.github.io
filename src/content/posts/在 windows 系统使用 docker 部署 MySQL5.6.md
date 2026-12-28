---
title: "在 windows 系统使用 docker 部署 MySQL5.6"
description: "在 CMD 或 PowerShell 都可以执行（两者通用）："
pubDatetime: 2026-12-25T00:00:00+08:00
tags: ["技术", "数据库", "MySQL", "Docker"]
---

# 在 windows 系统使用 docker 部署 MySQL5.6

## 第一步：创建 5.6 的数据目录

**在 CMD 或 PowerShell 都可以执行（两者通用）：**

```cmd
mkdir D:\lucas\soft\docker\data\mysql56
```

PowerShell 里 `mkdir` 是别名，一样能用；或者用 `New-Item -ItemType Directory -Path D:\lucas\soft\docker\data\mysql56`。

## 第二步：拉取镜像

**CMD 或 PowerShell 通用：**

```cmd
docker pull mysql:5.6
```

如果拉取很慢，考虑配置镜像加速器，这是另一件事，需要时再说。

## 第三步：启动 5.6 容器

这里给出**默认 bridge + 端口映射 + 自动重启 + utf8mb4** 的命令。

**在 CMD 中执行：**

```cmd
docker run -d ^
  --name mysql56 ^
  --restart always ^
  -p 3308:3306 ^
  -e MYSQL_ROOT_PASSWORD=root123 ^
  -e TZ=Asia/Shanghai ^
  -v D:\lucas\soft\docker\data\mysql56:/var/lib/mysql ^
  mysql:5.6 ^
  --character-set-server=utf8mb4 ^
  --collation-server=utf8mb4_unicode_ci ^
  --innodb_large_prefix=ON ^
  --innodb_file_format=Barracuda ^
  --innodb_file_per_table=ON ^
  --default-time-zone=+08:00
```

**PowerShell 里等价命令（换行符不同）：**

```powershell
docker run -d `
  --name mysql56 `
  --restart always `
  -p 3308:3306 `
  -e MYSQL_ROOT_PASSWORD=root123 `
  -v D:\lucas\soft\docker\data\mysql56:/var/lib/mysql `
  mysql:5.6 `
  --character-set-server=utf8mb4 `
  --collation-server=utf8mb4_unicode_ci `
  --innodb_large_prefix=ON `
  --innodb_file_format=Barracuda `
  --innodb_file_per_table=ON `
  --default-time-zone=+08:00
```

几点说明：

- `-v` 的路径在 Windows 的 Docker Desktop 里，一般写 `D:\...` 即可，不必改成 `/d/...`。
- `--character-set-server` 和 `--collation-server` 直接跟在镜像名后面，是作为 `mysqld` 的参数传入的。
- 如果第一步查出来旧容器**不是** `--restart always`，而是别的策略，就按实际的写；如果查出来用了自定义网络，那需要加 `--network <网络名>`，而不是默认 bridge。

## 第四步：验证部署

**1. 容器是否在运行（CMD 或 PowerShell 通用）：**

```cmd
docker ps --filter "name=mysql56"
```

应该看到 `Up` 状态，端口映射显示 `0.0.0.0:3308->3306/tcp`。

**2. 查看启动日志（确认没报错）：**

```cmd
docker logs mysql56
```

**3. 验证字符集：**

```cmd
docker exec -it mysql56 mysql -uroot -proot123 -e "show variables like 'character_set_server';"
```

应该返回 `utf8mb4`。

**4. 验证数据持久化：**
在 `D:\lucas\soft\docker\data\mysql56` 下应该能看到 MySQL 的数据文件（ibdata1、mysql 目录等）。

## 注意：

**1. 如果想停止容器，并删除容器：**

```cmd
docker stop mysql56
docker rm mysql56
```
