import React, { createContext, useState, useContext, useEffect } from 'react';
import { apiClient } from '@/api/client';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isLoadingAuth, setIsLoadingAuth] = useState(true);
    const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(false);
    const [authError, setAuthError] = useState(null);
    const [authChecked, setAuthChecked] = useState(false);
    const [appPublicSettings, setAppPublicSettings] = useState(null);

    useEffect(() => { checkUserAuth(); }, []);

    const checkUserAuth = async () => {
        try {
            setIsLoadingAuth(true);
            setAuthError(null);
            const currentUser = await apiClient.auth.me();
            setUser(currentUser);
            setIsAuthenticated(true);
        } catch {
            setUser(null);
            setIsAuthenticated(false);
        } finally {
            setIsLoadingAuth(false);
            setAuthChecked(true);
        }
    };

    const checkAppState = checkUserAuth;

    const logout = (shouldRedirect = true) => {
        apiClient.auth.logout();
        setUser(null);
        setIsAuthenticated(false);
        if (shouldRedirect) window.location.href = "/login";
    };

    const navigateToLogin = () => apiClient.auth.redirectToLogin();

    return (
        <AuthContext.Provider value={{
            user, isAuthenticated, isLoadingAuth, isLoadingPublicSettings,
            authError, appPublicSettings, authChecked, logout,
            navigateToLogin, checkUserAuth, checkAppState
        }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within an AuthProvider');
    return context;
};
