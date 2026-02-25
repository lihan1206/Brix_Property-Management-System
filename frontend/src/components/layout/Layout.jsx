import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
    Building2, Users, Receipt, Wrench, LayoutDashboard,
    LogOut, Sun, Moon, Menu, X, Car, Home, Key
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { Button } from '../ui/Button';

export function Layout({ role }) {
    const [isSidebarOpen, setSidebarOpen] = useState(false);
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();

    const handleLogout = () => {
        localStorage.clear();
        navigate('/login');
    };

    const NavItem = ({ to, icon: Icon, label }) => (
        <NavLink
            to={to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
                isActive
                    ? 'flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 bg-blue-600 text-white shadow-md'
                    : 'flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 text-slate-400 hover:bg-slate-800 hover:text-white'
            }
        >
            <Icon size={20} />
            <span className="font-medium">{label}</span>
        </NavLink>
    );

    return (
        <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-300">
            {/* Sidebar (Desktop) */}
            <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-white transform transition-transform duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
                <div className="p-6 flex flex-col h-full">
                    <div className="flex items-center gap-3 mb-10">
                        <div className="bg-blue-600 p-2 rounded-lg shadow-lg shadow-blue-500/30">
                            <Building2 size={24} className="text-white" />
                        </div>
                        <h1 className="text-xl font-bold tracking-tight">物业管理系统</h1>
                    </div>

                    <nav className="flex-1 space-y-2">
                        {role === 'admin' ? (
                            <>
                                <NavItem to="/admin/dashboard" icon={LayoutDashboard} label="管理概览" />
                                <NavItem to="/admin/community" icon={Building2} label="小区配置" />
                                <NavItem to="/admin/residents" icon={Users} label="住户管理" />
                                <NavItem to="/admin/fees" icon={Receipt} label="费用管理" />
                                <NavItem to="/admin/vehicles" icon={Car} label="车辆车位" />
                                <NavItem to="/admin/repairs" icon={Wrench} label="报修投诉" />
                                <NavItem to="/admin/users" icon={Key} label="用户账号" />
                            </>
                        ) : (
                            <>
                                <NavItem to="/dashboard" icon={LayoutDashboard} label="我的首页" />
                                <NavItem to="/profile" icon={Users} label="我的资料" />
                                <NavItem to="/fees" icon={Receipt} label="我的费用" />
                                <NavItem to="/vehicles" icon={Car} label="我的车辆" />
                                <NavItem to="/repairs" icon={Wrench} label="报修投诉" />
                            </>
                        )}
                    </nav>

                    <div className="border-t border-slate-800 pt-4 space-y-2">
                        <button
                            onClick={toggleTheme}
                            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-all"
                        >
                            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
                            <span className="font-medium">{theme === 'dark' ? '浅色模式' : '深色模式'}</span>
                        </button>
                        <button
                            onClick={handleLogout}
                            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-slate-400 hover:bg-red-600 hover:text-white transition-all"
                        >
                            <LogOut size={20} />
                            <span className="font-medium">退出登录</span>
                        </button>
                    </div>
                </div>
            </aside>

            {/* Mobile Header */}
            <div className="lg:hidden fixed top-0 left-0 right-0 z-30 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Building2 size={24} className="text-blue-600" />
                    <h1 className="font-bold text-gray-900 dark:text-white">物业管理系统</h1>
                </div>
                <button
                    onClick={() => setSidebarOpen(!isSidebarOpen)}
                    className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                >
                    {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
                </button>
            </div>

            {/* Overlay */}
            {isSidebarOpen && (
                <div
                    className="lg:hidden fixed inset-0 bg-black/50 z-30"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Main Content */}
            <main className="flex-1 lg:ml-64 pt-16 lg:pt-0">
                <div className="p-8">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}
