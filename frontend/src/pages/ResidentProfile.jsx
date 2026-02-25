import React, { useState, useEffect } from 'react';
import { User, Plus, Edit2, Trash2, Save, Search, Car, Receipt, Wrench, AlertCircle } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import axios from 'axios';

const API = 'http://localhost:8000/api';

export default function ResidentProfile() {
    const { showToast } = useToast();
    const role = localStorage.getItem('role') || 'resident';
    const isAdmin = role === 'admin';

    // === Admin: Resident List State ===
    const [residents, setResidents] = useState([]);
    const [selectedResident, setSelectedResident] = useState(null);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [showAddResident, setShowAddResident] = useState(false);
    const [newResident, setNewResident] = useState({
        unitNo: '', ownerName: '', phone: '', housingTypeId: 'T002'
    });

    // === Resident: Profile State ===
    const [profile, setProfile] = useState({
        unitNo: localStorage.getItem('username') || 'A-301',
        ownerName: '张三', phone: '13800138000', wechat: 'zhangsan123'
    });
    const [members, setMembers] = useState([
        { id: 1, name: '张三', identity: '职工', occupation: '工程师', company: '科技公司', phone: '13800138000', relationship: '户主' },
        { id: 2, name: '李四', identity: '职工', occupation: '教师', company: '第一中学', phone: '13900139000', relationship: '配偶' }
    ]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingMember, setEditingMember] = useState(null);
    const [formData, setFormData] = useState({
        name: '', identity: '', occupation: '', company: '', phone: '', wechat: '', relationship: ''
    });

    // === Confirmation Modal State ===
    const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', onConfirm: null });

    // === Related Data (for selected resident) ===
    const [relatedVehicles, setRelatedVehicles] = useState([]);
    const [relatedRepairs, setRelatedRepairs] = useState([]);

    useEffect(() => {
        if (isAdmin) {
            fetchResidents();
        } else {
            fetchMyProfile();
        }
    }, []);

    const fetchMyProfile = async () => {
        try {
            setLoading(true);
            const response = await axios.get(`${API}/residents`);
            const myUnit = localStorage.getItem('username');
            const myData = (response.data || []).find(r => r.unitNo === myUnit);
            if (myData) {
                setProfile({
                    unitNo: myData.unitNo,
                    ownerName: myData.ownerName,
                    phone: myData.phone || '',
                    wechat: myData.wechat || ''
                });
                setMembers(myData.familyMembers || []);
            }
        } catch (err) {
            console.error("Failed to fetch profile", err);
            // If 404, we just leave profile as default (from localStorage) to allow creation
            if (err.response && err.response.status === 404) {
                // Do nothing, let user fill and save
            }
        } finally {
            setLoading(false);
        }
    };

    const fetchResidents = async () => {
        try {
            setLoading(true);
            const response = await axios.get(`${API}/residents`);
            setResidents(response.data || []);
        } catch { setResidents([]); }
        finally { setLoading(false); }
    };

    const handleAddResident = async () => {
        if (!newResident.unitNo || !newResident.ownerName) {
            showToast('请填写单元号和户主姓名', 'error'); return;
        }
        if (newResident.phone && !validatePhone(newResident.phone)) {
            showToast('请输入有效的手机号', 'error'); return;
        }
        try {
            await axios.post(`${API}/residents`, newResident);
            showToast('住户添加成功！');
            setShowAddResident(false);
            setNewResident({ unitNo: '', ownerName: '', phone: '', housingTypeId: 'T002' });
            fetchResidents();
        } catch { showToast('添加失败', 'error'); }
    };

    const handleSelectResident = async (resident) => {
        setSelectedResident(resident);
        // Fetch related data
        try {
            const [vehiclesRes, repairsRes] = await Promise.allSettled([
                axios.get(`${API}/vehicles/search?q=${resident.unitNo}`),
                axios.get(`${API}/repairs`)
            ]);
            setRelatedVehicles(vehiclesRes.status === 'fulfilled' ? vehiclesRes.value.data : []);
            const allRepairs = repairsRes.status === 'fulfilled' ? repairsRes.value.data : [];
            setRelatedRepairs(Array.isArray(allRepairs) ? allRepairs.filter(r => r.unitNo === resident.unitNo) : []);
        } catch {
            setRelatedVehicles([]);
            setRelatedRepairs([]);
        }
    };

    // === Admin/Resident: Save Family Member ===
    const validatePhone = (phone) => /^1[3-9]\d{9}$/.test(phone);

    const handleAdminSaveMember = async () => {
        if (!formData.name || !formData.relationship) {
            showToast('请填写姓名和与户主关系', 'error'); return;
        }
        if (formData.phone && !validatePhone(formData.phone)) {
            showToast('请输入有效的手机号', 'error'); return;
        }

        try {
            const updatedMembers = [...(selectedResident.familyMembers || []), { ...formData }];
            await axios.put(`${API}/residents/${selectedResident.unitNo}`, {
                ...selectedResident,
                familyMembers: updatedMembers
            });
            setSelectedResident({ ...selectedResident, familyMembers: updatedMembers });
            setIsModalOpen(false);
            showToast('家庭成员添加成功！');
            fetchResidents();
        } catch (err) {
            showToast('操作失败', 'error');
        }
    };

    // === Member Modal ===
    const openModal = (member = null) => {
        if (member) {
            setFormData(member); setEditingMember(member);
        } else {
            setFormData({ name: '', identity: '', occupation: '', company: '', phone: '', wechat: '', relationship: '' });
            setEditingMember(null);
        }
        setIsModalOpen(true);
    };

    const handleSaveMember = async () => {
        if (!formData.name || !formData.relationship) {
            showToast('请填写姓名和与户主关系', 'error'); return;
        }
        if (formData.phone && !validatePhone(formData.phone)) {
            showToast('请输入有效的手机号', 'error'); return;
        }

        try {
            let updatedMembers;
            if (editingMember) {
                updatedMembers = members.map(m => (m.id === formData.id || m.name === editingMember.name) ? formData : m);
            } else {
                updatedMembers = [...members, { ...formData, id: Date.now() }];
            }

            await axios.put(`${API}/residents/${profile.unitNo}`, {
                ...profile,
                familyMembers: updatedMembers
            });

            setMembers(updatedMembers);
            setIsModalOpen(false);
            showToast('保存成功');
        } catch (err) {
            if (err.response && err.response.status === 404) {
                // Resident not found, try creating
                try {
                    await axios.post(`${API}/residents`, {
                        unitNo: profile.unitNo,
                        ownerName: profile.ownerName,
                        phone: profile.phone,
                        familyMembers: updatedMembers,
                        housingTypeId: 'T002' // Default
                    });
                    setMembers(updatedMembers);
                    setIsModalOpen(false);
                    showToast('保存成功 (已自动创建住户档案)');
                    return;
                } catch (createErr) {
                    showToast('创建住户失败', 'error');
                }
            } else {
                showToast('保存失败', 'error');
            }
        }
    };

    const handleDeleteMember = async (id) => {
        setConfirmModal({
            open: true,
            title: '删除成员',
            message: '确定删除此成员？',
            onConfirm: async () => {
                try {
                    setConfirmModal({ ...confirmModal, open: false });
                    const updatedMembers = members.filter(m => m.id !== id);
                    await axios.put(`${API}/residents/${profile.unitNo}`, {
                        ...profile,
                        familyMembers: updatedMembers
                    });
                    setMembers(updatedMembers);
                    showToast('删除成功');
                } catch (err) {
                    showToast('删除失败', 'error');
                }
            }
        });
    };

    const handleDeleteResident = async (unitNo, e) => {
        e.stopPropagation();
        setConfirmModal({
            open: true,
            title: '删除住户',
            message: `确定删除住户 ${unitNo}？此操作不可恢复。`,
            onConfirm: async () => {
                try {
                    setConfirmModal({ ...confirmModal, open: false });
                    await axios.delete(`${API}/residents/${unitNo}`);
                    setResidents(residents.filter(r => r.unitNo !== unitNo));
                    if (selectedResident?.unitNo === unitNo) setSelectedResident(null);
                    showToast('删除成功');
                } catch (err) {
                    showToast('删除失败', 'error');
                    console.error(err);
                }
            }
        });
    };

    // === Edit Resident Logic ===
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editForm, setEditForm] = useState({ unitNo: '', ownerName: '', phone: '', area: 0, moveInDate: '' });

    const handleEditClick = (resident, e) => {
        e.stopPropagation();
        setEditForm({
            unitNo: resident.unitNo,
            ownerName: resident.ownerName,
            phone: resident.phone || '',
            area: resident.area || 0,
            moveInDate: resident.moveInDate || ''
        });
        setIsEditModalOpen(true);
    };

    const handleUpdateResident = async () => {
        if (editForm.phone && !validatePhone(editForm.phone)) {
            showToast('请输入有效的手机号', 'error'); return;
        }
        try {
            await axios.put(`${API}/residents/${editForm.unitNo}`, editForm);
            showToast('更新成功！');
            setIsEditModalOpen(false);
            fetchResidents();
            // If selected, update it too
            if (selectedResident?.unitNo === editForm.unitNo) {
                setSelectedResident({ ...selectedResident, ...editForm });
            }
        } catch (e) {
            showToast('更新失败', 'error');
        }
    };

    const filteredResidents = residents.filter(r =>
        (r.unitNo || '').includes(search) || (r.ownerName || '').includes(search)
    );

    if (loading) return <div className="flex items-center justify-center h-64"><div className="text-gray-500">加载中...</div></div>;

    // ========================
    // ADMIN VIEW
    // ========================
    if (isAdmin) {
        return (
            <div className="space-y-6">
                <div className="flex justify-between items-center">
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">住户管理</h1>
                    <Button onClick={() => setShowAddResident(!showAddResident)} className="gap-2">
                        <Plus size={16} /> 添加住户
                    </Button>
                </div>

                {/* Add Resident Form */}
                {showAddResident && (
                    <Card>
                        <h3 className="font-semibold mb-4 text-gray-700 dark:text-gray-200">新增住户</h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <Input label="单元号" placeholder="如: A-101" value={newResident.unitNo}
                                onChange={(e) => setNewResident({ ...newResident, unitNo: e.target.value })} />
                            <Input label="户主姓名" value={newResident.ownerName}
                                onChange={(e) => setNewResident({ ...newResident, ownerName: e.target.value })} />
                            <Input label="手机号" value={newResident.phone}
                                onChange={(e) => setNewResident({ ...newResident, phone: e.target.value })} />
                            <Input label="房型" value={newResident.housingTypeId}
                                onChange={(e) => setNewResident({ ...newResident, housingTypeId: e.target.value })} />
                        </div>
                        <div className="mt-4 flex justify-end gap-2">
                            <Button variant="outline" onClick={() => setShowAddResident(false)}>取消</Button>
                            <Button onClick={handleAddResident}>提交</Button>
                        </div>
                    </Card>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Resident List */}
                    <div className="lg:col-span-1 space-y-4">
                        <Card className="p-0 overflow-hidden">
                            <div className="p-4 bg-gray-50 dark:bg-gray-800 border-b dark:border-gray-700">
                                <div className="relative">
                                    <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
                                    <Input placeholder="搜索单元号或姓名..." className="pl-10"
                                        value={search} onChange={e => setSearch(e.target.value)} />
                                </div>
                            </div>
                            <div className="max-h-[500px] overflow-y-auto divide-y dark:divide-gray-700">
                                {filteredResidents.length > 0 ? filteredResidents.map((r, i) => (
                                    <div
                                        key={i}
                                        onClick={() => handleSelectResident(r)}
                                        className={`p-4 cursor-pointer transition-colors hover:bg-blue-50 dark:hover:bg-blue-900/20 ${selectedResident?.unitNo === r.unitNo ? 'bg-blue-50 dark:bg-blue-900/20 border-l-4 border-l-blue-600' : ''
                                            }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="bg-blue-100 dark:bg-blue-900/30 p-2 rounded-full">
                                                    <User size={16} className="text-blue-600" />
                                                </div>
                                                <div>
                                                    <p className="font-medium text-gray-900 dark:text-gray-200">{r.ownerName}</p>
                                                    <p className="text-xs text-gray-500">{r.unitNo} · {r.phone || '无电话'}</p>
                                                </div>
                                            </div>
                                            <div className="flex gap-1">
                                                <button
                                                    onClick={(e) => handleEditClick(r, e)}
                                                    className="text-gray-400 hover:text-blue-500 transition-colors p-2"
                                                    title="编辑住户"
                                                >
                                                    <Edit2 size={16} />
                                                </button>
                                                <button
                                                    onClick={(e) => handleDeleteResident(r.unitNo, e)}
                                                    className="text-gray-400 hover:text-red-500 transition-colors p-2"
                                                    title="删除住户"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )) : (
                                    <div className="p-8 text-center text-gray-500">暂无住户数据</div>
                                )}
                            </div>
                        </Card>
                    </div>

                    {/* Resident Detail */}
                    <div className="lg:col-span-2 space-y-4">
                        {selectedResident ? (
                            <>
                                {/* Basic Info */}
                                <Card>
                                    <h3 className="font-semibold mb-4 text-gray-700 dark:text-gray-200">
                                        住户详情 — {selectedResident.unitNo}
                                    </h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <span className="text-sm text-gray-500">单元号</span>
                                            <p className="font-semibold dark:text-gray-200">{selectedResident.unitNo}</p>
                                        </div>
                                        <div>
                                            <span className="text-sm text-gray-500">户主姓名</span>
                                            <p className="font-semibold dark:text-gray-200">{selectedResident.ownerName}</p>
                                        </div>
                                        <div>
                                            <span className="text-sm text-gray-500">手机号</span>
                                            <p className="font-semibold dark:text-gray-200">{selectedResident.phone || '未填写'}</p>
                                        </div>
                                        <div>
                                            <span className="text-sm text-gray-500">房屋面积</span>
                                            <p className="font-semibold dark:text-gray-200">{selectedResident.area || 0} m²</p>
                                        </div>
                                    </div>
                                </Card>

                                {/* Related Vehicles */}
                                <Card>
                                    <div className="flex items-center gap-2 mb-3">
                                        <Car size={18} className="text-blue-600" />
                                        <h3 className="font-semibold text-gray-700 dark:text-gray-200">关联车辆</h3>
                                    </div>
                                    {relatedVehicles.length > 0 ? (
                                        <div className="space-y-2">
                                            {relatedVehicles.map((v, i) => (
                                                <div key={i} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                                                    <div>
                                                        <span className="font-medium dark:text-gray-200">{v.plateNumber}</span>
                                                        <span className="text-sm text-gray-500 ml-2">{v.ownerName}</span>
                                                    </div>
                                                    <Badge variant="info">{v.parkingSpot || '未分配车位'}</Badge>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-gray-500 text-sm py-2">暂无关联车辆</p>
                                    )}
                                </Card>

                                {/* Related Repairs */}
                                <Card>
                                    <div className="flex items-center gap-2 mb-3">
                                        <Wrench size={18} className="text-orange-600" />
                                        <h3 className="font-semibold text-gray-700 dark:text-gray-200">报修记录</h3>
                                    </div>
                                    {relatedRepairs.length > 0 ? (
                                        <div className="space-y-2">
                                            {relatedRepairs.map((r, i) => (
                                                <div key={i} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                                                    <div>
                                                        <span className="font-medium dark:text-gray-200">{r.title}</span>
                                                        <span className="text-xs text-gray-500 ml-2">{r.createdAt}</span>
                                                    </div>
                                                    <Badge variant={r.status === 'completed' ? 'success' : r.status === 'processing' ? 'warning' : 'info'}>
                                                        {r.status === 'completed' ? '已完成' : r.status === 'processing' ? '处理中' : '待处理'}
                                                    </Badge>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-gray-500 text-sm py-2">暂无报修记录</p>
                                    )}
                                </Card>

                                {/* Family Members */}
                                <Card>
                                    <div className="flex justify-between items-center mb-3">
                                        <div className="flex items-center gap-2">
                                            <User size={18} className="text-green-600" />
                                            <h3 className="font-semibold text-gray-700 dark:text-gray-200">家庭成员</h3>
                                        </div>
                                        <Button onClick={() => openModal()} className="gap-2" size="sm">
                                            <Plus size={16} /> 添加成员
                                        </Button>
                                    </div>
                                    {selectedResident.familyMembers && selectedResident.familyMembers.length > 0 ? (
                                        <div className="space-y-2">
                                            {selectedResident.familyMembers.map((m, i) => (
                                                <div key={i} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                                                    <div>
                                                        <span className="font-medium dark:text-gray-200">{m.name}</span>
                                                        <span className="text-xs text-gray-500 ml-2">({m.relationship})</span>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="text-sm dark:text-gray-300">{m.phone}</p>
                                                        <p className="text-xs text-gray-500">{m.identity}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-gray-500 text-sm py-2">暂无家庭成员信息</p>
                                    )}
                                </Card>

                                {/* Admin Add Member Modal */}
                                <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingMember ? '编辑成员' : '添加家庭成员'}>
                                    <div className="space-y-4">
                                        <Input label="姓名" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
                                        <Input label="身份" placeholder="退休/职工/学生" value={formData.identity} onChange={(e) => setFormData({ ...formData, identity: e.target.value })} />
                                        <Input label="职业" value={formData.occupation} onChange={(e) => setFormData({ ...formData, occupation: e.target.value })} />
                                        <Input label="工作单位/学校" value={formData.company} onChange={(e) => setFormData({ ...formData, company: e.target.value })} />
                                        <Input label="手机号" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
                                        <Input label="与户主关系" placeholder="户主/配偶/子女/父母" value={formData.relationship} onChange={(e) => setFormData({ ...formData, relationship: e.target.value })} />
                                        <div className="flex justify-end gap-2 mt-6">
                                            <Button variant="outline" onClick={() => setIsModalOpen(false)}>取消</Button>
                                            <Button onClick={handleAdminSaveMember}>保存</Button>
                                        </div>
                                    </div>
                                </Modal>
                            </>
                        ) : (
                            <Card className="flex items-center justify-center h-64">
                                <div className="text-center text-gray-500">
                                    <User size={48} className="mx-auto mb-4 opacity-50" />
                                    <p>请从左侧列表选择住户查看详情</p>
                                </div>
                            </Card>
                        )}
                    </div>
                </div>
                {/* Edit Resident Modal */}
                <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="编辑住户信息">
                    <div className="space-y-4">
                        <Input label="单元号" value={editForm.unitNo} disabled className="bg-gray-100" />
                        <Input label="户主姓名" value={editForm.ownerName} onChange={(e) => setEditForm({ ...editForm, ownerName: e.target.value })} />
                        <Input label="手机号" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
                        <Input type="number" label="房屋面积 (m²)" value={editForm.area} onChange={(e) => setEditForm({ ...editForm, area: parseFloat(e.target.value) })} />
                        <Input type="date" label="入住日期" value={editForm.moveInDate} onChange={(e) => setEditForm({ ...editForm, moveInDate: e.target.value })} />
                        <div className="flex justify-end gap-2 mt-6">
                            <Button variant="outline" onClick={() => setIsEditModalOpen(false)}>取消</Button>
                            <Button onClick={handleUpdateResident}>保存更改</Button>
                        </div>
                    </div>
                </Modal>
            </div>
        );
    }

    // ========================
    // RESIDENT VIEW
    // ========================
    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">我的资料</h1>

            {/* Basic Info */}
            <Card>
                <h3 className="font-semibold mb-4 text-gray-700 dark:text-gray-200">基本信息</h3>
                <div className="grid grid-cols-2 gap-4">
                    <Input label="单元号" value={profile.unitNo} disabled className="bg-gray-100" />
                    <Input label="户主姓名" value={profile.ownerName} onChange={(e) => setProfile({ ...profile, ownerName: e.target.value })} />
                    <Input label="手机号" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
                    <Input label="微信/QQ" value={profile.wechat} onChange={(e) => setProfile({ ...profile, wechat: e.target.value })} />
                </div>
                <div className="mt-4 flex justify-end">
                    <Button onClick={async () => {
                        if (profile.phone && !validatePhone(profile.phone)) {
                            showToast('请输入有效的手机号', 'error'); return;
                        }
                        try {
                            await axios.put(`${API}/residents/${profile.unitNo}`, {
                                ...profile,
                                familyMembers: members
                            });
                            showToast('基本信息保存成功');
                        } catch (err) {
                            if (err.response && err.response.status === 404) {
                                // Try creating
                                try {
                                    await axios.post(`${API}/residents`, {
                                        ...profile,
                                        familyMembers: members,
                                        housingTypeId: 'T002'
                                    });
                                    showToast('基本信息保存成功 (已自动创建)');
                                } catch {
                                    showToast('创建失败', 'error');
                                }
                            } else {
                                showToast('保存失败', 'error');
                            }
                        }
                    }} className="gap-2"><Save size={16} /> 保存基本信息</Button>
                </div>
            </Card>

            {/* Family Members */}
            <Card>
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-semibold text-gray-700 dark:text-gray-200">家庭成员</h3>
                    <Button onClick={() => openModal()} className="gap-2" size="sm">
                        <Plus size={16} /> 添加成员
                    </Button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50 dark:bg-gray-800">
                            <tr>
                                <th className="px-4 py-2 text-left text-sm font-medium text-gray-700 dark:text-gray-300">姓名</th>
                                <th className="px-4 py-2 text-left text-sm font-medium text-gray-700 dark:text-gray-300">身份</th>
                                <th className="px-4 py-2 text-left text-sm font-medium text-gray-700 dark:text-gray-300">职业</th>
                                <th className="px-4 py-2 text-left text-sm font-medium text-gray-700 dark:text-gray-300">单位/学校</th>
                                <th className="px-4 py-2 text-left text-sm font-medium text-gray-700 dark:text-gray-300">手机号</th>
                                <th className="px-4 py-2 text-left text-sm font-medium text-gray-700 dark:text-gray-300">与户主关系</th>
                                <th className="px-4 py-2 text-left text-sm font-medium text-gray-700 dark:text-gray-300">操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            {members.map(member => (
                                <tr key={member.id} className="border-b dark:border-gray-700">
                                    <td className="px-4 py-3 text-sm">{member.name}</td>
                                    <td className="px-4 py-3 text-sm">{member.identity}</td>
                                    <td className="px-4 py-3 text-sm">{member.occupation}</td>
                                    <td className="px-4 py-3 text-sm">{member.company}</td>
                                    <td className="px-4 py-3 text-sm">{member.phone}</td>
                                    <td className="px-4 py-3 text-sm">{member.relationship}</td>
                                    <td className="px-4 py-3 text-sm">
                                        <div className="flex gap-2">
                                            <button onClick={() => openModal(member)} className="text-blue-500 hover:text-blue-700">
                                                <Edit2 size={16} />
                                            </button>
                                            <button onClick={() => handleDeleteMember(member.id)} className="text-red-500 hover:text-red-700">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingMember ? '编辑成员' : '添加成员'}>
                <div className="space-y-4">
                    <Input label="姓名" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
                    <Input label="身份" placeholder="退休/职工/学生" value={formData.identity} onChange={(e) => setFormData({ ...formData, identity: e.target.value })} />
                    <Input label="职业" value={formData.occupation} onChange={(e) => setFormData({ ...formData, occupation: e.target.value })} />
                    <Input label="工作单位/学校" value={formData.company} onChange={(e) => setFormData({ ...formData, company: e.target.value })} />
                    <Input label="手机号" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
                    <Input label="微信/QQ" value={formData.wechat} onChange={(e) => setFormData({ ...formData, wechat: e.target.value })} />
                    <Input label="与户主关系" placeholder="户主/配偶/子女/父母" value={formData.relationship} onChange={(e) => setFormData({ ...formData, relationship: e.target.value })} />
                    <div className="flex justify-end gap-2 mt-6">
                        <Button variant="outline" onClick={() => setIsModalOpen(false)}>取消</Button>
                        <Button onClick={handleSaveMember}>保存</Button>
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
