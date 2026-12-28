---
title: "1. Spring Security 中的权限注解"
description: "Spring Security 中支持多种权限注解，首先我们需要通过 @EnableGlobalMethodSecurity 注解开启权限注解的使用，方式如下："
pubDatetime: 2026-12-25T00:00:00+08:00
tags: ["技术", "Java", "Spring Security", "权限"]
---

## 1. Spring Security 中的权限注解

Spring Security 中支持多种权限注解，首先我们需要通过 `@EnableGlobalMethodSecurity` 注解开启权限注解的使用，方式如下：

```java
    @Configuration
    @EnableGlobalMethodSecurity(prePostEnabled = true, securedEnabled = true, jsr250Enabled = true)
    public class SecurityConfig extends WebSecurityConfigurerAdapter {
    }
```

在这个注解中我们一共设置了三个属性：

1. `prePostEnabled`：这个表示开启 `Spring Security` 提供的四个权限注解，`@PostAuthorize`、`@PostFilter`、`@PreAuthorize` 以及 `@PreFilter`，这四个注解支持权限表达式，支持 SpEL，功能比较丰富。

2. `securedEnabled`：开启 `Spring Security` 提供的 `@Secured` 注解，该注解不支持权限表达式。

3. `jsr250Enabled`：开启 `JSR-250` 提供的注解，主要包括 `@DenyAll`、`@PermitAll` 以及 `@RolesAllowed` 三个注解，这些注解也不支持权限表达式。

以上这些注解的含义分别如下：

- `@PostAuthorize`：在目标方法执行之后进行权限校验。

- `@PostFilter`：在目标方法执行之后对方法的返回结果进行过滤。

- `@PreAuthorize`：在目标方法执行之前进行权限校验。

- `@PreFilter`：在目标方法执行之前对方法参数进行过滤。

- `@Secured`：访问目标方法必须具备相应的角色。

- `@DenyAll`：拒绝所有访问。

- `@PermitAll`：允许所有访问。

- `@RolesAllowed`：访问目标方法必须具备相应的角色。

这是所有的，当然一般来说我们只要设置 `prePostEnabled=true` 就够用了，也就是前四个注解基本上就能满足大部分需求了。

另外还有一种比较“古老”的方法配置基于方法的权限管理，那就是通过 XML 文件配置方法拦截规则，目前已经很少有用 XML 文件来配置 Spring Security 了，所以对于这种方式我们不做过多介绍。感兴趣的小伙伴可以查看官网的相关介绍：`https://docs.spring.io/spring-security/ site/docs/5.4.0/reference/html5/#secure-object-impls`。

## 2. 权限注解实践

接下来我们通过几个简单的案例来学习一下上面几种不同注解的用法。

首先创建一个 Spring Boot 项目，引入 Web 和 Spring Security 依赖，项目创建完成后，添加如下配置文件：

```java
@EnableGlobalMethodSecurity(prePostEnabled = true, securedEnabled = true, jsr250Enabled = true)
publicclassSecurityConfig {
}
```

为了方便起见，我们将使用单元测试进行验证，所以这里就不进行额外的配置了，通过 @EnableGlobalMethodSecurity 注解开启其他权限注解的使用即可。

接下来创建一个 `User` 类以备后续使用：

```java
public class User {
       private Integer id;
       private String username;
          //省略getter/setter   
}
```

准备工作完成后，我们来逐个讲解一下前面注解的用法。

### 2.1 @PreAuthorize

`@PreAuthorize` 注解可以在目标方法执行之前对其进行安全校验，在安全校验时，可以直接使用权限表达式。例如可以定义如下方法：

```java
    @Service
    public class HelloService {
        @PreAuthorize("hasRole('ADMIN')")
        public String hello() {
            return "hello";
        }
    }
```

这里使用了权限表达式 hasRole，表示执行该方法必须具备 ADMIN 角色才可以访问，否则不可以访问。接下来我们在单元测试中来测试该方法：

```java
    @SpringBootTest
    class BasedOnMethodApplicationTests {
        @Autowired HelloService helloService ;
        @Test 
        @WithMockUser(roles = "ADMIN") 
        void preauthorizeTest01() {
            String hello = helloService.hello();
        if (hello == null){
            System.out.println("hello is null");
        }
        System.out.println("hello: " + hello);
    }
```

