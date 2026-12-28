---
title: "Kubernetes常用命令速查指南"
description: "在开始讲命令之前，先简单过一下K8s的核心资源类型："
pubDatetime: 2026-12-25T00:00:00+08:00
tags: ["技术", "容器编排", "Kubernetes", "命令"]
---

# Kubernetes常用命令速查指南

## 一、基础概念速览

在开始讲命令之前，先简单过一下K8s的核心资源类型：

| 资源类型             | 作用                   | 类比理解     |
| ---------------- | -------------------- | -------- |
| Pod              | K8s最小调度单元，通常是1个或多个容器 | 集装箱      |
| Deployment       | 管理Pod副本数、滚动更新        | 集装箱管理员   |
| Service          | 为Pod提供稳定的访问入口        | 集装箱的对外接口 |
| ConfigMap/Secret | 存储配置和敏感信息            | 配置文件夹    |
| Namespace        | 资源隔离                 | 不同房间     |
| Ingress          | HTTP/HTTPS路由         | 门卫/路由器   |
| Node             | 工作节点                 | 服务器      |

## 二、Pod命令详解

Pod是最基础的资源类型，几乎所有运维工作都围绕Pod展开。

### 2.1 查看Pod

```bash
查看默认命名空间的Pod
kubectl get pods
查看指定命名空间的Pod
kubectl get pods -n kube-system
查看所有命名空间的Pod（全局视野）
kubectl get pods –all-namespaces
查看Pod详细信息（包含状态、事件、节点等）
kubectl get pods -o wide
查看Pod的详细YAML配置
kubectl get pod my-pod -n my-namespace -o yaml
```

### 输出解读：

```text
NAME                READY   STATUS    RESTARTS   AGE 
my-pod              1⁄1     Running   0          2d
```

READY 1/1：运行中的容器数/期望的容器数

STATUS Running：当前状态，常见值：Pending、Running、CrashLoopBackOff、Error

RESTARTS：重启次数，大于0说明有问题

AGE：运行时间

### 2.2 排查Pod问题（核心！）

```bash
查看Pod详细事件和配置（排障首选！）
kubectl describe pod my-pod -n my-namespace
查看Pod日志（应用问题排查）
kubectl logs my-pod -n my-namespace kubectl logs -f my-pod -n my-namespace  # 实时跟踪
查看上一个容器的日志（容器崩溃时）
kubectl logs my-pod -n my-namespace –previous
查看多容器Pod中指定容器的日志
kubectl logs my-pod -n my-namespace -c container-name
```

### 踩坑经验：

- Pod起不来？先 describe 看 Events 部分的错误信息
- 应用报错？看 logs 的具体报错内容
- 内存溢出/频繁重启？看 –previous 的历史日志

### 2.3 调试Pod

```text
进入Pod容器（类似docker exec）
kubectl exec -it my-pod -n my-namespace – /bin/sh kubectl exec -it my-pod -n my-namespace – bash  # 如果是bash
在Pod中执行单个命令（不用进入容器）
kubectl exec my-pod -n my-namespace – ls /app
多容器Pod进入指定容器
kubectl exec -it my-pod -n my-namespace -c container-name – /bin/sh
```

### 2.4 管理Pod生命周期

```text
删除Pod
kubectl delete pod my-pod -n my-namespace
根据标签删除多个Pod
kubectl delete pods -n my-namespace -l app=my-app
删除已终止的Pod（清理垃圾）
kubectl delete pods –field-selector=status.phase=Succeeded
强制删除（慎用！会绕过优雅终止流程）
kubectl delete pod my-pod -n my-namespace –grace-period=0 –force
```

## 三、Deployment命令详解

Deployment是生产环境最常用的资源，用于管理应用的部署、扩缩容和滚动更新。

### 3.1 查看Deployment

```text
查看Deployment列表
kubectl get deployments -n my-namespace
查看Deployment详情
kubectl get deployment my-deployment -n my-namespace -o wide
查看Deployment的完整YAML
kubectl get deployment my-deployment -n my-namespace -o yaml
```

### 3.2 扩缩容

```text
扩容到5个副本（紧急处理流量高峰）
kubectl scale deployment my-deployment –replicas=5 -n my-namespace
查看扩缩容历史
kubectl rollout history deployment my-deployment -n my-namespace
实战场景：
促销高峰期：快速扩容应对流量 非高峰期：缩容节省资源
```

