# Linux DO OAuth2 - 生产版本

这是 Linux DO OAuth2 登录系统的生产环境版本，具有智能代理检测和网络重试功能。

## 🚀 快速开始

```bash
# 启动服务器
deno task start

# 开发模式（热重载）
deno task dev
```

## 📁 文件结构

```
production/
├── main.ts          # 主应用文件
├── deno.json        # Deno 配置 + 应用配置
└── README.md        # 说明文档
```

## ⚙️ 配置说明

所有配置都在 `deno.json` 文件中：

### OAuth2 配置
```json
"oauth": {
  "clientId": "你的客户端ID",
  "clientSecret": "你的客户端密钥", 
  "redirectUri": "http://localhost:8000/oauth2/callback"
}
```

### 代理配置
```json
"proxy": {
  "enabled": true,           // 是否启用代理
  "urls": [                  // 代理地址列表
    "http://127.0.0.1:1080",
    "http://127.0.0.1:7890"
  ],
  "timeout": 10000          // 请求超时时间(ms)
}
```

### 服务器配置
```json
"port": 8000                // 服务器端口
```

## 🌐 部署环境

### 海外服务器部署
```json
"proxy": {
  "enabled": false          // 禁用代理，直连访问
}
```

### 国内服务器部署
```json
"proxy": {
  "enabled": true,          // 启用代理
  "urls": ["http://your-proxy:port"]
}
```

## ✨ 功能特点

- 🔄 **智能代理检测** - 自动测试并选择可用代理
- 🌐 **多代理支持** - 支持配置多个代理地址轮询
- 🔁 **网络重试机制** - 请求失败时自动重试
- ⚡ **生产环境优化** - 更好的错误处理和日志
- 🛡️ **安全会话管理** - 防 CSRF 攻击的状态验证
- 📱 **响应式界面** - 适配各种设备

## 🔧 自定义配置

1. **修改端口**：编辑 `deno.json` 中的 `port` 字段
2. **添加代理**：在 `proxy.urls` 数组中添加新的代理地址
3. **禁用代理**：设置 `proxy.enabled: false`
4. **调整超时**：修改 `proxy.timeout` 值

## 🚀 部署到生产环境

### 使用 PM2
```bash
pm2 start "deno task start" --name linux-do-oauth
```

### 使用 Docker
```dockerfile
FROM denoland/deno:1.40.0
WORKDIR /app
COPY . .
EXPOSE 8000
CMD ["task", "start"]
```

### 使用 Systemd
```ini
[Unit]
Description=Linux DO OAuth2 Service
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/path/to/production
ExecStart=/usr/local/bin/deno task start
Restart=always

[Install]
WantedBy=multi-user.target
```

## 📊 监控和日志

应用会输出详细的日志信息：
- 🔍 代理检测结果
- 🔐 登录状态生成
- 📨 OAuth2 回调处理
- ✅ 用户登录成功
- ❌ 错误信息和重试

## 🔒 安全建议

1. **HTTPS 部署** - 生产环境务必使用 HTTPS
2. **环境变量** - 敏感信息使用环境变量
3. **防火墙** - 限制不必要的端口访问
4. **日志监控** - 监控异常登录和错误

## 🆘 故障排除

### 代理连接失败
- 检查代理地址是否正确
- 确认代理服务是否运行
- 尝试添加多个备用代理

### 令牌获取失败
- 检查 CLIENT_ID 和 CLIENT_SECRET
- 确认 REDIRECT_URI 配置正确
- 查看网络连接状态

### 会话状态验证失败
- 清除浏览器 Cookie
- 检查服务器时间同步
- 确认会话存储正常