通过 `@WithMockUser(roles = "ADMIN")` 注解设定当前执行的用户角色是 ADMIN，然后调用 helloService 中的方法进行测试即可。如果将用户角色设置为其他字符，那单元测试就不会通过。

当然，这里除了 hasRole 表达式之外，也可以使用其他权限表达式，甚至也可以同时使用多个权限表达式，如下所示：

```java
@Service
    publicclassHelloService {
        @PreAuthorize("hasRole('ADMIN') and authentication.name=='javaboy'")
        publicStringhello() {
            return "hello";
        }
    }
```

表示访问者名称必须是 javaboy，而且还需要同时具备 ADMIN 角色，才可以访问该方法。此时通过如下代码对其进行测试：

```java
@SpringBootTest   
class BasedOnMethodApplicationTests {       
    @Test
    @WithMockUser(roles = "ADMIN",username = "javaboy")
    public void preauthorizeTest02() {
        String hello = helloService.hello();
        if (hello == null){
            System.out.println("hello is null");
        }
        System.out.println("hello: " + hello);
    } 
}
```

在 `@PreAuthorize` 注解中，还可以通过 `#` 引用方法的参数，并对其进行校验，例如如下方法表示请求者的用户名必须等于方法参数 name 的值，方法才可以被执行：

```java
@PreAuthorize("authentication.name==#name")
public String hello(String name) {
     return "hello:" + name; 
}
```

测试方法如下：

```java
@Test   
@WithMockUser(username = "javaboy")   
void preauthorizeTest02() {
       String hello = helloService.hello("javaboy");
       assertNotNull(hello);
       assertEquals("hello:javaboy", hello);
}   
```

当模拟的用户名和方法参数相等时，单元测试就可以通过。

### 2.2 @PreFilter

@PreFilter 主要是对方法的请求参数进行过滤，它里边包含了一个内置对象 filterObject 表示要过滤的参数，如果方法只有一个参数，则内置的 filterObject 对象就代表该参数；如果方法有多个参数，则需要通过 filterTarget 来指定 filterObject 到底代表哪个对象：

```java
@PreFilter(value = "filterObject.id%2!=0",filterTarget = "users")
public void addUsers(List<User> users, Integer other) {
       System.out.println("users = " + users);
}   
```

上面代码表示对方法参数 users 进行过滤，将 id 为奇数的 user 保留。

然后通过单元测试对该方法进行测试：

```java
    @Test
    @WithMockUser(username = "javaboy")
    voidpreFilterTest01() {
        List<User> users = newArrayList < > (); for (inti = 0; i < 10; i++) {
            users.add(newUser(i, "javaboy:" + i));
        }
        helloService.addUsers(users, 99);
    }
```

执行单元测试方法，addUsers 方法中只会打印出 id 为奇数的 user 对象。

### 2.3 @PostAuthorize

`@PostAuthorize` 是在目标方法执行之后进行权限校验。可能有小伙伴会觉得奇怪，目标方法都执行完了才去做权限校验意义何在？其实这个主要是在 ACL 权限模型中会用到，目标方法执行完毕后，通过 @PostAuthorize 注解去校验目标方法的返回值是否满足相应的权限要求。

> ❝
> 
> 不过呢，即使你的权限模型不是 ACL，也没关系，也有可能用到这个注解，反正记得它的作用：方法执行完成后，根据用户的权限信息过滤出需要返回给用户的数据。

从技术角度来讲，`@PostAuthorize` 注解中也可以使用权限表达式，但是在实际开发中权限表达式一般都是结合 @PreAuthorize 注解一起使用的。@PostAuthorize 包含一个内置对象 returnObject，表示方法的返回值，开发者可以对返回值进行校验：

```java
    @PostAuthorize("returnObject.id==1")
    publicUsergetUserById(Integerid) {
        returnnewUser(id, "javaboy");
    }
```

这个表示方法返回的 user 对象的 id 必须为 1，调用才会顺利通过，否则就会抛出异常。

