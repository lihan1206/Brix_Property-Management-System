import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { CreditCard, Wrench, Car, Bell, X, AlertTriangle, Loader2, CheckCircle2 } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export default function ResidentDashboard() {
    const { showToast } = useToast();
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const currentUnit = localStorage.getItem('unitNo') || localStorage.getItem('username') || 'A-301';

    const [profile, setProfile] = useState(null);
    const [fees, setFees] = useState({ monthlyFee: 280, unpaid: 0 });
    const [loading, setLoading] = useState(true);
    const [showNotifications, setShowNotifications] = useState(false);
    const [paymentStatus, setPaymentStatus] = useState('idle'); // idle, paying, success
    const [stats, setStats] = useState({ repairs: 0, complaints: 0 });
    const [myVehicle, setMyVehicle] = useState(null);
    const API = 'http://localhost:8000/api';

    const fetchData = async () => {
        try {
            setLoading(true);
            const [notifRes, resRes, feeRes, repairsRes, complaintsRes, vehiclesRes, ruleRes] = await Promise.all([
                fetch(`${API}/notifications?unitNo=${currentUnit}`),
                fetch(`${API}/residents`),
                fetch(`${API}/fees/calculate/${currentUnit}`),
                fetch(`${API}/repairs`),
                fetch(`${API}/complaints`),
                fetch(`${API}/vehicles`),
                fetch(`${API}/fees/rule`)
            ]);

            const notifData = await notifRes.json();
            setNotifications(notifData.filter(n => !n.read));

            const residents = await resRes.json();
            const myData = residents.find(r => r.unitNo === currentUnit);
            if (myData) setProfile(myData);

            if (feeRes.ok && ruleRes.ok) {
                const feeData = await feeRes.json();
                const ruleData = await ruleRes.json();
                const months = ruleData.billingCycleMonths || 1;
                const totalDue = feeData.monthlyFee * months;
                const unpaid = totalDue - feeData.paidFee;
                setFees({ monthlyFee: feeData.monthlyFee, unpaid: Math.max(0, unpaid) });
            }

            // Calculate stats
            if (repairsRes.ok && complaintsRes.ok) {
                const rData = await repairsRes.json();
                const cData = await complaintsRes.json();
                setStats({
                    repairs: rData.filter(r => r.unitNo === currentUnit && r.status !== 'completed').length,
                    complaints: cData.filter(c => c.unitNo === currentUnit && c.status !== 'completed').length
                });
            }

            if (vehiclesRes.ok) {
                const vData = await vehiclesRes.json();
                // Find vehicle matching unitNo
                const vehicle = vData.find(v => v.unitNo === currentUnit);
                setMyVehicle(vehicle);
            }
        } catch (err) {
            console.error("Failed to fetch dashboard data", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 30000);
        return () => clearInterval(interval);
    }, [currentUnit]);

    const dismissNotification = async (id) => {
        try {
            await fetch(`${API}/notifications/${id}/read`, { method: 'PUT' });
            setNotifications(prev => prev.filter(n => n.id !== id));
        } catch (err) {
            console.error("Failed to dismiss notification", err);
        }
    };

    const handleQuickPay = async () => {
        if (fees.unpaid <= 0) {
            showToast("您当前没有欠费", "info");
            return;
        }
        setPaymentStatus('paying');
        setTimeout(async () => {
            try {
                await fetch(`${API}/fees/payments`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        unitNo: currentUnit,
                        amount: fees.unpaid,
                        period: '2026年3月',
                        paymentType: '物业费'
                    })
                });
                setPaymentStatus('success');
                setFees(prev => ({ ...prev, unpaid: 0 }));
                setTimeout(() => setPaymentStatus('idle'), 3000);
            } catch (err) {
                console.error("Payment sync failed", err);
                setPaymentStatus('idle');
                showToast("缴费同步失败，请重试", "error");
            }
        }, 1500);
    };

    if (loading && !profile) {
        return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-blue-600" /></div>;
    }

    return (
        <div className="space-y-6">
            {/* Header Section */}
            <div className="flex justify-between items-center bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
                <div className="flex items-center gap-4">
                    <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-500 rounded-full flex items-center justify-center text-white text-xl font-bold shadow-md">
                        {profile?.ownerName?.charAt(0) || '住'}
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                            {profile?.ownerName || '住户'}
                            <Badge variant="blue" className="text-xs">户主</Badge>
                        </h1>
                        <p className="text-gray-500 dark:text-gray-400">{currentUnit} | {profile?.phone || '未绑定手机'}</p>
                    </div>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    className="flex relative transition-all duration-200 hover:shadow-md active:scale-95"
                    onClick={() => setShowNotifications(!showNotifications)}
                >
                    <Bell className="mr-2 h-4 w-4" /> 消息通知
                    {notifications.length > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-3 w-3">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                        </span>
                    )}
                </Button>
            </div>

            {/* Notifications Section */}
            {showNotifications && (
                <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
                    {notifications.length === 0 ? (
                        <div className="text-center text-gray-500 py-6 bg-white dark:bg-gray-800 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 shadow-inner">
                            暂无新消息
                        </div>
                    ) : (
                        notifications.map(n => (
                            <div key={n.id} className="flex items-start gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl shadow-sm hover:shadow-md transition-shadow">
                                <AlertTriangle className="text-red-500 mt-0.5 flex-shrink-0" size={20} />
                                <div className="flex-1">
                                    <div className="flex justify-between items-start">
                                        <p className="font-semibold text-red-800 dark:text-red-200">催缴通知</p>
                                        <span className="text-[10px] bg-red-200 dark:bg-red-800 text-red-700 dark:text-red-300 px-1.5 py-0.5 rounded uppercase font-bold tracking-wider">未读</span>
                                    </div>
                                    <p className="text-sm text-red-700 dark:text-red-300 mt-1">{n.message}</p>
                                </div>
                                <button
                                    onClick={() => dismissNotification(n.id)}
                                    className="text-red-400 hover:text-red-600 p-1 hover:bg-white dark:hover:bg-gray-800 rounded-full transition-colors"
                                    title="忽略消息"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* Main Fee Card */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="md:col-span-2 bg-gradient-to-r from-blue-600 to-indigo-700 text-white border-none shadow-xl">
                    <div className="flex justify-between items-start mb-8">
                        <div>
                            <p className="text-blue-100 text-sm mb-1">待缴物业费合计</p>
                            <h2 className="text-4xl font-bold">¥ {fees.unpaid.toFixed(2)}</h2>
                        </div>
                        <Badge className={`${fees.unpaid <= 0 ? 'bg-green-400' : 'bg-white/20'} text-white backdrop-blur-sm`}>
                            {fees.unpaid <= 0 ? '已缴清' : '待缴费'}
                        </Badge>
                    </div>

                    <div className="space-y-2">
                        <div className="flex justify-between text-sm text-blue-100">
                            <span>本期账单状态</span>
                            <span>{fees.unpaid <= 0 ? '100%' : '未缴'}</span>
                        </div>
                        <div className="w-full bg-black/20 rounded-full h-2">
                            <div className={`bg-white rounded-full h-2 transition-all duration-1000 ${fees.unpaid <= 0 ? 'w-full' : 'w-1/4'}`}></div>
                        </div>
                        <p className="text-xs text-blue-200 mt-2">
                            月均物业费: ¥{fees.monthlyFee.toFixed(2)}
                        </p>
                    </div>

                    <div className="mt-8">
                        <Button
                            onClick={handleQuickPay}
                            disabled={paymentStatus !== 'idle' || fees.unpaid <= 0}
                            className={`${paymentStatus === 'success' || fees.unpaid <= 0 ? 'bg-green-500' : 'bg-white text-blue-700 hover:bg-blue-50'} border-none w-full md:w-auto`}
                        >
                            {paymentStatus === 'idle' && fees.unpaid > 0 && <><CreditCard className="mr-2 h-4 w-4" /> 立即缴费</>}
                            {paymentStatus === 'idle' && fees.unpaid <= 0 && <><CheckCircle2 className="mr-2 h-4 w-4" /> 费用已结清</>}
                            {paymentStatus === 'paying' && <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> 处理中...</>}
                            {paymentStatus === 'success' && <><CheckCircle2 className="mr-2 h-4 w-4" /> 缴费成功</>}
                        </Button>
                    </div>
                </Card>

                {/* Quick Actions & Status */}
                <div className="space-y-6">
                    <Card hover className="cursor-pointer group">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="font-semibold text-gray-700 dark:text-gray-200">待处理事项</h3>
                            <Wrench className="text-orange-500" />
                        </div>
                        <div className="space-y-3">
                            <div className="flex justify-between items-center p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-100 dark:border-red-800/30">
                                <span className="text-sm text-red-700 dark:text-red-300">报修申请</span>
                                <Badge variant="danger">{stats.repairs}项</Badge>
                            </div>
                            <div className="flex justify-between items-center p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-100 dark:border-orange-800/30">
                                <span className="text-sm text-orange-700 dark:text-orange-300">投诉反馈</span>
                                <Badge variant="warning">{stats.complaints}项</Badge>
                            </div>
                        </div>
                        <Button
                            variant="ghost"
                            className="w-full mt-4 text-blue-600 hover:text-blue-700"
                            onClick={() => navigate('/repairs')}
                        >
                            查看全部 &rarr;
                        </Button>
                    </Card>

                    <Card hover className="cursor-pointer" onClick={() => navigate('/vehicles')}>
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-green-100 dark:bg-green-900/30 text-green-600 rounded-lg">
                                <Car size={24} />
                            </div>
                            <div>
                                <h3 className="font-bold text-gray-800 dark:text-gray-200">我的车辆</h3>
                                <p className="text-sm text-gray-500">{myVehicle?.plateNumber || '暂无绑定车辆'}</p>
                            </div>
                        </div>
                    </Card>

                    <Card hover className="cursor-pointer group" onClick={() => navigate('/repairs')}>
                        <div className="flex justify-between items-center bg-blue-50 dark:bg-blue-900/10 p-4 rounded-xl border border-blue-100 dark:border-blue-800/30">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-600 text-white rounded-lg">
                                    <Wrench size={18} />
                                </div>
                                <span className="font-bold text-blue-700 dark:text-blue-300">报修投诉</span>
                            </div>
                            <span className="text-blue-600 group-hover:translate-x-1 transition-transform">&rarr;</span>
                        </div>
                    </Card>
                </div>

            </div>
        </div>
    );
}
