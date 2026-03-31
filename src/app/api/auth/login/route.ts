import { NextRequest, NextResponse } from 'next/server';
import { getPlatformDB } from '@/lib/database/platform-db';
import { comparePassword } from '@/lib/auth/password';
import { generateToken, UserPayload } from '@/lib/auth/jwt';

export async function POST(request: NextRequest) {
  try {
    const { username, password } = await request.json();
    const db = getPlatformDB();

    // 查找用户
    const user = db.prepare('SELECT * FROM users WHERE username = ? AND status = ?').get(username, 'active');
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: '用户名或密码错误' },
        { status: 401 }
      );
    }

    // 验证密码
    const isPasswordValid = await comparePassword(password, user.password_hash);
    
    if (!isPasswordValid) {
      return NextResponse.json(
        { success: false, error: '用户名或密码错误' },
        { status: 401 }
      );
    }

    // 更新最后登录时间
    db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      user.id
    );

    // 生成 token
    const token = generateToken({
      id: user.id,
      username: user.username,
      role: user.role,
      company_id: user.company_id,
    });

    // 设置 cookie
    const response = NextResponse.json({
      success: true,
      data: {
        id: user.id,
        username: user.username,
        role: user.role,
        company_id: user.company_id,
      },
    });

    response.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { success: false, error: '服务器内部错误' },
      { status: 500 }
    );
  }
}