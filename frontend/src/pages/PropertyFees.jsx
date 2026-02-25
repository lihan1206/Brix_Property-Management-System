import React, { useState, useEffect } from 'react';
import { DollarSign, FileText, CheckCircle, Settings, Save, Download, Search, ArrowUpDown, Loader2 } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import axios from 'axios';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/ui/Modal';

const API = 'http://localhost:8000/api';

export default function PropertyFees() {
    const { showToast } = useToast();
    const role = localStorage.getItem('role') || 'resident';

    const isAdmin = role === 'admin';
    const [activeTab, setActiveTab] = useState(isAdmin ? 'settings' : 'overview');

    // === Fee Overview State (Resident) ===
    const currentUnitNo = localStorage.getItem('username') || 'A-301';
    const [fees, setFees] = useState({
        monthlyFee: 0, paidAmount: 0, unpaidMonths: 0, totalUnpaid: 0, billingPeriod: '加载中...'
    });
    const [loading, setLoading] = useState(true);
    const [paymentHistory, setPaymentHistory] = useState([]);

    // === Fee Settings State (Admin) ===
    const [feeRule, setFeeRule] = useState({ pricePerSqm: 2.5, billingCycleMonths: 1 });
    const [saving, setSaving] = useState(false);


    const [search, setSearch] = useState('');

    // === Confirmation Modal State ===
    const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', onConfirm: null });
    const [residents, setResidents] = useState([]);
    const [sortConfig, setSortConfig] = useState({ key: 'unit_no', direction: 'asc' });
    const [replyModal, setReplyModal] = useState({ open: false, item: null, type: '' });

    useEffect(() => {
        const loadAdminData = async () => {
            if (isAdmin) {
                setLoading(true);
                try {
                    await Promise.all([fetchFeeRule(), fetchResidents(), fetchAllPayments()]);
                } catch (e) {
                    console.error("Failed to load admin data", e);
                } finally {
                    setLoading(false);
                }
            } else {
                fetchFeeData();
                fetchAllPayments();
            }
        };
        loadAdminData();
    }, []);

    const [paying, setPaying] = useState(false);

    // === Resident Fee Data ===
    const fetchFeeData = async () => {
        try {
            setLoading(true);
            const [feeRes, ruleRes] = await Promise.all([
                axios.get(`${API}/fees/calculate/${currentUnitNo}`),
                axios.get(`${API}/fees/rule`)
            ]);
            const data = feeRes.data;
            const rule = ruleRes.data;
            const monthsElapsed = rule.billingCycleMonths || 1;
            const totalDue = data.monthlyFee * monthsElapsed;
            const unpaid = totalDue - data.paidFee;

            setFees({
                monthlyFee: data.monthlyFee, paidAmount: data.paidFee,
                unpaidMonths: unpaid > 0 ? monthsElapsed : 0,
                totalUnpaid: unpaid > 0 ? unpaid : 0,
                billingPeriod: `2026年1月 - 2026年${monthsElapsed}月`
            });
        } catch (err) {
            console.error("Failed to fetch fee data", err);
            setFees({ monthlyFee: 0, paidAmount: 0, unpaidMonths: 0, totalUnpaid: 0, billingPeriod: '暂无数据' });
        } finally {
            setLoading(false);
        }
    };

    const handlePayment = async () => {
        if (fees.totalUnpaid <= 0) { showToast('当前没有待缴费用', 'info'); return; }
        setConfirmModal({
            open: true,
            title: '缴纳物业费',
            message: `确认缴纳物业费 ¥${fees.totalUnpaid.toFixed(2)} 元？`,
            onConfirm: async () => {
                try {
                    setConfirmModal({ ...confirmModal, open: false });
                    setPaying(true);
                    // Simulate network latency for payment processing
                    await new Promise(resolve => setTimeout(resolve, 1500));

                    await axios.post(`${API}/fees/payments`, {
                        unitNo: currentUnitNo, amount: fees.totalUnpaid,
                        period: fees.billingPeriod, paymentType: '物业费'
                    });

                    // Success feedback
                    setPaying(false);
                    showToast('缴费成功！结果已实时同步给社区管理员。');
                    fetchFeeData();
                    fetchAllPayments(); // Refresh history
                } catch {
                    setPaying(false);
                    showToast('缴费失败，请稍后重试', 'error');
                }
            }
        });
    };

    const fetchFeeRule = async () => {
        try {
            const response = await axios.get(`${API}/fees/rule`);
            setFeeRule(response.data);
            showToast('已重置为服务器设置', 'info');
        } catch { showToast('重置失败', 'error'); }
    };

    const fetchAllPayments = async () => {
        try {
            const response = await axios.get(`${API}/fees/payments`);
            const allPayments = response.data || [];
            if (isAdmin) {
                setPaymentHistory(allPayments);
            } else {
                // Filter for current resident
                setPaymentHistory(allPayments.filter(p => p.unitNo === currentUnitNo));
            }
        } catch { setPaymentHistory([]); }
    };

    const handleSaveRule = async () => {
        if (!feeRule.pricePerSqm || feeRule.pricePerSqm <= 0) { showToast('单价必须大于0', 'error'); return; }
        if (!feeRule.billingCycleMonths || feeRule.billingCycleMonths < 1) { showToast('收费周期至少为1个月', 'error'); return; }
        try {
            setSaving(true);
            await axios.put(`${API}/fees/rule`, feeRule);
            showToast('保存成功！');
        } catch { showToast('保存失败', 'error'); }
        finally { setSaving(false); }
    };

    // === Admin Debt List ===
    const fetchResidents = async () => {
        try {
            const [res, ruleRes] = await Promise.all([
                axios.get(`${API}/residents`),
                axios.get(`${API}/fees/rule`)
            ]);
            const rule = ruleRes.data;
            const list = (res.data || []).map(r => {
                const monthly_fee = r.monthlyFee || 0;
                const paid_fee = r.paidFee || 0;
                const total_due = monthly_fee * rule.billingCycleMonths;
                const debt = Math.max(0, total_due - paid_fee);
                return {
                    ...r,
                    unit_no: r.unitNo,
                    owner_name: r.ownerName,
                    monthly_fee,
                    paid_fee,
                    debt
                };
            });
            setResidents(list);
        } catch (error) {
            // Fallback mock data if no residents in backend
            const mockData = Array.from({ length: 10 }).map((_, i) => ({
                unit_no: `A-${100 + i}`, owner_name: `业主${i}`,
                monthly_fee: 280, paid_fee: Math.random() > 0.7 ? 280 : 0,
                phone: '138****' + (1000 + i),
            }));
            setResidents(mockData);
        }
    };

    const handleSort = (key) => {
        let direction = 'asc';
        if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
        setSortConfig({ key, direction });
        const sorted = [...residents].sort((a, b) => {
            if (a[key] < b[key]) return direction === 'asc' ? -1 : 1;
            if (a[key] > b[key]) return direction === 'asc' ? 1 : -1;
            return 0;
        });
        setResidents(sorted);
    };

    const exportCSV = () => {
        const headers = ['单元号,户主,应缴,已缴,欠费,电话'];
        const rows = residents.map(r =>
            `${r.unit_no},${r.owner_name},${r.monthly_fee},${r.paid_fee},${r.monthly_fee - r.paid_fee},${r.phone}`
        );
        const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
        const link = document.createElement("a");
        link.setAttribute("href", encodeURI(csvContent));
        link.setAttribute("download", "fee_report.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const billingCycleOptions = [
        { value: 1, label: '按月（每月）' }, { value: 3, label: '按季（每3个月）' },
        { value: 6, label: '按半年（每6个月）' }, { value: 12, label: '按年（每12个月）' }
    ];

    const handleRemindPayment = async (resident) => {
        setConfirmModal({
            open: true,
            title: '发送催缴通知',
            message: `确定向 ${resident.unit_no} ${resident.owner_name} 发送催缴通知？`,
            onConfirm: async () => {
                try {
                    setConfirmModal({ ...confirmModal, open: false });
                    await axios.post(`${API}/notifications`, {
                        unitNo: resident.unit_no,
                        message: `您有物业费待缴，欠费金额：¥${(resident.monthly_fee - resident.paid_fee).toFixed(2)}，请尽快缴纳。`
                    });
                    showToast(`已向 ${resident.owner_name} 发送催缴通知！`);
                } catch (error) {
                    console.error("Failed to send notification:", error);
                    showToast("发送通知失败，请稍后重试", 'error');
                }
            }
        });
    };

    const handleViewResident = (resident) => {
        showToast(`单元号: ${resident.unit_no}, 户主: ${resident.owner_name}, 待缴金额: ¥${(resident.monthly_fee - resident.paid_fee).toFixed(2)}`, 'info');
    };

    const filteredResidents = residents.filter(r =>
        (r.unit_no || '').includes(search) || (r.owner_name || '').includes(search)
    );

    const adminTabs = [
        { id: 'settings', label: '收费标准', icon: Settings },
        { id: 'fees', label: '缴费管理', icon: DollarSign },
        { id: 'debt', label: '欠费催缴', icon: FileText },
    ];

    if (loading) return <div className="flex items-center justify-center h-64"><div className="text-gray-500">加载中...</div></div>;

    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                {isAdmin ? '费用管理' : '我的费用'}
            </h1>

            {/* Admin Tab Bar */}
            {isAdmin && (
                <div className="flex gap-1 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl">
                    {adminTabs.map(tab => (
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

            {/* === Tab: Fee Settings (Admin) === */}
            {isAdmin && activeTab === 'settings' && (
                <Card>
                    <div className="flex items-center gap-3 mb-6">
                        <Settings className="text-blue-600" size={32} />
                        <div>
                            <h3 className="font-semibold text-lg text-gray-700 dark:text-gray-200">收费规则配置</h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400">设置物业管理费的收费标准和周期</p>
                        </div>
                    </div>
                    <div className="space-y-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                物业费单价（元/平方米/月）
                            </label>
                            <Input type="number" step="0.1" min="0" value={feeRule.pricePerSqm}
                                onChange={(e) => setFeeRule({ ...feeRule, pricePerSqm: parseFloat(e.target.value) })}
                                placeholder="请输入单价，如：2.5" />
                            <p className="mt-1 text-xs text-gray-500">
                                示例：2.5 元/㎡/月，100㎡房屋每月物业费 = 2.5 × 100 = 250元
                            </p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">收费周期</label>
                            <select value={feeRule.billingCycleMonths}
                                onChange={(e) => setFeeRule({ ...feeRule, billingCycleMonths: parseInt(e.target.value) })}
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500">
                                {billingCycleOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                        </div>
                        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                            <h4 className="font-semibold text-blue-900 dark:text-blue-200 mb-2">计费示例</h4>
                            <div className="space-y-1 text-sm text-blue-800 dark:text-blue-300">
                                <p>• 房屋面积：100 平方米</p>
                                <p>• 单价：¥{feeRule.pricePerSqm} 元/㎡/月</p>
                                <p>• 收费周期：{feeRule.billingCycleMonths} 个月</p>
                                <p className="pt-2 border-t border-blue-300 dark:border-blue-700 font-semibold">
                                    每次应缴：¥{(feeRule.pricePerSqm * 100 * feeRule.billingCycleMonths).toFixed(2)} 元
                                </p>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3">
                            <Button onClick={fetchFeeRule} variant="outline" disabled={saving}>重置</Button>
                            <Button onClick={handleSaveRule} disabled={saving} className="gap-2">
                                <Save size={16} /> {saving ? '保存中...' : '保存设置'}
                            </Button>
                        </div>
                    </div>
                </Card>
            )}

            {/* === Tab: Fee Overview (Admin: all residents' fees, Resident: own fees) === */}
            {((!isAdmin) || (isAdmin && activeTab === 'fees')) && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white">
                            <div className="flex items-center gap-3">
                                <FileText size={40} className="opacity-80" />
                                <div>
                                    <p className="text-sm opacity-90">月度物业费</p>
                                    <p className="text-3xl font-bold">¥{fees.monthlyFee.toFixed(2)}</p>
                                </div>
                            </div>
                        </Card>
                        <Card className={`bg-gradient-to-br ${fees.unpaidMonths > 0 ? 'from-red-500 to-red-600' : 'from-green-500 to-green-600'} text-white`}>
                            <div className="flex items-center gap-3">
                                <DollarSign size={40} className="opacity-80" />
                                <div>
                                    <p className="text-sm opacity-90">待缴金额</p>
                                    <p className="text-3xl font-bold">¥{fees.totalUnpaid.toFixed(2)}</p>
                                    <p className="text-xs opacity-80">{fees.unpaidMonths} 个月未缴</p>
                                </div>
                            </div>
                        </Card>
                        <Card className="bg-gradient-to-br from-green-500 to-green-600 text-white">
                            <div className="flex items-center gap-3">
                                <CheckCircle size={40} className="opacity-80" />
                                <div>
                                    <p className="text-sm opacity-90">已缴总额</p>
                                    <p className="text-3xl font-bold">¥{fees.paidAmount.toFixed(2)}</p>
                                </div>
                            </div>
                        </Card>
                    </div>

                    {fees.unpaidMonths > 0 && (
                        <Card>
                            <h3 className="font-semibold mb-4 text-gray-700 dark:text-gray-200">待缴费用</h3>
                            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4 mb-4">
                                <p className="text-yellow-800 dark:text-yellow-200"><strong>账单周期：</strong>{fees.billingPeriod}</p>
                                <p className="text-yellow-800 dark:text-yellow-200 mt-2">
                                    <strong>应缴金额：</strong>¥{fees.monthlyFee.toFixed(2)} × {fees.unpaidMonths} 月 = ¥{fees.totalUnpaid.toFixed(2)}
                                </p>
                            </div>
                            {!isAdmin && (
                                <Button onClick={handlePayment} disabled={paying} className="w-full gap-2 bg-green-600 hover:bg-green-700">
                                    {paying ? <Loader2 className="animate-spin" size={16} /> : <DollarSign size={16} />}
                                    {paying ? '正在处理...' : '立即缴费'}
                                </Button>
                            )}
                        </Card>
                    )}

                    {fees.unpaidMonths === 0 && (
                        <Card className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                            <div className="flex items-center gap-3 text-green-800 dark:text-green-200">
                                <CheckCircle size={32} />
                                <div>
                                    <p className="font-semibold">费用已结清</p>
                                    <p className="text-sm">当前没有未缴纳的物业费</p>
                                </div>
                            </div>
                        </Card>
                    )}

                    <Card>
                        <h3 className="font-semibold mb-4 text-gray-700 dark:text-gray-200">缴费记录</h3>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50 dark:bg-gray-800">
                                    <tr>
                                        {isAdmin && <th className="px-4 py-2 text-left text-sm font-medium">单元号</th>}
                                        {isAdmin && <th className="px-4 py-2 text-left text-sm font-medium">户主</th>}
                                        <th className="px-4 py-2 text-left text-sm font-medium">缴费日期</th>
                                        <th className="px-4 py-2 text-left text-sm font-medium">费用类型</th>
                                        <th className="px-4 py-2 text-left text-sm font-medium">缴费金额</th>
                                        <th className="px-4 py-2 text-left text-sm font-medium">状态</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paymentHistory.length > 0 ? (
                                        paymentHistory.map((payment, index) => (
                                            <tr key={index} className="border-b dark:border-gray-700">
                                                {isAdmin && <td className="px-4 py-3 text-sm font-medium">{payment.unitNo}</td>}
                                                {isAdmin && <td className="px-4 py-3 text-sm">{payment.ownerName}</td>}
                                                <td className="px-4 py-3 text-sm">{payment.paymentDate || '-'}</td>
                                                <td className="px-4 py-3 text-sm">{payment.paymentType || '物业费'}</td>
                                                <td className="px-4 py-3 text-sm text-green-600 font-semibold">¥{payment.amount}</td>
                                                <td className="px-4 py-3 text-sm">
                                                    <span className="px-2 py-1 bg-green-100 text-green-800 rounded text-xs">{payment.status || '已缴纳'}</span>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={isAdmin ? 6 : 4} className="px-4 py-8 text-center text-gray-500">暂无缴费记录</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>
            )}

            {/* === Tab: Debt Management (Admin) === */}
            {isAdmin && activeTab === 'debt' && (
                <div className="space-y-4">
                    <div className="flex justify-end">
                        <Button onClick={exportCSV} variant="outline" className="gap-2">
                            <Download size={16} /> 导出 CSV
                        </Button>
                    </div>
                    <Card className="overflow-hidden p-0">
                        <div className="p-4 border-b dark:border-gray-700 bg-gray-50 dark:bg-gray-800 flex gap-4">
                            <div className="relative flex-1 max-w-sm">
                                <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
                                <Input placeholder="搜索单元号或户主..." className="pl-10" value={search}
                                    onChange={e => setSearch(e.target.value)} />
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-gray-100 dark:bg-gray-900 text-gray-600 dark:text-gray-400 font-medium">
                                    <tr>
                                        <SortHeader label="单元号" field="unit_no" onSort={handleSort} />
                                        <SortHeader label="户主" field="owner_name" onSort={handleSort} />
                                        <th className="p-4">应缴金额</th>
                                        <th className="p-4">已缴金额</th>
                                        <SortHeader label="欠费金额" field="debt" onSort={handleSort} />
                                        <th className="p-4">联系电话</th>
                                        <th className="p-4 text-right">操作</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                                    {filteredResidents.map((r, i) => {
                                        const debt = r.monthly_fee - r.paid_fee;
                                        return (
                                            <tr key={i} className={`hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${debt > 0 ? 'bg-red-50/50 dark:bg-red-900/10' : ''}`}>
                                                <td className="p-4 font-medium text-gray-900 dark:text-gray-200">{r.unit_no}</td>
                                                <td className="p-4">{r.owner_name}</td>
                                                <td className="p-4">¥{r.monthly_fee}</td>
                                                <td className="p-4 text-green-600">¥{r.paid_fee}</td>
                                                <td className="p-4 font-bold text-red-500">¥{debt}</td>
                                                <td className="p-4 text-gray-500">{r.phone}</td>
                                                <td className="p-4 text-right">
                                                    <Button size="sm" variant={debt > 0 ? 'danger' : 'outline'}
                                                        onClick={() => debt > 0 ? handleRemindPayment(r) : handleViewResident(r)}>
                                                        {debt > 0 ? '催缴' : '查看'}
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>
            )}
            <GlobalConfirmModal modal={confirmModal} setModal={setConfirmModal} />
        </div>
    );
}

function GlobalConfirmModal({ modal, setModal }) {
    if (!modal.open) return null;
    return (
        <Modal
            isOpen={modal.open}
            onClose={() => setModal({ ...modal, open: false })}
            title={modal.title}
            footer={
                <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setModal({ ...modal, open: false })}>取消</Button>
                    <Button variant="danger" onClick={modal.onConfirm}>确认</Button>
                </div>
            }
        >
            <div className="flex items-center gap-3 p-2">
                <CheckCircle className="text-blue-500" size={24} />
                <p className="text-gray-600 dark:text-gray-300">{modal.message}</p>
            </div>
        </Modal>
    );
}

function SortHeader({ label, field, onSort }) {
    return (
        <th className="p-4 cursor-pointer hover:text-blue-600 transition-colors group" onClick={() => onSort(field)}>
            <div className="flex items-center gap-1">
                {label}
                <ArrowUpDown size={14} className="opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
        </th>
    );
}
