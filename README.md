# 物业管理系统 (Smart Commune)

一款基于 C 语言高性能后端与现代 React 前端构建的智慧物业管理系统。专为中小型社区设计，提供住户管理、房型设置、费用计算、报修投诉等一站式服务。

## 🛠 技术栈
- **Frontend**: React + Tailwind CSS + Lucide Icons + Vite (现代响应式 UI)
- **Backend**: C Language - 基于 `libmicrohttpd` 实现的高性能微服务后端
- **DB**: Binary File System - 基于二进制文件与 CRC32 校检的本地持久化存储 (无需额外安装数据库)
- **Deployment**: Docker Compose (一键化环境部署)

## 🚀 快速启动 (Docker)
1. **环境准备**：确保你的机器已安装并运行 Docker Desktop。
2. **启动项目**：在项目根根目录打开终端，执行：
   ```bash
   docker compose up --build
   ```
3. **初始化数据** (可选但强烈推荐)：在启动成功后，打开另一个终端窗口执行：
   ```bash
   bash seed_data.sh
   ```
   *该脚本将自动初始化 10 户住户、8 辆车辆及对应的报修和缴费记录，方便学习使用。*
4. **访问链接**：
   - 前端门户：[http://localhost:3000](http://localhost:3000) (管理员/住户公用登录)
   - 后端 API 地址：[http://localhost:8000/api](http://localhost:8000/api)

## 🧪 测试账号 (如有)
- **管理员 (Admin)**
  - 用户名: `admin`
  - 密码: `password123`
  - *权限：拥有最高管理权限，可修改小区全局配置、处理全区业务。*
- **住户 (Resident)** - *需先使用上述脚本初始化数据*
  - 用户名: `A-201` (房号)
  - 密码: `password123` (默认初始密码)
  - *权限：查看个人账单、车辆信息、提交报修/投诉建议。*

## 📸 功能介绍

### 1. 管理员仪表盘 (Admin Dashboard)
实时统计小区内的重点指标，包括住户总数、车辆留存、以及当前待处理的服务申请。
![管理概览](/Users/lh/.gemini/antigravity/brain/f6c03f91-b6e5-4d1c-a98f-be505e8b6370/admin_dashboard_counts_1771176022940.png)

### 2. 小区配置 (Community Config)
精细化管理社区资料，包括社区名称、楼宇统计、绿化率，以及动态管理的配套设施（支持增删改查）。
![小区配置](/Users/lh/.gemini/antigravity/brain/f6c03f91-b6e5-4d1c-a98f-be505e8b6370/supporting_facilities_add_button_1771179015599.png)

### 3. 住户与报修系统 (Resident Services)
住户可以随时通过个人端查看物业费余额、管理自有车辆，并一键提交报修申请，实时追踪物业处理进度。
![住户端](/Users/lh/.gemini/antigravity/brain/f6c03f91-b6e5-4d1c-a98f-be505e8b6370/resident_dashboard_1771177319672.png)

### 4. 车辆与房型管理
系统支持车牌校验及房型面积联动逻辑，确保物业费计算准确无误。
![人员管理](/Users/lh/.gemini/antigravity/brain/f6c03f91-b6e5-4d1c-a98f-be505e8b6370/resident_family_member_added_1771176818871.png)

---
*注：本项目仅供学习与交流使用。如需进一步开发或有任何疑问，请查阅 [walkthrough.md](file:///Users/lh/.gemini/antigravity/brain/f6c03f91-b6e5-4d1c-a98f-be505e8b6370/walkthrough.md) 了解开发详情。*
