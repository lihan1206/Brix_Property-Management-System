#include "../include/models.h"
#include "cjson/cJSON.h"
#include <microhttpd.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

// Global state (in production, use proper data storage)
static Resident *g_residents = NULL;
static int g_resident_count = 0;

static Vehicle *g_vehicles = NULL;
static int g_vehicle_count = 0;

static FeePayment *g_fee_payments = NULL;
static int g_payment_count = 0;

static PropertyFeeRule g_fee_rule = {.price_per_sqm = 2.5,
                                     .billing_cycle_months = 1};

static Community g_community = {.name = "智慧社区示范小区",
                                .total_buildings = 5,
                                .green_area = 1200.0,
                                .facilities = {"健身房", "游泳池", "休闲广场"},
                                .facility_count = 3};

static HousingType *g_housing_types = NULL;
static int g_housing_type_count = 0;

static RepairRequest *g_repairs = NULL;
static int g_repair_count = 0;

static Complaint *g_complaints = NULL;
static int g_complaint_count = 0;

static UserAccount *g_users = NULL;
static int g_user_count = 0;

static Notification *g_notifications = NULL;
static int g_notification_count = 0;

// External functions
extern int save_community(const char *filename, const Community *community);
extern int load_community(const char *filename, Community *community);
extern int save_housing_types(const char *filename, const HousingType *types,
                              int count);
extern int load_housing_types(const char *filename, HousingType **types,
                              int *count);
extern int save_residents(Resident *list, int count, const char *filename);
extern int load_residents(Resident **list, int *count, const char *filename);
extern int save_vehicles(const char *filename, const Vehicle *vehicles,
                         int count);
extern int load_vehicles(const char *filename, Vehicle **vehicles, int *count);
extern int save_fee_rule(const char *filename, const PropertyFeeRule *rule);
extern int load_fee_rule(const char *filename, PropertyFeeRule *rule);
extern int save_fee_payments(const char *filename, const FeePayment *payments,
                             int count);
extern int load_fee_payments(const char *filename, FeePayment **payments,
                             int *count);
extern int save_repairs(const char *filename, RepairRequest *list, int count);
extern int load_repairs(const char *filename, RepairRequest **list, int *count);
extern int save_complaints(const char *filename, Complaint *list, int count);
extern int load_complaints(const char *filename, Complaint **list, int *count);
extern int save_users(const char *filename, const UserAccount *users,
                      int count);
extern int save_users(const char *filename, const UserAccount *users,
                      int count);
extern int load_users(const char *filename, UserAccount **users, int *count);
extern int save_notifications(const char *filename, Notification *list,
                              int count);
extern int load_notifications(const char *filename, Notification **list,
                              int *count);

// POST data accumulator
struct ConnectionInfo {
  char *data;
  size_t size;
};

// Forward declarations for repair and complaint handlers
static int handle_get_repairs(struct MHD_Connection *conn, const char *url);
static int handle_post_repair(struct MHD_Connection *conn,
                              struct ConnectionInfo *con_info);
static int handle_put_repair(struct MHD_Connection *conn, const char *url,
                             struct ConnectionInfo *con_info);
static int handle_get_repair_stats(struct MHD_Connection *conn);
static int handle_get_complaints(struct MHD_Connection *conn, const char *url);
static int handle_post_complaint(struct MHD_Connection *conn,
                                 struct ConnectionInfo *con_info);
static int handle_put_complaint(struct MHD_Connection *conn, const char *url,
                                struct ConnectionInfo *con_info);
static int handle_get_complaint_stats(struct MHD_Connection *conn);
static int handle_get_admin_overview(struct MHD_Connection *conn);

// Helper: Send JSON response with CORS
static int send_json(struct MHD_Connection *conn, const char *json, int code) {
  struct MHD_Response *resp = MHD_create_response_from_buffer(
      strlen(json), (void *)json, MHD_RESPMEM_MUST_COPY);

  MHD_add_response_header(resp, "Content-Type", "application/json");
  MHD_add_response_header(resp, "Access-Control-Allow-Origin", "*");
  MHD_add_response_header(resp, "Access-Control-Allow-Methods",
                          "GET,POST,PUT,DELETE,OPTIONS");
  MHD_add_response_header(resp, "Access-Control-Allow-Headers", "Content-Type");

  int ret = MHD_queue_response(conn, code, resp);
  MHD_destroy_response(resp);
  return ret;
}

//=============================================================================
// Community & Housing Type Handlers
//=============================================================================

int handle_get_community(struct MHD_Connection *conn) {
  cJSON *root = cJSON_CreateObject();
  cJSON_AddStringToObject(root, "name", g_community.name);
  cJSON_AddNumberToObject(root, "totalBuildings", g_community.total_buildings);
  cJSON_AddNumberToObject(root, "greenArea", g_community.green_area);

  cJSON *facilities = cJSON_CreateArray();
  for (int i = 0; i < g_community.facility_count; i++) {
    cJSON_AddItemToArray(facilities,
                         cJSON_CreateString(g_community.facilities[i]));
  }
  cJSON_AddItemToObject(root, "facilities", facilities);

  char *json_str = cJSON_Print(root);
  int ret = send_json(conn, json_str, 200);
  free(json_str);
  cJSON_Delete(root);
  return ret;
}

int handle_update_community(struct MHD_Connection *conn, const char *data) {
  cJSON *json = cJSON_Parse(data);
  if (!json)
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);

  cJSON *name = cJSON_GetObjectItem(json, "name");
  cJSON *buildings = cJSON_GetObjectItem(json, "totalBuildings");
  cJSON *green = cJSON_GetObjectItem(json, "greenArea");
  cJSON *facilities = cJSON_GetObjectItem(json, "facilities");

  if (cJSON_IsString(name))
    strncpy(g_community.name, name->valuestring, MAX_NAME_LEN - 1);
  if (cJSON_IsNumber(buildings))
    g_community.total_buildings = buildings->valueint;
  if (cJSON_IsNumber(green))
    g_community.green_area = green->valuedouble;

  if (cJSON_IsArray(facilities)) {
    g_community.facility_count = 0;
    int size = cJSON_GetArraySize(facilities);
    for (int i = 0; i < size && i < MAX_FACILITIES; i++) {
      cJSON *item = cJSON_GetArrayItem(facilities, i);
      if (cJSON_IsString(item)) {
        strncpy(g_community.facilities[g_community.facility_count++],
                item->valuestring, 99);
      }
    }
  }

  save_community("backend/data/community.dat", &g_community);
  cJSON_Delete(json);
  return send_json(conn, "{\"success\":true}", 200);
}

int handle_get_housing_types(struct MHD_Connection *conn) {
  cJSON *root = cJSON_CreateObject();
  cJSON *types = cJSON_CreateArray();

  for (int i = 0; i < g_housing_type_count; i++) {
    cJSON *item = cJSON_CreateObject();
    cJSON_AddStringToObject(item, "id", g_housing_types[i].type_id);
    cJSON_AddStringToObject(item, "name", g_housing_types[i].type_name);
    cJSON_AddNumberToObject(item, "area", g_housing_types[i].area);
    cJSON_AddItemToArray(types, item);
  }

  cJSON_AddItemToObject(root, "types", types);
  char *json_str = cJSON_Print(root);
  int ret = send_json(conn, json_str, 200);
  free(json_str);
  cJSON_Delete(root);
  return ret;
}

int handle_add_housing_type(struct MHD_Connection *conn, const char *data) {
  cJSON *json = cJSON_Parse(data);
  if (!json || g_housing_type_count >= 10)
    return send_json(conn, "{\"error\":\"Invalid request\"}", 400);

  cJSON *id = cJSON_GetObjectItem(json, "id");
  cJSON *name = cJSON_GetObjectItem(json, "name");
  cJSON *area = cJSON_GetObjectItem(json, "area");

  if (cJSON_IsString(id) && cJSON_IsString(name) && cJSON_IsNumber(area)) {
    HousingType *ht = &g_housing_types[g_housing_type_count++];
    strncpy(ht->type_id, id->valuestring, 19);
    strncpy(ht->type_name, name->valuestring, MAX_TYPE_LEN - 1);
    ht->area = area->valuedouble;
    save_housing_types("backend/data/housing_types.dat", g_housing_types,
                       g_housing_type_count);
  }

  cJSON_Delete(json);
  return send_json(conn, "{\"success\":true}", 200);
}

