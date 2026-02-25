#ifndef MODELS_H
#define MODELS_H

#include <stdint.h>

// Max limits
#define MAX_FAMILY_MEMBERS 5
#define MAX_FACILITIES 10
#define MAX_NAME_LEN 100
#define MAX_IDENTITY_LEN 20
#define MAX_PHONE_LEN 20
#define MAX_PLATE_LEN 20
#define MAX_UNIT_LEN 20
#define MAX_TYPE_LEN 20
#define MAX_PATH_LEN 256
#define MAX_DESC_LEN 1024

// Family Member Structure
typedef struct {
  char name[MAX_NAME_LEN];
  char identity[MAX_IDENTITY_LEN];
  char occupation[MAX_NAME_LEN];
  char company_school[MAX_NAME_LEN];
  char phone[MAX_PHONE_LEN];
  char alt_phone[MAX_PHONE_LEN];
  char wechat_qq[50];
  char relationship[50];
} FamilyMember;

// Resident Structure
typedef struct {
  char unit_no[MAX_UNIT_LEN];
  char owner_name[MAX_NAME_LEN];
  float area;
  char housing_type[MAX_TYPE_LEN];
  char housing_type_id[20]; // NEW: Link to HousingType
  FamilyMember family_members[MAX_FAMILY_MEMBERS];
  int member_count;
  char car_plate[MAX_PLATE_LEN];
  char parking_spot[MAX_UNIT_LEN];
  float monthly_fee;
  float paid_fee;
  int payment_cycle;  // in months
  char last_paid[20]; // YYYY-MM-DD
  int is_overdue;

  // Checksum for binary integrity
  uint32_t crc32;
} Resident;

// Building Structure
typedef struct {
  int building_id;
  char name[MAX_NAME_LEN];
  int total_units;
  float green_area;
  char facilities[MAX_FACILITIES][50];
  int facility_count;

  uint32_t crc32;
} Building;

// Parking Spot Structure
typedef struct {
  char spot_id[MAX_UNIT_LEN];
  char unit_no[MAX_UNIT_LEN];
  char car_plate[MAX_PLATE_LEN];
  char status[20]; // "free", "occupied"

  uint32_t crc32;
} ParkingSpot;

// Community Basic Information
typedef struct {
  char name[MAX_NAME_LEN];
  int total_buildings;
  char building_numbers[50][MAX_UNIT_LEN];
  int building_count;
  float green_area;
  char facilities[MAX_FACILITIES][100];
  int facility_count;
  uint32_t crc32;
} Community;

// Housing Type Information
typedef struct {
  char type_id[20];
  char type_name[MAX_TYPE_LEN];
  float area;
  uint32_t crc32;
} HousingType;

// Property Fee Rule (Billing Configuration)
typedef struct {
  float price_per_sqm;      // Price per square meter (RMB/m²/month)
  int billing_cycle_months; // Billing cycle in months
  uint32_t crc32;
} PropertyFeeRule;

// Vehicle Information
typedef struct {
  char plate_number[MAX_PLATE_LEN];
  char owner_name[MAX_NAME_LEN];
  char owner_phone[MAX_PHONE_LEN];
  char unit_no[MAX_UNIT_LEN];
  char parking_spot[MAX_UNIT_LEN];
  float monthly_parking_fee;
  uint32_t crc32;
} Vehicle;

// Fee Payment Record
typedef struct {
  char unit_no[MAX_UNIT_LEN];
  char period[50]; // "2026-01" or "2026Q1"
  float amount;
  char payment_date[20]; // "2026-01-15"
  char payment_type[30]; // "物业费" or "车位费"
  char status[20];       // "已缴纳" or "待缴纳"
  uint32_t crc32;
} FeePayment;

// Fee Item (Configuration)
typedef struct {
  char item_name[50]; // "物业费", "车位费"
  float unit_price;
  char cycle_type[10]; // "月", "季", "年"
} FeeItem;

// Request Status Enum (for internal use, stored as string in JSON)
typedef enum {
  STATUS_PENDING,
  STATUS_PROCESSING,
  STATUS_COMPLETED
} RequestStatus;

// Repair Request (Stored in Binary)
typedef struct {
  int id;
  char unit_no[MAX_UNIT_LEN];
  char title[MAX_NAME_LEN];
  char detail[MAX_DESC_LEN];
  char image_path[MAX_PATH_LEN]; // Base64 or Path
  char status[20];               // "pending", "processing", "completed"
  char created_at[30];
  char resolved_at[30];
  char admin_comment[MAX_DESC_LEN];
  uint32_t crc32;
} RepairRequest;

// Complaint (Stored in Binary)
typedef struct {
  int id;
  char unit_no[MAX_UNIT_LEN];
  char title[MAX_NAME_LEN];
  char detail[MAX_DESC_LEN];
  char image_path[MAX_PATH_LEN];
  char status[20];
  char created_at[30];
  char resolved_at[30];
  char admin_comment[MAX_DESC_LEN];
  uint32_t crc32;
} Complaint;

// User Account (for login authentication)
typedef struct {
  char username[MAX_NAME_LEN];
  char password[MAX_NAME_LEN];
  char role[20];              // "admin" or "resident"
  char unit_no[MAX_UNIT_LEN]; // linked resident unit (empty for admin)
  uint32_t crc32;
} UserAccount;

// API Response Structures (Helpers)
typedef struct {
  char *token;
  char *role;
} LoginResponse;

// Notification Structure
typedef struct {
  int id;
  char unit_no[MAX_UNIT_LEN];
  char message[MAX_DESC_LEN];
  char created_at[30];
  int is_read; // 0: unread, 1: read
} Notification;

// ... (existing prototypes)

// Notification Data Management
int save_notifications(const char *filename, Notification *list, int count);
int load_notifications(const char *filename, Notification **list, int *count);

// Business Logic Functions
UserAccount *verify_login(const char *username, const char *password,
                          UserAccount *users, int user_count);
int check_duplicate_username(const char *username, UserAccount *users,
                             int count);
int check_duplicate_vehicle(const char *plate, Vehicle *vehicles, int count);
float calculate_monthly_fee_for_resident(const Resident *r,
                                         const HousingType *types,
                                         int type_count, float price_per_sqm);
float calculate_arrears(float monthly_fee, float paid_total,
                        int months_elapsed);

#endif // MODELS_H
