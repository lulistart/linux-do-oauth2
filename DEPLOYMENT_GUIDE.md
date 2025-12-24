# 🚀 Linux DO OAuth2 登录接入部署指南

## 📋 目录
1. [前期准备](#前期准备)
2. [获取 OAuth2 应用信息](#获取-oauth2-应用信息)
3. [环境搭建](#环境搭建)
4. [代码集成](#代码集成)
5. [本地测试](#本地测试)
6. [生产部署](#生产部署)
7. [常见问题](#常见问题)

---

## 🎯 前期准备

### 1. 确认网络环境
```bash
# 检查是否能访问 Linux DO
ping linux.do
# 如果无法访问，需要准备代理
```

### 2. 准备代理服务
- **推荐代理地址**: `http://127.0.0.1:1080`
- **其他常见端口**: `7890`, `8080`, `10809`
- **确保代理服务正在运行**

### 3. 安装 Deno
```bash
# Windows PowerShell
irm https://deno.land/install.ps1 | iex

# 验证安装
deno --version
```

---

## 🔑 获取 OAuth2 应用信息

### 1. 访问 Linux DO 开发者页面
- 登录 Linux DO
- 进入开发者设置页面
- 创建新的 OAuth2 应用

### 2. 配置应用信息
```
应用名称: 你的应用名称
回调 URL: http://localhost:8181/oauth2/callback
权限范围: read (基础读取权限)
```

### 3. 获取关键信息
```
CLIENT_ID: 你的客户端ID
CLIENT_SECRET: 你的客户端密钥
```

**⚠️ 重要**: 保存好这两个值，后面会用到

---

## 🛠️ 环境搭建

### 1. 创建项目目录
```bash
mkdir my-oauth-project
cd my-oauth-project
```

### 2. 创建基础文件结构
```
my-oauth-project/
├── main.ts          # 主应用文件
├── deno.json        # Deno 配置
└── README.md        # 项目说明
```

### 3. 创建 deno.json 配置文件
```json
{
  "tasks": {
    "start": "deno run --allow-net --allow-read --allow-write main.ts",
    "dev": "deno run --allow-net --allow-read --allow-write --watch main.ts"
  },
  "imports": {
    "oak": "https://deno.land/x/oak@v12.6.1/mod.ts"
  }
}
```

---

## 💻 代码集成

### 1. 创建 main.ts 文件

```typescript
import { Application, Router } from "https://deno.land/x/oak@v12.6.1/mod.ts";

const app = new Application();
const router = new Router();

// 🔧 配置你的 OAuth2 信息
const CLIENT_ID = "你的CLIENT_ID";  // 替换为实际值
const CLIENT_SECRET = "你的CLIENT_SECRET";  // 替换为实际值
const REDIRECT_URI = "http://localhost:8181/oauth2/callback";
const AUTHORIZATION_ENDPOINT = "https://connect.linux.do/oauth2/authorize";
const TOKEN_ENDPOINT = "https://connect.linux.do/oauth2/token";
const USER_ENDPOINT = "https://connect.linux.do/api/user";

// 会话存储
const sessions = new Map<string, any>();

// 工具函数
function generateState(): string {
  return crypto.randomUUID();
}

function getBasicAuth(): string {
  const auth = `${CLIENT_ID}:${CLIENT_SECRET}`;
  return btoa(auth);
}

async function getSession(ctx: any): Promise<any> {
  const sessionId = await ctx.cookies.get("session_id") || crypto.randomUUID();
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, {});
    await ctx.cookies.set("session_id", sessionId, { httpOnly: true });
  }
  return sessions.get(sessionId);
}

// 首页路由
router.get("/", async (ctx) => {
  const session = await getSession(ctx);
  const user = session.user;
  
  ctx.response.type = "text/html";
  ctx.response.body = `
    <!DOCTYPE html>
    <html>
    <head>
        <title>我的网站</title>
        <meta charset="utf-8">
        <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 0; }
            .navbar {
                background: #343a40; color: white; padding: 10px 20px;
                display: flex; justify-content: space-between; align-items: center;
            }
            .navbar .logo { font-size: 20px; font-weight: bold; }
            .navbar .user-info { display: flex; align-items: center; gap: 10px; }
            .navbar .avatar { width: 32px; height: 32px; border-radius: 50%; }
            .navbar .login-btn {
                background: #007bff; color: white; padding: 8px 16px;
                text-decoration: none; border-radius: 4px;
            }
            .container { max-width: 800px; margin: 40px auto; padding: 20px; text-align: center; }
        </style>
    </head>
    <body>
        <nav class="navbar">
            <div class="logo">🚀 我的网站</div>
            <div class="user-info">
                ${user ? `
                    <img src="${user.avatar_template}" alt="头像" class="avatar">
                    <span>${user.username}</span>
                    <a href="/logout" style="color: #dc3545; margin-left: 10px;">退出</a>
                ` : `
                    <a href="/oauth2/login" class="login-btn">登录</a>
                `}
            </div>
        </nav>
        <div class="container">
            ${user ? `
                <h1>欢迎，${user.username}！</h1>
                <p>您已成功登录</p>
            ` : `
                <h1>欢迎来到我的网站</h1>
                <p>请登录以获得完整体验</p>
            `}
        </div>
    </body>
    </html>
  `;
});

// 发起登录
router.get("/oauth2/login", async (ctx) => {
  const state = generateState();
  const session = await getSession(ctx);
  session.oauth_state = state;
  
  const authUrl = new URL(AUTHORIZATION_ENDPOINT);
  authUrl.searchParams.set("client_id", CLIENT_ID);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
  authUrl.searchParams.set("state", state);
  
  ctx.response.redirect(authUrl.toString());
});

// OAuth2 回调处理
router.get("/oauth2/callback", async (ctx) => {
  const code = ctx.request.url.searchParams.get("code");
  const state = ctx.request.url.searchParams.get("state");
  const session = await getSession(ctx);
  
  if (!code || state !== session.oauth_state) {
    ctx.response.status = 400;
    ctx.response.body = "登录失败";
    return;
  }
  
  try {
    // 获取访问令牌
    const tokenResponse = await fetch(TOKEN_ENDPOINT, {
      method: "POST",
      headers: {
        "Authorization": `Basic ${getBasicAuth()}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: code,
        redirect_uri: REDIRECT_URI,
      }),
    });
    
    const tokenData = await tokenResponse.json();
    
    // 获取用户信息
    const userResponse = await fetch(USER_ENDPOINT, {
      headers: { "Authorization": `Bearer ${tokenData.access_token}` },
    });
    
    const userData = await userResponse.json();
    
    // 保存用户信息
    session.user = userData;
    session.access_token = tokenData.access_token;
    
    // 跳转到首页
    ctx.response.redirect("/");
    
  } catch (error) {
    ctx.response.status = 500;
    ctx.response.body = "登录失败: " + error.message;
  }
});

