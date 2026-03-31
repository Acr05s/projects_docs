import Database from 'better-sqlite3';
import path from 'path';

interface ProjectDB {
  db: Database.Database;
  close: () => void;
}

export function createProjectDB(projectId: string): ProjectDB {
  const dbPath = path.join(process.cwd(), 'data', 'projects', projectId, 'data.db');
  
  // 确保目录存在
  const dbDir = path.dirname(dbPath);
  require('fs').mkdirSync(dbDir, { recursive: true });
  
  const db = new Database(dbPath, { fileMustExist: false });
  initializeProjectDB(db);
  
  return {
    db,
    close: () => db.close(),
  };
}

export function getProjectDB(projectId: string): ProjectDB {
  const dbPath = path.join(process.cwd(), 'data', 'projects', projectId, 'data.db');
  
  if (!require('fs').existsSync(dbPath)) {
    throw new Error(`Project database not found for project ${projectId}`);
  }
  
  const db = new Database(dbPath);
  
  return {
    db,
    close: () => db.close(),
  };
}

function initializeProjectDB(db: Database.Database) {
  // 启用 WAL 模式以提高性能
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  
  // 创建项目配置表
  db.exec(`
    CREATE TABLE IF NOT EXISTS project_config (
      id TEXT PRIMARY KEY DEFAULT 'main',
      name TEXT NOT NULL,
      description TEXT,
      cycles TEXT NOT NULL,
      metadata TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
  
  // 创建文档需求表
  db.exec(`
    CREATE TABLE IF NOT EXISTS document_requirements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cycle TEXT NOT NULL,
      doc_name TEXT NOT NULL,
      requirement TEXT,
      attributes TEXT,
      sequence INTEGER DEFAULT 0,
      UNIQUE(cycle, doc_name)
    );
  `);
  
  // 创建文档表
  db.exec(`
    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      requirement_id INTEGER,
      doc_name TEXT NOT NULL,
      filename TEXT NOT NULL,
      original_filename TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size INTEGER,
      mime_type TEXT,
      uploaded_by TEXT NOT NULL,
      uploader_company_id TEXT NOT NULL,
      cycle TEXT NOT NULL,
      version INTEGER DEFAULT 1,
      has_signature BOOLEAN DEFAULT NULL,
      signature_confidence REAL,
      has_seal BOOLEAN DEFAULT NULL,
      seal_confidence REAL,
      signer TEXT,
      sign_date TEXT,
      doc_date TEXT,
      remarks TEXT,
      status TEXT CHECK(status IN ('draft', 'submitted', 'approved', 'rejected', 'archived')) DEFAULT 'draft',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (requirement_id) REFERENCES document_requirements(id)
    );
  `);
  
  // 创建版本历史表
  db.exec(`
    CREATE TABLE IF NOT EXISTS document_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      file_path TEXT NOT NULL,
      uploaded_by TEXT NOT NULL,
      change_reason TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (document_id) REFERENCES documents(id)
    );
  `);
  
  // 创建归档记录表
  db.exec(`
    CREATE TABLE IF NOT EXISTS archive_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id TEXT NOT NULL,
      archived_by TEXT NOT NULL,
      archive_reason TEXT,
      approval_id TEXT,
      archived_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (document_id) REFERENCES documents(id)
    );
  `);
  
  // 创建索引
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_docs_cycle ON documents(cycle);
    CREATE INDEX IF NOT EXISTS idx_docs_status ON documents(status);
    CREATE INDEX IF NOT EXISTS idx_docs_name ON documents(doc_name);
    CREATE INDEX IF NOT EXISTS idx_versions_doc ON document_versions(document_id);
  `);
}