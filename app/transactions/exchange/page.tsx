'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from '@/theme/transactions.module.css';
import { validateExchangeForm, validateExchangeAmount } from '@/helpers/Validation';
import { IAccount, IUser } from '@/app/OOP/interfaces';

const USD_TO_EUR_RATE = 0.92;

export default function ExchangePage() {
  const router = useRouter();
  const [user, setUser] = useState<IUser | null>(null);
  const [accounts, setAccounts] = useState<IAccount[]>([]);
  const [fromCurrency, setFromCurrency] = useState('USD');
  const [amount, setAmount] = useState('');
  const [convertedAmount, setConvertedAmount] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    fromCurrency?: string;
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
      } catch (err) {
        setError('Failed to load data');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router]);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setAmount(value);

    // Calculate conversion
    if (value && !isNaN(parseFloat(value))) {
      const num = parseFloat(value);
      if (fromCurrency === 'USD') {
        setConvertedAmount((num * USD_TO_EUR_RATE).toFixed(2));
      } else {
        setConvertedAmount((num / USD_TO_EUR_RATE).toFixed(2));
      }
    } else {
      setConvertedAmount('');
    }

    // Real-time validation
    if (value && accounts.length > 0) {
      const fromAccount = accounts.find((a) => a.currency === fromCurrency);
      if (fromAccount) {
        const error = validateExchangeAmount(value, fromAccount.balance);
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

  const handleCurrencyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFromCurrency(e.target.value);
    if (amount && !isNaN(parseFloat(amount))) {
      const num = parseFloat(amount);
      if (e.target.value === 'USD') {
        setConvertedAmount((num * USD_TO_EUR_RATE).toFixed(2));
      } else {
        setConvertedAmount((num / USD_TO_EUR_RATE).toFixed(2));
      }
      // Re-validate amount when currency changes
      const fromAccount = accounts.find((a) => a.currency === e.target.value);
      if (fromAccount) {
        const error = validateExchangeAmount(amount, fromAccount.balance);
        setFieldErrors((prev) => ({
          ...prev,
          amount: error || undefined,
        }));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setFieldErrors({});

    // Get the from account based on selected currency
    const fromAccount = accounts.find((a) => a.currency === fromCurrency);
    if (!fromAccount) {
      setError('Account not found for selected currency');
      return;
    }

    // Validate form
    const errors = validateExchangeForm(fromCurrency, amount, fromAccount.balance);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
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
      const response = await fetch('/api/transactions/exchange', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fromCurrency,
          amount: parseFloat(amount),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Exchange failed');
        return;
      }

      setSuccess('Exchange completed successfully!');
      setAmount('');
      setConvertedAmount('');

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

  const toCurrency = fromCurrency === 'USD' ? 'EUR' : 'USD';
  const rate = fromCurrency === 'USD' ? USD_TO_EUR_RATE : 1 / USD_TO_EUR_RATE;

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
          <h2>Currency Exchange</h2>

          {error && <div className={styles.error}>{error}</div>}
          {success && <div className={styles.success}>{success}</div>}

          <form onSubmit={handleSubmit}>
            <div className={styles.formGroup}>
              <label htmlFor="fromCurrency">From Currency</label>
              <select
                id="fromCurrency"
                value={fromCurrency}
                onChange={handleCurrencyChange}
                disabled={submitting}
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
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

            <div className={styles.rateInfo}>
              <p>Exchange Rate: 1 USD = {USD_TO_EUR_RATE} EUR</p>
            </div>

            <div className={styles.conversionResult}>
              <div className={styles.resultItem}>
                <span className={styles.label}>{fromCurrency}</span>
                <span className={styles.value}>{amount || '0.00'}</span>
              </div>
              <div className={styles.arrow}>→</div>
              <div className={styles.resultItem}>
                <span className={styles.label}>{toCurrency}</span>
                <span className={styles.value}>{convertedAmount || '0.00'}</span>
              </div>
            </div>

            <button type="submit" disabled={submitting} className={styles.submitBtn}>
              {submitting ? 'Processing...' : 'Exchange'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
