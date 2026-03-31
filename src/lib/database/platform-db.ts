import Database from 'better-sqlite3';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'data', 'platform.db');

let db: Database.Database;

export function getPlatformDB(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH, { fileMustExist: false });
    initializeDB();
  }
  return db;
}

function initializeDB() {
  const db = getPlatformDB();
  
  // 启用 WAL 模式以提高性能
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  
  // 创建用户表
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT CHECK(role IN ('admin', 'manager', 'user')) DEFAULT 'user',
      company_id TEXT NOT NULL,
      department TEXT,
      status TEXT CHECK(status IN ('pending', 'active', 'suspended', 'archived')) DEFAULT 'pending',
      created_by TEXT,
      approved_by TEXT,
      approved_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      last_login_at TEXT
    );
  `);
  
  // 创建公司表
  db.exec(`
    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT CHECK(type IN ('party_a', 'party_b', 'supervisor', 'manager')) NOT NULL,
      code TEXT UNIQUE NOT NULL,
      contact_name TEXT,
      contact_phone TEXT,
      contact_email TEXT,
      address TEXT,
      status TEXT DEFAULT 'active',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
  
  // 创建项目索引表
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects_index (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      party_a_company_id TEXT NOT NULL,
      party_b_company_id TEXT,
      supervisor_company_id TEXT,
      manager_company_id TEXT,
      status TEXT CHECK(status IN ('active', 'archived', 'deleted')) DEFAULT 'active',
      created_by TEXT NOT NULL,
      db_path TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
  
  // 创建审计日志表
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT,
      details TEXT,
      ip_address TEXT,
      user_agent TEXT,
      timestamp TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
  
  // 创建归档审批表
  db.exec(`
    CREATE TABLE IF NOT EXISTS archive_approvals (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      requested_by TEXT NOT NULL,
      request_reason TEXT,
      status TEXT CHECK(status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
      reviewed_by TEXT,
      review_comment TEXT,
      reviewed_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
  
  // 创建通知表
  db.exec(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      related_id TEXT,
      is_read BOOLEAN DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
  
  // 创建系统配置表
  db.exec(`
    CREATE TABLE IF NOT EXISTS system_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
  
  // 创建索引
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp);
    CREATE INDEX IF NOT EXISTS idx_projects_company ON projects_index(party_a_company_id);
    CREATE INDEX IF NOT EXISTS idx_archive_approvals_status ON archive_approvals(status);
  `);
  
  // 插入默认管理员用户（如果不存在）
  const adminExists = db.prepare('SELECT id FROM users WHERE role = ?').get('admin');
  if (!adminExists) {
    const adminId = `user_${Date.now()}_admin`;
    const companyId = `company_${Date.now()}_system`;
    
    // 创建系统公司
    db.prepare(`
      INSERT INTO companies (id, name, type, code)
      VALUES (?, ?, ?, ?)
    `).run(companyId, '系统管理', 'manager', 'SYSTEM');
    
    // 创建管理员用户（密码：admin123）
    // 注意：实际部署时应使用 bcrypt 加密密码
    db.prepare(`
      INSERT INTO users (id, username, email, password_hash, role, company_id, status, approved_by, approved_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      adminId,
      'admin',
      'admin@example.com',
      '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', // admin123
      'admin',
      companyId,
      'active',
      adminId,
      new Date().toISOString()
    );
  }
}

export function closePlatformDB() {
  if (db) {
    db.close();
    db = undefined;
  }
}