int handle_update_housing_type(struct MHD_Connection *conn, const char *url,
                               const char *data) {
  const char *id_str = strrchr(url, '/');
  if (!id_str)
    return send_json(conn, "{\"error\":\"Invalid URL\"}", 400);
  id_str++;

  cJSON *json = cJSON_Parse(data);
  if (!json)
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);

  for (int i = 0; i < g_housing_type_count; i++) {
    if (strcmp(g_housing_types[i].type_id, id_str) == 0) {
      cJSON *name = cJSON_GetObjectItem(json, "name");
      cJSON *area = cJSON_GetObjectItem(json, "area");
      if (cJSON_IsString(name))
        strncpy(g_housing_types[i].type_name, name->valuestring,
                MAX_TYPE_LEN - 1);
      if (cJSON_IsNumber(area))
        g_housing_types[i].area = area->valuedouble;

      save_housing_types("backend/data/housing_types.dat", g_housing_types,
                         g_housing_type_count);
      cJSON_Delete(json);
      return send_json(conn, "{\"success\":true}", 200);
    }
  }
  cJSON_Delete(json);
  return send_json(conn, "{\"error\":\"Housing type not found\"}", 404);
}

int handle_delete_housing_type(struct MHD_Connection *conn, const char *url) {
  const char *id_str = strrchr(url, '/');
  if (!id_str)
    return send_json(conn, "{\"error\":\"Invalid URL\"}", 400);
  id_str++;

  for (int i = 0; i < g_housing_type_count; i++) {
    if (strcmp(g_housing_types[i].type_id, id_str) == 0) {
      for (int j = i; j < g_housing_type_count - 1; j++) {
        g_housing_types[j] = g_housing_types[j + 1];
      }
      g_housing_type_count--;
      save_housing_types("backend/data/housing_types.dat", g_housing_types,
                         g_housing_type_count);
      return send_json(conn, "{\"success\":true}", 200);
    }
  }
  return send_json(conn, "{\"error\":\"Housing type not found\"}", 404);
}

//=============================================================================
// Resident CRUD Handlers
//=============================================================================

int handle_get_residents(struct MHD_Connection *conn) {
  cJSON *root = cJSON_CreateArray();

  for (int i = 0; i < g_resident_count; i++) {
    cJSON *item = cJSON_CreateObject();
    cJSON_AddStringToObject(item, "unitNo", g_residents[i].unit_no);
    cJSON_AddStringToObject(item, "ownerName", g_residents[i].owner_name);
    cJSON_AddStringToObject(item, "housingTypeId",
                            g_residents[i].housing_type_id);
    cJSON_AddStringToObject(item, "phone",
                            g_residents[i].member_count > 0
                                ? g_residents[i].family_members[0].phone
                                : "");
    cJSON_AddNumberToObject(item, "area", g_residents[i].area);
    float current_monthly_fee = calculate_monthly_fee_for_resident(
        &g_residents[i], g_housing_types, g_housing_type_count,
        g_fee_rule.price_per_sqm);
    cJSON_AddNumberToObject(item, "monthlyFee", current_monthly_fee);
    cJSON_AddNumberToObject(item, "paidFee", g_residents[i].paid_fee);

    // Add family members
    cJSON *members = cJSON_CreateArray();
    for (int j = 0; j < g_residents[i].member_count; j++) {
      cJSON *m = cJSON_CreateObject();
      cJSON_AddStringToObject(m, "name", g_residents[i].family_members[j].name);
      cJSON_AddStringToObject(m, "identity",
                              g_residents[i].family_members[j].identity);
      cJSON_AddStringToObject(m, "occupation",
                              g_residents[i].family_members[j].occupation);
      cJSON_AddStringToObject(m, "company",
                              g_residents[i].family_members[j].company_school);
      cJSON_AddStringToObject(m, "phone",
                              g_residents[i].family_members[j].phone);
      cJSON_AddStringToObject(m, "relationship",
                              g_residents[i].family_members[j].relationship);
      cJSON_AddItemToArray(members, m);
    }
    cJSON_AddItemToObject(item, "familyMembers", members);

    cJSON_AddItemToArray(root, item);
  }

  char *json_str = cJSON_Print(root);
  int ret = send_json(conn, json_str, 200);
  free(json_str);
  cJSON_Delete(root);
  return ret;
}

int handle_add_resident(struct MHD_Connection *conn, const char *data) {
  cJSON *json = cJSON_Parse(data);
  if (!json)
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);

  // Extend array
  g_residents = realloc(g_residents, sizeof(Resident) * (g_resident_count + 1));
  Resident *r = &g_residents[g_resident_count];
  memset(r, 0, sizeof(Resident));

  cJSON *unitNo = cJSON_GetObjectItem(json, "unitNo");
  cJSON *ownerName = cJSON_GetObjectItem(json, "ownerName");
  cJSON *typeId = cJSON_GetObjectItem(json, "housingTypeId");
  cJSON *phone = cJSON_GetObjectItem(json, "phone");
  cJSON *area = cJSON_GetObjectItem(json, "area");
  cJSON *mFee = cJSON_GetObjectItem(json, "monthlyFee");
  cJSON *pFee = cJSON_GetObjectItem(json, "paidFee");

  if (cJSON_IsString(unitNo))
    strncpy(r->unit_no, unitNo->valuestring, MAX_UNIT_LEN - 1);
  if (cJSON_IsString(ownerName))
    strncpy(r->owner_name, ownerName->valuestring, MAX_NAME_LEN - 1);
  if (cJSON_IsString(typeId))
    strncpy(r->housing_type_id, typeId->valuestring, 19);
  if (cJSON_IsString(phone)) {
    r->member_count = 1;
    strncpy(r->family_members[0].phone, phone->valuestring, MAX_PHONE_LEN - 1);
    strncpy(r->family_members[0].name, ownerName ? ownerName->valuestring : "",
            MAX_NAME_LEN - 1);
    strcpy(r->family_members[0].identity, "户主");
  }
  if (cJSON_IsNumber(area))
    r->area = area->valuedouble;
  if (cJSON_IsNumber(mFee))
    r->monthly_fee = mFee->valuedouble;
  if (cJSON_IsNumber(pFee))
    r->paid_fee = pFee->valuedouble;

  g_resident_count++;
  save_residents(g_residents, g_resident_count, "backend/data/residents.dat");

  cJSON_Delete(json);
  return send_json(conn, "{\"success\":true}", 200);
}

//=============================================================================
// Vehicle CRUD & Search Handlers
//=============================================================================

int handle_get_vehicles(struct MHD_Connection *conn) {
  cJSON *root = cJSON_CreateArray();

  for (int i = 0; i < g_vehicle_count; i++) {
    cJSON *item = cJSON_CreateObject();
    cJSON_AddStringToObject(item, "plateNumber", g_vehicles[i].plate_number);
    cJSON_AddStringToObject(item, "ownerName", g_vehicles[i].owner_name);
    cJSON_AddStringToObject(item, "ownerPhone", g_vehicles[i].owner_phone);
    cJSON_AddStringToObject(item, "unitNo", g_vehicles[i].unit_no);
    cJSON_AddStringToObject(item, "parkingSpot", g_vehicles[i].parking_spot);
    cJSON_AddNumberToObject(item, "monthlyParkingFee",
                            g_vehicles[i].monthly_parking_fee);
    cJSON_AddItemToArray(root, item);
  }

  char *json_str = cJSON_Print(root);
  int ret = send_json(conn, json_str, 200);
  free(json_str);
  cJSON_Delete(root);
  return ret;
}

int handle_search_vehicles(struct MHD_Connection *conn, const char *query) {
  cJSON *root = cJSON_CreateArray();

  for (int i = 0; i < g_vehicle_count; i++) {
    if (strstr(g_vehicles[i].plate_number, query) != NULL ||
        strstr(g_vehicles[i].parking_spot, query) != NULL ||
        strstr(g_vehicles[i].unit_no, query) != NULL) {
      cJSON *item = cJSON_CreateObject();
      cJSON_AddStringToObject(item, "plateNumber", g_vehicles[i].plate_number);
      cJSON_AddStringToObject(item, "ownerName", g_vehicles[i].owner_name);
      cJSON_AddStringToObject(item, "unitNo", g_vehicles[i].unit_no);
      cJSON_AddStringToObject(item, "parkingSpot", g_vehicles[i].parking_spot);
      cJSON_AddItemToArray(root, item);
    }
  }

  char *json_str = cJSON_Print(root);
  int ret = send_json(conn, json_str, 200);
  free(json_str);
  cJSON_Delete(root);
  return ret;
}

