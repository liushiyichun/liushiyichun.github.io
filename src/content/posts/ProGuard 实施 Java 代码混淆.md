---
title: "ProGuard 实施 Java 代码混淆"
description: "混淆并不是把所有代码都变成乱码。Spring Boot 等框架极度依赖“反射（Reflection）”和“依赖注入”。如果把所有的类名都改了，框架在运行时就找不"
pubDatetime: 2026-12-25T00:00:00+08:00
tags: ["技术", "Java", "安全"]
---

# ProGuard 实施 Java 代码混淆

## 🛠️ 准备工作：了解混淆的核心原则

混淆并不是把所有代码都变成乱码。**Spring Boot 等框架极度依赖“反射（Reflection）”和“依赖注入”**。如果把所有的类名都改了，框架在运行时就找不到对应的 Controller 或 Mapper，导致程序崩溃。

因此，混淆的策略通常是：

- **混淆：** 核心业务逻辑（Service 实现类、工具类、核心算法）。

- **保留（不混淆）：** 启动类、Controller 层（对外接口）、Entity/DTO（序列化对象）、Mapper 接口（MyBatis 映射）。

## 📝 详细实施步骤

### 第一步：在项目中引入 ProGuard 插件

以 Maven 项目为例，在需要混淆的模块的 `pom.xml` 中引入 `proguard-maven-plugin`。

```XML
<build>
    <plugins>
        <plugin>
            <groupId>com.github.wvengen</groupId>
            <artifactId>proguard-maven-plugin</artifactId>
            <version>2.6.0</version>
            <executions>
                <execution>
                    <phase>package</phase> <goals><goal>proguard</goal></goals>
                </execution>
            </executions>
            <configuration>
                <proguardInclude>${basedir}/proguard.cfg</proguardInclude> <injar>${project.build.finalName}.jar</injar>
                <outjar>${project.build.finalName}-pro.jar</outjar>
                <libs>
                    <lib>${java.home}/lib/rt.jar</lib>
                    <lib>${java.home}/lib/jce.jar</lib>
                </libs>
            </configuration>
        </plugin>
    </plugins>
</build>
```

### 第二步：编写混淆配置文件 `proguard.cfg`

在项目的根目录下创建一个名为 `proguard.cfg` 的文件。这个文件决定了哪些东西要被面目全非，哪些东西要完好无损。

以下是一个标准 Spring Boot 项目的配置模板：

```Ini,
# 1. 基础全局设置
-dontshrink                         # 关闭压缩（不删除未使用的代码）
-dontoptimize                       # 关闭优化（避免改变 Spring 代理的字节码结构）
-useuniqueclassmembernames          # 相同的方法名混淆后也保持相同
-adaptclassstrings                  # 字符串随类名一起改变
-dontwarn ** # 忽略所有警告（避免因第三方库找不到引用而报错）

# 2. 保留注解和泛型（Spring 强依赖）
-keepattributes Exceptions,InnerClasses,Signature,Deprecated,SourceFile,LineNumberTable,*Annotation*,EnclosingMethod

# 3. 保留启动类
-keep public class com.example.YourApplication {
    public static void main(java.lang.String[]);
}

# 4. 保留 Controller 层（确保前端/网关能正常调用接口）
-keep @org.springframework.web.bind.annotation.RestController class * {*;}
-keep @org.springframework.stereotype.Controller class * {*;}

# 5. 保留实体类（Entity/DTO/VO），避免序列化/反序列化失败
-keep class com.example.model.** { *; }
-keep class com.example.dto.** { *; }

# 6. 保留 MyBatis 的 Mapper 接口和关联类
-keep interface com.example.mapper.** { *; }

# 7. 核心：混淆你的 Service 实现类（这里是真正要保护的地方）
# 如果不加特殊的 keep 规则，默认该包下的类名和方法名都会被变成 a, b, c
-keep class * implements com.example.service.**
```

### 第三步：执行打包命令

打开终端，在项目根目录下执行标准的 Maven 打包命令：

```Bash
mvn clean package -DskipTests
```

执行完成后，在 `target` 目录下会生成两个 JAR 包：

1. `项目名.jar` （未混淆的原包）

2. `项目名-pro.jar` （**混淆后的包**）

### 第四步：内部验证与测试（必须进行）

混淆非常容易导致运行时找不到类的错误（如 `ClassNotFoundException` 或 `BeanCreationException`）。交付前必须在内部测试环境部署这个 `-pro.jar`：

1. **启动测试：** 使用 `java -jar 项目名-pro.jar` 启动服务，观察控制台是否报错。

2. **接口测试：** 随机调用几个核心业务接口，确保功能完整。

### 第五步：交付与审计

1. **交付混淆包：** 将 `-pro.jar`（如果客户一定要源码，可以解压该 JAR 包，将里面的 `.class` 目录打包成 `zip`）交付给客户。

2. **保留 Mapping 文件（关键）：** 混淆成功后，项目目录下会生成一个 `mapping.txt` 文件。**这个文件千万不能给客户。** 它记录了 `a -> UserServiceImpl` 的映射关系。未来如果客户的生产环境报错，抛出的堆栈信息全是 `a.b()`，你需要用这个 `mapping.txt` 来还原排查错误。

## 🔍 混淆后的效果对比

如果客户拿到你混淆后的代码，尝试用反编译工具查看，他们看到的 Service 层代码会变成这样：

```Java
// 混淆前
public class UserServiceImpl implements UserService {
    @Autowired
    private UserMapper userMapper;

    public User queryActiveUser(Long id) {
        return userMapper.selectByStatus(id, "ACTIVE");
    }
}

// 混淆后（客户看到的）
public class a implements b {
    @Autowired
    private c d;

    public User a(Long l) {
        return this.d.a(l, "ACTIVE");
    }
}
```

mvn打包命令示例：

```bash

```
