#include "models.h"
#include <ctype.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

// Standard CRC32 implementation
uint32_t calculate_crc32(const unsigned char *s, size_t n) {
  uint32_t crc = 0xFFFFFFFF;

  for (size_t i = 0; i < n; i++) {
    char ch = s[i];
    for (size_t j = 0; j < 8; j++) {
      uint32_t b = (ch ^ crc) & 1;
      crc >>= 1;
      if (b)
        crc = crc ^ 0xEDB88320;
      ch >>= 1;
    }
  }

  return ~crc;
}

// Generate current timestamp string YYYY-MM-DD HH:MM:SS
void get_current_time_str(char *buffer) {
  time_t t = time(NULL);
  struct tm tm = *localtime(&t);
  sprintf(buffer, "%d-%02d-%02d %02d:%02d:%02d", tm.tm_year + 1900,
          tm.tm_mon + 1, tm.tm_mday, tm.tm_hour, tm.tm_min, tm.tm_sec);
}

// Write to fee_records.log
void log_fee_record(const char *unit_no, float amount) {
  FILE *fp = fopen("backend/data/fee_records.log", "a");
  if (!fp)
    return;

  char time_str[30];
  get_current_time_str(time_str);

  // Format: [TIME] Unit: Paid ¥AMOUNT
  fprintf(fp, "[%s] %s: 缴费 ¥%.2f\n", time_str, unit_no, amount);
  fclose(fp);
}

// Calculate property fee
float calculate_monthly_fee(float area, const char *housing_type,
                            const char *identity) {
  float base_rate = 2.5; // Default residential rate per sqm

  if (strstr(housing_type, "别墅") || strstr(housing_type, "Villa")) {
    base_rate = 4.5;
  } else if (strstr(housing_type, "商业") ||
             strstr(housing_type, "Commercial")) {
    base_rate = 5.0;
  }

  // Discounts based on identity
  if (strstr(identity, "军人") || strstr(identity, "Soldier")) {
    base_rate *= 0.8; // 20% off
  } else if (strstr(identity, "教师") || strstr(identity, "Teacher")) {
    base_rate *= 0.9; // 10% off
  }

  return area * base_rate;
}