int handle_add_vehicle(struct MHD_Connection *conn, const char *data) {
  cJSON *json = cJSON_Parse(data);
  if (!json)
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);

  cJSON *plate = cJSON_GetObjectItem(json, "plateNumber");
  cJSON *owner = cJSON_GetObjectItem(json, "ownerName");
  cJSON *phone = cJSON_GetObjectItem(json, "ownerPhone");
  cJSON *unit = cJSON_GetObjectItem(json, "unitNo");
  cJSON *spot = cJSON_GetObjectItem(json, "parkingSpot");

  // Duplicate plate check
  if (cJSON_IsString(plate)) {
    if (check_duplicate_vehicle(plate->valuestring, g_vehicles,
                                g_vehicle_count)) {
      cJSON_Delete(json);
      return send_json(conn, "{\"error\":\"该车牌号已登记\"}", 400);
    }
  }

  g_vehicles = realloc(g_vehicles, sizeof(Vehicle) * (g_vehicle_count + 1));
  Vehicle *v = &g_vehicles[g_vehicle_count];
  memset(v, 0, sizeof(Vehicle));

  if (cJSON_IsString(plate))
    strncpy(v->plate_number, plate->valuestring, MAX_PLATE_LEN - 1);
  if (cJSON_IsString(owner))
    strncpy(v->owner_name, owner->valuestring, MAX_NAME_LEN - 1);
  if (cJSON_IsString(phone))
    strncpy(v->owner_phone, phone->valuestring, MAX_PHONE_LEN - 1);
  if (cJSON_IsString(unit))
    strncpy(v->unit_no, unit->valuestring, MAX_UNIT_LEN - 1);
  if (cJSON_IsString(spot))
    strncpy(v->parking_spot, spot->valuestring, MAX_UNIT_LEN - 1);

  v->monthly_parking_fee = 200.0;

  g_vehicle_count++;
  save_vehicles("backend/data/vehicles.dat", g_vehicles, g_vehicle_count);

  cJSON_Delete(json);
  return send_json(conn, "{\"success\":true}", 200);
}

int handle_update_vehicle(struct MHD_Connection *conn, const char *data) {
  cJSON *json = cJSON_Parse(data);
  if (!json)
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);

  cJSON *plate = cJSON_GetObjectItem(json, "plateNumber");
  cJSON *spot = cJSON_GetObjectItem(json, "parkingSpot");

  if (!cJSON_IsString(plate)) {
    cJSON_Delete(json);
    return send_json(conn, "{\"error\":\"plateNumber required\"}", 400);
  }

  for (int i = 0; i < g_vehicle_count; i++) {
    if (strcmp(g_vehicles[i].plate_number, plate->valuestring) == 0) {
      if (cJSON_IsString(spot))
        strncpy(g_vehicles[i].parking_spot, spot->valuestring,
                MAX_UNIT_LEN - 1);
      else
        memset(g_vehicles[i].parking_spot, 0, MAX_UNIT_LEN);
      save_vehicles("backend/data/vehicles.dat", g_vehicles, g_vehicle_count);
      cJSON_Delete(json);
      return send_json(conn, "{\"success\":true}", 200);
    }
  }

  cJSON_Delete(json);
  return send_json(conn, "{\"error\":\"Vehicle not found\"}", 404);
}

//=============================================================================
// Property Fee Handlers
//=============================================================================

int handle_get_fee_rule(struct MHD_Connection *conn) {
  char json[256];
  snprintf(json, sizeof(json),
           "{\"pricePerSqm\":%.2f,\"billingCycleMonths\":%d}",
           g_fee_rule.price_per_sqm, g_fee_rule.billing_cycle_months);
  return send_json(conn, json, 200);
}

int handle_update_fee_rule(struct MHD_Connection *conn, const char *data) {
  cJSON *json = cJSON_Parse(data);
  if (!json)
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);

  cJSON *price = cJSON_GetObjectItem(json, "pricePerSqm");
  cJSON *cycle = cJSON_GetObjectItem(json, "billingCycleMonths");

  if (cJSON_IsNumber(price))
    g_fee_rule.price_per_sqm = price->valuedouble;
  if (cJSON_IsNumber(cycle))
    g_fee_rule.billing_cycle_months = cycle->valueint;

  save_fee_rule("backend/data/fee_rule.dat", &g_fee_rule);

  cJSON_Delete(json);
  return send_json(conn, "{\"success\":true}", 200);
}

int handle_calculate_fee(struct MHD_Connection *conn, const char *unit_no) {
  // Find resident
  Resident *resident = NULL;
  for (int i = 0; i < g_resident_count; i++) {
    if (strcmp(g_residents[i].unit_no, unit_no) == 0) {
      resident = &g_residents[i];
      break;
    }
  }

  if (!resident)
    return send_json(conn, "{\"error\":\"Resident not found\"}", 404);

  float monthly_fee = calculate_monthly_fee_for_resident(
      resident, g_housing_types, g_housing_type_count,
      g_fee_rule.price_per_sqm);

  char json[512];
  snprintf(json, sizeof(json),
           "{\"unitNo\":\"%s\",\"area\":%.1f,\"pricePerSqm\":%.2f,"
           "\"monthlyFee\":%.2f,\"paidFee\":%.2f}",
           unit_no, resident->area, g_fee_rule.price_per_sqm, monthly_fee,
           resident->paid_fee);

  return send_json(conn, json, 200);
}

int handle_get_arrears(struct MHD_Connection *conn) {
  cJSON *root = cJSON_CreateArray();

  for (int i = 0; i < g_resident_count; i++) {
    float monthly_fee = calculate_monthly_fee_for_resident(
        &g_residents[i], g_housing_types, g_housing_type_count,
        g_fee_rule.price_per_sqm);
    // Use the global billing cycle rule instead of a hardcoded value
    float total_due = monthly_fee * g_fee_rule.billing_cycle_months;
    float arrears = total_due - g_residents[i].paid_fee;

    if (arrears > 0) {
      cJSON *item = cJSON_CreateObject();
      cJSON_AddStringToObject(item, "unitNo", g_residents[i].unit_no);
      cJSON_AddStringToObject(item, "ownerName", g_residents[i].owner_name);
      cJSON_AddNumberToObject(item, "arrears", arrears);
      cJSON_AddNumberToObject(item, "paidFee", g_residents[i].paid_fee);
      cJSON_AddItemToArray(root, item);
    }
  }

  char *json_str = cJSON_Print(root);
  int ret = send_json(conn, json_str, 200);
  free(json_str);
  cJSON_Delete(root);
  return ret;
}

int handle_get_payments(struct MHD_Connection *conn) {
  cJSON *arr = cJSON_CreateArray();
  for (int i = 0; i < g_payment_count; i++) {
    cJSON *item = cJSON_CreateObject();
    cJSON_AddStringToObject(item, "unitNo", g_fee_payments[i].unit_no);
    cJSON_AddStringToObject(item, "period", g_fee_payments[i].period);
    cJSON_AddNumberToObject(item, "amount", g_fee_payments[i].amount);
    cJSON_AddStringToObject(item, "paymentDate",
                            g_fee_payments[i].payment_date);
    cJSON_AddStringToObject(item, "paymentType",
                            g_fee_payments[i].payment_type);
    cJSON_AddStringToObject(item, "status", g_fee_payments[i].status);
    // Find owner name
    const char *ownerName = "";
    for (int j = 0; j < g_resident_count; j++) {
      if (strcmp(g_residents[j].unit_no, g_fee_payments[i].unit_no) == 0) {
        ownerName = g_residents[j].owner_name;
        break;
      }
    }
    cJSON_AddStringToObject(item, "ownerName", ownerName);
    cJSON_AddItemToArray(arr, item);
  }
  char *json_str = cJSON_PrintUnformatted(arr);
  int ret = send_json(conn, json_str, 200);
  free(json_str);
  cJSON_Delete(arr);
  return ret;
}

int handle_record_payment(struct MHD_Connection *conn, const char *data) {
  cJSON *json = cJSON_Parse(data);
  if (!json)
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);

  cJSON *unit = cJSON_GetObjectItem(json, "unitNo");
  cJSON *amount = cJSON_GetObjectItem(json, "amount");

  if (cJSON_IsString(unit) && cJSON_IsNumber(amount)) {
    // Update resident paid_fee
    for (int i = 0; i < g_resident_count; i++) {
      if (strcmp(g_residents[i].unit_no, unit->valuestring) == 0) {
        g_residents[i].paid_fee += amount->valuedouble;
        save_residents(g_residents, g_resident_count,
                       "backend/data/residents.dat");
        break;
      }
    }

    // Record payment
    g_fee_payments =
        realloc(g_fee_payments, sizeof(FeePayment) * (g_payment_count + 1));
    FeePayment *p = &g_fee_payments[g_payment_count];
    memset(p, 0, sizeof(FeePayment));

    strncpy(p->unit_no, unit->valuestring, MAX_UNIT_LEN - 1);
    p->amount = amount->valuedouble;
    strncpy(p->payment_type, "物业费", 29);
    strncpy(p->status, "已缴纳", 19);

    // Add current date
    time_t now = time(NULL);
    struct tm *t = localtime(&now);
    strftime(p->payment_date, 30, "%Y-%m-%d %H:%M:%S", t);

    // Use period from JSON if provided, else current month
    cJSON *period = cJSON_GetObjectItem(json, "period");
    if (cJSON_IsString(period)) {
      strncpy(p->period, period->valuestring, 29);
    } else {
      strftime(p->period, 30, "%Y-%m", t);
    }

    g_payment_count++;
    save_fee_payments("backend/data/payments.dat", g_fee_payments,
                      g_payment_count);
  }

  cJSON_Delete(json);
  return send_json(conn, "{\"success\":true}", 200);
}

