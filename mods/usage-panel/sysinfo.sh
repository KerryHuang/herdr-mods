#!/bin/sh
# macOS 版取數，輸出格式同 sysinfo.ps1，另含 gpu；讀不到的項目是 null。
export LC_ALL=C PATH=/usr/bin:/bin:/usr/sbin:/sbin

# 第一次取樣是開機以來的平均，取第二次。
cpu=$(top -l 2 -n 0 -s 1 | awk '/^CPU usage/ { for (i = 2; i <= NF; i++) if ($i == "idle") v = $(i - 1) } END { if (v != "") printf "%.0f", 100 - v }')

# 與「活動監視器」的已使用記憶體相同：App（匿名頁扣掉可清除的）＋系統固定＋已壓縮。
mem=$(vm_stat | awk -v total="$(sysctl -n hw.memsize)" '
  /page size of/ { for (i = 1; i <= NF; i++) if ($i == "of") size = $(i + 1) }
  /^Anonymous pages/ { a = $NF + 0; n++ }
  /^Pages purgeable/ { p = $NF + 0; n++ }
  /^Pages wired down/ { w = $NF + 0; n++ }
  /^Pages occupied by compressor/ { c = $NF + 0; n++ }
  END { if (n == 4 && size > 0 && total > 0) printf "%.0f", 100 * (a - p + w + c) * size / total }')

# 以整個 APFS 容器計，系統卷宗自己的已用量不含使用者資料。
disk=$(df -k /System/Volumes/Data | awk 'NR == 2 && $2 > 0 { printf "%.0f", 100 * ($2 - $4) / $2 }')

gpu=$(ioreg -r -d 1 -w 0 -c IOAccelerator | sed -n 's/.*"Device Utilization %"=\([0-9][0-9]*\).*/\1/p' | head -n 1)

if batt=$(pmset -g batt); then
  case $batt in
    *InternalBattery*) battery=$(printf '%s\n' "$batt" | sed -n 's/.*[^0-9]\([0-9][0-9]*\)%.*/\1/p' | head -n 1) ;;
    *) battery=false ;;
  esac
fi

printf '{"cpu":%s,"mem":%s,"disk":%s,"battery":%s,"gpu":%s}\n' \
  "${cpu:-null}" "${mem:-null}" "${disk:-null}" "${battery:-null}" "${gpu:-null}"
