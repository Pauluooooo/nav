// functions/_middleware.js

import { DB_SCHEMA, SCHEMA_VERSION } from './constants';

export function normalizeSortOrder(val) {
  const num = Number(val);
  return Number.isFinite(num) ? num : 9999;
}

export function isSubmissionEnabled(env) {
  // Convert to string to handle both boolean `true` from toml and string 'true' from secrets
  return String(env.ENABLE_PUBLIC_SUBMISSION) === 'true';
}

export async function isAdminAuthenticated(request, env) {
  const cookie = request.headers.get('Cookie');
  if (!cookie) return false;
  
  const match = cookie.match(/admin_session=([^;]+)/);
  if (!match) return false;
  
  const token = match[1];
  const session = await env.NAV_AUTH.get(`session_${token}`);
  
  return Boolean(session);
}

export function errorResponse(message, status) {
  return new Response(JSON.stringify({ code: status, message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function getHomeCacheKeys(env) {
  const keys = new Set(['home_html_public', 'home_html_private']);
  const rawCommitSha = String(env?.CF_PAGES_COMMIT_SHA || '').trim();
  if (rawCommitSha) {
    const deploymentTag = rawCommitSha
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 16);
    if (deploymentTag) {
      keys.add(`home_html_${deploymentTag}_public`);
      keys.add(`home_html_${deploymentTag}_private`);
    }
  }
  return Array.from(keys);
}

export async function clearHomeCache(env) {
  if (!env?.NAV_AUTH) return;
  try {
    await Promise.all(getHomeCacheKeys(env).map(key => env.NAV_AUTH.delete(key)));
    console.log('Home cache cleared');
  } catch (e) {
    console.error('Failed to clear home cache:', e);
  }
}

function shouldInvalidateHomeCache(request, response) {
  if (!response || response.status < 200 || response.status >= 300) return false;
  const method = String(request.method || 'GET').toUpperCase();
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return false;

  const pathname = new URL(request.url).pathname;
  if (pathname === '/api/cache/clear') return false;

  const homepageMutationPrefixes = [
    '/api/config',
    '/api/categories',
    '/api/settings',
    '/api/bookmark-order',
    '/api/update-description',
    '/api/pending'
  ];

  return homepageMutationPrefixes.some(prefix =>
    pathname === prefix || pathname.startsWith(prefix + '/')
  );
}

// DB_SCHEMA and SCHEMA_VERSION are imported from constants.js

let dbInitialized = false;

async function initializeDb(db, kv) {
  if (dbInitialized) return;

  // 检查 KV 缓存，如果已经迁移过，说明表结构已就绪，跳过初始化
  if (kv) {
    try {
      const migrated = await kv.get(`schema_migrated_${SCHEMA_VERSION}`);
      if (migrated) {
        dbInitialized = true;
        return;
      }
    } catch (e) {
      // KV 读取失败不应阻塞，继续尝试数据库初始化
      console.warn("KV check failed:", e);
    }
  }

  try {
    console.log("Initializing database...");
    const statements = DB_SCHEMA.split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0);
      
    const preparedStatements = statements.map(stmt => db.prepare(stmt));
    
    await db.batch(preparedStatements);
    
    // 3. 标记初始化完成
    dbInitialized = true;
    if (kv) {
      // 标记迁移完成（永久缓存，直到 SCHEMA_VERSION 变更）
      await kv.put(`db_init_${SCHEMA_VERSION}`, 'true');
      // 同时写入 schema_migrated 标记，避免 index.js 重复检查
      await kv.put(`schema_migrated_${SCHEMA_VERSION}`, 'true');
    }
    console.log("Database initialized successfully.");
  } catch (e) {
    console.error("Database initialization failed:", e);
    // 初始化失败时,我们只记录错误并继续,以防影响正常请求
  }
}

// 导出中间件(可选,用于添加全局逻辑)
export async function onRequest(context) {
  // Icon responses are served from the edge cache and never need D1/KV initialization.
  if (new URL(context.request.url).pathname === '/api/icon') {
    return context.next();
  }

  // 在每个请求开始时检查并初始化数据库
  if (context.env.NAV_DB) {
    await initializeDb(context.env.NAV_DB, context.env.NAV_AUTH);
  }
  
  // Run the route, then invalidate the current deployment's homepage cache
  // after successful writes that can change visible homepage data.
  const response = await context.next();
  if (shouldInvalidateHomeCache(context.request, response)) {
    context.waitUntil(clearHomeCache(context.env));
  }
  return response;
}
