import React, { useState, useEffect } from 'react';
import { Save, Plus, Trash2, Edit2, Building2, Home, AlertCircle } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import axios from 'axios';

const API = 'http://localhost:8000/api';

export default function CommunitySettings() {
    const { showToast } = useToast();
    const [activeTab, setActiveTab] = useState('community');

    // === Community State ===
    const [community, setCommunity] = useState({
        name: '', totalBuildings: 0, greenArea: 0, facilities: []
    });
    const [loading, setLoading] = useState(true);
    const [newFacility, setNewFacility] = useState('');

    // === Housing Types State ===
    const [types, setTypes] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingType, setEditingType] = useState(null);
    const [formData, setFormData] = useState({ id: '', name: '', area: '' });

    // === Confirmation Modal State ===
    const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', onConfirm: null });

    useEffect(() => {
        axios.get(`${API}/community`)
            .then(res => { setCommunity(res.data); setLoading(false); })
            .catch(() => setLoading(false));
        loadTypes();
    }, []);

    // === Community Functions ===
    const addFacility = () => {
        if (newFacility.trim()) {
            setCommunity({ ...community, facilities: [...community.facilities, newFacility] });
            setNewFacility('');
        }
    };

    const removeFacility = (index) => {
        setCommunity({ ...community, facilities: community.facilities.filter((_, i) => i !== index) });
    };

    const handleSaveCommunity = () => {
        axios.put(`${API}/community`, community)
            .then(() => showToast('保存成功！'))
            .catch(err => showToast('保存失败：' + err.message, 'error'));
    };

    // === Housing Type Functions ===
    const loadTypes = () => {
        axios.get(`${API}/housing-types`)
            .then(res => setTypes(res.data.types || []))
            .catch(err => console.error(err));
    };

    const openModal = (type = null) => {
        if (type) {
            setFormData(type);
            setEditingType(type);
        } else {
            setFormData({ id: '', name: '', area: '' });
            setEditingType(null);
        }
        setIsModalOpen(true);
    };

    const handleSaveType = () => {
        if (editingType) {
            axios.put(`${API}/housing-types/${formData.id}`, formData)
                .then(() => {
                    loadTypes();
                    setIsModalOpen(false);
                    showToast('修改成功！');
                })
                .catch(err => showToast('修改失败：' + (err.response?.data?.error || err.message), 'error'));
        } else {
            axios.post(`${API}/housing-types`, formData)
                .then(() => {
                    loadTypes();
                    setIsModalOpen(false);
                    showToast('添加成功！');
                })
                .catch(err => showToast('添加失败：' + (err.response?.data?.error || err.message), 'error'));
        }
    };

    const handleDeleteType = (id) => {
        setConfirmModal({
            open: true,
            title: '删除房型',
            message: '确定删除此房型？',
            onConfirm: () => {
                axios.delete(`${API}/housing-types/${id}`)
                    .then(() => {
                        loadTypes();
                        showToast('删除成功！');
                        setConfirmModal({ ...confirmModal, open: false });
                    })
                    .catch(err => {
                        showToast('删除失败：' + (err.response?.data?.error || err.message), 'error');
                        setConfirmModal({ ...confirmModal, open: false });
                    });
            }
        });
    };

    const tabs = [
        { id: 'community', label: '小区资料', icon: Building2 },
        { id: 'housing', label: '房型管理', icon: Home },
    ];

    if (loading) return <div className="flex justify-center py-20 text-gray-500">加载中...</div>;

    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">小区配置</h1>

            {/* Tab Bar */}
            <div className="flex gap-1 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${activeTab === tab.id
                            ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm'
                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-700'
                            }`}
                    >
                        <tab.icon size={16} />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            {activeTab === 'community' ? (
                <div className="space-y-6">
                    <Card>
                        <h3 className="font-semibold mb-4 text-gray-700 dark:text-gray-200">基础信息</h3>
                        <div className="space-y-4">
                            <Input label="小区名称" value={community.name}
                                onChange={(e) => setCommunity({ ...community, name: e.target.value })} />
                            <div className="grid grid-cols-2 gap-4">
                                <Input label="楼宇总数" type="number" min="1" value={community.totalBuildings}
                                    onChange={(e) => {
                                        const val = parseInt(e.target.value);
                                        if (val >= 0) setCommunity({ ...community, totalBuildings: val });
                                    }} />
                                <Input label="绿化面积 (m²)" type="number" min="0" value={community.greenArea}
                                    onChange={(e) => {
                                        const val = parseFloat(e.target.value);
                                        if (val >= 0) setCommunity({ ...community, greenArea: val });
                                    }} />
                            </div>
                        </div>
                    </Card>

                    <Card>
                        <h3 className="font-semibold mb-4 text-gray-700 dark:text-gray-200">配套设施</h3>
                        <div className="space-y-3">
                            <div className="flex gap-2 items-start">
                                <div className="flex-1">
                                    <Input placeholder="添加新设施..." value={newFacility}
                                        onChange={(e) => setNewFacility(e.target.value)}
                                        onKeyPress={(e) => e.key === 'Enter' && addFacility()} />
                                </div>
                                <Button onClick={addFacility} className="gap-2 whitespace-nowrap flex-shrink-0 mt-0">
                                    <Plus size={16} /> 添加
                                </Button>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {(community.facilities || []).filter(f => f.trim() !== '').map((facility, i) => {
                                    // Find original index for removal
                                    const originalIndex = community.facilities.indexOf(facility);
                                    return (
                                        <div key={i} className="flex items-center gap-2 bg-blue-100 dark:bg-blue-900/30 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 transition-all hover:shadow-sm">
                                            <span className="text-sm font-medium text-blue-700 dark:text-blue-300">{facility}</span>
                                            <button
                                                onClick={() => removeFacility(originalIndex)}
                                                className="p-1 hover:bg-blue-200 dark:hover:bg-blue-800 rounded transition-colors text-blue-500"
                                                title="删除设施"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </Card>

                    <div className="flex justify-end">
                        <Button className="gap-2" onClick={handleSaveCommunity}>
                            <Save size={16} /> 保存设置
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="space-y-6">
                    <div className="flex justify-end">
                        <Button onClick={() => openModal()} className="gap-2">
                            <Plus size={16} /> 添加房型
                        </Button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {types.map(type => (
                            <Card key={type.id} className="hover:shadow-lg transition-shadow">
                                <div className="flex justify-between items-start mb-3">
                                    <div>
                                        <h3 className="font-bold text-lg text-gray-900 dark:text-gray-200">{type.name}</h3>
                                        <p className="text-xs text-gray-500">编号: {type.id}</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={() => openModal(type)} className="text-blue-500 hover:text-blue-700">
                                            <Edit2 size={16} />
                                        </button>
                                        <button onClick={() => handleDeleteType(type.id)} className="text-red-500 hover:text-red-700">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                                <div className="text-center py-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                                    <span className="text-3xl font-bold text-blue-600 dark:text-blue-400">{type.area}</span>
                                    <span className="text-sm text-gray-600 dark:text-gray-400 ml-1">m²</span>
                                </div>
                            </Card>
                        ))}
                    </div>

                    <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingType ? '编辑房型' : '添加房型'}>
                        <div className="space-y-4">
                            <Input label="房型编号" value={formData.id}
                                onChange={(e) => setFormData({ ...formData, id: e.target.value })} disabled={!!editingType} />
                            <Input label="房型名称" placeholder="如：一居室、两居室" value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
                            <Input label="建筑面积 (m²)" type="number" value={formData.area}
                                onChange={(e) => setFormData({ ...formData, area: parseFloat(e.target.value) })} />
                            <div className="flex justify-end gap-2 mt-6">
                                <Button variant="outline" onClick={() => setIsModalOpen(false)}>取消</Button>
                                <Button onClick={handleSaveType}>保存</Button>
                            </div>
                        </div>
                    </Modal>
                </div>
            )}
        </div>
    );
}
