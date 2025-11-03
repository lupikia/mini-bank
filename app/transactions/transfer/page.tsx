'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from '@/theme/transactions.module.css';
import { validateTransferForm, validateTransferAmount } from '@/helpers/Validation';
import { IAccount, IUser } from '@/app/OOP/interfaces';

export default function TransferPage() {
  const router = useRouter();
  const [user, setUser] = useState<IUser | null>(null);
  const [accounts, setAccounts] = useState<IAccount[]>([]);
  const [users, setUsers] = useState<IUser[]>([]);
  const [fromAccountId, setFromAccountId] = useState('');
  const [toUserEmail, setToUserEmail] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    fromAccountId?: string;
    toUserEmail?: string;
    amount?: string;
  }>({});

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/auth/login');
      return;
    }

    const fetchData = async () => {
      try {
        const userRes = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!userRes.ok) throw new Error('Failed to fetch user');
        const userData = await userRes.json();
        setUser(userData.user);

        const accountsRes = await fetch('/api/accounts', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!accountsRes.ok) throw new Error('Failed to fetch accounts');
        const accountsData = await accountsRes.json();
        setAccounts(accountsData.accounts);

        const usersRes = await fetch('/api/users', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!usersRes.ok) throw new Error('Failed to fetch users');
        const usersData = await usersRes.json();
        setUsers(usersData.users);
      } catch (err) {
        setError('Failed to load data');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router]);

  // Handle amount change with real-time validation
  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setAmount(value);

    // Real-time validation
    if (value && fromAccountId) {
      const fromAccount = accounts.find((a) => a.id === parseInt(fromAccountId, 10));
      if (fromAccount) {
        const error = validateTransferAmount(value, fromAccount.balance);
        setFieldErrors((prev) => ({
          ...prev,
          amount: error || undefined,
        }));
      }
    } else if (!value) {
      // Clear error when field is empty
      setFieldErrors((prev) => ({
        ...prev,
        amount: undefined,
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setFieldErrors({});

    // Validate required fields
    if (!fromAccountId) {
      setFieldErrors((prev) => ({
        ...prev,
        fromAccountId: 'Please select an account to transfer from',
      }));
      setError('Please fix the errors above');
      return;
    }

    if (!toUserEmail) {
      setFieldErrors((prev) => ({
        ...prev,
        toUserEmail: 'Please enter recipient email',
      }));
      setError('Please fix the errors above');
      return;
    }

    // Get the from account
    const fromAccountIdNum = parseInt(fromAccountId, 10);
    const fromAccount = accounts.find((a) => {
      const accountId = typeof a.id === 'string' ? parseInt(a.id, 10) : a.id;
      return accountId === fromAccountIdNum;
    });
    if (!fromAccount) {
      setError('From account not found');
      console.error('Available accounts:', accounts);
      console.error('Looking for account ID:', fromAccountIdNum);
      return;
    }

    // Validate amount
    const amountError = validateTransferAmount(amount, fromAccount.balance);
    if (amountError) {
      setFieldErrors((prev) => ({
        ...prev,
        amount: amountError,
      }));
      setError('Please fix the errors above');
      return;
    }

    setSubmitting(true);

    const token = localStorage.getItem('token');
    if (!token) {
      setError('Not authenticated');
      setSubmitting(false);
      return;
    }

    try {
      const response = await fetch('/api/transactions/transfer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fromAccountId: parseInt(fromAccountId, 10),
          toUserEmail: toUserEmail.toLowerCase(),
          amount: parseFloat(amount),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Transfer failed');
        return;
      }

      setSuccess('Transfer completed successfully!');
      setFromAccountId('');
      setToUserEmail('');
      setAmount('');

      // Refresh accounts
      const accountsRes = await fetch('/api/accounts', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const accountsData = await accountsRes.json();
      setAccounts(accountsData.accounts);

      setTimeout(() => {
        router.push('/dashboard');
      }, 2000);
    } catch (err) {
      setError('An error occurred. Please try again.');
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Loading...</div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <h1>Mini Banking</h1>
          <Link href="/dashboard" className={styles.backLink}>
            ← Back to Dashboard
          </Link>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.card}>
          <h2>Transfer Money</h2>

          {error && <div className={styles.error}>{error}</div>}
          {success && <div className={styles.success}>{success}</div>}

          <form onSubmit={handleSubmit}>
            <div className={styles.formGroup}>
              <label htmlFor="fromAccountId">Transfer From</label>
              <select
                id="fromAccountId"
                value={fromAccountId}
                onChange={(e) => {
                  setFromAccountId(e.target.value);
                  // Re-validate amount when account changes
                  if (amount && e.target.value) {
                    const fromAccount = accounts.find((a) => a.id === parseInt(e.target.value, 10));
                    if (fromAccount) {
                      const error = validateTransferAmount(amount, fromAccount.balance);
                      setFieldErrors((prev) => ({
                        ...prev,
                        amount: error || undefined,
                      }));
                    }
                  }
                }}
                required
                disabled={submitting}
              >
                <option value="">Select your account</option>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.currency} - Balance: ${account.balance.toFixed(2)}
                  </option>
                ))}
              </select>
              {fieldErrors.fromAccountId && (
                <span className={styles.fieldError}>{fieldErrors.fromAccountId}</span>
              )}
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="toUserEmail">Recipient</label>
              <select
                id="toUserEmail"
                value={toUserEmail}
                onChange={(e) => setToUserEmail(e.target.value)}
                required
                disabled={submitting}
              >
                <option value="">Select recipient</option>
                {users.map((u) => (
                  <option key={u.id} value={u.email}>
                    {u.displayName} ({u.email})
                  </option>
                ))}
              </select>
              {fieldErrors.toUserEmail && (
                <span className={styles.fieldError}>{fieldErrors.toUserEmail}</span>
              )}
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="amount">Amount</label>
              <input
                id="amount"
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={handleAmountChange}
                required
                disabled={submitting}
                placeholder="0.00"
              />
              {fieldErrors.amount && (
                <span className={styles.fieldError}>{fieldErrors.amount}</span>
              )}
            </div>

            <button type="submit" disabled={submitting} className={styles.submitBtn}>
              {submitting ? 'Processing...' : 'Transfer'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
