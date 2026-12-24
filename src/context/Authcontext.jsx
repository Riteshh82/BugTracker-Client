import { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  login as loginApi,
  register as registerApi,
  getMe,
  updateProfileApi,
} from "../api";

const AuthContext = createContext(null);

export const normalizeEmail = (email = "") => email.trim().toLowerCase();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      setLoading(false);
      return;
    }
    getMe()
      .then((res) => setUser(res.data.user))
      .catch(() => {
        localStorage.removeItem("token");
        setToken(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const persistSession = (data) => {
    localStorage.setItem("token", data.token);
    setToken(data.token);
    setUser(data.user);
    return data;
  };

  const login = async (email, password) => {
    const res = await loginApi(normalizeEmail(email), password);
    return persistSession(res.data);
  };

  const register = async ({ name, email, password }) => {
    // Role is never sent: the server defaults new accounts to Developer.
    const res = await registerApi({
      name: name.trim(),
      email: normalizeEmail(email),
      password,
    });
    return persistSession(res.data);
  };

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
    window.location.replace("/login");
  }, []);

  const updateProfile = async (data) => {
    const res = await updateProfileApi(data);
    setUser(res.data.user);
    return res.data;
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, register, logout, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