//=============================================================================
// Login Handler
//=============================================================================

int handle_login(struct MHD_Connection *conn, const char *data) {
  cJSON *json = cJSON_Parse(data);
  if (!json)
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);

  cJSON *username = cJSON_GetObjectItem(json, "username");
  cJSON *password = cJSON_GetObjectItem(json, "password");

  if (!cJSON_IsString(username) || !cJSON_IsString(password)) {
    cJSON_Delete(json);
    return send_json(conn, "{\"error\":\"Missing credentials\"}", 400);
  }

  const char *user = username->valuestring;
  const char *pass = password->valuestring;

  UserAccount *u = verify_login(user, pass, g_users, g_user_count);

  if (u) {
    char response[512];
    snprintf(response, sizeof(response),
             "{\"token\":\"%s-token\",\"role\":\"%s\",\"unitNo\":\"%s\","
             "\"username\":\"%s\"}",
             user, u->role, u->unit_no, user);
    cJSON_Delete(json);
    return send_json(conn, response, 200);
  }

  cJSON_Delete(json);
  return send_json(conn, "{\"error\":\"用户名或密码错误\"}", 401);
}

// ==========================================================================
// User Account Management Handlers
// ==========================================================================

int handle_get_users(struct MHD_Connection *conn) {
  cJSON *root = cJSON_CreateArray();
  for (int i = 0; i < g_user_count; i++) {
    cJSON *item = cJSON_CreateObject();
    cJSON_AddStringToObject(item, "username", g_users[i].username);
    cJSON_AddStringToObject(item, "role", g_users[i].role);
    cJSON_AddStringToObject(item, "unitNo", g_users[i].unit_no);
    cJSON_AddItemToArray(root, item);
  }
  char *str = cJSON_PrintUnformatted(root);
  int ret = send_json(conn, str, 200);
  free(str);
  cJSON_Delete(root);
  return ret;
}

int handle_add_user(struct MHD_Connection *conn, const char *data) {
  cJSON *json = cJSON_Parse(data);
  if (!json)
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);

  cJSON *username = cJSON_GetObjectItem(json, "username");
  cJSON *password = cJSON_GetObjectItem(json, "password");
  cJSON *role = cJSON_GetObjectItem(json, "role");
  cJSON *unitNo = cJSON_GetObjectItem(json, "unitNo");

  if (!cJSON_IsString(username) || !cJSON_IsString(password)) {
    cJSON_Delete(json);
    return send_json(conn, "{\"error\":\"用户名和密码不能为空\"}", 400);
  }

  // Check duplicate username
  if (check_duplicate_username(username->valuestring, g_users, g_user_count)) {
    cJSON_Delete(json);
    return send_json(conn, "{\"error\":\"该用户名已存在\"}", 400);
  }

  g_users = realloc(g_users, sizeof(UserAccount) * (g_user_count + 1));
  UserAccount *u = &g_users[g_user_count];
  memset(u, 0, sizeof(UserAccount));

  strncpy(u->username, username->valuestring, MAX_NAME_LEN - 1);
  strncpy(u->password, password->valuestring, MAX_NAME_LEN - 1);
  strncpy(u->role, cJSON_IsString(role) ? role->valuestring : "resident", 19);
  if (cJSON_IsString(unitNo))
    strncpy(u->unit_no, unitNo->valuestring, MAX_UNIT_LEN - 1);

  g_user_count++;
  save_users("backend/data/users.dat", g_users, g_user_count);

  cJSON_Delete(json);
  return send_json(conn, "{\"success\":true}", 200);
}

int handle_update_user(struct MHD_Connection *conn, const char *data) {
  cJSON *json = cJSON_Parse(data);
  if (!json)
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);

  cJSON *username = cJSON_GetObjectItem(json, "username");
  cJSON *password = cJSON_GetObjectItem(json, "password");

  if (!cJSON_IsString(username)) {
    cJSON_Delete(json);
    return send_json(conn, "{\"error\":\"Missing username\"}", 400);
  }

  for (int i = 0; i < g_user_count; i++) {
    if (strcmp(g_users[i].username, username->valuestring) == 0) {
      if (cJSON_IsString(password))
        strncpy(g_users[i].password, password->valuestring, MAX_NAME_LEN - 1);
      save_users("backend/data/users.dat", g_users, g_user_count);
      cJSON_Delete(json);
      return send_json(conn, "{\"success\":true}", 200);
    }
  }

  cJSON_Delete(json);
  return send_json(conn, "{\"error\":\"用户不存在\"}", 404);
}

int handle_delete_user(struct MHD_Connection *conn, const char *url) {
  const char *username = strrchr(url, '/');
  if (!username)
    return send_json(conn, "{\"error\":\"Invalid URL\"}", 400);
  username++; // skip '/'

  if (strcmp(username, "admin") == 0) {
    return send_json(conn, "{\"error\":\"不能删除管理员账号\"}", 400);
  }

  for (int i = 0; i < g_user_count; i++) {
    if (strcmp(g_users[i].username, username) == 0) {
      // Shift remaining elements
      for (int j = i; j < g_user_count - 1; j++) {
        g_users[j] = g_users[j + 1];
      }
      g_user_count--;
      save_users("backend/data/users.dat", g_users, g_user_count);
      return send_json(conn, "{\"success\":true}", 200);
    }
  }

  return send_json(conn, "{\"error\":\"用户不存在\"}", 404);
}

//=============================================================================
// Notification Handlers
//=============================================================================

static int handle_get_notifications(struct MHD_Connection *conn,
                                    const char *url) {
  // Extract unitNo from query if needed, or get all
  const char *unit_no =
      MHD_lookup_connection_value(conn, MHD_GET_ARGUMENT_KIND, "unitNo");

  cJSON *root = cJSON_CreateArray();
  for (int i = 0; i < g_notification_count; i++) {
    if (unit_no == NULL || strcmp(g_notifications[i].unit_no, unit_no) == 0) {
      cJSON *item = cJSON_CreateObject();
      cJSON_AddNumberToObject(item, "id", g_notifications[i].id);
      cJSON_AddStringToObject(item, "unitNo", g_notifications[i].unit_no);
      cJSON_AddStringToObject(item, "message", g_notifications[i].message);
      cJSON_AddStringToObject(item, "createdAt", g_notifications[i].created_at);
      cJSON_AddBoolToObject(item, "read", g_notifications[i].is_read);
      cJSON_AddItemToArray(root, item);
    }
  }

  char *str = cJSON_Print(root);
  int ret = send_json(conn, str, 200);
  free(str);
  cJSON_Delete(root);
  return ret;
}

static int handle_add_notification(struct MHD_Connection *conn,
                                   const char *data) {
  cJSON *json = cJSON_Parse(data);
  if (!json)
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);

  cJSON *unit = cJSON_GetObjectItem(json, "unitNo");
  cJSON *message = cJSON_GetObjectItem(json, "message");

  if (!cJSON_IsString(unit) || !cJSON_IsString(message)) {
    cJSON_Delete(json);
    return send_json(conn, "{\"error\":\"Missing unitNo or message\"}", 400);
  }

  g_notifications = realloc(g_notifications,
                            sizeof(Notification) * (g_notification_count + 1));
  Notification *n = &g_notifications[g_notification_count];
  memset(n, 0, sizeof(Notification));

  n->id = (g_notification_count > 0)
              ? g_notifications[g_notification_count - 1].id + 1
              : 1;
  strncpy(n->unit_no, unit->valuestring, MAX_UNIT_LEN - 1);
  strncpy(n->message, message->valuestring, MAX_DESC_LEN - 1);
  n->is_read = 0;

  time_t now = time(NULL);
  struct tm *t = localtime(&now);
  strftime(n->created_at, 30, "%Y-%m-%d %H:%M:%S", t);

  g_notification_count++;
  save_notifications("backend/data/notifications.dat", g_notifications,
                     g_notification_count);

  cJSON_Delete(json);
  return send_json(conn, "{\"success\":true}", 201);
}

static int handle_read_notification(struct MHD_Connection *conn,
                                    const char *url) {
  // URL is /api/notifications/:id/read
  const char *ptr = url + 19; // skip "/api/notifications/"
  char id_buf[32] = {0};
  const char *slash = strchr(ptr, '/');
  if (!slash)
    return send_json(conn, "{\"error\":\"Invalid URL\"}", 400);

  int len = slash - ptr;
  if (len >= 32)
    len = 31;
  strncpy(id_buf, ptr, len);
  int id = atoi(id_buf);

  for (int i = 0; i < g_notification_count; i++) {
    if (g_notifications[i].id == id) {
      g_notifications[i].is_read = 1;
      save_notifications("backend/data/notifications.dat", g_notifications,
                         g_notification_count);
      return send_json(conn, "{\"success\":true}", 200);
    }
  }
  return send_json(conn, "{\"error\":\"Notification not found\"}", 404);
}

