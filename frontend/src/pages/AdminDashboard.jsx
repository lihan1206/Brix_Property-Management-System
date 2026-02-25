import React, { useState, useEffect } from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    ArcElement
} from 'chart.js';
import { Line, Doughnut } from 'react-chartjs-2';
import { Users, Receipt, Wrench, AlertTriangle } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';

ChartJS.register(
    CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, ArcElement
);

export default function AdminDashboard() {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch('http://localhost:8000/api/admin/overview')
            .then(res => res.json())
            .then(data => {
                setStats(data);
                setLoading(false);
            })
            .catch(err => {
                console.error('Failed to fetch admin stats:', err);
                setLoading(false);
            });
    }, []);

    if (loading || !stats) {
        return <div className="flex items-center justify-center min-h-[400px]">加载中...</div>;
    }

    const lineData = {
        labels: stats.trends.labels,
        datasets: [
            {
                label: '报修数量',
                data: stats.trends.repairs,
                borderColor: 'rgb(59, 130, 246)',
                backgroundColor: 'rgba(59, 130, 246, 0.5)',
                tension: 0.3
            },
            {
                label: '投诉数量',
                data: stats.trends.complaints,
                borderColor: 'rgb(249, 115, 22)',
                backgroundColor: 'rgba(249, 115, 22, 0.5)',
                tension: 0.3
            }
        ],
    };

    const doughnutData = {
        labels: ['已缴费', '未缴费'],
        datasets: [
            {
                data: [stats.paidRatio, stats.unpaidRatio],
                backgroundColor: ['rgba(34, 197, 94, 0.8)', 'rgba(239, 68, 68, 0.8)'],
                borderWidth: 1,
            },
        ],
    };

    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">管理员概览</h1>

            {/* Stat Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <StatCard icon={<Users />} label="总住户" value={stats.totalResidents} change="+0%" color="bg-blue-500" />
                <StatCard icon={<Receipt />} label="欠费总额" value={`¥${stats.totalArrears.toLocaleString()}`} change="实时" color="bg-red-500" isDanger />
                <StatCard icon={<Wrench />} label="今日报修" value={stats.todayRepairs} change="今日" color="bg-orange-500" />
                <StatCard icon={<AlertTriangle />} label="待处理投诉" value={stats.pendingComplaints} change="待完成" color="bg-yellow-500" />
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-2">
                    <h3 className="font-semibold mb-4 text-gray-700 dark:text-gray-200">近7日报修与投诉趋势</h3>
                    <div className="h-[300px]">
                        <Line data={lineData} options={{ responsive: true, maintainAspectRatio: false }} />
                    </div>
                </Card>

                <Card>
                    <h3 className="font-semibold mb-4 text-gray-700 dark:text-gray-200">缴费比例</h3>
                    <div className="h-64 flex items-center justify-center">
                        <Doughnut data={doughnutData} options={{ maintainAspectRatio: false }} />
                    </div>
                </Card>
            </div>

            {/* Heatmap */}
            <Card>
                <div className="flex justify-between items-center mb-6">
                    <h3 className="font-semibold text-gray-700 dark:text-gray-200">楼宇/单元欠费热力图</h3>
                    <div className="flex gap-2 text-xs">
                        <span className="flex items-center gap-1"><div className="w-3 h-3 bg-green-100 dark:bg-green-900/30 rounded"></div> 正常</span>
                        <span className="flex items-center gap-1"><div className="w-3 h-3 bg-red-200 dark:bg-red-900/40 rounded"></div> 欠费</span>
                        <span className="flex items-center gap-1"><div className="w-3 h-3 bg-red-500 dark:bg-red-700 rounded"></div> 严重欠费</span>
                    </div>
                </div>

                <div className="grid grid-cols-5 md:grid-cols-10 gap-3">
                    {stats.heatmap.map((unit, i) => {
                        const colors = ['bg-green-100 dark:bg-green-900/30', 'bg-red-200 dark:bg-red-900/40', 'bg-red-500 dark:bg-red-700'];
                        const labels = ['正常', '欠费', '严重欠费 (>1000)'];

                        return (
                            <div
                                key={i}
                                className={`aspect-video rounded-lg ${colors[unit.level]} flex flex-col items-center justify-center text-xs border border-gray-200 dark:border-gray-800 cursor-pointer hover:scale-105 transition-all group relative`}
                            >
                                <span className="font-bold text-gray-700 dark:text-gray-200">{unit.unitNo}</span>
                                {unit.arrears > 0 && <span className="text-[10px] text-red-600 dark:text-red-400">¥{unit.arrears}</span>}
                                <div className="absolute bottom-full mb-2 hidden group-hover:block bg-black text-white text-[10px] p-2 rounded z-10 whitespace-nowrap shadow-xl">
                                    房号: {unit.unitNo} <br />
                                    状态: {labels[unit.level]} <br />
                                    欠费: ¥{unit.arrears}
                                </div>
                            </div>
                        )
                    })}
                </div>
            </Card>
        </div>
    );
}

function StatCard({ icon, label, value, change, color, isDanger }) {
    return (
        <Card className={`flex items-center gap-4 ${isDanger ? 'border-l-4 border-l-red-500' : ''}`}>
            <div className={`p-3 rounded-lg text-white shadow-md ${color}`}>
                {icon}
            </div>
            <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">{label}</p>
                <div className="flex items-baseline gap-2">
                    <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{value}</h3>
                    <span className={`text-xs font-medium ${change.startsWith('+') ? 'text-green-500' :
                        (change.startsWith('-') ? 'text-red-500' : 'text-gray-400')
                        }`}>
                        {change}
                    </span>
                </div>
            </div>
        </Card>
    );
}
