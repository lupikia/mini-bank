import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { query } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Missing or invalid authorization header' },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);
    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json(
        { error: 'Invalid or expired token' },
        { status: 401 }
      );
    }

    const result = await query(
      'SELECT id, userid, currency, balance, createdat, updatedat FROM account WHERE userid = $1 ORDER BY currency',
      [payload.userId]
    );

    return NextResponse.json(
      {
        accounts: result.rows.map((row: any) => ({
          id: row.id,
          userId: row.userid,
          currency: row.currency,
          balance: parseFloat(row.balance),
          createdAt: row.createdat,
          updatedAt: row.updatedat,
        })),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get accounts error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