//=============================================================================
// Admin Delete Handlers
//=============================================================================

static int handle_delete_resident(struct MHD_Connection *conn,
                                  const char *url) {
  const char *unit_no = strrchr(url, '/');
  if (!unit_no)
    return send_json(conn, "{\"error\":\"Invalid URL\"}", 400);
  unit_no++;

  for (int i = 0; i < g_resident_count; i++) {
    if (strcmp(g_residents[i].unit_no, unit_no) == 0) {
      // Shift
      for (int j = i; j < g_resident_count - 1; j++) {
        g_residents[j] = g_residents[j + 1];
      }
      g_resident_count--;
      save_residents(g_residents, g_resident_count,
                     "backend/data/residents.dat");
      return send_json(conn, "{\"success\":true}", 200);
    }
  }
  return send_json(conn, "{\"error\":\"Resident not found\"}", 404);
}

//=============================================================================
// Update Handlers
//=============================================================================

static int handle_update_resident(struct MHD_Connection *conn, const char *url,
                                  const char *data) {
  const char *unit_no = strrchr(url, '/');
  if (!unit_no)
    return send_json(conn, "{\"error\":\"Invalid URL\"}", 400);
  unit_no++;

  cJSON *json = cJSON_Parse(data);
  if (!json)
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);

  for (int i = 0; i < g_resident_count; i++) {
    if (strcmp(g_residents[i].unit_no, unit_no) == 0) {
      cJSON *owner = cJSON_GetObjectItem(json, "ownerName");
      cJSON *phone = cJSON_GetObjectItem(json, "phone");
      cJSON *area = cJSON_GetObjectItem(json, "area");
      cJSON *housing_type_id = cJSON_GetObjectItem(json, "housingTypeId");
      cJSON *family_members = cJSON_GetObjectItem(json, "familyMembers");

      if (cJSON_IsString(owner))
        strncpy(g_residents[i].owner_name, owner->valuestring,
                MAX_NAME_LEN - 1);

      if (cJSON_IsString(phone)) {
        // Update first member (owner) if phone is provided
        if (g_residents[i].member_count == 0) {
          g_residents[i].member_count = 1;
          strncpy(g_residents[i].family_members[0].name,
                  g_residents[i].owner_name, MAX_NAME_LEN - 1);
          strcpy(g_residents[i].family_members[0].identity, "户主");
          strcpy(g_residents[i].family_members[0].relationship, "户主");
        }
        strncpy(g_residents[i].family_members[0].phone, phone->valuestring,
                MAX_PHONE_LEN - 1);
      }

      if (cJSON_IsNumber(area))
        g_residents[i].area = area->valuedouble;

      if (cJSON_IsString(housing_type_id))
        strncpy(g_residents[i].housing_type_id, housing_type_id->valuestring,
                19);

      if (cJSON_IsArray(family_members)) {
        int size = cJSON_GetArraySize(family_members);
        g_residents[i].member_count = 0;
        for (int j = 0; j < size && j < MAX_FAMILY_MEMBERS; j++) {
          cJSON *item = cJSON_GetArrayItem(family_members, j);
          FamilyMember *m = &g_residents[i].family_members[j];
          memset(m, 0, sizeof(FamilyMember));

          cJSON *m_name = cJSON_GetObjectItem(item, "name");
          cJSON *m_rel = cJSON_GetObjectItem(item, "relationship");
          cJSON *m_phone = cJSON_GetObjectItem(item, "phone");
          cJSON *m_ident = cJSON_GetObjectItem(item, "identity");

          if (cJSON_IsString(m_name))
            strncpy(m->name, m_name->valuestring, MAX_NAME_LEN - 1);
          if (cJSON_IsString(m_rel))
            strncpy(m->relationship, m_rel->valuestring, 49);
          if (cJSON_IsString(m_phone))
            strncpy(m->phone, m_phone->valuestring, MAX_PHONE_LEN - 1);
          if (cJSON_IsString(m_ident))
            strncpy(m->identity, m_ident->valuestring, MAX_IDENTITY_LEN - 1);

          g_residents[i].member_count++;
        }
      }

      // Recalculate monthly fee based on current area and rule price
      g_residents[i].monthly_fee =
          g_residents[i].area * g_fee_rule.price_per_sqm;

      save_residents(g_residents, g_resident_count,
                     "backend/data/residents.dat");
      cJSON_Delete(json);
      return send_json(conn, "{\"success\":true}", 200);
    }
  }
  cJSON_Delete(json);
  return send_json(conn, "{\"error\":\"Resident not found\"}", 404);
}

static int handle_update_vehicle_by_url(struct MHD_Connection *conn,
                                        const char *url, const char *data) {
  const char *plate = strrchr(url, '/');
  if (!plate)
    return send_json(conn, "{\"error\":\"Invalid URL\"}", 400);
  plate++;

  cJSON *json = cJSON_Parse(data);
  if (!json)
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);

  for (int i = 0; i < g_vehicle_count; i++) {
    if (strcmp(g_vehicles[i].plate_number, plate) == 0) {
      cJSON *owner = cJSON_GetObjectItem(json, "ownerName");
      cJSON *phone = cJSON_GetObjectItem(json, "ownerPhone");
      cJSON *spot = cJSON_GetObjectItem(json, "parkingSpot");

      if (cJSON_IsString(owner))
        strncpy(g_vehicles[i].owner_name, owner->valuestring, MAX_NAME_LEN - 1);
      if (cJSON_IsString(phone))
        strncpy(g_vehicles[i].owner_phone, phone->valuestring,
                MAX_PHONE_LEN - 1);
      if (cJSON_IsString(spot))
        strncpy(g_vehicles[i].parking_spot, spot->valuestring, 19);

      save_vehicles("backend/data/vehicles.dat", g_vehicles, g_vehicle_count);
      cJSON_Delete(json);
      return send_json(conn, "{\"success\":true}", 200);
    }
  }
  cJSON_Delete(json);
  return send_json(conn, "{\"error\":\"Vehicle not found\"}", 404);
}

static int handle_delete_vehicle(struct MHD_Connection *conn, const char *url) {
  const char *plate = strrchr(url, '/');
  if (!plate)
    return send_json(conn, "{\"error\":\"Invalid URL\"}", 400);
  plate++;

  // Simple decoding if needed, but assuming simple plates

  for (int i = 0; i < g_vehicle_count; i++) {
    if (strcmp(g_vehicles[i].plate_number, plate) == 0) {
      for (int j = i; j < g_vehicle_count - 1; j++) {
        g_vehicles[j] = g_vehicles[j + 1];
      }
      g_vehicle_count--;
      save_vehicles("backend/data/vehicles.dat", g_vehicles, g_vehicle_count);
      return send_json(conn, "{\"success\":true}", 200);
    }
  }
  return send_json(conn, "{\"error\":\"Vehicle not found\"}", 404);
}

static int handle_delete_repair(struct MHD_Connection *conn, const char *url) {
  const char *id_str = strrchr(url, '/');
  if (!id_str)
    return send_json(conn, "{\"error\":\"Invalid URL\"}", 400);
  int id = atoi(id_str + 1);

  for (int i = 0; i < g_repair_count; i++) {
    if (g_repairs[i].id == id) {
      for (int j = i; j < g_repair_count - 1; j++) {
        g_repairs[j] = g_repairs[j + 1];
      }
      g_repair_count--;
      save_repairs("backend/data/repairs.dat", g_repairs, g_repair_count);
      return send_json(conn, "{\"success\":true}", 200);
    }
  }
  return send_json(conn, "{\"error\":\"Repair not found\"}", 404);
}

static int handle_delete_complaint(struct MHD_Connection *conn,
                                   const char *url) {
  const char *id_str = strrchr(url, '/');
  if (!id_str)
    return send_json(conn, "{\"error\":\"Invalid URL\"}", 400);
  int id = atoi(id_str + 1);

  for (int i = 0; i < g_complaint_count; i++) {
    if (g_complaints[i].id == id) {
      for (int j = i; j < g_complaint_count - 1; j++) {
        g_complaints[j] = g_complaints[j + 1];
      }
      g_complaint_count--;
      save_complaints("backend/data/complaints.dat", g_complaints,
                      g_complaint_count);
      return send_json(conn, "{\"success\":true}", 200);
    }
  }
  return send_json(conn, "{\"error\":\"Complaint not found\"}", 404);
}

//=============================================================================
// Request Router
//=============================================================================