// 退出登录
router.get("/logout", async (ctx) => {
  const sessionId = await ctx.cookies.get("session_id");
  if (sessionId) {
    sessions.delete(sessionId);
    ctx.cookies.delete("session_id");
  }
  ctx.response.redirect("/");
});

app.use(router.routes());
app.use(router.allowedMethods());

console.log("🚀 服务器启动成功！");
console.log("📍 访问地址: http://localhost:8181");

await app.listen({ port: 8181 });
```

### 2. 替换配置信息
```typescript
// 🔧 将这两行替换为你的实际值
const CLIENT_ID = "你的CLIENT_ID";
const CLIENT_SECRET = "你的CLIENT_SECRET";
```

---

## 🧪 本地测试

### 1. 启动代理服务
确保你的代理服务正在运行（如 Clash、V2Ray 等）

### 2. 设置环境变量并启动服务
```bash
# Windows PowerShell
$env:HTTP_PROXY="http://127.0.0.1:1080"
$env:HTTPS_PROXY="http://127.0.0.1:1080"
deno task dev
```

### 3. 测试流程
1. 打开浏览器访问 `http://localhost:8181`
2. 点击"登录"按钮
3. 在 Linux DO 授权页面点击"允许"
4. 检查是否成功跳转回首页并显示用户信息

