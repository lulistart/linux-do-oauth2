import { Application, Router } from "https://deno.land/x/oak@v12.6.1/mod.ts";

const app = new Application();
const router = new Router();

// OAuth2 配置
const CLIENT_ID = "hi3geJYfTotoiR5S62u3rh4W5tSeC5UG";
const CLIENT_SECRET = "VMPBVoAfOB5ojkGXRDEtzvDhRLENHpaN";
const REDIRECT_URI = "http://localhost:8181/oauth2/callback";
const AUTHORIZATION_ENDPOINT = "https://connect.linux.do/oauth2/authorize";
const TOKEN_ENDPOINT = "https://connect.linux.do/oauth2/token";
const USER_ENDPOINT = "https://connect.linux.do/api/user";

// 模拟模式开关（当网络无法访问时启用）
const DEMO_MODE = false;

// 模拟数据
const MOCK_USER_DATA = {
  id: 1189,
  username: "演示用户",
  name: "Demo User",
  avatar_template: "https://linux.do/user_avatar/linux.do/demo/288/4043_2.png",
  active: true,
  trust_level: 3,
  silenced: false,
  external_ids: null,
  api_key: "demo_api_key_abcdef123456"
};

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

// 首页路由
router.get("/", async (ctx) => {
  const session = await getSession(ctx);
  const user = session.user;
  
  ctx.response.type = "text/html";
  ctx.response.body = `
    <!DOCTYPE html>
    <html>
    <head>
        <title>${user ? '我的网站 - 已登录' : 'Linux DO OAuth2 登录示例'}</title>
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
            
            /* 演示模式提示 */
            .demo-notice {
                background: #fff3cd;
                color: #856404;
                padding: 15px;
                border-radius: 5px;
                margin: 20px 0;
                border: 1px solid #ffeaa7;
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
            <div class="logo">🚀 我的网站 (开发版)</div>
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
                    <h1>Linux DO OAuth2 登录示例</h1>
                    <p>这是一个使用 Deno 实现的 Linux DO OAuth2 登录接入示例</p>
                `}
            </div>
            
            ${!user && DEMO_MODE ? `
                <div class="demo-notice">
                    <h3>🎭 演示模式</h3>
                    <p>由于网络限制，当前运行在演示模式下。</p>
                    <p>OAuth2 流程完全正常，但使用模拟的用户数据。</p>
                </div>
            ` : ''}
            
            <div class="features">
                <div class="feature-card">
                    <h3>🔐 OAuth2 登录</h3>
                    <p>完整的 OAuth2 授权码模式实现，安全可靠的用户认证</p>
                </div>
                
                <div class="feature-card">
                    <h3>🛡️ 状态验证</h3>
                    <p>防 CSRF 攻击的状态参数验证，确保登录流程安全</p>
                </div>
                
                <div class="feature-card">
                    <h3>💾 会话管理</h3>
                    <p>安全的会话存储和管理，保持用户登录状态</p>
                </div>
                
                ${user ? `
                    <div class="feature-card">
                        <h3>👤 个人中心</h3>
                        <p>查看和管理您的个人信息，自定义您的使用体验</p>
                    </div>
                ` : ''}
            </div>
            
            ${!user ? `
                <div style="text-align: center; margin-top: 40px;">
                    <h3>✨ 功能说明</h3>
                    <ul style="text-align: left; display: inline-block;">
                        <li>点击登录按钮跳转到 Linux DO 授权页面</li>
                        <li>授权后自动获取用户信息并显示</li>
                        <li>支持会话管理和状态验证</li>
                        <li>${DEMO_MODE ? '演示模式：使用模拟数据' : '真实模式：连接 Linux DO API'}</li>
                    </ul>
                </div>
            ` : ''}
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
  
  console.log("生成登录状态:", { state, mode: DEMO_MODE ? "演示模式" : "真实模式" });
  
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
  
  console.log("回调参数:", { code: code?.substring(0, 20) + "...", state });
  
  const session = await getSession(ctx);
  const sessionState = session.oauth_state;
  
  console.log("会话状态:", { sessionState, receivedState: state });
  
  if (!code) {
    ctx.response.status = 400;
    ctx.response.body = "缺少授权码";
    return;
  }
  
  if (state !== sessionState) {
    ctx.response.status = 401;
    ctx.response.type = "text/html";
    ctx.response.body = `
      <!DOCTYPE html>
      <html>
      <head>
          <title>状态验证失败</title>
          <meta charset="utf-8">
          <style>
              body { font-family: Arial, sans-serif; max-width: 800px; margin: 50px auto; padding: 20px; text-align: center; }
              .error { background: #f8d7da; color: #721c24; padding: 20px; border-radius: 5px; margin: 20px 0; }
              .btn { background: #007bff; color: white; padding: 8px 16px; text-decoration: none; border-radius: 3px; }
          </style>
      </head>
      <body>
          <h1>❌ 状态验证失败</h1>
          <div class="error">
              <p>OAuth2 状态参数验证失败</p>
              <p>接收到的状态: ${state}</p>
              <p>会话中的状态: ${sessionState}</p>
          </div>
          <a href="/" class="btn">重新开始登录</a>
      </body>
      </html>
    `;
    return;
  }
  
  try {
    let userData;
    
    if (DEMO_MODE) {
      // 模拟模式：使用模拟数据
      console.log("🎭 模拟模式：使用模拟的用户数据");
      await new Promise(resolve => setTimeout(resolve, 1000)); // 模拟网络延迟
      userData = MOCK_USER_DATA;
    } else {
      // 真实模式：调用 Linux DO API
      console.log("发送令牌请求...");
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
        signal: AbortSignal.timeout(10000),
      });
      
      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text();
        throw new Error(`获取令牌失败: ${tokenResponse.status} - ${errorText}`);
      }

      const tokenData = await tokenResponse.json();
      const accessToken = tokenData.access_token;
      
      const userResponse = await fetch(USER_ENDPOINT, {
        headers: { "Authorization": `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10000),
      });
      
      if (!userResponse.ok) {
        const errorText = await userResponse.text();
        throw new Error(`获取用户信息失败: ${userResponse.status} - ${errorText}`);
      }

      userData = await userResponse.json();
    }
    
    // 保存用户信息到会话
    session.user = userData;
    session.access_token = "mock_token_123";
    
    console.log("✅ 登录成功:", userData.username);
    
    // 登录成功后跳转到首页
    ctx.response.redirect("/");
    
  } catch (error) {
    console.error("OAuth2 回调处理错误:", error);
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
            .demo-badge {
                background: #28a745;
                color: white;
                padding: 4px 8px;
                border-radius: 3px;
                font-size: 12px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>个人资料 ${DEMO_MODE ? '<span class="demo-badge">演示模式</span>' : ''}</h1>
            <div class="profile">
                <img src="${user.avatar_template}" alt="头像" class="avatar">
                <div class="info-item"><strong>用户名：</strong> ${user.username}</div>
                <div class="info-item"><strong>显示名称：</strong> ${user.name || '未设置'}</div>
                <div class="info-item"><strong>用户ID：</strong> ${user.id}</div>
                <div class="info-item"><strong>信任等级：</strong> ${user.trust_level}</div>
                <div class="info-item"><strong>账号状态：</strong> ${user.active ? '✅ 活跃' : '❌ 非活跃'}</div>
                <div class="info-item"><strong>是否被禁言：</strong> ${user.silenced ? '🔇 是' : '🔊 否'}</div>
                ${user.api_key ? `<div class="info-item"><strong>API Key：</strong> ${user.api_key.substring(0, 20)}...</div>` : ''}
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

console.log("🚀 Linux DO OAuth2 示例服务器启动成功！");
console.log("📍 访问地址: http://localhost:8181");
console.log("🔗 登录地址: http://localhost:8181/oauth2/login");
console.log(`🎭 运行模式: ${DEMO_MODE ? "演示模式（使用模拟数据）" : "真实模式（连接 Linux DO API）"}`);

await app.listen({ port: 8181 });