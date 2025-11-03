'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from '@/theme/dashboard.module.css';

interface Account {
  id: number;
  currency: string;
  balance: number;
}

interface Transaction {
  id: number;
  type: string;
  description: string;
  createdAt: string;
}

interface User {
  id: number;
  email: string;
  displayName: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/auth/login');
      return;
    }

    const fetchData = async () => {
      try {
        //->Fetch user info
        const userRes = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!userRes.ok) throw new Error('Failed to fetch user');
        const userData = await userRes.json();
        setUser(userData.user);

        //->Fetch accounts
        const accountsRes = await fetch('/api/accounts', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!accountsRes.ok) throw new Error('Failed to fetch accounts');
        const accountsData = await accountsRes.json();
        setAccounts(accountsData.accounts);

        //->Fetch transactions
        const txRes = await fetch('/api/transactions?limit=5', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!txRes.ok) throw new Error('Failed to fetch transactions');
        const txData = await txRes.json();
        setTransactions(txData.transactions);
      } catch (err) {
        setError('Failed to load dashboard data');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/auth/login');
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
          <div className={styles.userInfo}>
            <span>{user?.displayName}</span>
            <button onClick={handleLogout} className={styles.logoutBtn}>
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        {error && <div className={styles.error}>{error}</div>}

        <section className={styles.accountsSection}>
          <h2>Your Accounts</h2>
          <div className={styles.accountsGrid}>
            {accounts.map((account) => (
              <div key={account.id} className={styles.accountCard}>
                <div className={styles.currency}>{account.currency}</div>
                <div className={styles.balance}>${account.balance.toFixed(2)}</div>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.actionsSection}>
          <h2>Quick Actions</h2>
          <div className={styles.actionButtons}>
            <Link href="/transactions/transfer" className={styles.actionBtn}>
              Transfer
            </Link>
            <Link href="/transactions/exchange" className={styles.actionBtn}>
              Exchange
            </Link>
            <Link href="/transactions" className={styles.actionBtn}>
              View History
            </Link>
          </div>
        </section>

        <section className={styles.transactionsSection}>
          <h2>Recent Transactions</h2>
          {transactions.length === 0 ? (
            <p className={styles.noTransactions}>No transactions yet</p>
          ) : (
            <div className={styles.transactionsList}>
              {transactions.map((tx) => (
                <div key={tx.id} className={styles.transactionItem}>
                  <div className={styles.txType}>{tx.type}</div>
                  <div className={styles.txDescription}>{tx.description}</div>
                  <div className={styles.txDate}>
                    {new Date(tx.createdAt).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
