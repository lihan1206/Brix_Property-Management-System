import React, { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Particles from "react-particles";
import { loadSlim } from "tsparticles-slim";
import { User, Lock, Building2 } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import axios from 'axios';

export default function Login({ onLogin }) {
    const [role, setRole] = useState('resident');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const particlesInit = useCallback(async engine => {
        await loadSlim(engine);
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            // Real API call
            const res = await axios.post('/api/login', { username, password });
            if (res.data.token) {
                localStorage.setItem('username', res.data.username || username);
                localStorage.setItem('unitNo', res.data.unitNo || '');
                onLogin(res.data.token, res.data.role);
                navigate(res.data.role === 'admin' ? '/admin/dashboard' : '/dashboard');
            }
        } catch (err) {
            console.error("Login Error:", err);
            if (err.response) {
                setError(err.response.data.error || '登录失败');
            } else if (err.request) {
                setError('无法连接到服务器，请检查网络或后端状态');
            } else {
                setError(`发生错误: ${err.message}`);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="relative min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-900 to-slate-900 overflow-hidden">
            <Particles
                id="tsparticles"
                init={particlesInit}
                options={{
                    background: { color: { value: "transparent" } },
                    fpsLimit: 120,
                    interactivity: { events: { onClick: { enable: true, mode: "push" }, onHover: { enable: true, mode: "repulse" } } },
                    particles: {
                        color: { value: "#ffffff" },
                        links: { color: "#ffffff", distance: 150, enable: true, opacity: 0.1, width: 1 },
                        move: { enable: true, speed: 1 },
                        number: { density: { enable: true, area: 800 }, value: 80 },
                        opacity: { value: 0.3 },
                        shape: { type: "circle" },
                        size: { value: { min: 1, max: 3 } },
                    },
                }}
                className="absolute inset-0 z-0"
            />

            <Card className="relative z-10 w-full max-w-md backdrop-blur-md bg-white/10 border-white/20 shadow-2xl animate-in zoom-in-95 duration-500">
                <div className="text-center mb-8">
                    <div className="mx-auto w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-blue-500/50">
                        <Building2 className="text-white w-8 h-8" />
                    </div>
                    <h1 className="text-3xl font-bold text-white mb-2">物业管理系统</h1>
                    <p className="text-blue-200">请输入账号和密码登录系统</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="flex bg-slate-800/50 p-1 rounded-lg mb-6">
                        <button
                            type="button"
                            onClick={() => setRole('resident')}
                            className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${role === 'resident' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
                        >
                            住户登录
                        </button>
                        <button
                            type="button"
                            onClick={() => setRole('admin')}
                            className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${role === 'admin' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
                        >
                            管理员登录
                        </button>
                    </div>

                    <div className="space-y-4">
                        <div className="relative group">
                            <User className="absolute left-3 top-3 text-slate-400 group-focus-within:text-blue-400 transition-colors" size={20} />
                            <input
                                type="text"
                                placeholder="用户名 / 手机号"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="w-full bg-slate-800/50 border border-slate-700 rounded-lg py-2.5 pl-10 pr-4 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                            />
                        </div>

                        <div className="relative group">
                            <Lock className="absolute left-3 top-3 text-slate-400 group-focus-within:text-blue-400 transition-colors" size={20} />
                            <input
                                type="password"
                                placeholder="口令"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full bg-slate-800/50 border border-slate-700 rounded-lg py-2.5 pl-10 pr-4 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                            />
                        </div>
                    </div>

                    {error && (
                        <div className="bg-red-500/10 border border-red-500/50 text-red-200 text-sm p-3 rounded-lg flex items-center gap-2 animate-in shake">
                            <span>⚠️</span> {error}
                        </div>
                    )}

                    <Button
                        className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-3 shadow-lg shadow-blue-900/20"
                        isLoading={loading}
                    >
                        立即登录
                    </Button>
                </form>
            </Card>

            <div className="absolute bottom-4 text-slate-500 text-xs text-center w-full">
                © 2026 Smart Commune System. All rights reserved.
            </div>
        </div>
    );
}