static enum MHD_Result request_handler(void *cls, struct MHD_Connection *conn,
                                       const char *url, const char *method,
                                       const char *version,
                                       const char *upload_data,
                                       size_t *upload_data_size,
                                       void **con_cls) {
  printf("[%s] %s\n", method, url);
  fflush(stdout);

  // Handle OPTIONS (CORS preflight)
  if (strcmp(method, "OPTIONS") == 0) {
    return send_json(conn, "", 200);
  }

  // First call: initialize connection state
  if (*con_cls == NULL) {
    struct ConnectionInfo *info = malloc(sizeof(struct ConnectionInfo));
    info->data = NULL;
    info->size = 0;
    *con_cls = info;
    return MHD_YES;
  }

  struct ConnectionInfo *info = *con_cls;

  // POST/PUT: accumulate data
  if ((strcmp(method, "POST") == 0 || strcmp(method, "PUT") == 0) &&
      *upload_data_size > 0) {
    info->data = realloc(info->data, info->size + *upload_data_size + 1);
    memcpy(info->data + info->size, upload_data, *upload_data_size);
    info->size += *upload_data_size;
    info->data[info->size] = '\0';
    *upload_data_size = 0;
    return MHD_YES;
  }

  // Process completed request
  int result = MHD_NO;

  if (strcmp(url, "/api/login") == 0 && strcmp(method, "POST") == 0) {
    result = handle_login(conn, info->data);
  }
  // Community
  else if (strcmp(url, "/api/community") == 0) {
    if (strcmp(method, "GET") == 0)
      result = handle_get_community(conn);
    else if (strcmp(method, "PUT") == 0)
      result = handle_update_community(conn, info->data);
  }
  // Admin Overview
  else if (strcmp(url, "/api/admin/overview") == 0 &&
           strcmp(method, "GET") == 0) {
    result = handle_get_admin_overview(conn);
  }
  // Housing types
  else if (strncmp(url, "/api/housing-types", 18) == 0) {
    if (strcmp(method, "GET") == 0)
      result = handle_get_housing_types(conn);
    else if (strcmp(method, "POST") == 0)
      result = handle_add_housing_type(conn, info->data);
    else if (strcmp(method, "PUT") == 0)
      result = handle_update_housing_type(conn, url, info->data);
    else if (strcmp(method, "DELETE") == 0)
      result = handle_delete_housing_type(conn, url);
  }
  // Residents
  else if (strcmp(url, "/api/residents") == 0) {
    if (strcmp(method, "GET") == 0)
      result = handle_get_residents(conn);
    else if (strcmp(method, "POST") == 0)
      result = handle_add_resident(conn, info->data);
  }
  // Vehicles
  else if (strcmp(url, "/api/vehicles") == 0) {
    if (strcmp(method, "GET") == 0)
      result = handle_get_vehicles(conn);
    else if (strcmp(method, "POST") == 0)
      result = handle_add_vehicle(conn, info->data);
    else if (strcmp(method, "PUT") == 0)
      result = handle_update_vehicle_by_url(conn, url, info->data);
  } else if (strcmp(url, "/api/vehicles/search") == 0) {
    const char *query =
        MHD_lookup_connection_value(conn, MHD_GET_ARGUMENT_KIND, "q");
    if (query && strcmp(method, "GET") == 0)
      result = handle_search_vehicles(conn, query);
  }
  // Fee management
  else if (strcmp(url, "/api/fees/rule") == 0) {
    if (strcmp(method, "GET") == 0)
      result = handle_get_fee_rule(conn);
    else if (strcmp(method, "PUT") == 0)
      result = handle_update_fee_rule(conn, info->data);
  } else if (strncmp(url, "/api/fees/calculate/", 20) == 0) {
    if (strcmp(method, "GET") == 0)
      result = handle_calculate_fee(conn, url + 20);
  } else if (strcmp(url, "/api/fees/arrears") == 0 &&
             strcmp(method, "GET") == 0) {
    result = handle_get_arrears(conn);
  } else if (strcmp(url, "/api/fees/payments") == 0) {
    if (strcmp(method, "GET") == 0)
      result = handle_get_payments(conn);
    else if (strcmp(method, "POST") == 0)
      result = handle_record_payment(conn, info->data);
  }
  // Repairs API
  else if (strcmp(url, "/api/repairs") == 0) {
    if (strcmp(method, "GET") == 0)
      result = handle_get_repairs(conn, url);
    else if (strcmp(method, "POST") == 0)
      result = handle_post_repair(conn, info);
  } else if (strncmp(url, "/api/repairs/", 13) == 0) {
    const char *path = url + 13;
    if (strcmp(path, "stats") == 0 && strcmp(method, "GET") == 0) {
      result = handle_get_repair_stats(conn);
    } else if (strcmp(method, "PUT") == 0) {
      result = handle_put_repair(conn, url, info);
    }
  }
  // Complaints API
  else if (strcmp(url, "/api/complaints") == 0) {
    if (strcmp(method, "GET") == 0)
      result = handle_get_complaints(conn, url);
    else if (strcmp(method, "POST") == 0)
      result = handle_post_complaint(conn, info);
  } else if (strncmp(url, "/api/complaints/", 16) == 0) {
    const char *path = url + 16;
    if (strcmp(path, "stats") == 0 && strcmp(method, "GET") == 0) {
      result = handle_get_complaint_stats(conn);
    } else if (strcmp(method, "PUT") == 0) {
      result = handle_put_complaint(conn, url, info);
    }
  }
  // Users API
  else if (strcmp(url, "/api/users") == 0) {
    if (strcmp(method, "GET") == 0)
      result = handle_get_users(conn);
    else if (strcmp(method, "POST") == 0)
      result = handle_add_user(conn, info->data);
    else if (strcmp(method, "PUT") == 0)
      result = handle_update_user(conn, info->data);
  } else if (strncmp(url, "/api/users/", 11) == 0) {
    if (strcmp(method, "DELETE") == 0)
      result = handle_delete_user(conn, url);
  }
  // Notifications API
  else if (strcmp(url, "/api/notifications") == 0) {
    if (strcmp(method, "GET") == 0)
      result = handle_get_notifications(conn, url);
    else if (strcmp(method, "POST") == 0)
      result = handle_add_notification(conn, info->data);
  } else if (strncmp(url, "/api/notifications/", 19) == 0) {
    // /api/notifications/:id/read
    if (strcmp(method, "PUT") == 0)
      result = handle_read_notification(conn, url);
  }
  // Delete handlers for other resources
  else if (strncmp(url, "/api/residents/", 15) == 0) {
    if (strcmp(method, "DELETE") == 0)
      result = handle_delete_resident(conn, url);
    else if (strcmp(method, "PUT") == 0)
      result = handle_update_resident(conn, url, info->data);
  } else if (strncmp(url, "/api/vehicles/", 14) == 0) {
    if (strcmp(method, "DELETE") == 0)
      result = handle_delete_vehicle(conn, url);
    else if (strcmp(method, "PUT") == 0)
      result = handle_update_vehicle_by_url(conn, url, info->data);
  } else if (strncmp(url, "/api/repairs/", 13) == 0 &&
             strcmp(method, "DELETE") == 0) {
    result = handle_delete_repair(conn, url);
  } else if (strncmp(url, "/api/complaints/", 16) == 0 &&
             strcmp(method, "DELETE") == 0) {
    result = handle_delete_complaint(conn, url);
  } else {
    result = send_json(conn, "{\"error\":\"Not found\"}", 404);
  }

  // Cleanup
  if (info->data)
    free(info->data);
  free(info);

  return result;
}

//=============================================================================
// Server Initialization
//=============================================================================

// Deduplicate vehicles by plate number (keep first occurrence)
static void dedup_vehicles() {
  if (g_vehicle_count <= 1)
    return;
  int new_count = 0;
  for (int i = 0; i < g_vehicle_count; i++) {
    int is_dup = 0;
    for (int j = 0; j < new_count; j++) {
      if (strcmp(g_vehicles[j].plate_number, g_vehicles[i].plate_number) == 0) {
        is_dup = 1;
        break;
      }
    }
    if (!is_dup) {
      if (new_count != i)
        g_vehicles[new_count] = g_vehicles[i];
      new_count++;
    }
  }
  if (new_count < g_vehicle_count) {
    printf("Dedup: removed %d duplicate vehicles\n",
           g_vehicle_count - new_count);
    g_vehicle_count = new_count;
    save_vehicles("backend/data/vehicles.dat", g_vehicles, g_vehicle_count);
  }
}

// Seed default admin account if no users exist
static void seed_default_users() {
  if (g_user_count == 0) {
    g_user_count = 1;
    g_users = malloc(sizeof(UserAccount));
    memset(&g_users[0], 0, sizeof(UserAccount));
    strcpy(g_users[0].username, "admin");
    strcpy(g_users[0].password, "password123");
    strcpy(g_users[0].role, "admin");
    save_users("backend/data/users.dat", g_users, g_user_count);
    printf("Seeded default admin account\n");
  }
}

