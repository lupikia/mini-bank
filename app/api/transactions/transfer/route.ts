import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { query, getClient } from '@/lib/db';

export async function POST(request: NextRequest) {
  const client = await getClient();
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

    const body = await request.json();
    const { fromAccountId, toUserEmail, amount } = body;

    if (!fromAccountId || !toUserEmail || !amount) {
      return NextResponse.json(
        { error: 'Missing required fields: fromAccountId, toUserEmail, amount' },
        { status: 400 }
      );
    }

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return NextResponse.json(
        { error: 'Amount must be a positive number' },
        { status: 400 }
      );
    }

    // Start transaction
    await client.query('BEGIN');

    try {
      // Get from account and verify it belongs to logged-in user
      const fromResult = await client.query(
        'SELECT id, userid, currency, balance FROM account WHERE id = $1 AND userid = $2',
        [fromAccountId, payload.userId]
      );
      if (fromResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: 'From account not found or does not belong to you' },
          { status: 404 }
        );
      }
      const fromAccount = fromResult.rows[0];

      // Get recipient user by email
      const recipientResult = await client.query(
        'SELECT id, email, displayname FROM "user" WHERE email = $1',
        [toUserEmail]
      );
      if (recipientResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: 'Recipient user not found' },
          { status: 404 }
        );
      }
      const recipientUser = recipientResult.rows[0];

      // Prevent self-transfer
      if (recipientUser.id === payload.userId) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: 'Cannot transfer to your own account. Use exchange for currency conversion.' },
          { status: 400 }
        );
      }

      // Get recipient's account in the same currency
      const toResult = await client.query(
        'SELECT id, userid, currency, balance FROM account WHERE userid = $1 AND currency = $2',
        [recipientUser.id, fromAccount.currency]
      );
      if (toResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: `Recipient does not have a ${fromAccount.currency} account` },
          { status: 404 }
        );
      }
      const toAccount = toResult.rows[0];

      // Check sufficient funds
      if (parseFloat(fromAccount.balance) < parsedAmount) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: 'Insufficient funds' },
          { status: 400 }
        );
      }

      // Create transaction record
      const txResult = await client.query(
        'INSERT INTO transaction(userid, type, description) VALUES ($1, $2, $3) RETURNING id',
        [payload.userId, 'transfer', `Transfer to ${recipientUser.email}`]
      );
      const txId = txResult.rows[0].id;

      // Create ledger entries (double-entry bookkeeping)
      await client.query(
        'INSERT INTO ledger(transactionid, accountid, amount) VALUES ($1, $2, $3), ($1, $4, $5)',
        [txId, fromAccount.id, -parsedAmount, toAccount.id, parsedAmount]
      );

      await client.query('COMMIT');

      return NextResponse.json(
        {
          transaction: {
            id: txId,
            type: 'transfer',
            amount: parsedAmount,
            fromAccountId: fromAccount.id,
            toAccountId: toAccount.id,
            toUserEmail: recipientUser.email,
          },
        },
        { status: 201 }
      );
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('Transfer error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
