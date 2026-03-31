import { NextRequest, NextResponse } from 'next/server';
import { getPlatformDB } from '@/lib/database/platform-db';
import { verifyToken } from '@/lib/auth/jwt';

export async function GET(request: NextRequest) {
  try {
    // 验证用户身份
    const token = request.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json(
        { success: false, error: '未登录' },
        { status: 401 }
      );
    }

    const user = verifyToken(token);
    const db = await getPlatformDB();

    return new Promise((resolve) => {
      // 根据用户角色获取项目列表
      let query = `
        SELECT p.*, c.name as company_name
        FROM projects_index p
        LEFT JOIN companies c ON p.party_a_company_id = c.id
        WHERE p.status = 'active'
      `;
      const params: any[] = [];

      // 非管理员用户只能看到自己公司的项目
      if (user.role !== 'admin') {
        query += ` AND (
          p.party_a_company_id = ? OR
          p.party_b_company_id = ? OR
          p.supervisor_company_id = ? OR
          p.manager_company_id = ?
        )`;
        params.push(user.company_id, user.company_id, user.company_id, user.company_id);
      }

      query += ' ORDER BY p.created_at DESC';

      db.all(query, params, (err, rows) => {
        if (err) {
          console.error('Database error:', err);
          resolve(NextResponse.json(
            { success: false, error: '获取项目列表失败' },
            { status: 500 }
          ));
          return;
        }

        resolve(NextResponse.json({
          success: true,
          data: rows,
        }));
      });
    });
  } catch (error) {
    console.error('Get projects error:', error);
    return NextResponse.json(
      { success: false, error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // 验证用户身份
    const token = request.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json(
        { success: false, error: '未登录' },
        { status: 401 }
      );
    }

    const user = verifyToken(token);
    const body = await request.json();
    const { name, description, cycles, requirements } = body;

    if (!name || !cycles || !Array.isArray(cycles)) {
      return NextResponse.json(
        { success: false, error: '缺少必要参数' },
        { status: 400 }
      );
    }

    const db = await getPlatformDB();
    const projectId = `proj_${Date.now()}`;
    const dbPath = `data/projects/${projectId}/data.db`;

    return new Promise((resolve) => {
      // 创建项目索引
      db.run(
        `INSERT INTO projects_index (id, name, party_a_company_id, created_by, db_path)
         VALUES (?, ?, ?, ?, ?)`,
        [projectId, name, user.company_id, user.id, dbPath],
        async (err) => {
          if (err) {
            console.error('Database error:', err);
            resolve(NextResponse.json(
              { success: false, error: '创建项目失败' },
              { status: 500 }
            ));
            return;
          }

          // 创建项目数据库
          try {
            const { createProjectDB } = await import('@/lib/database/project-db');
            const projectDB = await createProjectDB(projectId);

            // 插入项目配置
            projectDB.db.run(
              'INSERT INTO project_config (id, name, description, cycles, metadata) VALUES (?, ?, ?, ?, ?)',
              ['main', name, description || '', JSON.stringify(cycles), '{}'],
              (err) => {
                if (err) {
                  console.error('Project config error:', err);
                }

                // 插入文档需求
                if (requirements && Array.isArray(requirements)) {
                  const stmt = projectDB.db.prepare(
                    'INSERT INTO document_requirements (cycle, doc_name, requirement, attributes, sequence) VALUES (?, ?, ?, ?, ?)'
                  );

                  requirements.forEach((req: any, index: number) => {
                    stmt.run(
                      req.cycle,
                      req.doc_name,
                      req.requirement || '',
                      JSON.stringify(req.attributes || []),
                      index
                    );
                  });

                  stmt.finalize();
                }

                projectDB.close();

                resolve(NextResponse.json({
                  success: true,
                  data: {
                    id: projectId,
                    name,
                    db_path: dbPath,
                  },
                }));
              }
            );
          } catch (error) {
            console.error('Create project DB error:', error);
            resolve(NextResponse.json(
              { success: false, error: '创建项目数据库失败' },
              { status: 500 }
            ));
          }
        }
      );
    });
  } catch (error) {
    console.error('Create project error:', error);
    return NextResponse.json(
      { success: false, error: '服务器内部错误' },
      { status: 500 }
    );
  }
}