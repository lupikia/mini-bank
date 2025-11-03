import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { getClient } from '@/lib/db';

const USD_TO_EUR_RATE = 0.92;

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
    const { fromCurrency, amount } = body;

    if (!fromCurrency || !amount) {
      return NextResponse.json(
        { error: 'Missing required fields: fromCurrency, amount' },
        { status: 400 }
      );
    }

    if (!['USD', 'EUR'].includes(fromCurrency)) {
      return NextResponse.json(
        { error: 'Invalid currency. Must be USD or EUR' },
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

    //->Start transaction
    await client.query('BEGIN');

    //->Get user's accounts
    const accountsResult = await client.query(
      'SELECT id, currency, balance FROM account WHERE userid = $1 ORDER BY currency',
      [payload.userId]
    );

    if (accountsResult.rows.length < 2) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { error: 'User does not have both USD and EUR accounts' },
        { status: 400 }
      );
    }

    const usdAccount = accountsResult.rows.find((a: any) => a.currency === 'USD');
    const eurAccount = accountsResult.rows.find((a: any) => a.currency === 'EUR');

    if (!usdAccount || !eurAccount) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { error: 'User does not have both USD and EUR accounts' },
        { status: 400 }
      );
    }

    let fromAccount, toAccount, creditAmount, rate;

    if (fromCurrency === 'USD') {
      fromAccount = usdAccount;
      toAccount = eurAccount;
      creditAmount = Math.round(parsedAmount * USD_TO_EUR_RATE * 100) / 100;
      rate = USD_TO_EUR_RATE;
    } else {
      fromAccount = eurAccount;
      toAccount = usdAccount;
      creditAmount = Math.round(parsedAmount / USD_TO_EUR_RATE * 100) / 100;
      rate = 1 / USD_TO_EUR_RATE;
    }

    //->Check sufficient funds
    if (parseFloat(fromAccount.balance) < parsedAmount) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { error: 'Insufficient funds' },
        { status: 400 }
      );
    }

    //->Create transaction record
    const txResult = await client.query(
      'INSERT INTO transaction(userid, type, description, metadata) VALUES ($1, $2, $3, $4) RETURNING id',
      [
        payload.userId,
        'exchange',
        `Exchange ${fromCurrency} to ${toAccount.currency}`,
        JSON.stringify({ rate, fromCurrency, toCurrency: toAccount.currency }),
      ]
    );
    const txId = txResult.rows[0].id;

    //->Create ledger entries
    await client.query(
      'INSERT INTO ledger(transactionid, accountid, amount) VALUES ($1, $2, $3), ($1, $4, $5)',
      [txId, fromAccount.id, -parsedAmount, toAccount.id, creditAmount]
    );

    await client.query('COMMIT');

    return NextResponse.json(
      {
        transaction: {
          id: txId,
          type: 'exchange',
          fromCurrency,
          toCurrency: toAccount.currency,
          fromAmount: parsedAmount,
          toAmount: creditAmount,
          rate,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Exchange error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