void start_http_server() {
  // Load data
  load_community("backend/data/community.dat", &g_community);
  load_housing_types("backend/data/housing_types.dat", &g_housing_types,
                     &g_housing_type_count);

  if (g_housing_type_count == 0) {
    g_housing_type_count = 3;
    g_housing_types = malloc(sizeof(HousingType) * 3);

    HousingType t1 = {"T001", "一居室", 50.0};
    HousingType t2 = {"T002", "两居室", 80.0};
    HousingType t3 = {"T003", "三居室", 120.0};

    g_housing_types[0] = t1;
    g_housing_types[1] = t2;
    g_housing_types[2] = t3;

    save_housing_types("backend/data/housing_types.dat", g_housing_types,
                       g_housing_type_count);
  }
  load_residents(&g_residents, &g_resident_count, "backend/data/residents.dat");
  load_vehicles("backend/data/vehicles.dat", &g_vehicles, &g_vehicle_count);
  load_fee_rule("backend/data/fee_rule.dat", &g_fee_rule);
  load_fee_payments("backend/data/payments.dat", &g_fee_payments,
                    &g_payment_count);
  load_repairs("backend/data/repairs.dat", &g_repairs, &g_repair_count);
  load_complaints("backend/data/complaints.dat", &g_complaints,
                  &g_complaint_count);
  load_users("backend/data/users.dat", &g_users, &g_user_count);
  load_notifications("backend/data/notifications.dat", &g_notifications,
                     &g_notification_count);

  // Deduplicate vehicles
  dedup_vehicles();

  // Seed default admin if no users
  seed_default_users();

  printf("Loaded: %d residents, %d vehicles, %d repairs, %d complaints, %d "
         "users, %d notifications\n",
         g_resident_count, g_vehicle_count, g_repair_count, g_complaint_count,
         g_user_count, g_notification_count);

  struct MHD_Daemon *daemon =
      MHD_start_daemon(MHD_USE_INTERNAL_POLLING_THREAD, 8000, NULL, NULL,
                       &request_handler, NULL, MHD_OPTION_END);

  if (!daemon) {
    fprintf(stderr, "Failed to start server on port 8000\n");
    exit(1);
  }

  printf("Server listening on :8000\n");
  fflush(stdout);

  // Keep server running
  while (1) {
    sleep(3600);
  }
}
// Repair and Complaint API Handlers
// This file contains handlers for repair request and complaint management
// To be appended to http_server.c

//=============================================================================
// Repair Request Handlers
//=============================================================================

static int handle_get_repairs(struct MHD_Connection *conn, const char *url) {
  cJSON *root = cJSON_CreateArray();

  // If URL has a unit filter (e.g., /api/repairs?unit=A-301)
  // For now, return all repairs or filter by role
  for (int i = 0; i < g_repair_count; i++) {
    cJSON *item = cJSON_CreateObject();
    cJSON_AddNumberToObject(item, "id", g_repairs[i].id);
    cJSON_AddStringToObject(item, "unitNo", g_repairs[i].unit_no);
    cJSON_AddStringToObject(item, "title", g_repairs[i].title);
    cJSON_AddStringToObject(item, "detail", g_repairs[i].detail);
    cJSON_AddStringToObject(item, "status", g_repairs[i].status);
    cJSON_AddStringToObject(item, "createdAt", g_repairs[i].created_at);
    if (strlen(g_repairs[i].admin_comment) > 0) {
      cJSON_AddStringToObject(item, "adminComment", g_repairs[i].admin_comment);
    }
    cJSON_AddItemToArray(root, item);
  }

  char *json = cJSON_Print(root);
  int ret = send_json(conn, json, 200);
  free(json);
  cJSON_Delete(root);
  return ret;
}

static int handle_post_repair(struct MHD_Connection *conn,
                              struct ConnectionInfo *con_info) {
  if (!con_info->data) {
    return send_json(conn, "{\"error\":\"No data\"}", 400);
  }

  cJSON *json = cJSON_Parse(con_info->data);
  if (!json) {
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);
  }

  // Grow array
  g_repairs = realloc(g_repairs, sizeof(RepairRequest) * (g_repair_count + 1));
  RepairRequest *new_repair = &g_repairs[g_repair_count];
  memset(new_repair, 0, sizeof(RepairRequest));

  new_repair->id = g_repair_count + 1;

  cJSON *unit = cJSON_GetObjectItem(json, "unitNo");
  cJSON *title = cJSON_GetObjectItem(json, "title");
  cJSON *detail = cJSON_GetObjectItem(json, "detail");

  if (unit && cJSON_IsString(unit))
    strncpy(new_repair->unit_no, unit->valuestring, MAX_UNIT_LEN - 1);
  if (title && cJSON_IsString(title))
    strncpy(new_repair->title, title->valuestring, MAX_NAME_LEN - 1);
  if (detail && cJSON_IsString(detail))
    strncpy(new_repair->detail, detail->valuestring, MAX_DESC_LEN - 1);

  strcpy(new_repair->status, "pending");
  time_t now = time(NULL);
  struct tm *t = localtime(&now);
  strftime(new_repair->created_at, 30, "%Y-%m-%d %H:%M:%S", t);

  g_repair_count++;

  save_repairs("backend/data/repairs.dat", g_repairs, g_repair_count);

  cJSON_Delete(json);

  char response[200];
  snprintf(response, sizeof(response),
           "{\"message\":\"Repair submitted\",\"id\":%d}", new_repair->id);
  return send_json(conn, response, 201);
}

static int handle_put_repair(struct MHD_Connection *conn, const char *url,
                             struct ConnectionInfo *con_info) {
  // Extract ID from URL (e.g., /api/repairs/1)
  const char *id_str = strrchr(url, '/');
  if (!id_str)
    return send_json(conn, "{\"error\":\"Invalid URL\"}", 400);

  int id = atoi(id_str + 1);
  if (id <= 0 || id > g_repair_count) {
    return send_json(conn, "{\"error\":\"Repair not found\"}", 404);
  }

  cJSON *json = cJSON_Parse(con_info->data);
  if (!json) {
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);
  }

  RepairRequest *repair = &g_repairs[id - 1];

  cJSON *status = cJSON_GetObjectItem(json, "status");
  cJSON *comment = cJSON_GetObjectItem(json, "adminComment");

  if (status && cJSON_IsString(status)) {
    strncpy(repair->status, status->valuestring, 19);
    if (strcmp(status->valuestring, "completed") == 0) {
      time_t now = time(NULL);
      struct tm *t = localtime(&now);
      strftime(repair->resolved_at, 30, "%Y-%m-%d %H:%M:%S", t);
    }
  }

  if (comment && cJSON_IsString(comment)) {
    strncpy(repair->admin_comment, comment->valuestring, MAX_DESC_LEN - 1);
  }

  save_repairs("backend/data/repairs.dat", g_repairs, g_repair_count);

  cJSON_Delete(json);
  return send_json(conn, "{\"message\":\"Repair updated\"}", 200);
}

static int handle_get_repair_stats(struct MHD_Connection *conn) {
  int pending = 0, processing = 0, completed = 0;

  for (int i = 0; i < g_repair_count; i++) {
    if (strcmp(g_repairs[i].status, "pending") == 0)
      pending++;
    else if (strcmp(g_repairs[i].status, "processing") == 0)
      processing++;
    else if (strcmp(g_repairs[i].status, "completed") == 0)
      completed++;
  }

  char json[256];
  snprintf(json, sizeof(json),
           "{\"total\":%d,\"pending\":%d,\"processing\":%d,\"completed\":%d}",
           g_repair_count, pending, processing, completed);

  return send_json(conn, json, 200);
}

//=============================================================================
// Complaint Handlers
//=============================================================================

static int handle_get_complaints(struct MHD_Connection *conn, const char *url) {
  cJSON *root = cJSON_CreateArray();

  for (int i = 0; i < g_complaint_count; i++) {
    cJSON *item = cJSON_CreateObject();
    cJSON_AddNumberToObject(item, "id", g_complaints[i].id);
    cJSON_AddStringToObject(item, "unitNo", g_complaints[i].unit_no);
    cJSON_AddStringToObject(item, "title", g_complaints[i].title);
    cJSON_AddStringToObject(item, "detail", g_complaints[i].detail);
    cJSON_AddStringToObject(item, "status", g_complaints[i].status);
    cJSON_AddStringToObject(item, "createdAt", g_complaints[i].created_at);
    if (strlen(g_complaints[i].admin_comment) > 0) {
      cJSON_AddStringToObject(item, "adminComment",
                              g_complaints[i].admin_comment);
    }
    cJSON_AddItemToArray(root, item);
  }

  char *json = cJSON_Print(root);
  int ret = send_json(conn, json, 200);
  free(json);
  cJSON_Delete(root);
  return ret;
}