然后通过单元测试对该方法进行测试：

```java
    @Test
    @WithMockUser(username = "javaboy")
    voidpostAuthorizeTest01() {
        Useruser = helloService.getUserById(1);
        assertNotNull(user);
        assertEquals(1, user.getId());
        assertEquals("javaboy", user.getUsername());
    }
```

如果调用时传入的参数为 1，单元测试就会顺利通过。

### 2.4 @PostFilter

`@PostFilter` 注解是在目标方法执行之后，对目标方法的返回结果进行过滤，该注解中包含了一个内置对象 filterObject，表示目标方法返回的集合/数组中的具体元素：

```java
    @PostFilter("filterObject.id%2==0")
    publicList<User> getAll() {
        List<User> users = newArrayList < > (); for (inti = 0; i < 10; i++) {
            users.add(newUser(i, "javaboy:" + i));
        }
        returnusers;
    }
```

这段代码表示 getAll 方法的返回值 users 集合中 user 对象的 id 必须为偶数。

然后我们通过单元测试对其进行测试，代码如下：

```java
    @Test
    @WithMockUser(roles = "ADMIN")
    voidpostFilterTest01() {
        List<User> all = helloService.getAll();
        assertNotNull(all);
        assertEquals(5, all.size());
        assertEquals(2, all.get(1).getId());
    }
```

### 2.5 @Secured

`@Secured` 注解也是 `Spring Security` 提供的权限注解，不同于前面四个注解，该注解不支持权限表达式，只能做一些简单的权限描述。

```java
    @Secured({"ROLE_ADMIN", "ROLE_USER"})
    publicUsergetUserByUsername(Stringusername) {
        returnnewUser(99, username);
    }
```

这段代码表示用户需要具备 ROLE_ADMIN 或者 ROLE_USER 角色，才能访问 getUserByUsername 方法。

然后我们通过单元测试对其进行测试，代码如下：

```java
    @Test
    @WithMockUser(roles = "ADMIN")
    voidsecuredTest01() {
        Useruser = helloService.getUserByUsername("javaboy");
        assertNotNull(user);
        assertEquals(99, user.getId());
        assertEquals("javaboy", user.getUsername());
    }`
```

注意，这里不需要给角色添加 `ROLE_` 前缀，系统会自动添加。

### 2.6 @DenyAll

`@DenyAll` 是 `JSR-250` 提供的方法注解，看名字就知道这是拒绝所有访问：

```java
    @DenyAll
    publicStringdenyAll() {
        return "DenyAll";
    }
```

然后我们通过单元测试对其进行测试，代码如下：

```java
    @Test
    @WithMockUser(username = "javaboy")
    voiddenyAllTest01() {
        helloService.denyAll();
    }
```

在单元测试过程中，就会抛出异常。

### 2.7 @PermitAll

`@PermitAll` 也是 `JSR-250` 提供的方法注解，看名字就知道这是允许所有访问：

```java
    @PermitAll
    publicStringpermitAll() {
        return "PermitAll";
    }
```

然后我们通过单元测试对其进行测试，代码如下：

```java
    @Test
    @WithMockUser(username = "javaboy")
    voidpermitAllTest01() {
        Strings = helloService.permitAll();
        assertNotNull(s);
        assertEquals("PermitAll", s);
    }
```

### 2.8 @RolesAllowed

@RolesAllowed 也是 JSR-250 提供的注解，可以添加在方法上或者类上，当添加在类上时，表示该注解对类中的所有方法生效；如果类上和方法上都有该注解，并且起冲突，则以方法上的注解为准。我们来看一个简单的案例：

```java
    @RolesAllowed({"ADMIN", "USER"})
    publicStringrolesAllowed() {
        return "RolesAllowed";
    }
```

这个表示访问 rolesAllowed 方法需要具备 ADMIN 或者 USER 角色，然后我们通过单元测试对其进行测试，代码如下：

```java
    @Test
    @WithMockUser(roles = "ADMIN")
    voidrolesAllowedTest01() {
        Strings = helloService.rolesAllowed();
        assertNotNull(s);
        assertEquals("RolesAllowed", s);
    }
```

这就是常见的方法权限注解。
