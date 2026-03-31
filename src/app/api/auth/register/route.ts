import { NextRequest, NextResponse } from 'next/server';
import { getPlatformDB } from '@/lib/database/platform-db';
import { hashPassword } from '@/lib/auth/password';
import { z } from 'zod';

const registerSchema = z.object({
  username: z.string().min(3, '用户名至少3个字符'),
  email: z.string().email('请输入有效的邮箱地址'),
  password: z.string().min(6, '密码至少6个字符'),
  companyName: z.string().min(2, '公司名称至少2个字符'),
  companyType: z.enum(['party_a', 'party_b', 'supervisor', 'manager']),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // 验证输入数据
    const result = registerSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error.errors[0].message },
        { status: 400 }
      );
    }

    const { username, email, password, companyName, companyType } = result.data;
    const db = await getPlatformDB();

    return new Promise((resolve) => {
      // 检查用户名是否已存在
      db.get('SELECT id FROM users WHERE username = ?', [username], async (err, row) => {
        if (err) {
          resolve(NextResponse.json(
            { success: false, error: '服务器内部错误' },
            { status: 500 }
          ));
          return;
        }

        if (row) {
          resolve(NextResponse.json(
            { success: false, error: '用户名已存在' },
            { status: 400 }
          ));
          return;
        }

        // 检查邮箱是否已存在
        db.get('SELECT id FROM users WHERE email = ?', [email], async (err, row) => {
          if (err) {
            resolve(NextResponse.json(
              { success: false, error: '服务器内部错误' },
              { status: 500 }
            ));
            return;
          }

          if (row) {
            resolve(NextResponse.json(
              { success: false, error: '邮箱已被注册' },
              { status: 400 }
            ));
            return;
          }

          // 创建公司
          const companyId = `company_${Date.now()}`;
          const companyCode = companyName.toLowerCase().replace(/\s+/g, '_');

          db.run(
            'INSERT INTO companies (id, name, type, code) VALUES (?, ?, ?, ?)',
            [companyId, companyName, companyType, companyCode],
            async (err) => {
              if (err) {
                resolve(NextResponse.json(
                  { success: false, error: '创建公司失败' },
                  { status: 500 }
                ));
                return;
              }

              // 创建用户
              const userId = `user_${Date.now()}`;
              const passwordHash = await hashPassword(password);

              db.run(
                `INSERT INTO users (id, username, email, password_hash, role, company_id, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [userId, username, email, passwordHash, 'user', companyId, 'pending'],
                (err) => {
                  if (err) {
                    resolve(NextResponse.json(
                      { success: false, error: '创建用户失败' },
                      { status: 500 }
                    ));
                    return;
                  }

                  resolve(NextResponse.json({
                    success: true,
                    message: '注册成功，请等待管理员审批',
                  }));
                }
              );
            }
          );
        });
      });
    });
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { success: false, error: '服务器内部错误' },
      { status: 500 }
    );
  }
}