### 3.3 滚动更新与回滚

```text
更新镜像版本
kubectl set image deployment/my-deployment my-container=my-image:v2 -n my-namespace
查看滚动更新状态
kubectl rollout status deployment/my-deployment -n my-namespace
查看更新历史
kubectl rollout history deployment/my-deployment -n my-namespace
回滚到上一版本
kubectl rollout undo deployment/my-deployment -n my-namespace
回滚到指定版本
kubectl rollout undo deployment/my-deployment –to-revision=2 -n my-namespace
```

### YAML示例：

```text
apiVersion: apps/v1 
kind: Deployment 
metadata:   
  name: my-app   
  namespace: my-namespace 
  spec:   
    replicas: 3   
    selector:
      matchLabels:
        app: my-app
    template:
      metadata:
      labels:
        app: my-app
    spec:
      containers:
      - name: my-container
        image: my-image:v1
        ports:
        - containerPort: 8080
```

### 3.4 重启应用

```text
重启Deployment（生成新Pod，旧Pod优雅终止）
kubectl rollout restart deployment/my-deployment -n my-namespace
等效于：删除所有Pod，等待Deployment自动重新创建
```

## 四、Service命令详解

Service为Pod提供稳定的访问入口，解决了Pod IP 动态变化的问题。

### 4.1 查看Service

```text
查看Service列表
kubectl get services -n my-namespace 
kubectl get svc -n my-namespace  # 简写
查看Service详情
kubectl describe svc my-service -n my-namespace
查看Service的ClusterIP和端口映射
kubectl get svc my-service -n my-namespace -o wide

Service类型说明：
类型            访问范围        使用场景 
ClusterIP    仅集群内部    内部服务间调用 
NodePort    集群外部+节点IP    开发测试环境 
LoadBalancer    外部流量+云负载均衡器    生产环境 
ExternalName    DNS别名    外部服务映射
```

4.2 测试Service连通性

```text
使用临时Pod测试DNS解析
kubectl run dns-test –image=busybox -it --rm -- sh
进入后执行：
nslookup my-service  # DNS解析测试 
wget -qO- http://my-service:port  # HTTP请求测试
或者用curl测试
kubectl run curl-test –image=curlimages/curl -it --rm -- sh 
curl http://my-service.my-namespace.svc.cluster.local
```

### 4.3 Service排障

```text
确认Endpoints存在（Service后端Pod必须健康）
kubectl get endpoints my-service -n my-namespace
检查Service选择的标签是否匹配Pod
kubectl get pods –show-labels -n my-namespace | grep app=my-app
常见问题：Endpoints为空？
→ 检查Service的selector是否与Pod标签匹配
```

## 五、ConfigMap和Secret命令

配置管理是运维的重要工作，ConfigMap存普通配置，Secret存敏感信息。

### 5.1 查看配置

```text
查看ConfigMap列表
kubectl get configmaps -n my-namespace kubectl get cm -n my-namespace
查看Secret列表
kubectl get secrets -n my-namespace
查看具体配置内容
kubectl describe configmap my-config -n my-namespace
导出配置为YAML（用于复用或备份）
kubectl get configmap my-config -n my-namespace -o yaml > config-backup.yaml
```

### 5.2 解码Secret

```text
Secret数据是Base64编码的，需要解码查看
kubectl get secret my-secret -n my-namespace -o jsonpath=‘{.data.password}’ | base64 -d
一次性解码所有data字段
kubectl get secret my-secret -n my-namespace -o jsonpath=‘{.data}’ | base64 -d | jq
```

### 5.3 创建配置

```text
从文件创建ConfigMap
kubectl create configmap my-config –from-file=./config.properties -n my-namespace
从环境变量创建ConfigMap
kubectl create configmap my-config –from-literal=DB_HOST=localhost –from-literal=DB_PORT=5432
从YAML创建（推荐，可复现）
kubectl apply -f configmap.yaml -n my-namespace
```

### YAML示例：

