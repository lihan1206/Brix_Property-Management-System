#!/bin/bash
# 物业管理系统 — 初始化测试数据脚本
# 用法: bash seed_data.sh
# 会通过 API 向后端插入多条中文真实数据

API="http://localhost:8000/api"

echo "=== 清除旧数据文件 ==="
# 删除本地存档文件，确保重新初始化
rm -f backend/data/*.dat
echo " -> 已清理 .dat 文件 ✓"

echo ""
echo "=== 1. 添加用户账号（管理员已默认创建，此处添加10户住户账号） ==="
# 为所有住户创建登录账号，用户名为单元号，初始密码 123456
resident_units=("A-101" "A-102" "A-201" "A-202" "B-101" "B-102" "B-201" "B-202" "C-101" "C-102")
for unit in "${resident_units[@]}"; do
  curl -s -X POST "$API/users" -H "Content-Type: application/json" -d "{
    \"username\":\"$unit\", \"password\":\"password123\", \"role\":\"resident\", \"unitNo\":\"$unit\"
  }" && echo " -> 账号 $unit (密码:password123) ✓"
done

echo ""
echo "=== 2. 添加住户资料（10户） ==="

# 住户1 - A-101 张伟
curl -s -X POST "$API/residents" -H "Content-Type: application/json" -d '{
  "unitNo":"A-101","ownerName":"张伟","housingTypeId":"T003","phone":"13812345601",
  "area":120.0,"monthlyFee":300.0,"paidFee":600.0
}' && echo " -> A-101 张伟 ✓"

# 住户2 - A-102 李娜
curl -s -X POST "$API/residents" -H "Content-Type: application/json" -d '{
  "unitNo":"A-102","ownerName":"李娜","housingTypeId":"T002","phone":"13912345602",
  "area":80.0,"monthlyFee":200.0,"paidFee":200.0
}' && echo " -> A-102 李娜 ✓"

# 住户3 - A-201 王强
curl -s -X POST "$API/residents" -H "Content-Type: application/json" -d '{
  "unitNo":"A-201","ownerName":"王强","housingTypeId":"T003","phone":"13712345603",
  "area":120.0,"monthlyFee":300.0,"paidFee":0.0
}' && echo " -> A-201 王强 ✓"

# 住户4 - A-202 赵敏
curl -s -X POST "$API/residents" -H "Content-Type: application/json" -d '{
  "unitNo":"A-202","ownerName":"赵敏","housingTypeId":"T001","phone":"13612345604",
  "area":50.0,"monthlyFee":125.0,"paidFee":375.0
}' && echo " -> A-202 赵敏 ✓"

# 住户5 - B-101 陈建国
curl -s -X POST "$API/residents" -H "Content-Type: application/json" -d '{
  "unitNo":"B-101","ownerName":"陈建国","housingTypeId":"T003","phone":"13512345605",
  "area":120.0,"monthlyFee":300.0,"paidFee":900.0
}' && echo " -> B-101 陈建国 ✓"

# 住户6 - B-102 刘芳
curl -s -X POST "$API/residents" -H "Content-Type: application/json" -d '{
  "unitNo":"B-102","ownerName":"刘芳","housingTypeId":"T002","phone":"13412345606",
  "area":80.0,"monthlyFee":200.0,"paidFee":0.0
}' && echo " -> B-102 刘芳 ✓"

# 住户7 - B-201 杨洋
curl -s -X POST "$API/residents" -H "Content-Type: application/json" -d '{
  "unitNo":"B-201","ownerName":"杨洋","housingTypeId":"T002","phone":"13312345607",
  "area":80.0,"monthlyFee":200.0,"paidFee":400.0
}' && echo " -> B-201 杨洋 ✓"

# 住户8 - B-202 周婷
curl -s -X POST "$API/residents" -H "Content-Type: application/json" -d '{
  "unitNo":"B-202","ownerName":"周婷","housingTypeId":"T001","phone":"13212345608",
  "area":50.0,"monthlyFee":125.0,"paidFee":0.0
}' && echo " -> B-202 周婷 ✓"

# 住户9 - C-101 孙明
curl -s -X POST "$API/residents" -H "Content-Type: application/json" -d '{
  "unitNo":"C-101","ownerName":"孙明","housingTypeId":"T003","phone":"13112345609",
  "area":120.0,"monthlyFee":300.0,"paidFee":300.0
}' && echo " -> C-101 孙明 ✓"

# 住户10 - C-102 吴倩
curl -s -X POST "$API/residents" -H "Content-Type: application/json" -d '{
  "unitNo":"C-102","ownerName":"吴倩","housingTypeId":"T002","phone":"13012345610",
  "area":80.0,"monthlyFee":200.0,"paidFee":600.0
}' && echo " -> C-102 吴倩 ✓"

echo ""
echo "=== 3. 添加车辆数据（8辆） ==="

curl -s -X POST "$API/vehicles" -H "Content-Type: application/json" -d '{
  "plateNumber":"京A12345","ownerName":"张伟","ownerPhone":"13812345601","unitNo":"A-101"
}' && echo " -> 京A12345 张伟 ✓"

curl -s -X POST "$API/vehicles" -H "Content-Type: application/json" -d '{
  "plateNumber":"京B67890","ownerName":"李娜","ownerPhone":"13912345602","unitNo":"A-102"
}' && echo " -> 京B67890 李娜 ✓"

curl -s -X POST "$API/vehicles" -H "Content-Type: application/json" -d '{
  "plateNumber":"京C11223","ownerName":"王强","ownerPhone":"13712345603","unitNo":"A-201"
}' && echo " -> 京C11223 王强 ✓"

curl -s -X POST "$API/vehicles" -H "Content-Type: application/json" -d '{
  "plateNumber":"京D44556","ownerName":"陈建国","ownerPhone":"13512345605","unitNo":"B-101"
}' && echo " -> 京D44556 陈建国 ✓"

curl -s -X POST "$API/vehicles" -H "Content-Type: application/json" -d '{
  "plateNumber":"京E77889","ownerName":"陈建国","ownerPhone":"13512345605","unitNo":"B-101"
}' && echo " -> 京E77889 陈建国(第二辆) ✓"

curl -s -X POST "$API/vehicles" -H "Content-Type: application/json" -d '{
  "plateNumber":"京F99001","ownerName":"杨洋","ownerPhone":"13312345607","unitNo":"B-201"
}' && echo " -> 京F99001 杨洋 ✓"

curl -s -X POST "$API/vehicles" -H "Content-Type: application/json" -d '{
  "plateNumber":"京G22334","ownerName":"孙明","ownerPhone":"13112345609","unitNo":"C-101"
}' && echo " -> 京G22334 孙明 ✓"

curl -s -X POST "$API/vehicles" -H "Content-Type: application/json" -d '{
  "plateNumber":"京H55667","ownerName":"吴倩","ownerPhone":"13012345610","unitNo":"C-102"
}' && echo " -> 京H55667 吴倩 ✓"

echo ""
echo "=== 4. 添加报修数据（6条） ==="

curl -s -X POST "$API/repairs" -H "Content-Type: application/json" -d '{
  "unitNo":"A-101","title":"厨房水龙头漏水","detail":"厨房水龙头关紧后仍持续滴水，已尝试拧紧但无效，请派人维修。"
}' && echo " -> A-101 厨房水龙头漏水 ✓"

curl -s -X POST "$API/repairs" -H "Content-Type: application/json" -d '{
  "unitNo":"A-201","title":"卫生间下水道堵塞","detail":"卫生间洗手池排水非常缓慢，疑似下水管道内有堵塞物。"
}' && echo " -> A-201 卫生间下水道堵塞 ✓"

curl -s -X POST "$API/repairs" -H "Content-Type: application/json" -d '{
  "unitNo":"B-101","title":"客厅空调不制热","detail":"客厅壁挂式空调开启制热模式后只吹冷风，已检查遥控器设置无误。"
}' && echo " -> B-101 客厅空调不制热 ✓"

curl -s -X POST "$API/repairs" -H "Content-Type: application/json" -d '{
  "unitNo":"B-202","title":"入户门锁损坏","detail":"入户门电子锁按键失灵，指纹识别正常但密码按键无响应。"
}' && echo " -> B-202 入户门锁损坏 ✓"

curl -s -X POST "$API/repairs" -H "Content-Type: application/json" -d '{
  "unitNo":"C-101","title":"阳台窗户漏风","detail":"阳台推拉窗关闭后有明显漏风现象，密封条可能老化需更换。"
}' && echo " -> C-101 阳台窗户漏风 ✓"

curl -s -X POST "$API/repairs" -H "Content-Type: application/json" -d '{
  "unitNo":"A-102","title":"卧室灯具闪烁","detail":"主卧吸顶灯频繁闪烁，已更换灯泡但问题依旧，疑似灯具驱动器故障。"
}' && echo " -> A-102 卧室灯具闪烁 ✓"

echo ""
echo "=== 5. 更新部分报修状态 ==="

# 报修1改为处理中
curl -s -X PUT "$API/repairs/1" -H "Content-Type: application/json" -d '{
  "status":"processing","adminComment":"已安排水电工王师傅上门检修，预计明天上午处理。"
}' && echo " -> 报修#1 -> 处理中 ✓"

# 报修3改为已完成
curl -s -X PUT "$API/repairs/3" -H "Content-Type: application/json" -d '{
  "status":"completed","adminComment":"已更换空调压缩机启动电容，制热功能恢复正常。"
}' && echo " -> 报修#3 -> 已完成 ✓"

echo ""
echo "=== 6. 添加投诉数据（4条） ==="

curl -s -X POST "$API/complaints" -H "Content-Type: application/json" -d '{
  "unitNo":"A-201","title":"楼上深夜噪音扰民","detail":"A-301住户经常在晚上11点后发出较大噪音，包括音乐声和搬动家具声。已多次沟通未果，请物业协调。"
}' && echo " -> A-201 楼上深夜噪音扰民 ✓"

curl -s -X POST "$API/complaints" -H "Content-Type: application/json" -d '{
  "unitNo":"B-102","title":"小区绿化带垃圾堆积","detail":"B栋楼下绿化带有大量生活垃圾长期未清理，散发异味，影响居住环境。"
}' && echo " -> B-102 小区绿化带垃圾堆积 ✓"

curl -s -X POST "$API/complaints" -H "Content-Type: application/json" -d '{
  "unitNo":"C-102","title":"地下车库照明不足","detail":"B区地下车库有多处灯管损坏未更换，夜间停车视线不佳存在安全隐患。"
}' && echo " -> C-102 地下车库照明不足 ✓"

curl -s -X POST "$API/complaints" -H "Content-Type: application/json" -d '{
  "unitNo":"A-101","title":"电梯频繁故障","detail":"A栋2号电梯近一个月内已出现3次异常停运，住户被困情况发生2次，请尽快排查维修。"
}' && echo " -> A-101 电梯频繁故障 ✓"

echo ""
echo "=== 7. 更新部分投诉状态 ==="

# 投诉1改为处理中
curl -s -X PUT "$API/complaints/1" -H "Content-Type: application/json" -d '{
  "status":"processing","adminComment":"已联系A-301住户进行沟通，将持续关注情况。"
}' && echo " -> 投诉#1 -> 处理中 ✓"

# 投诉2改为已完成
curl -s -X PUT "$API/complaints/2" -H "Content-Type: application/json" -d '{
  "status":"completed","adminComment":"已安排保洁人员清理绿化带垃圾，并增设垃圾桶。"
}' && echo " -> 投诉#2 -> 已完成 ✓"

echo ""
echo "=== 8. 更新收费规则 ==="
curl -s -X PUT "$API/fees/rule" -H "Content-Type: application/json" -d '{
  "pricePerSqm":2.5,"billingCycleMonths":1
}' && echo " -> 收费标准: 2.5元/m²/月 ✓"

echo ""
echo "=== 9. 录入缴费记录（5条） ==="

curl -s -X POST "$API/fees/payments" -H "Content-Type: application/json" -d '{
  "unitNo":"A-101","amount":300.0
}' && echo " -> A-101 缴费300元 ✓"

curl -s -X POST "$API/fees/payments" -H "Content-Type: application/json" -d '{
  "unitNo":"A-102","amount":200.0
}' && echo " -> A-102 缴费200元 ✓"

curl -s -X POST "$API/fees/payments" -H "Content-Type: application/json" -d '{
  "unitNo":"B-101","amount":300.0
}' && echo " -> B-101 缴费300元 ✓"

curl -s -X POST "$API/fees/payments" -H "Content-Type: application/json" -d '{
  "unitNo":"C-102","amount":200.0
}' && echo " -> C-102 缴费200元 ✓"

curl -s -X POST "$API/fees/payments" -H "Content-Type: application/json" -d '{
  "unitNo":"A-202","amount":125.0
}' && echo " -> A-202 缴费125元 ✓"

echo ""
echo "=== 10. 更新社区信息 ==="
curl -s -X PUT "$API/community" -H "Content-Type: application/json" -d '{
  "name":"翡翠湾花园","totalBuildings":5,"greenArea":3500.0
}' && echo " -> 社区: 翡翠湾花园 ✓"

echo ""
echo "=========================================="
echo "  数据初始化完成！"
echo "  - 住户: 10 户"
echo "  - 车辆: 8 辆" 
echo "  - 报修: 6 条（1处理中 + 1已完成 + 4待处理）"
echo "  - 投诉: 4 条（1处理中 + 1已完成 + 2待处理）"
echo "  - 缴费记录: 5 条"
echo "=========================================="
