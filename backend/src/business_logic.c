#include "models.h"
#include <string.h>

// Fee calculation helper
float calculate_monthly_fee_for_resident(const Resident *r,
                                         const HousingType *types,
                                         int type_count, float price_per_sqm) {
  float area = r->area;

  // If resident area is 0, try to get from housing type
  if (area <= 0.001) {
    for (int i = 0; i < type_count; i++) {
      if (strcmp(types[i].type_id, r->housing_type_id) == 0) {
        area = types[i].area;
        break;
      }
    }
  }

  return area * price_per_sqm;
}

// Calculate arrears for a resident
float calculate_arrears(float monthly_fee, float paid_total,
                        int months_elapsed) {
  float total_due = monthly_fee * months_elapsed;
  float arrears = total_due - paid_total;
  return (arrears > 0) ? arrears : 0;
}

// User Authentication Logic
UserAccount *verify_login(const char *username, const char *password,
                          UserAccount *users, int user_count) {
  for (int i = 0; i < user_count; i++) {
    if (strcmp(users[i].username, username) == 0 &&
        strcmp(users[i].password, password) == 0) {
      return &users[i];
    }
  }
  return NULL;
}

// Check for duplicate username
int check_duplicate_username(const char *username, UserAccount *users,
                             int count) {
  for (int i = 0; i < count; i++) {
    if (strcmp(users[i].username, username) == 0) {
      return 1; // Duplicate found
    }
  }
  return 0; // No duplicate
}

// Check for duplicate vehicle plate
int check_duplicate_vehicle(const char *plate, Vehicle *vehicles, int count) {
  for (int i = 0; i < count; i++) {
    if (strcmp(vehicles[i].plate_number, plate) == 0) {
      return 1; // Duplicate found
    }
  }
  return 0; // No duplicate
}
