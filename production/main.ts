import { Application, Router } from "https://deno.land/x/oak@v12.6.1/mod.ts";

// 读取配置文件
const config = JSON.parse(await Deno.readTextFile("./deno.json"));

const app = new Application();
const router = new Router();

// OAuth2 配置
const CLIENT_ID = config.oauth.clientId;
const CLIENT_SECRET = config.oauth.clientSecret;
const REDIRECT_URI = config.oauth.redirectUri;
const AUTHORIZATION_ENDPOINT = "https://connect.linux.do/oauth2/authorize";
const TOKEN_ENDPOINT = "https://connect.linux.do/oauth2/token";
const USER_ENDPOINT = "https://connect.linux.do/api/user";

// 代理配置
const PROXY_ENABLED = config.proxy?.enabled || false;
const PROXY_URLS = config.proxy?.urls || [];
const PROXY_TIMEOUT = config.proxy?.timeout || 10000;

// 简单的内存会话存储
const sessions = new Map<string, any>();

// 生成随机状态值
function generateState(): string {
  return crypto.randomUUID();
}

// Base64 编码认证信息
function getBasicAuth(): string {
  const auth = `${CLIENT_ID}:${CLIENT_SECRET}`;
  return btoa(auth);
}

// 获取或创建会话
async function getSession(ctx: any): Promise<any> {
  const sessionId = await ctx.cookies.get("session_id") || crypto.randomUUID();
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, {});
    await ctx.cookies.set("session_id", sessionId, { httpOnly: true });
  }
  return sessions.get(sessionId);
}

// 检测可用代理
async function findWorkingProxy(): Promise<string | null> {
  if (!PROXY_ENABLED || PROXY_URLS.length === 0) return null;
  
  for (const proxyUrl of PROXY_URLS) {
    try {
      console.log(`🔍 测试代理: ${proxyUrl}`);
      
      // 设置代理环境变量
      Deno.env.set("HTTP_PROXY", proxyUrl);
      Deno.env.set("HTTPS_PROXY", proxyUrl);
      
      // 测试连接
      const testResponse = await fetch("https://connect.linux.do/oauth2/authorize", {
        method: "HEAD",
        signal: AbortSignal.timeout(5000)
      });
      
      if (testResponse.ok || testResponse.status === 405) {
        console.log(`✅ 代理可用: ${proxyUrl}`);
        return proxyUrl;
      }
    } catch (error) {
      console.log(`❌ 代理不可用: ${proxyUrl}`);
      continue;
    }
  }
  
  console.log("⚠️ 所有代理都不可用，尝试直连");
  Deno.env.delete("HTTP_PROXY");
  Deno.env.delete("HTTPS_PROXY");
  return null;
}