```yaml
apiVersion: v1 
kind: ConfigMap 
metadata:   
  name: my-config   
  namespace: my-namespace 
data:   
  DATABASE_HOST: “localhost”
  LOG_LEVEL: “info”
------------------------------------------
apiVersion: v1 
kind: Secret 
metadata:    
  name: my-secret   
  namespace: my-namespace 
type: Opaque 
data:   
  # 密码必须是Base64编码：echo -n “password123” | base64   
  password: cGFzc3dvcmQxMjM= 
stringData:   
  # 也可以直接写明文（会自动编码）   
  api-key: “your-api-key-here”
```

## 六、Namespace命令

Namespace用于资源隔离，是多团队/多环境协作的基础。

### 6.1 基本操作

```text
查看所有命名空间
kubectl get namespaces kubectl get ns
查看指定命名空间的资源
kubectl get all -n my-namespace
创建命名空间
kubectl create namespace my-namespace
删除命名空间（会删除其中所有资源，慎用！）
kubectl delete namespace my-namespace
```

### 6.2 设置默认命名空间

```text
临时指定命名空间（每次命令加 -n）
kubectl config set-context –current –namespace=my-namespace
之后就不用每次加 -n 了
kubectl get pods  # 自动使用默认命名空间
```

### 七、Ingress命令

Ingress提供HTTP/HTTPS路由，是外部访问K8s服务的统一入口。

### 7.1 查看Ingress

```text
查看Ingress列表
kubectl get ingress -n my-namespace
查看Ingress详情
kubectl describe ingress my-ingress -n my-namespace
```

### YAML示例：

```text
apiVersion: networking.k8s.io/v1 
kind: Ingress 
metadata:   
  name: my-ingress   
  namespace: my-namespace   
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /
spec:   
  rules:
  - host: myapp.example.com 
    http:   
      paths: 
      - path: /api 
        pathType: Prefix 
        backend:   
          service:     
            name: my-api-service     
            port:       
              number: 80  
      - path: / 
        pathType: Prefix 
        backend:   
        service:     
          name: my-web-service     
          port:       
            number: 80
```

## 八、Node命令

Node是K8s集群的工作节点，了解Node状态是排查问题的关键。

### 8.1 查看Node

```text
查看Node列表
kubectl get nodes
查看Node详细信息
kubectl describe node my-node
查看Node资源使用情况（需要metrics-server）
kubectl top node kubectl top node my-node
```

### 踩坑经验：

- Node NotReady：kubectl describe node 查看原因，通常是网络或kubelet问题
- 资源不足导致Pod无法调度：查看Node的 allocatable 和已分配资源

### 8.2 节点维护

```text
标记节点不可调度（用于维护）
kubectl cordon my-node
驱逐节点上的Pod（维护前准备）
kubectl drain my-node –ignore-daemonsets –delete-emptydir-data
维护完成后恢复调度
kubectl uncordon my-node
```

## 九、高效命令组合

### 9.1 快速定位Pod问题

```text
第一步：找到问题Pod
kubectl get pods –all-namespaces | grep -E “Error|Pending|CrashLoop”
第二步：查看Pod事件
kubectl describe pod  -n 
第三步：查看日志
kubectl logs  -n  –tail=100
```

### 9.2 批量操作

```text
删除所有Evicted状态的Pod
kubectl get pods –all-namespaces | grep Evicted | awk ‘{print 1}’ | xargs -n2 kubectl delete pod -n
查看所有Pod的CPU/内存使用
kubectl top pods –all-namespaces | sort -k3 -rn | head -20
```

### 9.3 快速验证YAML

```text
不实际执行，只验证YAML语法
kubectl apply –dry-run=client -f my-deployment.yaml
验证并查看将进行的变更
kubectl apply –dry-run=server -f my-deployment.yaml
```

## 十、常见踩坑总结

```text
问题现象                   排查步骤                                     解决方案 
Pod卡在Pending               describe看Events                       增加资源/检查调度约束 
Pod卡在ImagePullBackOff       检查镜像地址/秘钥                       修正镜像地址/创建imagePullSecret 
Pod CrashLoopBackOff       看logs和describe                       修复应用错误/调整健康检查 
Service无法访问               ping Pod IP → 测DNS → 查endpoints       确保Pod健康/标签匹配 
滚动更新卡住               看rollout status                       检查健康检查/配置验证 
Node NotReady               describe node                       重启kubelet/检查网络
```

## 结语


