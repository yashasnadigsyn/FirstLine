import { createContext, useContext, useState, useCallback } from 'react';
import type { ReactNode } from 'react';

const CUSTOMER_ID_KEY = 'staynest_customer_id';
const CUSTOMER_NAME_KEY = 'staynest_customer_name';

interface AuthState {
  customerId: string | null;
  customerName: string | null;
  isLoggedIn: boolean;
  login: (id: string, name: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthState>({
  customerId: null,
  customerName: null,
  isLoggedIn: false,
  login: () => {},
  logout: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [customerId, setCustomerId] = useState<string | null>(() =>
    localStorage.getItem(CUSTOMER_ID_KEY),
  );
  const [customerName, setCustomerName] = useState<string | null>(() =>
    localStorage.getItem(CUSTOMER_NAME_KEY),
  );

  const login = useCallback((id: string, name: string) => {
    localStorage.setItem(CUSTOMER_ID_KEY, id);
    localStorage.setItem(CUSTOMER_NAME_KEY, name);
    setCustomerId(id);
    setCustomerName(name);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(CUSTOMER_ID_KEY);
    localStorage.removeItem(CUSTOMER_NAME_KEY);
    setCustomerId(null);
    setCustomerName(null);
  }, []);

  const isLoggedIn = customerId !== null;

  return (
    <AuthContext.Provider value={{ customerId, customerName, isLoggedIn, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
