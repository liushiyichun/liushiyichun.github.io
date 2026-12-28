---
title: "Spring Bean生命周期"
description: "Spring Bean的生命周期，大概分这么几个阶段："
pubDatetime: 2026-12-25T00:00:00+08:00
tags: ["技术", "Java", "Spring"]
---

### Spring Bean生命周期



Spring Bean的生命周期，大概分这么几个阶段：

```text
1. 实例化（Instantiation）
2. 属性赋值（Populate）
3. 初始化（Initialization）
4. 销毁（Destruction）
```

听起来很简单，但每个阶段都有很多可以自定义的地方。

### 详细流程

**阶段一：实例化**

这个阶段，Spring会调用构造函数，创建Bean实例。

```text
public class UserService {
    public UserService() {
        System.out.println("构造函数被调用了");
    }
}
```

这是你写的构造函数，Spring就这么调用了。

**阶段二：属性赋值**

这个阶段，Spring会帮你注入依赖。

```text
@Component
public class OrderService {
    @Autowired
    private UserService userService;  // 注入到这里

    public void setUserService(UserService userService) {
        System.out.println("属性赋值");
        this.userService = userService;
    }
}
```

**阶段三：初始化**

这个阶段，有很多钩子可以让你自定义。

按执行顺序：

**1. BeanNameAware**

```text
@Component
public class UserService implements BeanNameAware {
    @Override
    public void setBeanName(String name) {
        System.out.println("BeanName是：" + name);
    }
}
```

让你的Bean知道自己叫什么名字。

**2. BeanFactoryAware**

```text
@Component
public class UserService implements BeanFactoryAware {
    @Override
    public void setBeanFactory(BeanFactory beanFactory) {
        System.out.println("拿到BeanFactory了");
    }
}
```

让你可以访问BeanFactory。

**3. ApplicationContextAware**

```text
@Component
public class UserService implements ApplicationContextAware {
    @Override
    public void setApplicationContext(ApplicationContext ctx) {
        System.out.println("拿到ApplicationContext了");
    }
}
```

让你可以访问整个Spring容器。

**4. @PostConstruct**

```text
@Component
public class UserService {
    @PostConstruct
    public void init() {
        System.out.println("@PostConstruct被执行了");
    }
}
```

构造函数之后、初始化之前执行。

**5. InitializingBean**

```text
@Component
public class UserService implements InitializingBean {
    @Override
    public void afterPropertiesSet() {
        System.out.println("afterPropertiesSet被执行了");
    }
}
```

**6. init-method**

```text
<bean id="userService" class="com.example.UserService" init-method="myInit">
```

**7. BeanPostProcessor.postProcessBeforeInitialization**

这个是后置处理器，所有Bean初始化之前都会调用。

**8. BeanPostProcessor.postProcessAfterInitialization**

所有Bean初始化之后都会调用。

### 执行顺序

总结一下初始化阶段的执行顺序：

```text
BeanNameAware.setBeanName()
BeanFactoryAware.setBeanFactory()
ApplicationContextAware.setApplicationContext()
@PostConstruct
InitializingBean.afterPropertiesSet()
init-method
BeanPostProcessor.postProcessBeforeInitialization()
BeanPostProcessor.postProcessAfterInitialization()
```

### 阶段四：销毁

```text
@Component
public class UserService implements DisposableBean {
    @Override
    public void destroy() {
        System.out.println("DisposableBean.destroy()被调用了");
    }
}
```

或者：

```text
<bean id="userService" class="com.example.UserService" destroy-method="myDestroy">
```

### 面试怎么答

面试的时候，可以这么说：

“Spring Bean的生命周期，主要分四个阶段：实例化、属性赋值、初始化、销毁。

初始化阶段比较复杂，有多个钩子：

首先是几个Aware接口，让Bean能感知到容器；然后是@PostConstruct注解标注的初始化方法；接着是InitializingBean接口的afterPropertiesSet方法；最后是init-method。

整个顺序是：BeanNameAware -> BeanFactoryAware -> ApplicationContextAware -> @PostConstruct -> afterPropertiesSet -> init-method -> BeanPostProcessor。