static int handle_post_complaint(struct MHD_Connection *conn,
                                 struct ConnectionInfo *con_info) {
  if (!con_info->data) {
    return send_json(conn, "{\"error\":\"No data\"}", 400);
  }

  cJSON *json = cJSON_Parse(con_info->data);
  if (!json) {
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);
  }

  g_complaints =
      realloc(g_complaints, sizeof(Complaint) * (g_complaint_count + 1));
  Complaint *new_complaint = &g_complaints[g_complaint_count];
  memset(new_complaint, 0, sizeof(Complaint));

  new_complaint->id = g_complaint_count + 1;

  cJSON *unit = cJSON_GetObjectItem(json, "unitNo");
  cJSON *title = cJSON_GetObjectItem(json, "title");
  cJSON *detail = cJSON_GetObjectItem(json, "detail");

  if (unit && cJSON_IsString(unit))
    strncpy(new_complaint->unit_no, unit->valuestring, MAX_UNIT_LEN - 1);
  if (title && cJSON_IsString(title))
    strncpy(new_complaint->title, title->valuestring, MAX_NAME_LEN - 1);
  if (detail && cJSON_IsString(detail))
    strncpy(new_complaint->detail, detail->valuestring, MAX_DESC_LEN - 1);

  strcpy(new_complaint->status, "pending");
  time_t now = time(NULL);
  struct tm *t = localtime(&now);
  strftime(new_complaint->created_at, 30, "%Y-%m-%d %H:%M:%S", t);

  g_complaint_count++;

  save_complaints("backend/data/complaints.dat", g_complaints,
                  g_complaint_count);

  cJSON_Delete(json);

  char response[200];
  snprintf(response, sizeof(response),
           "{\"message\":\"Complaint submitted\",\"id\":%d}",
           new_complaint->id);
  return send_json(conn, response, 201);
}

static int handle_put_complaint(struct MHD_Connection *conn, const char *url,
                                struct ConnectionInfo *con_info) {
  const char *id_str = strrchr(url, '/');
  if (!id_str)
    return send_json(conn, "{\"error\":\"Invalid URL\"}", 400);

  int id = atoi(id_str + 1);
  if (id <= 0 || id > g_complaint_count) {
    return send_json(conn, "{\"error\":\"Complaint not found\"}", 404);
  }

  cJSON *json = cJSON_Parse(con_info->data);
  if (!json) {
    return send_json(conn, "{\"error\":\"Invalid JSON\"}", 400);
  }

  Complaint *complaint = &g_complaints[id - 1];

  cJSON *status = cJSON_GetObjectItem(json, "status");
  cJSON *comment = cJSON_GetObjectItem(json, "adminComment");

  if (status && cJSON_IsString(status)) {
    strncpy(complaint->status, status->valuestring, 19);
    if (strcmp(status->valuestring, "completed") == 0) {
      time_t now = time(NULL);
      struct tm *t = localtime(&now);
      strftime(complaint->resolved_at, 30, "%Y-%m-%d %H:%M:%S", t);
    }
  }

  if (comment && cJSON_IsString(comment)) {
    strncpy(complaint->admin_comment, comment->valuestring, MAX_DESC_LEN - 1);
  }

  save_complaints("backend/data/complaints.dat", g_complaints,
                  g_complaint_count);

  cJSON_Delete(json);
  return send_json(conn, "{\"message\":\"Complaint updated\"}", 200);
}

static int handle_get_admin_overview(struct MHD_Connection *conn) {
  time_t now = time(NULL);
  struct tm *tm_now = localtime(&now);
  char today_str[11];
  strftime(today_str, sizeof(today_str), "%Y-%m-%d", tm_now);

  // 1. Basic Stats
  int total_residents = g_resident_count;
  float total_arrears = 0;
  int today_repairs = 0;
  int today_complaints = 0;
  int pending_complaints = 0;

  // Arrears Calculation (Simplistic for demo: assume 2 months elapsed for all)
  for (int i = 0; i < g_resident_count; i++) {
    float monthly = calculate_monthly_fee_for_resident(
        &g_residents[i], g_housing_types, g_housing_type_count,
        g_fee_rule.price_per_sqm);
    total_arrears += calculate_arrears(monthly, g_residents[i].paid_fee, 2);
  }

  // Today's Stats & Pending
  for (int i = 0; i < g_repair_count; i++) {
    if (strncmp(g_repairs[i].created_at, today_str, 10) == 0)
      today_repairs++;
  }
  for (int i = 0; i < g_complaint_count; i++) {
    if (strncmp(g_complaints[i].created_at, today_str, 10) == 0)
      today_complaints++;
    if (strcmp(g_complaints[i].status, "pending") == 0)
      pending_complaints++;
  }

  // 2. Trends (Last 7 Days)
  cJSON *repair_trends = cJSON_CreateArray();
  cJSON *complaint_trends = cJSON_CreateArray();
  cJSON *trend_labels = cJSON_CreateArray();

  for (int i = 6; i >= 0; i--) {
    time_t day = now - (i * 24 * 3600);
    struct tm *tm_day = localtime(&day);
    char day_str[11];
    char label[10];
    strftime(day_str, sizeof(day_str), "%Y-%m-%d", tm_day);
    strftime(label, sizeof(label), "%m-%d", tm_day);
    cJSON_AddItemToArray(trend_labels, cJSON_CreateString(label));

    int r_count = 0;
    int c_count = 0;
    for (int j = 0; j < g_repair_count; j++) {
      if (strncmp(g_repairs[j].created_at, day_str, 10) == 0)
        r_count++;
    }
    for (int j = 0; j < g_complaint_count; j++) {
      if (strncmp(g_complaints[j].created_at, day_str, 10) == 0)
        c_count++;
    }
    cJSON_AddItemToArray(repair_trends, cJSON_CreateNumber(r_count));
    cJSON_AddItemToArray(complaint_trends, cJSON_CreateNumber(c_count));
  }

  // 3. Floor Heatmap (Arrears status by unit)
  cJSON *heatmap = cJSON_CreateArray();
  int paid_units = 0;
  int unpaid_units = 0;

  for (int i = 0; i < g_resident_count; i++) {
    float monthly = calculate_monthly_fee_for_resident(
        &g_residents[i], g_housing_types, g_housing_type_count,
        g_fee_rule.price_per_sqm);
    float arrears = calculate_arrears(monthly, g_residents[i].paid_fee, 2);

    cJSON *unit_stat = cJSON_CreateObject();
    cJSON_AddStringToObject(unit_stat, "unitNo", g_residents[i].unit_no);
    cJSON_AddNumberToObject(unit_stat, "arrears", arrears);

    int level = 0;
    if (arrears > 1000)
      level = 2;
    else if (arrears > 0.01)
      level = 1;
    cJSON_AddNumberToObject(unit_stat, "level", level);
    cJSON_AddItemToArray(heatmap, unit_stat);

    if (arrears <= 0.01)
      paid_units++;
    else
      unpaid_units++;
  }

  // Assemble Response
  cJSON *root = cJSON_CreateObject();
  cJSON_AddNumberToObject(root, "totalResidents", total_residents);
  cJSON_AddNumberToObject(root, "totalArrears", total_arrears);
  cJSON_AddNumberToObject(root, "todayRepairs", today_repairs);
  cJSON_AddNumberToObject(root, "pendingComplaints", pending_complaints);

  cJSON *trends = cJSON_CreateObject();
  cJSON_AddItemToObject(trends, "labels", trend_labels);
  cJSON_AddItemToObject(trends, "repairs", repair_trends);
  cJSON_AddItemToObject(trends, "complaints", complaint_trends);
  cJSON_AddItemToObject(root, "trends", trends);

  cJSON_AddNumberToObject(
      root, "paidRatio",
      total_residents > 0 ? (float)paid_units / total_residents * 100 : 0);
  cJSON_AddNumberToObject(
      root, "unpaidRatio",
      total_residents > 0 ? (float)unpaid_units / total_residents * 100 : 0);
  cJSON_AddItemToObject(root, "heatmap", heatmap);

  char *str = cJSON_PrintUnformatted(root);
  int ret = send_json(conn, str, 200);
  free(str);
  cJSON_Delete(root);
  return ret;
}

static int handle_get_complaint_stats(struct MHD_Connection *conn) {
  int pending = 0, processing = 0, completed = 0;

  for (int i = 0; i < g_complaint_count; i++) {
    if (strcmp(g_complaints[i].status, "pending") == 0)
      pending++;
    else if (strcmp(g_complaints[i].status, "processing") == 0)
      processing++;
    else if (strcmp(g_complaints[i].status, "completed") == 0)
      completed++;
  }

  char json[256];
  snprintf(json, sizeof(json),
           "{\"total\":%d,\"pending\":%d,\"processing\":%d,\"completed\":%d}",
           g_complaint_count, pending, processing, completed);

  return send_json(conn, json, 200);
}
