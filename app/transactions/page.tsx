'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from '@/theme/transactions.module.css';
import { ITransaction, IPaginationInfo } from '@/app/OOP/interfaces';
import { httpGet } from '@/helpers/Http';

export default function TransactionsPage() {
  const router = useRouter();
  const [transactions, setTransactions] = useState<ITransaction[]>([]);
  const [pagination, setPagination] = useState<IPaginationInfo>({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  });
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/auth/login');
      return;
    }

    const fetchTransactions = async () => {
      try {
        let url = `/api/transactions?page=${pagination.page}&limit=${pagination.limit}`;
        if (typeFilter) {
          url += `&type=${typeFilter}`;
        }

        const response = await httpGet<any>(url);

        if (response.error) {
          setError(response.error);
          return;
        }

        if (response.data) {
          setTransactions(response.data.transactions);
          setPagination(response.data.pagination);
        }
      } catch (err) {
        setError('Failed to load transactions');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchTransactions();
  }, [router, pagination.page, typeFilter]);

  const handleTypeFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setTypeFilter(e.target.value);
    setPagination({ ...pagination, page: 1 });
  };

  const handlePreviousPage = () => {
    if (pagination.page > 1) {
      setPagination({ ...pagination, page: pagination.page - 1 });
    }
  };

  const handleNextPage = () => {
    if (pagination.page < pagination.pages) {
      setPagination({ ...pagination, page: pagination.page + 1 });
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
          <h2>Transaction History</h2>

          {error && <div className={styles.error}>{error}</div>}

          <div className={styles.filterSection}>
            <label htmlFor="typeFilter">Filter by Type:</label>
            <select
              id="typeFilter"
              value={typeFilter}
              onChange={handleTypeFilterChange}
            >
              <option value="">All Types</option>
              <option value="transfer">Transfer</option>
              <option value="exchange">Exchange</option>
            </select>
          </div>

          {transactions.length === 0 ? (
            <p className={styles.noTransactions}>No transactions found</p>
          ) : (
            <>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Type</th>
                      <th>Description</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td>{tx.id}</td>
                        <td>
                          <span className={`${styles.typeBadge} ${styles[tx.type.toLowerCase()]}`}>
                            {tx.type}
                          </span>
                        </td>
                        <td className={styles.description}>{tx.description}</td>
                        <td className={styles.date}>
                          {new Date(tx.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className={styles.pagination}>
                <button
                  onClick={handlePreviousPage}
                  disabled={pagination.page === 1}
                  className={styles.paginationBtn}
                >
                  ← Previous
                </button>
                <span className={styles.pageInfo}>
                  Page {pagination.page} of {pagination.pages} (Total: {pagination.total})
                </span>
                <button
                  onClick={handleNextPage}
                  disabled={pagination.page === pagination.pages}
                  className={styles.paginationBtn}
                >
                  Next →
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