### 4. 验证功能
- ✅ 顶部导航栏显示用户头像和用户名
- ✅ 登录后跳转到首页
- ✅ 退出登录功能正常
- ✅ 刷新页面保持登录状态

---

## 🌐 生产部署

### 方案1: Deno Deploy 部署（推荐）⭐

**优势**: 免费、无需代理、自动 HTTPS、全球 CDN

#### 1.1 准备代码仓库
```bash
# 将代码推送到 GitHub
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/yourusername/your-repo.git
git push -u origin main
```

#### 1.2 部署到 Deno Deploy
1. 访问 [https://dash.deno.com/](https://dash.deno.com/)
2. 使用 GitHub 账号登录
3. 点击 "New Project"
4. 选择你的 GitHub 仓库
5. 设置入口文件为 `main.ts`
6. 点击 "Deploy"

#### 1.3 获取部署地址
部署成功后，你会得到类似这样的地址：
```
https://your-project-name.deno.dev/
```

#### 1.4 更新 Linux DO OAuth2 配置 🔧
**重要步骤**：必须更新回调 URL

1. **登录 Linux DO**
2. **进入开发者设置** → OAuth2 应用管理
3. **编辑你的应用**
4. **修改回调 URL**：
   ```
   原来: http://localhost:8181/oauth2/callback
   改为: https://your-project-name.deno.dev/oauth2/callback
   ```
   **⚠️ 注意**: 必须包含完整路径 `/oauth2/callback`
5. **保存设置**

#### 1.5 测试线上应用
1. 访问你的 Deno Deploy 地址
2. 点击登录按钮
3. 在 Linux DO 授权页面点击"允许"
4. 应该成功跳转回应用并显示用户信息

#### 1.6 常见问题排查

**问题1**: 跳转到根路径而不是 `/oauth2/callback`
```
错误: https://your-app.deno.dev/?code=xxx
正确: https://your-app.deno.dev/oauth2/callback?code=xxx
```
**解决**: 确保 Linux DO 回调 URL 包含 `/oauth2/callback` 路径

**问题2**: 状态验证失败
**解决**: 清除浏览器 Cookie，重新测试

---

### 方案2: 海外服务器部署
```bash
# 无需代理，直接部署
git clone your-repo
cd your-project
deno task start
```

### 方案3: 国内服务器部署
```bash
# 需要配置代理
export HTTP_PROXY=http://your-proxy:port
export HTTPS_PROXY=http://your-proxy:port
deno task start
```

### 方案4: 使用 PM2 管理进程
```bash
# 安装 PM2
npm install -g pm2

# 启动应用
pm2 start "deno task start" --name oauth-app

# 查看状态
pm2 status

# 查看日志
pm2 logs oauth-app
```

### 方案5: 使用 Docker 部署
```dockerfile
FROM denoland/deno:1.40.0

WORKDIR /app
COPY . .

# 设置代理（如果需要）
ENV HTTP_PROXY=http://your-proxy:port
ENV HTTPS_PROXY=http://your-proxy:port

EXPOSE 8181
CMD ["task", "start"]
```

### 方案6: 域名和 HTTPS 配置
```bash
# 使用 Nginx 反向代理
server {
    listen 443 ssl;
    server_name yourdomain.com;
    
    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;
    
    location / {
        proxy_pass http://localhost:8181;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

---

## ❗ 常见问题

### 1. 网络超时问题
**症状**: `Signal timed out` 错误
**解决方案**:
```bash
# 检查代理是否正常
curl --proxy http://127.0.0.1:1080 https://linux.do

# 尝试不同的代理端口
$env:HTTP_PROXY="http://127.0.0.1:7890"
```

### 2. 状态验证失败
**症状**: `状态验证失败` 错误
**解决方案**:
```bash
# 清除浏览器 Cookie
# 重新启动服务器
# 检查系统时间是否正确
```

### 3. 端口被占用
**症状**: `Address already in use` 错误
**解决方案**:
```bash
# 查看端口占用
netstat -ano | findstr :8181

# 杀死占用进程或更换端口
```

### 4. CLIENT_ID 或 CLIENT_SECRET 错误
**症状**: `invalid_client` 错误
**解决方案**:
- 检查 CLIENT_ID 和 CLIENT_SECRET 是否正确
- 确认回调 URL 配置是否匹配
- 重新生成应用密钥

### 5. 代理配置问题
**症状**: 无法访问 Linux DO API
**解决方案**:
```bash
# 测试代理连接
curl --proxy http://127.0.0.1:1080 https://connect.linux.do

# 尝试不同代理地址
# 检查防火墙设置
```

### 6. Deno Deploy 部署问题 🆕

#### 6.1 回调 URL 路径错误
**症状**: 授权后跳转到根路径而不是 `/oauth2/callback`
```
错误跳转: https://your-app.deno.dev/?code=xxx&state=xxx
正确跳转: https://your-app.deno.dev/oauth2/callback?code=xxx&state=xxx
```
**解决方案**:
1. 检查 Linux DO OAuth2 应用配置
2. 确保回调 URL 是完整路径：`https://your-app.deno.dev/oauth2/callback`
3. 不要遗漏 `/oauth2/callback` 部分

#### 6.2 本地测试正常，线上失败
**症状**: 本地 localhost:8181 正常，但 Deno Deploy 上失败
**解决方案**:
1. **检查回调 URL 配置**:
   - 本地: `http://localhost:8181/oauth2/callback`
   - 线上: `https://your-app.deno.dev/oauth2/callback`
2. **确保 Linux DO 配置正确**:
   - 登录 Linux DO → 开发者设置 → OAuth2 应用
   - 修改回调 URL 为线上地址
   - 保存设置

#### 6.3 部署后代码没有更新
**症状**: 修改代码后，Deno Deploy 上的应用没有变化
**解决方案**:
1. **GitHub 自动部署**:
   ```bash
   git add .
   git commit -m "Update callback URL"
   git push origin main
   ```
2. **手动重新部署**:
   - 进入 Deno Deploy 控制台
   - 点击 "Redeploy" 按钮

#### 6.4 环境变量问题
**症状**: 在 Deno Deploy 上无法设置代理环境变量
**解决方案**: 
- Deno Deploy 运行在海外，无需代理
- 删除或注释掉代理相关的环境变量设置

### 7. OAuth2 流程调试 🆕

#### 7.1 授权码获取失败
**检查步骤**:
1. 确认 CLIENT_ID 正确
2. 检查授权 URL 参数:
   ```
   https://connect.linux.do/oauth2/authorize?
   client_id=YOUR_CLIENT_ID&
   response_type=code&
   redirect_uri=YOUR_CALLBACK_URL&
   state=RANDOM_STATE
   ```

#### 7.2 令牌交换失败
**检查步骤**:
1. 确认 CLIENT_SECRET 正确
2. 检查 Basic Auth 编码
3. 验证请求参数格式

#### 7.3 用户信息获取失败
**检查步骤**:
1. 确认 access_token 有效
2. 检查 Bearer Token 格式
3. 验证 API 端点 URL

---

## 🎯 集成到现有项目

### 1. Express.js 项目集成
```javascript
// 安装依赖
npm install express axios express-session

// 集成 OAuth2 路由
app.get('/oauth2/login', (req, res) => {
  // 参考上面的 Deno 代码逻辑
});
```

### 2. Next.js 项目集成
```javascript
// pages/api/auth/login.js
export default function handler(req, res) {
  // OAuth2 登录逻辑
}

// pages/api/auth/callback.js
export default function handler(req, res) {
  // OAuth2 回调处理
}
```

### 3. Vue.js/React 前端集成
```javascript
// 前端只需要跳转到登录 URL
window.location.href = '/oauth2/login';

// 后端处理 OAuth2 流程
// 前端通过 API 获取用户状态
```

---

## ✅ 检查清单

### 本地开发检查清单
- [ ] 已获取 CLIENT_ID 和 CLIENT_SECRET
- [ ] 代理服务正常运行
- [ ] 回调 URL 配置为 `http://localhost:8181/oauth2/callback`
- [ ] 环境变量设置正确
- [ ] 防火墙允许相关端口

### Deno Deploy 部署检查清单 🆕
- [ ] 代码已推送到 GitHub
- [ ] Deno Deploy 项目创建成功
- [ ] 获得部署地址（如 `https://your-app.deno.dev/`）
- [ ] **Linux DO 回调 URL 已更新为线上地址**
- [ ] 回调 URL 包含完整路径 `/oauth2/callback`
- [ ] 线上测试登录流程成功

### 生产环境检查清单
- [ ] HTTPS 证书配置（如使用自定义域名）
- [ ] 域名解析正确（如使用自定义域名）
- [ ] 监控和日志配置
- [ ] 备份和恢复策略

### 功能验证检查清单
- [ ] 首页正常显示
- [ ] 登录按钮可点击
- [ ] Linux DO 授权页面正常跳转
- [ ] 授权后正确回调到应用
- [ ] 用户信息正确显示
- [ ] 顶部导航栏显示用户头像和用户名
- [ ] 退出登录功能正常
- [ ] 刷新页面保持登录状态

---

## 🆘 获取帮助

### 问题排查步骤
1. **检查控制台日志输出**
2. **验证网络连接和代理设置**
3. **确认 OAuth2 应用配置**
4. **参考常见问题解决方案**

### 调试技巧 🆕

#### 本地调试
```bash
# 查看服务器日志
deno task dev

# 检查端口占用
netstat -ano | findstr :8181

# 测试代理连接
curl --proxy http://127.0.0.1:1080 https://linux.do
```

#### 线上调试
1. **Deno Deploy 控制台**:
   - 查看部署日志
   - 检查运行时错误
   - 监控请求状态

2. **浏览器开发者工具**:
   - Network 标签查看请求
   - Console 标签查看错误
   - Application 标签检查 Cookie

#### OAuth2 流程调试
1. **授权 URL 检查**:
   ```
   https://connect.linux.do/oauth2/authorize?
   client_id=YOUR_CLIENT_ID&
   response_type=code&
   redirect_uri=YOUR_CALLBACK_URL&
   state=RANDOM_STATE
   ```

2. **回调参数检查**:
   ```
   https://your-app.deno.dev/oauth2/callback?
   code=AUTHORIZATION_CODE&
   state=SAME_RANDOM_STATE
   ```

### 成功案例参考 🎉

**完整的成功流程**:
1. ✅ 本地开发测试通过
2. ✅ 代码推送到 GitHub
3. ✅ Deno Deploy 部署成功
4. ✅ Linux DO 回调 URL 配置正确
5. ✅ 线上登录测试成功
6. ✅ 用户界面完美显示

**最终效果**:
- 顶部导航栏显示用户头像和用户名
- 登录后自动跳转到首页
- 个人资料和退出功能正常
- 响应式设计适配各种设备

---

**🎉 恭喜！** 按照这个指南，你应该能够成功集成 Linux DO OAuth2 登录功能了！

这个指南涵盖了从零开始到生产部署的完整流程。你可以根据自己的项目需求进行相应的调整和定制。