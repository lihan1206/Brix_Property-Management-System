import React, { useState, useEffect } from 'react';
import { UserPlus, Key, Trash2, Shield, User, AlertCircle, CheckCircle } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import axios from 'axios';

const API = 'http://localhost:8000/api';

export default function UserManagement() {
    const { showToast } = useToast();
    const [users, setUsers] = useState([]);

    const [residents, setResidents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showResetModal, setShowResetModal] = useState(false);
    const [selectedUser, setSelectedUser] = useState(null);
    const [newPassword, setNewPassword] = useState('');

    // === Confirmation Modal State ===
    const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', onConfirm: null });


    // New user form
    const [form, setForm] = useState({ username: '', password: '123456', role: 'resident', unitNo: '' });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const [usersRes, residentsRes] = await Promise.all([
                axios.get(`${API}/users`),
                axios.get(`${API}/residents`)
            ]);
            setUsers(usersRes.data || []);
            setResidents(residentsRes.data || []);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleAddUser = async () => {
        if (!form.username.trim()) {
            showToast('用户名不能为空', 'error');
            return;
        }
        try {
            await axios.post(`${API}/users`, form);
            showToast(`账号 ${form.username} 创建成功`);
            setShowAddModal(false);
            setForm({ username: '', password: '123456', role: 'resident', unitNo: '' });
            loadData();
        } catch (err) {
            showToast(err.response?.data?.error || '创建失败', 'error');
        }
    };

    const handleResetPassword = async () => {
        if (!newPassword.trim()) {
            showToast('新密码不能为空', 'error');
            return;
        }
        try {
            await axios.put(`${API}/users`, { username: selectedUser, password: newPassword });
            showToast(`${selectedUser} 密码已重置`);
            setShowResetModal(false);
            setNewPassword('');
        } catch (err) {
            showToast(err.response?.data?.error || '重置失败', 'error');
        }
    };

    const handleDeleteUser = async (username) => {
        setConfirmModal({
            open: true,
            title: '删除账号',
            message: `确定删除账号 ${username}？`,
            onConfirm: async () => {
                try {
                    setConfirmModal({ ...confirmModal, open: false });
                    await axios.delete(`${API}/users/${username}`);
                    showToast(`账号 ${username} 已删除`);
                    loadData();
                } catch (err) {
                    showToast(err.response?.data?.error || '删除失败', 'error');
                }
            }
        });
    };

    const openResetModal = (username) => {
        setSelectedUser(username);
        setNewPassword('123456');
        setShowResetModal(true);
    };

    // Auto-fill username when selecting resident
    const handleSelectResident = (unitNo) => {
        setForm({ ...form, unitNo, username: unitNo });
    };

    // Residents who don't have accounts yet
    const unassignedResidents = residents.filter(
        r => !users.some(u => u.unitNo === r.unitNo)
    );

    if (loading) return <div className="flex justify-center py-20 text-gray-500">加载中...</div>;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">用户账号管理</h1>
                <Button onClick={() => setShowAddModal(true)} className="gap-2">
                    <UserPlus size={16} /> 分配账号
                </Button>
            </div>



            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-blue-500 text-white shadow-md">
                        <User size={20} />
                    </div>
                    <div>
                        <p className="text-sm text-gray-500 dark:text-gray-400">总账号数</p>
                        <p className="text-2xl font-bold text-gray-900 dark:text-white">{users.length}</p>
                    </div>
                </Card>
                <Card className="flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-green-500 text-white shadow-md">
                        <Shield size={20} />
                    </div>
                    <div>
                        <p className="text-sm text-gray-500 dark:text-gray-400">管理员</p>
                        <p className="text-2xl font-bold text-gray-900 dark:text-white">{users.filter(u => u.role === 'admin').length}</p>
                    </div>
                </Card>
                <Card className="flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-orange-500 text-white shadow-md">
                        <UserPlus size={20} />
                    </div>
                    <div>
                        <p className="text-sm text-gray-500 dark:text-gray-400">未分配住户</p>
                        <p className="text-2xl font-bold text-gray-900 dark:text-white">{unassignedResidents.length}</p>
                    </div>
                </Card>
            </div>

            {/* User Table */}
            <Card>
                <h3 className="font-semibold text-lg text-gray-700 dark:text-gray-200 mb-4">账号列表</h3>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-gray-200 dark:border-gray-700 text-left">
                                <th className="py-3 px-4 font-medium text-gray-500 dark:text-gray-400">用户名</th>
                                <th className="py-3 px-4 font-medium text-gray-500 dark:text-gray-400">角色</th>
                                <th className="py-3 px-4 font-medium text-gray-500 dark:text-gray-400">关联房号</th>
                                <th className="py-3 px-4 font-medium text-gray-500 dark:text-gray-400 text-right">操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map(user => (
                                <tr key={user.username} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                                    <td className="py-3 px-4 font-medium text-gray-900 dark:text-white">{user.username}</td>
                                    <td className="py-3 px-4">
                                        <Badge variant={user.role === 'admin' ? 'blue' : 'green'}>
                                            {user.role === 'admin' ? '管理员' : '住户'}
                                        </Badge>
                                    </td>
                                    <td className="py-3 px-4 text-gray-600 dark:text-gray-400">{user.unitNo || '-'}</td>
                                    <td className="py-3 px-4 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                onClick={() => openResetModal(user.username)}
                                                className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
                                                title="重置密码"
                                            >
                                                <Key size={16} />
                                            </button>
                                            {user.username !== 'admin' && (
                                                <button
                                                    onClick={() => handleDeleteUser(user.username)}
                                                    className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                                                    title="删除账号"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Add User Modal */}
            <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="分配住户账号">
                <div className="space-y-4">
                    {unassignedResidents.length > 0 && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">选择住户（快速分配）</label>
                            <select
                                onChange={(e) => handleSelectResident(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500"
                                defaultValue=""
                            >
                                <option value="" disabled>选择未分配住户...</option>
                                {unassignedResidents.map(r => (
                                    <option key={r.unitNo} value={r.unitNo}>
                                        {r.unitNo} - {r.ownerName}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                    <Input label="用户名" value={form.username}
                        onChange={(e) => setForm({ ...form, username: e.target.value })}
                        placeholder="通常使用房号作为用户名" />
                    <Input label="初始密码" value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })} />
                    <Input label="关联房号" value={form.unitNo}
                        onChange={(e) => setForm({ ...form, unitNo: e.target.value })}
                        placeholder="如 A-101" />
                    <div className="flex justify-end gap-2 mt-6">
                        <Button variant="outline" onClick={() => setShowAddModal(false)}>取消</Button>
                        <Button onClick={handleAddUser}>创建账号</Button>
                    </div>
                </div>
            </Modal>

            {/* Reset Password Modal */}
            <Modal isOpen={showResetModal} onClose={() => setShowResetModal(false)} title={`重置密码 - ${selectedUser}`}>
                <div className="space-y-4">
                    <Input label="新密码" value={newPassword} type="password"
                        onChange={(e) => setNewPassword(e.target.value)} />
                    <div className="flex justify-end gap-2 mt-6">
                        <Button variant="outline" onClick={() => setShowResetModal(false)}>取消</Button>
                        <Button onClick={handleResetPassword}>确认重置</Button>
                    </div>
                </div>
            </Modal>

            {/* Global Confirmation Modal */}
            <Modal
                isOpen={confirmModal.open}
                onClose={() => setConfirmModal({ ...confirmModal, open: false })}
                title={confirmModal.title}
                footer={
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={() => setConfirmModal({ ...confirmModal, open: false })}>取消</Button>
                        <Button variant="danger" onClick={confirmModal.onConfirm}>确认</Button>
                    </div>
                }
            >
                <div className="flex items-center gap-3 p-2">
                    <AlertCircle className="text-red-500" size={24} />
                    <p className="text-gray-600 dark:text-gray-300">{confirmModal.message}</p>
                </div>
            </Modal>
        </div>
    );
}
