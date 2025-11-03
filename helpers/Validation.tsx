// Validation patterns for form fields
export const VALIDATION_PATTERNS = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  displayName: /^[a-zA-Z\s]{2,50}$/,
  password: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[a-zA-Z\d@$!%*?&]{8,}$/,
};

// Validation error messages
export const VALIDATION_MESSAGES = {
  email: 'Please enter a valid email address',
  displayName: 'Display name must be 2-50 characters and contain only letters and spaces',
  password: 'Password must be at least 8 characters with uppercase, lowercase, number, and special character (@$!%*?&)',
};

// ============================================================================
// Registration Validation
// ============================================================================

// Validate individual fields
export const validateField = (field: string, value: string): string | null => {
  if (!value.trim()) {
    return `${field.charAt(0).toUpperCase() + field.slice(1)} is required`;
  }

  switch (field) {
    case 'email':
      if (!VALIDATION_PATTERNS.email.test(value)) {
        return VALIDATION_MESSAGES.email;
      }
      if (value.length > 100) {
        return 'Email must be less than 100 characters';
      }
      break;

    case 'displayName':
      if (!VALIDATION_PATTERNS.displayName.test(value)) {
        return VALIDATION_MESSAGES.displayName;
      }
      break;

    case 'password':
      if (value.length < 8) {
        return 'Password must be at least 8 characters';
      }
      if (!/[a-z]/.test(value)) {
        return 'Password must contain at least one lowercase letter';
      }
      if (!/[A-Z]/.test(value)) {
        return 'Password must contain at least one uppercase letter';
      }
      if (!/\d/.test(value)) {
        return 'Password must contain at least one number';
      }
      if (!/[@$!%*?&]/.test(value)) {
        return 'Password must contain at least one special character (@$!%*?&)';
      }
      if (value.length > 128) {
        return 'Password must be less than 128 characters';
      }
      break;

    default:
      break;
  }

  return null;
};

// Validate all fields before submission
export const validateAllFields = (
  email: string,
  displayName: string,
  password: string
): {
  email?: string;
  displayName?: string;
  password?: string;
} => {
  const errors: {
    email?: string;
    displayName?: string;
    password?: string;
  } = {};

  const emailError = validateField('email', email);
  if (emailError) errors.email = emailError;

  const displayNameError = validateField('displayName', displayName);
  if (displayNameError) errors.displayName = displayNameError;

  const passwordError = validateField('password', password);
  if (passwordError) errors.password = passwordError;

  return errors;
};

// ============================================================================
// Login Validation
// ============================================================================

// Login validation
export const validateLoginField = (field: string, value: string): string | null => {
  if (!value.trim()) {
    return `${field.charAt(0).toUpperCase() + field.slice(1)} is required`;
  }

  switch (field) {
    case 'email':
      if (!VALIDATION_PATTERNS.email.test(value)) {
        return VALIDATION_MESSAGES.email;
      }
      if (value.length > 100) {
        return 'Email must be less than 100 characters';
      }
      break;

    case 'password':
      if (value.length < 1) {
        return 'Password is required';
      }
      if (value.length > 128) {
        return 'Password must be less than 128 characters';
      }
      break;

    default:
      break;
  }

  return null;
};

// Validate all login fields
export const validateAllLoginFields = (
  email: string,
  password: string
): {
  email?: string;
  password?: string;
} => {
  const errors: {
    email?: string;
    password?: string;
  } = {};

  const emailError = validateLoginField('email', email);
  if (emailError) errors.email = emailError;

  const passwordError = validateLoginField('password', password);
  if (passwordError) errors.password = passwordError;

  return errors;
};

// ============================================================================
// Transaction Validation
// ============================================================================

// Validate transfer amount
export const validateTransferAmount = (
  amount: string,
  availableBalance: number
): string | null => {
  if (!amount.trim()) {
    return 'Amount is required';
  }

  const parsedAmount = parseFloat(amount);
  if (isNaN(parsedAmount)) {
    return 'Amount must be a valid number';
  }

  if (parsedAmount <= 0) {
    return 'Amount must be greater than 0';
  }

  if (parsedAmount > 999999.99) {
    return 'Amount exceeds maximum limit';
  }

  if (parsedAmount > availableBalance) {
    return `Insufficient funds. Available balance: $${availableBalance.toFixed(2)}`;
  }

  // Check decimal precision
  if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
    return 'Amount must have at most 2 decimal places';
  }

  return null;
};

// Validate exchange amount
export const validateExchangeAmount = (
  amount: string,
  availableBalance: number
): string | null => {
  if (!amount.trim()) {
    return 'Amount is required';
  }

  const parsedAmount = parseFloat(amount);
  if (isNaN(parsedAmount)) {
    return 'Amount must be a valid number';
  }

  if (parsedAmount <= 0) {
    return 'Amount must be greater than 0';
  }

  if (parsedAmount > 999999.99) {
    return 'Amount exceeds maximum limit';
  }

  if (parsedAmount > availableBalance) {
    return `Insufficient funds. Available balance: ${availableBalance.toFixed(2)}`;
  }

  // Check decimal precision
  if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
    return 'Amount must have at most 2 decimal places';
  }

  return null;
};

// Validate transfer form
export const validateTransferForm = (
  toAccountId: string,
  amount: string,
  availableBalance: number
): {
  toAccountId?: string;
  amount?: string;
} => {
  const errors: {
    toAccountId?: string;
    amount?: string;
  } = {};

  if (!toAccountId.trim()) {
    errors.toAccountId = 'Recipient account is required';
  }

  const amountError = validateTransferAmount(amount, availableBalance);
  if (amountError) {
    errors.amount = amountError;
  }

  return errors;
};

// Validate exchange form
export const validateExchangeForm = (
  fromCurrency: string,
  amount: string,
  availableBalance: number
): {
  fromCurrency?: string;
  amount?: string;
} => {
  const errors: {
    fromCurrency?: string;
    amount?: string;
  } = {};

  if (!fromCurrency || !['USD', 'EUR'].includes(fromCurrency)) {
    errors.fromCurrency = 'Valid currency is required';
  }

  const amountError = validateExchangeAmount(amount, availableBalance);
  if (amountError) {
    errors.amount = amountError;
  }

  return errors;
};