// 带重试的 fetch 函数
async function fetchWithRetry(url: string, options: RequestInit, maxRetries = 3): Promise<Response> {
  let lastError;
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      if (i === 1) await findWorkingProxy(); // 第一次重试时检测代理
      
      const response = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(PROXY_TIMEOUT)
      });
      
      return response;
    } catch (error) {
      lastError = error;
      console.log(`请求失败 (尝试 ${i + 1}/${maxRetries}): ${error.message}`);
      
      if (i < maxRetries - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
      }
    }
  }
  
  throw lastError;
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
        <title>${user ? '我的网站 - 已登录' : 'Linux DO OAuth2 登录'}</title>
        <meta charset="utf-8">
        <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 0; }
            
            /* 顶部导航栏 */
            .navbar {
                background: #343a40;
                color: white;
                padding: 10px 20px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            }
            
            .navbar .logo {
                font-size: 20px;
                font-weight: bold;
            }
            
            .navbar .user-info {
                display: flex;
                align-items: center;
                gap: 10px;
            }
            
            .navbar .avatar {
                width: 32px;
                height: 32px;
                border-radius: 50%;
                border: 2px solid #fff;
            }
            
            .navbar .username {
                font-weight: 500;
            }
            
            .navbar .login-btn {
                background: #007bff;
                color: white;
                padding: 8px 16px;
                text-decoration: none;
                border-radius: 4px;
                font-size: 14px;
            }
            
            .navbar .login-btn:hover { background: #0056b3; }
            
            .navbar .logout-btn {
                background: #dc3545;
                color: white;
                padding: 6px 12px;
                text-decoration: none;
                border-radius: 4px;
                font-size: 12px;
                margin-left: 10px;
            }
            
            .navbar .logout-btn:hover { background: #c82333; }
            
            /* 主要内容区域 */
            .container {
                max-width: 1200px;
                margin: 0 auto;
                padding: 40px 20px;
            }
            
            .welcome-section {
                text-align: center;
                margin-bottom: 40px;
            }
            
            .welcome-section h1 {
                color: #333;
                margin-bottom: 10px;
            }
            
            .welcome-section p {
                color: #666;
                font-size: 16px;
            }
            
            /* 功能卡片 */
            .features {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
                gap: 20px;
                margin-top: 40px;
            }
            
            .feature-card {
                background: #f8f9fa;
                padding: 30px;
                border-radius: 8px;
                text-align: center;
                border: 1px solid #e9ecef;
            }
            
            .feature-card h3 {
                color: #333;
                margin-bottom: 15px;
            }
            
            .feature-card p {
                color: #666;
                line-height: 1.6;
            }
            
            /* 配置信息 */
            .config-info {
                background: #e7f3ff;
                color: #0066cc;
                padding: 20px;
                border-radius: 8px;
                margin: 30px 0;
                border: 1px solid #b3d9ff;
            }
            
            .config-info h3 {
                margin-top: 0;
            }
            
            /* 响应式设计 */
            @media (max-width: 768px) {
                .navbar {
                    flex-direction: column;
                    gap: 10px;
                    text-align: center;
                }
                
                .container {
                    padding: 20px 15px;
                }
                
                .features {
                    grid-template-columns: 1fr;
                }
            }
        </style>
    </head>
    <body>
        <!-- 顶部导航栏 -->
        <nav class="navbar">
            <div class="logo">🚀 我的网站</div>
            <div class="user-info">
                ${user ? `
                    <img src="${user.avatar_template}" alt="头像" class="avatar">
                    <span class="username">${user.username}</span>
                    <a href="/profile" class="login-btn" style="background: #28a745;">个人资料</a>
                    <a href="/logout" class="logout-btn">退出</a>
                ` : `
                    <a href="/oauth2/login" class="login-btn">使用 Linux DO 登录</a>
                `}
            </div>
        </nav>
        
        <!-- 主要内容 -->
        <div class="container">
            <div class="welcome-section">
                ${user ? `
                    <h1>欢迎回来，${user.username}！</h1>
                    <p>您已成功登录，可以使用所有功能了</p>
                ` : `
                    <h1>欢迎来到我的网站</h1>
                    <p>请使用 Linux DO 账号登录以获得完整体验</p>
                `}
            </div>
            
            ${!user ? `
                <div class="config-info">
                    <h3>🔧 系统配置</h3>
                    <p><strong>代理模式:</strong> ${PROXY_ENABLED ? '✅ 启用' : '❌ 禁用'}</p>
                    <p><strong>代理数量:</strong> ${PROXY_URLS.length} 个</p>
                    <p><strong>超时设置:</strong> ${PROXY_TIMEOUT}ms</p>
                </div>
            ` : ''}
            
            <div class="features">
                <div class="feature-card">
                    <h3>🔐 安全登录</h3>
                    <p>使用 Linux DO OAuth2 进行安全认证，保护您的账户信息</p>
                </div>
                
                <div class="feature-card">
                    <h3>🌐 智能代理</h3>
                    <p>自动检测可用代理，确保在各种网络环境下都能正常访问</p>
                </div>
                
                <div class="feature-card">
                    <h3>📱 响应式设计</h3>
                    <p>完美适配桌面和移动设备，随时随地享受最佳体验</p>
                </div>
                
                ${user ? `
                    <div class="feature-card">
                        <h3>👤 个人中心</h3>
                        <p>查看和管理您的个人信息，自定义您的使用体验</p>
                    </div>
                ` : ''}
            </div>
        </div>
    </body>
    </html>
  `;
});

// 发起 OAuth2 登录
router.get("/oauth2/login", async (ctx) => {
  const state = generateState();
  const session = await getSession(ctx);
  session.oauth_state = state;
  
  console.log("🔐 生成登录状态:", state);
  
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
  
  console.log("📨 收到回调:", { code: code?.substring(0, 20) + "...", state });
  
  const session = await getSession(ctx);
  const sessionState = session.oauth_state;
  
  if (!code) {
    ctx.response.status = 400;
    ctx.response.body = "❌ 缺少授权码";
    return;
  }
  
  if (state !== sessionState) {
    ctx.response.status = 401;
    ctx.response.body = "❌ 状态验证失败";
    return;
  }
  
  try {
    // 获取访问令牌
    console.log("🔄 发送令牌请求...");
    const tokenResponse = await fetchWithRetry(TOKEN_ENDPOINT, {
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
    
    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      throw new Error(`获取令牌失败: ${tokenResponse.status} - ${errorText}`);
    }

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;
    
    console.log("👤 获取用户信息...");
    const userResponse = await fetchWithRetry(USER_ENDPOINT, {
      headers: { "Authorization": `Bearer ${accessToken}` },
    });
    
    if (!userResponse.ok) {
      const errorText = await userResponse.text();
      throw new Error(`获取用户信息失败: ${userResponse.status} - ${errorText}`);
    }

    const userData = await userResponse.json();
    
    // 保存用户信息到会话
    session.user = userData;
    session.access_token = accessToken;
    
    console.log("✅ 登录成功:", userData.username);
    
    // 登录成功后跳转到首页
    ctx.response.redirect("/");
    
  } catch (error) {
    console.error("❌ OAuth2 回调处理错误:", error);
    ctx.response.status = 500;
    ctx.response.type = "text/html";
    ctx.response.body = `
      <!DOCTYPE html>
      <html>
      <head>
          <title>登录失败</title>
          <meta charset="utf-8">
          <style>
              body { font-family: Arial, sans-serif; max-width: 800px; margin: 50px auto; padding: 20px; text-align: center; }
              .error { background: #f8d7da; color: #721c24; padding: 20px; border-radius: 5px; margin: 20px 0; }
              .btn { background: #007bff; color: white; padding: 8px 16px; text-decoration: none; border-radius: 3px; }
          </style>
      </head>
      <body>
          <h1>❌ 登录失败</h1>
          <div class="error">
              <p><strong>错误信息:</strong> ${error.message}</p>
              <p>请检查网络连接或代理设置</p>
          </div>
          <a href="/" class="btn">重新开始登录</a>
      </body>
      </html>
    `;
  }
});

// 个人资料页面
router.get("/profile", async (ctx) => {
  const session = await getSession(ctx);
  const user = session.user;
  
  if (!user) {
    ctx.response.redirect("/");
    return;
  }
  
  ctx.response.type = "text/html";
  ctx.response.body = `
    <!DOCTYPE html>
    <html>
    <head>
        <title>个人资料 - Linux DO OAuth2</title>
        <meta charset="utf-8">
        <style>
            body { font-family: Arial, sans-serif; max-width: 800px; margin: 50px auto; padding: 20px; }
            .container { text-align: center; }
            .profile { 
                background: #f8f9fa; 
                padding: 30px; 
                border-radius: 10px; 
                margin: 20px 0; 
                text-align: left;
            }
            .avatar { 
                width: 100px; 
                height: 100px; 
                border-radius: 50%; 
                margin: 10px 0;
                display: block;
                margin-left: auto;
                margin-right: auto;
            }
            .btn { 
                background: #007bff; 
                color: white; 
                padding: 8px 16px; 
                text-decoration: none; 
                border-radius: 3px; 
                margin: 5px;
            }
            .btn:hover { background: #0056b3; }
            .info-item { margin: 10px 0; padding: 10px; background: white; border-radius: 5px; }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>👤 个人资料</h1>
            <div class="profile">
                <img src="${user.avatar_template}" alt="头像" class="avatar">
                <div class="info-item"><strong>用户名：</strong> ${user.username}</div>
                <div class="info-item"><strong>显示名称：</strong> ${user.name || '未设置'}</div>
                <div class="info-item"><strong>用户ID：</strong> ${user.id}</div>
                <div class="info-item"><strong>信任等级：</strong> ${user.trust_level}</div>
                <div class="info-item"><strong>账号状态：</strong> ${user.active ? '✅ 活跃' : '❌ 非活跃'}</div>
                <div class="info-item"><strong>是否被禁言：</strong> ${user.silenced ? '🔇 是' : '🔊 否'}</div>
            </div>
            <a href="/" class="btn">返回首页</a>
            <a href="/logout" class="btn" style="background: #dc3545;">退出登录</a>
        </div>
    </body>
    </html>
  `;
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

// API 路由 - 获取当前用户信息
router.get("/api/user", async (ctx) => {
  const session = await getSession(ctx);
  const user = session.user;
  
  if (!user) {
    ctx.response.status = 401;
    ctx.response.body = { error: "未登录" };
    return;
  }
  
  ctx.response.body = user;
});

app.use(router.routes());
app.use(router.allowedMethods());

// 启动时检测网络环境
console.log("🚀 Linux DO OAuth2 生产版启动中...");
console.log("🔍 检测网络环境...");

if (PROXY_ENABLED) {
  const workingProxy = await findWorkingProxy();
  if (workingProxy) {
    console.log(`✅ 使用代理: ${workingProxy}`);
  } else {
    console.log("⚠️ 代理检测失败，使用直连");
  }
} else {
  console.log("🌐 直连模式");
}

const port = config.port || 8000;
console.log(`📍 访问地址: http://localhost:${port}`);
console.log(`🔗 登录地址: http://localhost:${port}/oauth2/login`);

await app.listen({ port });