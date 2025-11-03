/**
 * HTTP Helper - Centralized API request handling
 * Provides reusable methods for GET, POST, PUT, DELETE requests
 * Handles authentication, error handling, and response parsing
 */

interface RequestOptions {
  headers?: Record<string, string>;
  body?: any;
}

interface ApiResponse<T> {
  data?: T;
  error?: string;
  status: number;
}

/**
 * Get the authorization token from localStorage
 */
const getAuthToken = (): string | null => {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('token');
  }
  return null;
};

/**
 * Get default headers with authorization
 */
const getDefaultHeaders = (): Record<string, string> => {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return headers;
};

/**
 * HTTP GET request
 * @param url - API endpoint URL
 * @param options - Optional request options
 * @returns Promise with response data or error
 */
export const httpGet = async <T = any>(
  url: string,
  options?: RequestOptions
): Promise<ApiResponse<T>> => {
  try {
    const headers = {
      ...getDefaultHeaders(),
      ...options?.headers,
    };

    const response = await fetch(url, {
      method: 'GET',
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        error: data.error || 'Request failed',
        status: response.status,
      };
    }

    return {
      data,
      status: response.status,
    };
  } catch (error) {
    console.error('HTTP GET Error:', error);
    return {
      error: error instanceof Error ? error.message : 'An error occurred',
      status: 500,
    };
  }
};

/**
 * HTTP POST request
 * @param url - API endpoint URL
 * @param body - Request body data
 * @param options - Optional request options
 * @returns Promise with response data or error
 */
export const httpPost = async <T = any>(
  url: string,
  body?: any,
  options?: RequestOptions
): Promise<ApiResponse<T>> => {
  try {
    const headers = {
      ...getDefaultHeaders(),
      ...options?.headers,
    };

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        error: data.error || 'Request failed',
        status: response.status,
      };
    }

    return {
      data,
      status: response.status,
    };
  } catch (error) {
    console.error('HTTP POST Error:', error);
    return {
      error: error instanceof Error ? error.message : 'An error occurred',
      status: 500,
    };
  }
};

/**
 * HTTP PUT request
 * @param url - API endpoint URL
 * @param body - Request body data
 * @param options - Optional request options
 * @returns Promise with response data or error
 */
export const httpPut = async <T = any>(
  url: string,
  body?: any,
  options?: RequestOptions
): Promise<ApiResponse<T>> => {
  try {
    const headers = {
      ...getDefaultHeaders(),
      ...options?.headers,
    };

    const response = await fetch(url, {
      method: 'PUT',
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        error: data.error || 'Request failed',
        status: response.status,
      };
    }

    return {
      data,
      status: response.status,
    };
  } catch (error) {
    console.error('HTTP PUT Error:', error);
    return {
      error: error instanceof Error ? error.message : 'An error occurred',
      status: 500,
    };
  }
};

/**
 * HTTP DELETE request
 * @param url - API endpoint URL
 * @param options - Optional request options
 * @returns Promise with response data or error
 */
export const httpDelete = async <T = any>(
  url: string,
  options?: RequestOptions
): Promise<ApiResponse<T>> => {
  try {
    const headers = {
      ...getDefaultHeaders(),
      ...options?.headers,
    };

    const response = await fetch(url, {
      method: 'DELETE',
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        error: data.error || 'Request failed',
        status: response.status,
      };
    }

    return {
      data,
      status: response.status,
    };
  } catch (error) {
    console.error('HTTP DELETE Error:', error);
    return {
      error: error instanceof Error ? error.message : 'An error occurred',
      status: 500,
    };
  }
};

/**
 * HTTP PATCH request
 * @param url - API endpoint URL
 * @param body - Request body data
 * @param options - Optional request options
 * @returns Promise with response data or error
 */
export const httpPatch = async <T = any>(
  url: string,
  body?: any,
  options?: RequestOptions
): Promise<ApiResponse<T>> => {
  try {
    const headers = {
      ...getDefaultHeaders(),
      ...options?.headers,
    };

    const response = await fetch(url, {
      method: 'PATCH',
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        error: data.error || 'Request failed',
        status: response.status,
      };
    }

    return {
      data,
      status: response.status,
    };
  } catch (error) {
    console.error('HTTP PATCH Error:', error);
    return {
      error: error instanceof Error ? error.message : 'An error occurred',
      status: 500,
    };
  }
};
