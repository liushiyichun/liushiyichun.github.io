---
title: "Windows 环境下基于 Docker 部署与使用 Apache Kafka (KRaft) 操作文档"
description: "本文档适用于在 Windows 10/11 系统环境下，通过 Docker Desktop 使用官方镜像 apache/kafka:4.3.1（KRaft 模式"
pubDatetime: 2026-12-25T00:00:00+08:00
tags: ["技术", "消息队列", "Kafka", "Docker"]
---

# Windows 环境下基于 Docker 部署与使用 Apache Kafka (KRaft) 操作文档

本文档适用于在 Windows 10/11 系统环境下，通过 Docker Desktop 使用官方镜像 `apache/kafka:4.3.1`（KRaft 模式，无 ZooKeeper 依赖）搭建 Kafka 实例，并进行日志监听与 Topic 管理的完整操作指南。

## 1. 环境配置与准备

在本地工作目录（如 `D:\kafka`）下创建 `docker-compose.yml` 配置文件。



```yaml
services:
  kafka:
    image: apache/kafka:4.3.1
    container_name: kafka
    ports:
      - "9092:9092"
    environment:
      # KRaft 角色配置（单节点同时扮演 Broker 与 Controller）
      KAFKA_NODE_ID: 1
      KAFKA_PROCESS_ROLES: 'broker,controller'
      KAFKA_CONTROLLER_QUORUM_VOTERS: '1@localhost:9093'

      # 网络与监听端口配置
      KAFKA_LISTENERS: 'PLAINTEXT://0.0.0.0:9092,CONTROLLER://0.0.0.0:9093'
      KAFKA_ADVERTISED_LISTENERS: 'PLAINTEXT://localhost:9092'
      KAFKA_LISTENER_SECURITY_PROTOCOL_MAP: 'CONTROLLER:PLAINTEXT,PLAINTEXT:PLAINTEXT'
      KAFKA_CONTROLLER_LISTENER_NAMES: 'CONTROLLER'
      KAFKA_INTER_BROKER_LISTENER_NAME: 'PLAINTEXT'

      # KRaft 集群标识符
      KAFKA_CLUSTER_ID: '4L6g3nShT-eMC251B3_igA'

      # 开启自动创建 Topic 功能
      KAFKA_AUTO_CREATE_TOPICS_ENABLE: 'true'

      # 单机测试副本设置
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
      KAFKA_TRANSACTION_STATE_LOG_REPLICATION_FACTOR: 1
      KAFKA_TRANSACTION_STATE_LOG_MIN_ISR: 1
```

## 2. 服务启动与生命周期管理

打开 PowerShell 或 CMD，进入 `docker-compose.yml` 所在目录执行以下命令：

| **操作需求**           | **对应执行命令**                              |
| ------------------ | --------------------------------------- |
| **后台启动 Kafka**     | `docker compose up -d`                  |
| **重新加载配置（强行重启容器）** | `docker compose up -d --force-recreate` |
| **查看服务运行状态**       | `docker compose ps`                     |
| **实时查看运行日志**       | `docker logs -f kafka`                  |
| **停止并删除容器**        | `docker compose down`                   |

## 3. 基础 Topic 管理命令

以下命令通过 `docker exec` 直接调用容器内部的 shell 脚本执行。

### 3.1 手动创建 Topic



```PowerShell
docker exec -it kafka /opt/kafka/bin/kafka-topics.sh --create --topic logs-topic --bootstrap-server localhost:9092 --partitions 1 --replication-factor 1
```

### 3.2 查看已知 Topic 列表



```PowerShell
docker exec -it kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 --list
```

### 3.3 命令行模拟发送日志（Producer）



```PowerShell
docker exec -it kafka /opt/kafka/bin/kafka-console-producer.sh --bootstrap-server localhost:9092 --topic log-test
```

*注：输入命令后进入交互模式，回车即可发送单条日志文本。*

## 4. 日志监听与多 Topic 动态消费

在多微服务日志采集场景下，服务通常会向带有特定前缀（如 `log-user`、`log-order`）的 Topic 推送日志，且这些 Topic 可能是动态自动创建的。

### 4.1 监听指定单个 Topic



```PowerShell
docker exec -it kafka /opt/kafka/bin/kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic logs-topic --from-beginning
```

### 4.2 动态监听全部 `log-*` 通配符 Topic（推荐测试使用）

打开一个新的终端窗口，运行以下命令实时监听所有以 `log-` 开头的日志 Topic：



```PowerShell
docker exec -it kafka /opt/kafka/bin/kafka-console-consumer.sh `
  --bootstrap-server localhost:9092 `
  --include "log-.*" `
  --from-beginning `
  --consumer-property metadata.max.age.ms=1000 `
  --formatter-property print.topic=true `
  --formatter-property print.timestamp=true
```

#### 关键参数解析：

- **`--include "log-.*"`**：支持正则匹配。即便某些 Topic 在监听启动时尚未创建，后续生产消息触发自动创建后也能自动包含。

- **`--consumer-property metadata.max.age.ms=1000`**：将消费者的元数据刷新间隔设为 1 秒（默认是 5 分钟），保证监听端能即刻感知到集群中新生成的 Topic。

- **`--from-beginning`**：读取 Topic 内的历史存量消息。

- **`--formatter-property print.topic=true`**：在每行日志开头显示对应的 Topic 名称（多 Topic 集中监听时必备）。

- **`--formatter-property print.timestamp=true`**：输出消息写入 Kafka 的时间戳。

## 5. 关键注意事项与常见问题处理

1. **配置文件中的 `version` 警告**
   
   在新版 Docker Compose（v2+）中，`docker-compose.yml` 顶部的 `version: '3.8'` 已经被标注弃用，可以直接移除该行以消除输出警告。

2. **Kafka 4.x 参数语法更新**
   
   Kafka 4.x 移除了旧版的 `--property` 命令行参数。格式化打印输出请务必使用 `--formatter-property`，消费侧属性配置请使用 `--consumer-property`。

3. **未接收到新 Topic 日志的处理**
   
   使用通配符订阅（`--include`）时，若出现无法收到新服务投递日志的情况，通常是因为消费者默认元数据刷新延迟较高，须加上 `--consumer-property metadata.max.age.ms=1000` 强行缩短感知周期。
