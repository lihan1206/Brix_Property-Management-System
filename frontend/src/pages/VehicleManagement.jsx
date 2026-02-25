import React, { useState, useEffect } from 'react';
import { Car, Plus, DollarSign, Search, User, Trash2, Edit2 } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { useToast } from '../context/ToastContext';
import { AlertCircle, CheckCircle } from 'lucide-react';
import axios from 'axios';

const API = 'http://localhost:8000/api';

export default function VehicleManagement() {
    const { showToast } = useToast();
    const role = localStorage.getItem('role') || 'resident';
    const isAdmin = role === 'admin';
    const [activeTab, setActiveTab] = useState('vehicles');

    // === Vehicle State ===
    const [vehicles, setVehicles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [showAddModal, setShowAddModal] = useState(false);
    const [newVehicle, setNewVehicle] = useState({
        plateNumber: '', ownerName: '', ownerPhone: '',
        unitNo: localStorage.getItem('username') || 'A-301',
        parkingSpot: ''
    });

    // === Parking State ===
    const [selectedSpot, setSelectedSpot] = useState(null);
    const [residents, setResidents] = useState([]);
    const [assignForm, setAssignForm] = useState({ unitNo: '', plateNumber: '' });

    // === Confirmation Modal State ===
    const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', onConfirm: null });

    // Generate spots from actual vehicle data
    const allSpotIds = Array.from({ length: 40 }).map((_, i) => `P-${101 + i}`);
    const spots = allSpotIds.map(id => {
        const assignedVehicle = vehicles.find(v => v.parkingSpot === id);
        return {
            id,
            status: assignedVehicle ? 'occupied' : 'free',
            owner: assignedVehicle?.ownerName || null,
            plate: assignedVehicle?.plateNumber || null,
            unit: assignedVehicle?.unitNo || null,
        };
    });
    const freeSpots = spots.filter(s => s.status === 'free');

    useEffect(() => { fetchVehicles(); }, []);

    useEffect(() => {
        if (isAdmin) {
            axios.get(`${API}/residents`).then(res => setResidents(res.data || [])).catch(() => { });
        }
    }, []);

    const fetchVehicles = async () => {
        try {
            setLoading(true);
            const response = await axios.get(`${API}/vehicles`);
            if (isAdmin) {
                setVehicles(response.data || []);
            } else {
                const currentUnit = localStorage.getItem('username') || 'A-301';
                setVehicles((response.data || []).filter(v => v.unitNo === currentUnit));
            }
        } catch { setVehicles([]); }
        finally { setLoading(false); }
    };

    // Auto-fill owner info for residents
    useEffect(() => {
        if (!isAdmin && showAddModal) {
            const currentUnit = localStorage.getItem('username');
            if (currentUnit) {
                // Fetch residents to find self
                axios.get(`${API}/residents`).then(res => {
                    const self = (res.data || []).find(r => r.unitNo === currentUnit);
                    if (self) {
                        setNewVehicle(prev => ({
                            ...prev,
                            ownerName: self.ownerName || '',
                            ownerPhone: self.phone || ''
                        }));
                    }
                }).catch(() => { });
            }
        }
    }, [isAdmin, showAddModal]);

    const validatePhone = (phone) => /^1[3-9]\d{9}$/.test(phone);

    const handleAddVehicle = async () => {
        if (!newVehicle.plateNumber || !newVehicle.ownerName || !newVehicle.ownerPhone) {
            showToast('请填写完整信息', 'error'); return;
        }
        if (newVehicle.ownerPhone && !validatePhone(newVehicle.ownerPhone)) {
            showToast('请输入有效的手机号', 'error'); return;
        }
        try {
            await axios.post(`${API}/vehicles`, newVehicle);
            showToast('车辆登记成功！');
            setShowAddModal(false);
            setNewVehicle({ plateNumber: '', ownerName: '', ownerPhone: '', unitNo: localStorage.getItem('username') || 'A-301', parkingSpot: '' });
            fetchVehicles();
        } catch { showToast('车辆登记失败，请稍后重试', 'error'); }
    };

    const handleSearch = async () => {
        if (!searchQuery) { setSearchResults([]); return; }
        try {
            const response = await axios.get(`${API}/vehicles/search?q=${searchQuery}`);
            setSearchResults(response.data);
        } catch { setSearchResults([]); }
    };

    const handlePayParkingFee = async (vehicle) => {
        setConfirmModal({
            open: true,
            title: '缴纳车位费',
            message: `确认缴纳车位费 ¥${vehicle.monthlyParkingFee || 200} 元/月？`,
            onConfirm: async () => {
                try {
                    setConfirmModal({ ...confirmModal, open: false });
                    await axios.post(`${API}/fees/payments`, {
                        unitNo: vehicle.unitNo, amount: vehicle.monthlyParkingFee || 200,
                        period: '2026-02', paymentType: '车位费'
                    });
                    showToast('缴费成功！');
                } catch { showToast('缴费失败，请稍后重试', 'error'); }
            }
        });
    };

    const handleAssignSpot = async (spot) => {
        if (!assignForm.plateNumber) { showToast('请选择车辆', 'error'); return; }
        try {
            await axios.put(`${API}/vehicles`, {
                plateNumber: assignForm.plateNumber,
                parkingSpot: spot.id
            });
            showToast(`车位 ${spot.id} 已分配给 ${assignForm.plateNumber}！`);
            setSelectedSpot(null);
            setAssignForm({ unitNo: '', plateNumber: '' });
            fetchVehicles();
        } catch { showToast('分配失败，请稍后重试', 'error'); }
    };

    const handleDeleteVehicle = async (plate, e) => {
        setConfirmModal({
            open: true,
            title: '删除车辆',
            message: `确定删除车辆 ${plate}？`,
            onConfirm: async () => {
                try {
                    setConfirmModal({ ...confirmModal, open: false });
                    await axios.delete(`${API}/vehicles/${plate}`);
                    setVehicles(vehicles.filter(v => v.plateNumber !== plate));
                    showToast('删除成功');
                } catch (err) {
                    showToast('删除失败', 'error');
                    console.error(err);
                }
            }
        });
    };

    const handleReleaseSpot = async (spot) => {
        setConfirmModal({
            open: true,
            title: '释放车位',
            message: `确定释放车位 ${spot.id}？`,
            onConfirm: async () => {
                try {
                    setConfirmModal({ ...confirmModal, open: false });
                    await axios.put(`${API}/vehicles`, {
                        plateNumber: spot.plate,
                        parkingSpot: ''
                    });
                    showToast(`车位 ${spot.id} 已释放！`);
                    setSelectedSpot(null);
                    fetchVehicles();
                } catch { showToast('释放失败，请稍后重试', 'error'); }
            }
        });
    };

    // === Edit Vehicle Logic ===
    const [isEditVehicleModalOpen, setIsEditVehicleModalOpen] = useState(false);
    const [editVehicleForm, setEditVehicleForm] = useState({
        plateNumber: '', ownerName: '', ownerPhone: '', parkingSpot: ''
    });

    const handleEditClick = (vehicle) => {
        setEditVehicleForm({
            plateNumber: vehicle.plateNumber,
            ownerName: vehicle.ownerName,
            ownerPhone: vehicle.ownerPhone,
            parkingSpot: vehicle.parkingSpot || ''
        });
        setIsEditVehicleModalOpen(true);
    };

    const handleUpdateVehicle = async () => {
        try {
            await axios.put(`${API}/vehicles/${editVehicleForm.plateNumber}`, editVehicleForm);
            showToast('车辆信息更新成功！');
            setIsEditVehicleModalOpen(false);
            fetchVehicles();
        } catch { showToast('更新失败', 'error'); }
    };

    const tabs = [
        { id: 'vehicles', label: '车辆登记', icon: Car },
        { id: 'parking', label: '车位管理', icon: Car },
    ];

    if (loading) return <div className="flex items-center justify-center h-64"><div className="text-gray-500">加载中...</div></div>;

    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                {isAdmin ? '车辆车位' : '我的车辆'}
            </h1>

            {/* Tab Bar (admin only) */}
            {isAdmin && (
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
            )}

            {/* === Vehicle Registration Tab === */}
            {(activeTab === 'vehicles' || !isAdmin) && (
                <div className="space-y-6">
                    {/* Search */}
                    <Card>
                        <h3 className="font-semibold mb-4 text-gray-700 dark:text-gray-200">车辆查询</h3>
                        <div className="flex gap-2">
                            <Input placeholder="输入车牌号或车位号查询" value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyPress={(e) => e.key === 'Enter' && handleSearch()} />
                            <Button onClick={handleSearch} className="flex items-center gap-2 whitespace-nowrap shrink-0 px-4">
                                <Search size={16} /> 搜索
                            </Button>
                        </div>
                        {searchResults.length > 0 && (
                            <div className="mt-4 overflow-x-auto">
                                <table className="w-full">
                                    <thead className="bg-gray-50 dark:bg-gray-800">
                                        <tr>
                                            <th className="px-4 py-2 text-left text-sm">车牌号</th>
                                            <th className="px-4 py-2 text-left text-sm">车主</th>
                                            <th className="px-4 py-2 text-left text-sm">单元号</th>
                                            <th className="px-4 py-2 text-left text-sm">车位号</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {searchResults.map((v, i) => (
                                            <tr key={i} className="border-b dark:border-gray-700">
                                                <td className="px-4 py-3 text-sm">{v.plateNumber}</td>
                                                <td className="px-4 py-3 text-sm">{v.ownerName}</td>
                                                <td className="px-4 py-3 text-sm">{v.unitNo}</td>
                                                <td className="px-4 py-3 text-sm">{v.parkingSpot || '未分配'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Card>

                    {/* Vehicle List */}
                    <Card>
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="font-semibold text-gray-700 dark:text-gray-200">
                                {isAdmin ? '所有车辆' : '我的车辆'}
                            </h3>
                            <Button onClick={() => setShowAddModal(true)} className="gap-2" size="sm">
                                <Plus size={16} /> 添加车辆
                            </Button>
                        </div>

                        {vehicles.length > 0 ? (
                            <div className="space-y-4">
                                {vehicles.map((vehicle, index) => (
                                    <div key={index} className="border dark:border-gray-700 rounded-lg p-4">
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                            <div>
                                                <span className="text-sm text-gray-500">车牌号</span>
                                                <p className="font-semibold dark:text-gray-200">{vehicle.plateNumber}</p>
                                            </div>
                                            <div>
                                                <span className="text-sm text-gray-500">车主姓名</span>
                                                <p className="font-semibold dark:text-gray-200">{vehicle.ownerName}</p>
                                            </div>
                                            <div>
                                                <span className="text-sm text-gray-500">联系电话</span>
                                                <p className="font-semibold dark:text-gray-200">{vehicle.ownerPhone}</p>
                                            </div>
                                            <div>
                                                <span className="text-sm text-gray-500">车位号</span>
                                                <p className="font-semibold dark:text-gray-200">{vehicle.parkingSpot || '未分配'}</p>
                                            </div>
                                        </div>
                                        {isAdmin ? (
                                            <div className="mt-4 flex justify-end gap-2">
                                                <Button variant="outline" onClick={() => handleEditClick(vehicle)} className="gap-2">
                                                    <Edit2 size={16} /> 编辑
                                                </Button>
                                                <Button variant="danger" onClick={(e) => handleDeleteVehicle(vehicle.plateNumber, e)} className="gap-2">
                                                    <Trash2 size={16} /> 删除
                                                </Button>
                                            </div>
                                        ) : (
                                            <div className="mt-4 flex justify-end">
                                                <Button onClick={() => handlePayParkingFee(vehicle)} className="gap-2 bg-green-600 hover:bg-green-700">
                                                    <DollarSign size={16} /> 缴纳车位费
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8">
                                <Car size={48} className="mx-auto text-gray-400 mb-4" />
                                <p className="text-gray-500 mb-4">{isAdmin ? '暂无车辆登记信息' : '您还没有登记车辆信息'}</p>
                            </div>
                        )}
                    </Card>

                    {/* Add Vehicle Modal */}
                    <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="登记新车辆">
                        <div className="space-y-4">
                            {!isAdmin && (
                                <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg text-sm text-blue-700 dark:text-blue-300 mb-2">
                                    <p>已自动填入您的户主信息，如有误请手动修改。</p>
                                </div>
                            )}
                            <Input label="车牌号" placeholder="如: 京A12345" value={newVehicle.plateNumber}
                                onChange={(e) => setNewVehicle({ ...newVehicle, plateNumber: e.target.value })} />
                            <Input label="车主姓名" value={newVehicle.ownerName}
                                onChange={(e) => setNewVehicle({ ...newVehicle, ownerName: e.target.value })} />
                            <Input label="联系电话" value={newVehicle.ownerPhone}
                                onChange={(e) => setNewVehicle({ ...newVehicle, ownerPhone: e.target.value })} />
                            {isAdmin && (
                                <Input label="所属单元" value={newVehicle.unitNo}
                                    onChange={(e) => setNewVehicle({ ...newVehicle, unitNo: e.target.value })} />
                            )}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">分配车位（可选）</label>
                                <select
                                    value={newVehicle.parkingSpot}
                                    onChange={(e) => setNewVehicle({ ...newVehicle, parkingSpot: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="">-- 暂不分配 --</option>
                                    {freeSpots.map(s => (
                                        <option key={s.id} value={s.id}>{s.id}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex justify-end gap-2 mt-6">
                                <Button variant="outline" onClick={() => setShowAddModal(false)}>取消</Button>
                                <Button onClick={handleAddVehicle}>提交登记</Button>
                            </div>
                        </div>
                    </Modal>
                </div>
            )}

            {/* === Parking Visualization Tab (Admin Only) === */}
            {isAdmin && activeTab === 'parking' && (
                <div className="space-y-6">
                    <div className="flex gap-4 mb-4">
                        <div className="flex items-center gap-2">
                            <div className="w-4 h-4 bg-green-400 rounded"></div>
                            <span className="text-sm dark:text-gray-300">空闲 ({freeSpots.length})</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-4 h-4 bg-orange-400 rounded"></div>
                            <span className="text-sm dark:text-gray-300">已占用 ({spots.length - freeSpots.length})</span>
                        </div>
                    </div>

                    <Card className="p-6 overflow-x-auto">
                        <div className="grid grid-cols-5 md:grid-cols-8 gap-4 min-w-[600px]">
                            {spots.map((spot) => (
                                <div
                                    key={spot.id}
                                    onClick={() => setSelectedSpot(spot)}
                                    className={`aspect-square rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all hover:scale-105 hover:shadow-lg ${spot.status === 'free'
                                        ? 'bg-green-100 dark:bg-green-900/30 border-2 border-green-200 dark:border-green-800'
                                        : 'bg-orange-100 dark:bg-orange-900/30 border-2 border-orange-200 dark:border-orange-800'
                                        }`}
                                >
                                    <Car className={spot.status === 'free' ? 'text-green-600' : 'text-orange-600'} />
                                    <span className="font-bold text-sm mt-1 dark:text-gray-200">{spot.id}</span>
                                </div>
                            ))}
                        </div>
                    </Card>

                    <Modal isOpen={!!selectedSpot} onClose={() => { setSelectedSpot(null); setAssignForm({ unitNo: '', plateNumber: '' }); }} title={`车位详情: ${selectedSpot?.id}`}>
                        <div className="space-y-4">
                            <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                                <span className="text-gray-500 dark:text-gray-400">当前状态</span>
                                <Badge variant={selectedSpot?.status === 'free' ? 'success' : 'warning'}>
                                    {selectedSpot?.status === 'free' ? '空闲' : '已占用'}
                                </Badge>
                            </div>
                            {selectedSpot?.status === 'occupied' && (
                                <div className="space-y-3">
                                    <div className="flex items-center gap-3">
                                        <User className="text-gray-400" size={18} />
                                        <div>
                                            <p className="text-xs text-gray-500">归属人</p>
                                            <p className="font-medium dark:text-gray-200">{selectedSpot.owner}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <Car className="text-gray-400" size={18} />
                                        <div>
                                            <p className="text-xs text-gray-500">绑定车辆</p>
                                            <p className="font-medium dark:text-gray-200">{selectedSpot.plate}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="w-[18px] text-center text-gray-400 text-xs border border-gray-400 rounded">U</div>
                                        <div>
                                            <p className="text-xs text-gray-500">所属单元</p>
                                            <p className="font-medium dark:text-gray-200">{selectedSpot.unit}</p>
                                        </div>
                                    </div>
                                    <div className="pt-3 border-t dark:border-gray-700">
                                        <Button variant="danger" className="w-full" onClick={() => handleReleaseSpot(selectedSpot)}>
                                            释放车位
                                        </Button>
                                    </div>
                                </div>
                            )}
                            {selectedSpot?.status === 'free' && (
                                <div className="space-y-4">
                                    <h4 className="font-semibold text-gray-700 dark:text-gray-200">分配车位</h4>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">选择住户</label>
                                        <select
                                            value={assignForm.unitNo}
                                            onChange={(e) => setAssignForm({ ...assignForm, unitNo: e.target.value, plateNumber: '' })}
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500"
                                        >
                                            <option value="">-- 请选择住户 --</option>
                                            {residents.map((r, i) => (
                                                <option key={i} value={r.unitNo}>{r.unitNo} - {r.ownerName}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">车牌号</label>
                                        <select
                                            value={assignForm.plateNumber}
                                            onChange={(e) => setAssignForm({ ...assignForm, plateNumber: e.target.value })}
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500"
                                        >
                                            <option value="">-- 请选择车辆 --</option>
                                            {vehicles
                                                .filter(v => !assignForm.unitNo || v.unitNo === assignForm.unitNo)
                                                .filter(v => !v.parkingSpot) // only unassigned vehicles
                                                .map((v, i) => (
                                                    <option key={i} value={v.plateNumber}>{v.plateNumber} ({v.ownerName})</option>
                                                ))}
                                        </select>
                                    </div>
                                    <div className="flex justify-end gap-2">
                                        <Button variant="outline" onClick={() => { setSelectedSpot(null); setAssignForm({ unitNo: '', plateNumber: '' }); }}>取消</Button>
                                        <Button onClick={() => handleAssignSpot(selectedSpot)}>确认分配</Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </Modal>
                </div>
            )}
            {/* Edit Vehicle Modal */}
            <Modal isOpen={isEditVehicleModalOpen} onClose={() => setIsEditVehicleModalOpen(false)} title="编辑车辆信息">
                <div className="space-y-4">
                    <Input label="车牌号" value={editVehicleForm.plateNumber} disabled className="bg-gray-100" />
                    <Input label="车主姓名" value={editVehicleForm.ownerName} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, ownerName: e.target.value })} />
                    <Input label="联系电话" value={editVehicleForm.ownerPhone} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, ownerPhone: e.target.value })} />
                    <Input label="车位号" value={editVehicleForm.parkingSpot} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, parkingSpot: e.target.value })} />
                    <div className="flex justify-end gap-2 mt-6">
                        <Button variant="outline" onClick={() => setIsEditVehicleModalOpen(false)}>取消</Button>
                        <Button onClick={handleUpdateVehicle}>保存更改</Button>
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
                    <AlertCircle className="text-orange-500" size={24} />
                    <p className="text-gray-600 dark:text-gray-300">{confirmModal.message}</p>
                </div>
            </Modal>
        </div >
    );
}
