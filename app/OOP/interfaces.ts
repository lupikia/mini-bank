// ============================================================================
// Application Interfaces
// ============================================================================

/**
 * User interface - Represents a user account
 */
export interface IUser {
  id: number;
  email: string;
  displayName: string;
}

/**
 * Account interface - Represents a user's currency account
 */
export interface IAccount {
  id: number;
  userid: number;
  currency: string;
  balance: number;
}

/**
 * Transaction interface - Represents a transaction record
 */
export interface ITransaction {
  id: number;
  userid: number;
  type: string;
  description: string;
  createdAt: string;
}

/**
 * Pagination info interface - Represents pagination metadata
 */
export interface IPaginationInfo {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

/**
 * Field errors interface - Represents form field validation errors
 */
export interface IFieldErrors {
  [key: string]: string | undefined;
}

/**
 * Auth response interface - Represents authentication API response
 */
export interface IAuthResponse {
  user: IUser;
  token: string;
}

/**
 * Accounts response interface - Represents accounts API response
 */
export interface IAccountsResponse {
  accounts: IAccount[];
}

/**
 * Transactions response interface - Represents transactions API response
 */
export interface ITransactionsResponse {
  transactions: ITransaction[];
  pagination: IPaginationInfo;
}

/**
 * Transfer response interface - Represents transfer API response
 */
export interface ITransferResponse {
  transaction: {
    id: number;
    type: string;
    amount: number;
    fromAccountId: number;
    toAccountId: number;
  };
}

/**
 * Exchange response interface - Represents exchange API response
 */
export interface IExchangeResponse {
  transaction: {
    id: number;
    type: string;
    fromCurrency: string;
    toCurrency: string;
    fromAmount: number;
    toAmount: number;
    rate: number;
  };
}

/**
 * Error response interface - Represents error API response
 */
export interface IErrorResponse {
  error: string;
}
