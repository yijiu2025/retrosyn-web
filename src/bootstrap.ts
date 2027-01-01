/**
 * 启动编排：本地设置初始化、登录态恢复、同步引擎启动（骨架阶段占位）
 */
import { fetchEndpoint } from '@/config/endpoint';

function bootstrapApp(): void {
  // 非阻塞拉取固定公开配置，确保本机保存的云端地址跟随服务器迁移
  void fetchEndpoint();
  // 后续接入：SQLite 打开、设置加载、会话恢复、深链解析、网络监听
}

export { bootstrapApp };
