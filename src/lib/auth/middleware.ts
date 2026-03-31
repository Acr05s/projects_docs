import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from './jwt';

export function withAuth() {
  return async function middleware(req: NextRequest) {
    const token = req.cookies.get('token')?.value;
    
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }
    
    try {
      const user = verifyToken(token);
      
      // 将用户信息添加到请求头，方便后续处理
      const headers = new Headers(req.headers);
      headers.set('x-user-id', user.id);
      headers.set('x-user-role', user.role);
      headers.set('x-company-id', user.company_id);
      
      return NextResponse.next({ headers });
    } catch (error) {
      return NextResponse.json(
        { success: false, error: 'Invalid token' },
        { status: 401 }
      );
    }
  };
}

export function withRole(roles: string[]) {
  return async function middleware(req: NextRequest) {
    const token = req.cookies.get('token')?.value;
    
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }
    
    try {
      const user = verifyToken(token);
      
      if (!roles.includes(user.role)) {
        return NextResponse.json(
          { success: false, error: 'Forbidden' },
          { status: 403 }
        );
      }
      
      // 将用户信息添加到请求头
      const headers = new Headers(req.headers);
      headers.set('x-user-id', user.id);
      headers.set('x-user-role', user.role);
      headers.set('x-company-id', user.company_id);
      
      return NextResponse.next({ headers });
    } catch (error) {
      return NextResponse.json(
        { success: false, error: 'Invalid token' },
        { status: 401 }
      );
    }
  };
}