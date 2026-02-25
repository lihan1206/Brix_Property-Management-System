import React, { useState, useEffect } from 'react';
import { Upload, CheckCircle2, AlertCircle, Clock, X, MessageSquare, Wrench, Check, Trash2, CheckCircle } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { cn } from '../utils/cn';

const API_BASE = 'http://localhost:8000/api';

export default function RepairComplaint() {
    const { showToast } = useToast();
    const role = localStorage.getItem('role') || 'resident';
    const isAdmin = role === 'admin';

    const [activeTab, setActiveTab] = useState('repair');

    const [loading, setLoading] = useState(false);


    // Form data
    const [formData, setFormData] = useState({
        title: '',
        detail: '',
        unitNo: localStorage.getItem('username') || 'A-101'

    });

    // History data
    const [repairs, setRepairs] = useState([]);
    const [complaints, setComplaints] = useState([]);
    const [stats, setStats] = useState({ total: 0, pending: 0, processing: 0, completed: 0 });

    // Admin reply modal
    const [replyText, setReplyText] = useState('');

    // === Reply Modal State ===
    const [replyModal, setReplyModal] = useState({ open: false, item: null, type: '' });

    // === Confirmation Modal State ===
    const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', onConfirm: null });

    // Fetch data on mount and tab change
    useEffect(() => {
        fetchHistory();
        fetchStats();
    }, [activeTab]);

    const fetchHistory = async () => {
        try {
            const endpoint = activeTab === 'repair' ? '/repairs' : '/complaints';
            const response = await fetch(`${API_BASE}${endpoint}`);
            const data = await response.json();

            if (activeTab === 'repair') {
                setRepairs(Array.isArray(data) ? data : []);
            } else {
                setComplaints(Array.isArray(data) ? data : []);
            }
        } catch (err) {
            console.error('Failed to fetch history:', err);
        }
    };

    const fetchStats = async () => {
        try {
            const endpoint = activeTab === 'repair' ? '/repairs/stats' : '/complaints/stats';
            const response = await fetch(`${API_BASE}${endpoint}`);
            const data = await response.json();

            if (role === 'resident') {
                const myUnit = localStorage.getItem('username') || 'A-101';
                const myHistory = Array.isArray(data) ? data.filter(item => item.unitNo === myUnit) : [];
                setStats({
                    total: myHistory.length,
                    pending: myHistory.filter(i => i.status === 'pending').length,
                    processing: myHistory.filter(i => i.status === 'processing').length,
                    completed: myHistory.filter(i => i.status === 'completed').length
                });
            } else {
                setStats(data);
            }
        } catch (err) {
            console.error('Failed to fetch stats:', err);
        }
    };

    // File upload
    const [selectedFile, setSelectedFile] = useState(null);
    const fileInputRef = React.useRef(null);

    const handleFileChange = (e) => {
        if (e.target.files && e.target.files[0]) {
            setSelectedFile(e.target.files[0]);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.title || !formData.detail) {
            showToast('请填写标题和描述', 'error');
            return;
        }

        setLoading(true);
        setLoading(true);

        try {
            const endpoint = activeTab === 'repair' ? '/repairs' : '/complaints';
            // Note: Backend currently doesn't support file upload, so we only send JSON
            // In a real app, we would use FormData to send the file
            const response = await fetch(`${API_BASE}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            if (response.ok) {
                showToast('提交成功，我们将尽快处理');
                setFormData({ ...formData, title: '', detail: '' });
                setSelectedFile(null); // Clear file
                if (fileInputRef.current) fileInputRef.current.value = '';
                fetchHistory();
                fetchStats();
            } else {
                showToast('提交失败，请重试', 'error');
            }
        } catch (err) {
            showToast('网络错误，请稍后重试', 'error');
        } finally {
            setLoading(false);
        }
    };

    // Admin actions
    const handleUpdateStatus = async (item, newStatus) => {
        const endpoint = activeTab === 'repair' ? `/repairs/${item.id}` : `/complaints/${item.id}`;
        const label = newStatus === 'processing' ? '处理中' : '已完成';
        setConfirmModal({
            open: true,
            title: '更新状态',
            message: `确定将此${activeTab === 'repair' ? '报修' : '投诉'}标记为「${label}」？`,
            onConfirm: async () => {
                try {
                    setConfirmModal({ ...confirmModal, open: false });
                    const response = await fetch(`${API_BASE}${endpoint}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ status: newStatus })
                    });

                    if (response.ok) {
                        showToast(`已更新为「${label}」`);
                        fetchHistory();
                        fetchStats();
                    } else {
                        showToast('操作失败，请稍后重试', 'error');
                    }
                } catch (err) {
                    showToast('网络错误', 'error');
                }
            }
        });
    };

    const handleReply = async () => {
        if (!replyText.trim()) { showToast('请输入回复内容', 'error'); return; }
        const endpoint = replyModal.type === 'repair'
            ? `/repairs/${replyModal.item.id}`
            : `/complaints/${replyModal.item.id}`;

        try {
            const response = await fetch(`${API_BASE}${endpoint}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ adminComment: replyText })
            });
            if (response.ok) {
                showToast('回复成功');
                setReplyModal({ open: false, item: null, type: '' });
                setReplyText('');
                fetchHistory();
            } else {
                showToast('回复失败', 'error');
            }
        } catch { showToast('网络错误', 'error'); }
    };

    const handleDelete = async (id) => {
        setConfirmModal({
            open: true,
            title: '删除记录',
            message: `确定删除此记录？`,
            onConfirm: async () => {
                try {
                    setConfirmModal({ ...confirmModal, open: false });
                    const endpoint = activeTab === 'repair' ? `/repairs/${id}` : `/complaints/${id}`;
                    await fetch(`${API_BASE}${endpoint}`, { method: 'DELETE' });
                    if (activeTab === 'repair') {
                        setRepairs(repairs.filter(r => r.id !== id));
                        setStats({ ...stats, total: stats.total - 1 });
                    } else {
                        setComplaints(complaints.filter(c => c.id !== id));
                        setStats({ ...stats, total: stats.total - 1 });
                    }
                    showToast('删除成功');
                } catch (err) {
                    showToast('删除失败', 'error');
                    console.error(err);
                }
            }
        });
    };

    const currentHistory = activeTab === 'repair' ? repairs : complaints;

    // Admin sees all, resident sees only own records
    const filteredHistory = isAdmin
        ? currentHistory
        : currentHistory.filter(item => item.unitNo === formData.unitNo);

    return (
        <div className="max-w-5xl mx-auto space-y-8">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                {isAdmin ? '报修投诉管理' : '报修投诉'}
            </h1>

            {/* Same as before */}
            <div className="flex justify-center mb-8">
                <div className="bg-white dark:bg-gray-800 p-1 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 flex">
                    <button
                        onClick={() => setActiveTab('repair')}
                        className={cn(
                            "px-6 py-2 rounded-lg text-sm font-medium transition-all",
                            activeTab === 'repair' ? "bg-blue-600 text-white shadow-md" : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                        )}
                    >
                        报修申请
                    </button>
                    <button
                        onClick={() => setActiveTab('complaint')}
                        className={cn(
                            "px-6 py-2 rounded-lg text-sm font-medium transition-all",
                            activeTab === 'complaint' ? "bg-orange-500 text-white shadow-md" : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                        )}
                    >
                        投诉建议
                    </button>
                </div>
            </div>

            {/* Stats Summary */}
            <div className="grid grid-cols-4 gap-4 mb-6">
                <Card className="text-center">
                    <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</div>
                    <div className="text-xs text-gray-500">总计</div>
                </Card>
                <Card className="text-center">
                    <div className="text-2xl font-bold text-gray-600">{stats.pending}</div>
                    <div className="text-xs text-gray-500">待处理</div>
                </Card>
                <Card className="text-center">
                    <div className="text-2xl font-bold text-blue-600">{stats.processing}</div>
                    <div className="text-xs text-gray-500">处理中</div>
                </Card>
                <Card className="text-center">
                    <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
                    <div className="text-xs text-gray-500">已完成</div>
                </Card>
            </div>

            <div className={`grid grid-cols-1 ${isAdmin ? '' : 'md:grid-cols-2'} gap-8`}>
                {/* Submit Form (Resident Only) */}
                {!isAdmin && (
                    <Card>
                        <h2 className="text-xl font-bold mb-6 dark:text-gray-200">
                            {activeTab === 'repair' ? '提交报修单' : '提交反馈'}
                        </h2>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <Input
                                label="标题"
                                placeholder="例如：客厅灯具损坏"
                                value={formData.title}
                                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                            />

                            <div className="space-y-1">
                                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">详细描述</label>
                                <textarea
                                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none h-32 bg-white dark:bg-gray-800 dark:text-gray-100"
                                    placeholder="请详细描述您遇到的问题..."
                                    value={formData.detail}
                                    onChange={(e) => setFormData({ ...formData, detail: e.target.value })}
                                />
                            </div>

                            <div
                                onClick={() => fileInputRef.current?.click()}
                                className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-6 flex flex-col items-center justify-center text-gray-500 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors"
                            >
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    className="hidden"
                                    accept="image/*"
                                    onChange={handleFileChange}
                                />
                                {selectedFile ? (
                                    <div className="flex flex-col items-center text-green-600">
                                        <CheckCircle2 className="mb-2" />
                                        <p className="text-sm font-medium">{selectedFile.name}</p>
                                        <p className="text-xs text-gray-400 mt-1">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                                    </div>
                                ) : (
                                    <>
                                        <Upload className="mb-2" />
                                        <p className="text-sm">点击或拖拽上传图片</p>
                                        <p className="text-xs text-gray-400 mt-1">支持 JPG, PNG (Max 5MB)</p>
                                    </>
                                )}
                            </div>



                            <Button
                                type="submit"
                                className="w-full"
                                variant={activeTab === 'repair' ? 'primary' : 'warning'}
                                disabled={loading}
                            >
                                {loading ? '提交中...' : `提交${activeTab === 'repair' ? '报修' : '投诉'}`}
                            </Button>
                        </form>


                    </Card>
                )}

                {/* History Records */}
                <div className="space-y-4">
                    <div className="flex justify-between items-center">
                        <h3 className="font-semibold text-gray-600 dark:text-gray-400">
                            {isAdmin ? '所有记录' : '历史记录'}
                        </h3>
                        <span className="text-sm text-gray-500">{filteredHistory.length} 条</span>
                    </div>

                    {filteredHistory.length === 0 ? (
                        <Card className="text-center py-8 text-gray-400">
                            暂无记录
                        </Card>
                    ) : (
                        filteredHistory.map((item) => (
                            <Card key={item.id} className="hover:shadow-md transition-shadow">
                                <div className="flex justify-between items-start mb-2">
                                    <div>
                                        <h4 className="font-bold text-gray-900 dark:text-gray-200">
                                            {item.title}
                                        </h4>
                                        {isAdmin && (
                                            <span className="text-xs text-gray-400">单元: {item.unitNo}</span>
                                        )}
                                    </div>
                                    <StatusBadge status={item.status} />
                                </div>
                                <p className="text-sm text-gray-500 mb-3 line-clamp-2">
                                    {item.detail}
                                </p>

                                {item.adminComment && (
                                    <div className="mb-3 p-2 bg-blue-50 dark:bg-blue-900/20 rounded text-sm">
                                        <div className="font-medium text-blue-700 dark:text-blue-300 mb-1">管理员回复：</div>
                                        <div className="text-gray-700 dark:text-gray-300">{item.adminComment}</div>
                                    </div>
                                )}

                                <div className="flex items-center justify-between text-xs text-gray-400">
                                    <div className="flex items-center gap-2">
                                        <Clock size={12} />
                                        <span>{item.createdAt}</span>
                                    </div>
                                    {item.resolvedAt && (
                                        <span className="text-green-600">完成于 {item.resolvedAt}</span>
                                    )}
                                </div>

                                {/* Admin Actions */}
                                {isAdmin && (
                                    <div className="mt-3 pt-3 border-t dark:border-gray-700 flex gap-2 flex-wrap">
                                        {item.status === 'pending' && (
                                            <Button
                                                size="sm"
                                                className="gap-1 bg-blue-600 hover:bg-blue-700 text-white"
                                                onClick={() => handleUpdateStatus(item, 'processing')}
                                            >
                                                <Wrench size={14} /> 开始处理
                                            </Button>
                                        )}
                                        {(item.status === 'pending' || item.status === 'processing') && (
                                            <Button
                                                size="sm"
                                                className="gap-1 bg-green-600 hover:bg-green-700 text-white"
                                                onClick={() => handleUpdateStatus(item, 'completed')}
                                            >
                                                <Check size={14} /> 标记完成
                                            </Button>
                                        )}
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            className="gap-1"
                                            onClick={() => {
                                                setReplyModal({ open: true, item, type: activeTab });
                                                setReplyText(item.adminComment || '');
                                            }}
                                        >
                                            <MessageSquare size={14} /> 回复
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="danger"
                                            className="gap-1 bg-red-600 hover:bg-red-700 text-white"
                                            onClick={(e) => handleDelete(item.id)}
                                        >
                                            <Trash2 size={14} /> 删除
                                        </Button>
                                    </div>
                                )}
                            </Card>
                        ))
                    )}
                </div>
            </div>

            {/* Reply Modal */}
            <Modal
                isOpen={replyModal.open}
                onClose={() => { setReplyModal({ open: false, item: null, type: '' }); setReplyText(''); }}
                title={`回复${replyModal.type === 'repair' ? '报修' : '投诉'}: ${replyModal.item?.title || ''}`}
            >
                <div className="space-y-4">
                    <div className="p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg text-sm text-gray-600 dark:text-gray-300">
                        <p className="font-medium mb-1">原始内容：</p>
                        <p>{replyModal.item?.detail}</p>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">管理员回复</label>
                        <textarea
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 outline-none h-32"
                            placeholder="请输入回复内容..."
                        />
                    </div>
                    <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={() => { setReplyModal({ open: false, item: null, type: '' }); setReplyText(''); }}>取消</Button>
                        <Button onClick={handleReply}>提交回复</Button>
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
                    <CheckCircle className="text-blue-500" size={24} />
                    <p className="text-gray-600 dark:text-gray-300">{confirmModal.message}</p>
                </div>
            </Modal>
        </div>
    );
}

function StatusBadge({ status }) {
    const styles = {
        pending: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
        processing: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
        completed: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',
    };

    const labels = {
        pending: '待处理',
        processing: '处理中',
        completed: '已完成'
    };

    return (
        <span className={`text-xs px-2 py-1 rounded-full font-medium ${styles[status]}`}>
            {labels[status]}
        </span>
    );
}
