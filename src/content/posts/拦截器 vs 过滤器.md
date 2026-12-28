---
title: "一、先搞清楚：拦截器 vs 过滤器"
description: "拦截器和过滤器都能拦截请求，但90%的开发者分不清它们的区别和使用场景。这篇文章带你彻底搞懂两者，避开日常开发中的高频坑点。"
pubDatetime: 2026-12-25T00:00:00+08:00
tags: ["技术", "Java", "Web"]
---

## 一、先搞清楚：拦截器 vs 过滤器

拦截器和过滤器都能拦截请求，但90%的开发者分不清它们的区别和使用场景。这篇文章带你彻底搞懂两者，避开日常开发中的高频坑点。

很多人搞不清这两个东西的区别，先看一张对比表：

| 特性      | Filter（过滤器）                                                                                                                                           | HandlerInterceptor（拦截器） |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| 归属      | Servlet 规范                                                                                                                                            | Spring MVC              |
| 执行位置    | [DispatcherServlet](https://zhida.zhihu.com/search?content_id=776306593&content_type=Answer&match_order=1&q=DispatcherServlet&zhida_source=entity) 之前 | DispatcherServlet 之后    |
| 作用范围    | 所有请求（包含静态资源）                                                                                                                                          | 仅 Spring MVC 处理的请求      |
| 依赖      | Servlet API（HttpServletRequest）                                                                                                                       | Spring 上下文              |
| 数量      | 一个请求可以经过多个 Filter                                                                                                                                     | 一个请求可以经过多个 Interceptor  |
| 异常处理    | 需要在 Filter 中手动处理                                                                                                                                      | 可抛出不拦截，交给全局异常处理器        |
| 获取 Bean | 需要手动从 ApplicationContext 获取                                                                                                                           | 直接注入即可                  |

**一句话总结**：Filter 在 DispatcherServlet 之前执行，Interceptor 在之后执行。

### 二、执行顺序：到底谁先谁后？

先看执行流程图：

![](https://pic2.zhimg.com/v2-d56b2d759e8b60ede8e650f8fd1fd1f5_1440w.jpg)

**记住这个顺序**：

1. Filter（所有过滤器按配置顺序）
2. DispatcherServlet
3. HandlerInterceptor.preHandle
4. Controller
5. HandlerInterceptor.postHandle
6. 视图渲染
7. HandlerInterceptor.afterCompletion
8. Filter（逆向顺序）

### 坑1：Filter 和 Interceptor 混用，分不清场景

**错误场景**：在 Filter 中注入 Service bean，结果启动报错或获取到的是代理对象。

```java
// 错误写法：Filter 中直接注入
@Component
@WebFilter(urlPatterns = "/*")
public class MyFilter {

    @Autowired
    private UserService userService;  // 可能出问题！

    public void doFilter(...) {
        userService.getUser();  // 启动报错或运行时异常
    }
}
```

**正确写法**：Filter 中需要手动获取 Bean

```java
@Component
@WebFilter(urlPatterns = "/*")
public class MyFilter implements Filter {

    private UserService userService;

    @Autowired
    private ApplicationContext applicationContext;

    @Override
    public void init(FilterConfig filterConfig) {
        // 方式1：延迟获取
        this.userService = applicationContext.getBean(UserService.class);
    }

    @Override
    public void doFilter(...) {
        // 方式2：在方法内获取
        UserService userService = applicationContext.getBean(UserService.class);
    }
}
```

**最佳实践**：

| 场景               | 推荐使用        |
| ---------------- | ----------- |
| 全局请求处理（编码、跨域、日志） | Filter      |
| 权限校验（登录状态、Token） | Interceptor |
| 参数解析（JSON转换、格式化） | Interceptor |
| 资源清理（关闭连接、释放资源）  | Filter      |

### **坑2：Filter 执行顺序写错，导致奇怪问题**

**错误场景**：自定义 Filter 依赖 Spring Bean，但没指定顺序，可能在 Bean 初始化前执行。

```java
@Component
@WebFilter(urlPatterns = "/*")
public class FirstFilter implements Filter {
    // 没指定顺序
}

@Component
@WebFilter(urlPatterns = "/*")
public class SecondFilter implements Filter {
    // 也没指定顺序
}
```

**正确写法**：使用 @Order 指定顺序

```java
@Component
@WebFilter(urlPatterns = "/*")
@Order(1)  // 数字越小越先执行
public class FirstFilter implements Filter {
    @Override
    public void doFilter(...) {
        System.out.println("1. FirstFilter");
        chain.doFilter(request, response);
    }
}

@Component
@WebFilter(urlPatterns = "/*")
@Order(2)
public class SecondFilter implements Filter {
    @Override
    public void doFilter(...) {
        System.out.println("2. SecondFilter");
        chain.doFilter(request, response);
    }
}
```

**或者使用 FilterRegistrationBean**（更推荐）：

```java
@Configuration
public class FilterConfig {

    @Bean
    public FilterRegistrationBean firstFilter() {
        FilterRegistrationBean registration = new FilterRegistrationBean<>();
        registration.setFilter(new FirstFilter());
        registration.addUrlPatterns("/*");
        registration.setOrder(1);  // 显式指定顺序
        return registration;
    }

    @Bean
    public FilterRegistrationBean secondFilter() {
        FilterRegistrationBean registration = new FilterRegistrationBean<>();
        registration.setFilter(new SecondFilter());
        registration.addUrlPatterns("/*");
        registration.setOrder(2);
        return registration;
    }
}
```

### 

### **坑3：Interceptor 中注入失败，获取不到 Bean**

**错误场景**：Interceptor 中直接注入 Bean，但没加上 @Component。

```java
public class MyInterceptor implements HandlerInterceptor {

    @Autowired
    private UserService userService;  // 永远为 null！

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        userService.checkLogin();  // 空指针！
        return true;
    }
}
```

**正确写法**：Interceptor 必须加上 @Component 并实现 WebMvcConfigurer 注册

```java
@Component
public class MyInterceptor implements HandlerInterceptor {

    @Autowired
    private UserService userService;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        userService.checkLogin();  // 正常注入
        return true;
    }
}

// 注册拦截器
@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    @Autowired
    private MyInterceptor myInterceptor;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(myInterceptor)
                .addPathPatterns("/**")
                .excludePathPatterns("/login", "/public/**");
    }
}
```

### **坑4：Interceptor 路径排除失效**

**错误场景**：excludePathPatterns 没生效，所有请求都被拦截。

```java
@Override
public void addInterceptors(InterceptorRegistry registry) {
    registry.addInterceptor(myInterceptor)
            .addPathPatterns("/**")
            .excludePathPatterns("/api/login");  // 没生效！
}
```

**原因**：excludePathPatterns 的路径需要以 `/` 开头

```java
@Override
public void addInterceptors(InterceptorRegistry registry) {
    registry.addInterceptor(myInterceptor)
            .addPathPatterns("/**")
            .excludePathPatterns("/api/login")      // 正确
            .excludePathPatterns("/api/public/**") // 支持通配符
            .excludePathPatterns("/static/**");
}
```

### **坑5：Filter 中 chain.doFilter() 位置放错**

**错误场景**：Filter 执行完逻辑后，没调用 chain.doFilter()，导致请求被中断。

```java
@Override
public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain) {
    System.out.println("Filter 开始");
    // 忘记调用 chain.doFilter，导致请求被阻断！
}
```

**正确写法**：

```java
@Override
public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain) {
    HttpServletRequest httpRequest = (HttpServletRequest) request;
    HttpServletResponse httpResponse = (HttpServletResponse) response;

    try {
        // 前置处理
        System.out.println("Filter 前置处理");

        // 关键：必须调用 chain.doFilter 才能继续传递
        chain.doFilter(request, response);

        // 后置处理（响应完成后执行）
        System.out.println("Filter 后置处理");

    } catch (Exception e) {
        // 异常处理
        httpResponse.sendError(500, "系统错误");
    }
}
```

### **坑6：Interceptor 的 preHandle 返回 false，请求被拦截但不返回响应**

**错误场景**：preHandle 返回 false 后，没手动写响应，导致前端一直转圈。

```java
@Override
public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
    if (!isLogin()) {
        return false;  // 请求被拦截，但前端收不到任何响应！
    }
    return true;
}
```

**正确写法**：preHandle 返回 false 时，需要手动写响应

```java
@Override
public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
    if (!isLogin()) {
        // 方式1：返回 JSON
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\\"code\\":401,\\"msg\\":\\"未登录\\"}");

        // 方式2：重定向
        // response.sendRedirect("/login");

        return false;
    }
    return true;
}
```

### **坑7：Filter 中读取了请求体，导致 Controller 无法再次读取**

**错误场景**：Filter 中读取了 request.getInputStream()，Controller 中再读取时得到空数据。

```java
@Override
public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain) {
    HttpServletRequest httpRequest = (HttpServletRequest) request;

    // 在 Filter 中读取了请求体
    String body = httpRequest.getInputStream().readAllBytes().toString();

    // 后续 Controller 中读取会得到空字符串或报错！
    chain.doFilter(request, response);
}
```

**正确写法**：使用 ContentCachingRequestWrapper 包装

```java
@Override
public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain) {
    // 使用包装类，可以多次读取
    ContentCachingRequestWrapper wrappedRequest = new ContentCachingRequestWrapper(
        (HttpServletRequest) request
    );

    chain.doFilter(wrappedRequest, response);

    // 后续可以在 Controller 中正常读取
}
```

**或者在 Controller 中使用 @RequestBody 之前，确保 Filter 不读取**：

```java
// 避免在 Filter 中读取 body，只做检查
@Override
public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain) {
    HttpServletRequest httpRequest = (HttpServletRequest) request;
    String token = httpRequest.getHeader("Authorization");

    // 只检查 header，不动 body
    if (token == null) {
        // 处理未登录
    }

    chain.doFilter(request, response);
}
```

### **坑8：Interceptor 拦截了静态资源请求**

**错误场景**：配置了拦截器后，CSS、JS、图片等静态资源也被拦截了。

```java
@Override
public void addInterceptors(InterceptorRegistry registry) {
    registry.addInterceptor(myInterceptor)
            .addPathPatterns("/**");  // 把静态资源也拦截了！
}
```

**正确写法**：排除静态资源路径

```java
@Override
public void addInterceptors(InterceptorRegistry registry) {
    registry.addInterceptor(myInterceptor)
            .addPathPatterns("/**")
            .excludePathPatterns("/static/**")
            .excludePathPatterns("/css/**")
            .excludePathPatterns("/js/**")
            .excludePathPatterns("/images/**")
            .excludePathPatterns("/favicon.ico");
}
```

**[Spring Boot](https://zhida.zhihu.com/search?content_id=776306593&content_type=Answer&match_order=1&q=Spring+Boot&zhida_source=entity) 2.x 静态资源路径**：

| 路径                     | 默认位置                           |
| ---------------------- | ------------------------------ |
| /static/**             | classpath:/static/             |
| /public/**             | classpath:/public/             |
| /resources/**          | classpath:/resources/          |
| /META-INF/resources/** | classpath:/META-INF/resources/ |

### **坑9：Filter 中的异常导致整个请求链路崩溃**

**错误场景**：Filter 中抛出了异常，但没有捕获处理。

```java
@Override
public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain) {
    // 假设这里调用第三方服务抛出了异常
    throw new RuntimeException("服务不可用");  // 请求直接失败，无任何响应！
}
```

**正确写法**：捕获异常并处理

```java
@Override
public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain) {
    try {
        // 业务逻辑
        doBusiness();
        chain.doFilter(request, response);

    } catch (Exception e) {
        HttpServletResponse httpResponse = (HttpServletResponse) response;
        httpResponse.setStatus(500);
        httpResponse.setContentType("application/json;charset=UTF-8");
        httpResponse.getWriter().write("{\\"code\\":500,\\"msg\\":\\"系统异常\\"}");

        // 记录日志
        log.error("Filter 异常", e);
    }
}
```

### **坑10：Interceptor 的 afterCompletion 用途不清楚**

**错误场景**：afterCompletion 以为是"最后执行"，但实际还有其他逻辑在它之后。

**afterCompletion 执行时机**：在视图渲染完成后执行，**但 Filter 的后置逻辑在它之后**。

```java
@Override
public void afterCompletion(HttpServletRequest request, HttpServletResponse response, 
                           Object handler, Exception ex) {
    // 适用场景：
    // 1. 资源清理（如关闭数据库连接）
    // 2. 记录请求处理时间
    // 3. 线程变量清理（如 UserContext）

    // 示例：清理 ThreadLocal
    UserContext.remove();

    // 示例：记录请求耗时
    long startTime = (Long) request.getAttribute("startTime");
    log.info("请求处理耗时：{}ms", System.currentTimeMillis() - startTime);
}
```

**典型使用场景**：ThreadLocal 清理

```java
public class UserContext {
    private static final ThreadLocal CURRENT_USER = new ThreadLocal<>();

    public static void set(User user) {
        CURRENT_USER.set(user);
    }

    public static User get() {
        return CURRENT_USER.get();
    }

    public static void remove() {
        CURRENT_USER.remove();
    }
}

// Interceptor 中
@Override
public void afterCompletion(...) {
    UserContext.remove();  // 必须清理，否则内存泄漏
}
```

## 四、实战：登录拦截器完整代码

```java
@Component
public class LoginInterceptor implements HandlerInterceptor {

    @Autowired
    private UserService userService;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        // 1. 获取 Token
        String token = request.getHeader("Authorization");
        if (token == null) {
            token = request.getParameter("token");
        }

        // 2. 验证登录状态
        if (token == null || !userService.validateToken(token)) {
            writeUnauthorized(response);
            return false;
        }

        // 3. 获取用户信息并存入 ThreadLocal
        User user = userService.getUserByToken(token);
        UserContext.set(user);

        // 4. 记录开始时间
        request.setAttribute("startTime", System.currentTimeMillis());

        return true;
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, 
                               Object handler, Exception ex) {
        // 清理 ThreadLocal，防止内存泄漏
        UserContext.remove();
    }

    private void writeUnauthorized(HttpServletResponse response) throws IOException {
        response.setStatus(401);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\\"code\\":401,\\"msg\\":\\"请先登录\\"}");
    }
}
```

**注册拦截器**：

```java
@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    @Autowired
    private LoginInterceptor loginInterceptor;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(loginInterceptor)
                .addPathPatterns("/**")
                .excludePathPatterns(
                    "/api/login",           // 登录接口
                    "/api/register",        // 注册接口
                    "/api/public/**",       // 公开接口
                    "/static/**",           // 静态资源
                    "/favicon.ico"          // 网站图标
                );
    }
}
```

## 五、避坑速查表

| 检查项                       | 解决方案                                              |
| ------------------------- | ------------------------------------------------- |
| Filter 中需要注入 Spring Bean  | 使用 FilterRegistrationBean 或 ApplicationContext 获取 |
| Filter 执行顺序不对             | 使用 @Order 或 FilterRegistrationBean.setOrder()     |
| Interceptor 中 Bean 为 null | 确保 Interceptor 类有 @Component 注解                   |
| 路径排除不生效                   | 路径必须以 / 开头，支持通配符                                  |
| Filter 中读取了请求体            | 使用 ContentCachingRequestWrapper 包装                |
| 返回 false 后无响应             | 手动设置响应内容或重定向                                      |
| 拦截了静态资源                   | 在 excludePathPatterns 中排除静态资源路径                   |
| ThreadLocal 未清理           | 在 afterCompletion 中清理                             |
| Filter 异常无处理              | 使用 try-catch 捕获并返回友好错误                            |

## 总结

1. **Filter**：Servlet 级别，请求预处理/后处理，适合跨域、日志、编码
2. **Interceptor**：Spring MVC 级别，Controller 前后处理，适合权限校验、参数解析
3. **执行顺序**：Filter → DispatcherServlet → Interceptor → Controller → View → afterCompletion → Filter
4. **核心原则**：
- Filter 不轻易读取请求体
- Interceptor 记得清理 ThreadLocal
- 拦截失败时要手动返回响应
- 路径排除注意 / 开头
