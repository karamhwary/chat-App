import React, { createContext, useState, useContext, useEffect } from "react";
import axios from "axios";

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

// تحديد رابط API - تأكد من عدم وجود شرطة مائلة في النهاية
const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";
const API_URL = `${API_BASE_URL}/api`;

console.log("API_URL:", API_URL); // للتحقق من الرابط

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(sessionStorage.getItem("token"));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      const userData = JSON.parse(sessionStorage.getItem("user"));
      setUser(userData);
    }
    setLoading(false);
  }, [token]);

  const login = async (email, password) => {
    try {
      console.log("Calling API:", `${API_URL}/login`);
      const res = await axios.post(`${API_URL}/login`, { email, password });
      const { token, user } = res.data;
      sessionStorage.setItem("token", token);
      sessionStorage.setItem("user", JSON.stringify(user));
      setToken(token);
      setUser(user);
      return { success: true };
    } catch (err) {
      console.error("Login error:", err);
      return {
        success: false,
        error: err.response?.data?.message || "Login failed",
      };
    }
  };

  const register = async (username, email, password) => {
    try {
      console.log("Calling API:", `${API_URL}/register`);
      const res = await axios.post(`${API_URL}/register`, {
        username,
        email,
        password,
      });
      const { token, user } = res.data;
      sessionStorage.setItem("token", token);
      sessionStorage.setItem("user", JSON.stringify(user));
      setToken(token);
      setUser(user);
      return { success: true };
    } catch (err) {
      console.error("Register error:", err);
      return {
        success: false,
        error: err.response?.data?.message || "Registration failed",
      };
    }
  };

  const logout = () => {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, token, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
