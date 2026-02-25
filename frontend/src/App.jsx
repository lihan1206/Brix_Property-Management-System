import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';

import Login from './pages/Login';
import ResidentDashboard from './pages/ResidentDashboard';
import AdminDashboard from './pages/AdminDashboard';
import RepairComplaint from './pages/RepairComplaint';
import CommunitySettings from './pages/CommunitySettings';
import ResidentProfile from './pages/ResidentProfile';
import VehicleManagement from './pages/VehicleManagement';
import PropertyFees from './pages/PropertyFees';
import UserManagement from './pages/UserManagement';
import { Layout } from './components/layout/Layout';

export default function App() {
    const [token, setToken] = useState(localStorage.getItem('token'));
    const [role, setRole] = useState(localStorage.getItem('role') || 'resident');

    const handleLogin = (newToken, newRole) => {
        localStorage.setItem('token', newToken);
        localStorage.setItem('role', newRole);
        setToken(newToken);
        setRole(newRole);
    };

    const ProtectedRoute = ({ children, allowedRole }) => {
        if (!token) return <Navigate to="/login" replace />;
        if (allowedRole && role !== allowedRole) {
            return <Navigate to={role === 'admin' ? '/admin/dashboard' : '/dashboard'} replace />;
        }
        return children;
    };

    return (
        <ThemeProvider>
            <ToastProvider>
                <BrowserRouter>
                    <Routes>
                        <Route path="/login" element={<Login onLogin={handleLogin} />} />

                        {/* Root Redirect */}
                        <Route path="/" element={<Navigate to={token ? (role === 'admin' ? "/admin/dashboard" : "/dashboard") : "/login"} replace />} />

                        {/* Resident Routes (5 pages) */}
                        <Route element={<ProtectedRoute allowedRole="resident"><Layout role="resident" /></ProtectedRoute>}>
                            <Route path="/dashboard" element={<ResidentDashboard />} />
                            <Route path="/profile" element={<ResidentProfile />} />
                            <Route path="/fees" element={<PropertyFees />} />
                            <Route path="/vehicles" element={<VehicleManagement />} />
                            <Route path="/repairs" element={<RepairComplaint />} />
                        </Route>

                        {/* Admin Routes (7 pages) */}
                        <Route element={<ProtectedRoute allowedRole="admin"><Layout role="admin" /></ProtectedRoute>}>
                            <Route path="/admin/dashboard" element={<AdminDashboard />} />
                            <Route path="/admin/community" element={<CommunitySettings />} />
                            <Route path="/admin/residents" element={<ResidentProfile />} />
                            <Route path="/admin/fees" element={<PropertyFees />} />
                            <Route path="/admin/vehicles" element={<VehicleManagement />} />
                            <Route path="/admin/repairs" element={<RepairComplaint />} />
                            <Route path="/admin/users" element={<UserManagement />} />
                        </Route>

                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </BrowserRouter>
            </ToastProvider>
        </ThemeProvider>
    );
}
